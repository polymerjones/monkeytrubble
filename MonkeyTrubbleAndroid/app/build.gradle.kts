import java.util.Properties

plugins {
    id("com.android.application")
}
// Push (1.1.4): Firebase is configured from google-services.json. Without the file the app builds and runs as before, minus
// remote push (Push.kt notices Firebase isn't set up and does nothing).
if (file("google-services.json").exists()) apply(plugin = "com.google.gms.google-services")

// Release signing reads the upload key from keystore.properties (storeFile, storePassword, keyAlias, keyPassword), kept out of git.
val keystoreProps = Properties().apply {
    rootProject.file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use(::load)
}

android {
    namespace = "com.paulfisher.monkeytrubble"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.paulfisher.monkeytrubble"
        minSdk = 26
        targetSdk = 36
        versionCode = 36
        versionName = "1.1.9"

        // AdMob app ID (Android app in the AdMob console). Release builds use the real rewarded unit; debug builds use Google's
        // sample rewarded unit, so testing never serves or clicks real ads.
        manifestPlaceholders["admobAppId"] = "ca-app-pub-2053987639996867~1017622010"
        buildConfigField("String", "ADMOB_REWARDED_ID", "\"ca-app-pub-3940256099942544/5224354917\"")
        // Consent testing: `./gradlew assembleDebug -PeeaTest` makes the consent SDK treat the device as being in the EEA, so the
        // GDPR message and Settings' "Ad privacy choices" row can be checked from outside Europe. Debug builds only; off otherwise.
        buildConfigField("boolean", "UMP_EEA_TEST", "false")
    }

    signingConfigs {
        if (keystoreProps.isNotEmpty()) {
            create("upload") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            buildConfigField("boolean", "UMP_EEA_TEST", project.hasProperty("eeaTest").toString())
        }
        release {
            buildConfigField("String", "ADMOB_REWARDED_ID", "\"ca-app-pub-2053987639996867/3791572124\"")
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfigs.findByName("upload")?.let { signingConfig = it }
        }
    }

    buildFeatures {
        buildConfig = true
    }

    // The card art, music and calls are already compressed; storing them as-is lets the WebView read them straight from the APK.
    androidResources {
        noCompress += listOf("mp3", "wav", "jpg", "png", "webp")
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.13.0")
    // Play services bring an old Fragment; 1.3+ is needed for the notification permission request (registerForActivityResult, release lint).
    implementation("androidx.fragment:fragment-ktx:1.8.5")
    implementation("androidx.core:core-ktx:1.19.1")
    implementation("androidx.webkit:webkit:1.17.1")
    implementation("com.google.android.gms:play-services-games-v2:22.1.0")
    implementation("com.google.android.play:review-ktx:2.0.2")
    implementation("com.google.android.gms:play-services-ads:25.5.0")
    implementation("com.google.android.ump:user-messaging-platform:4.0.0")
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
}

/** Copies ../web into the app's assets as web/, the same way Xcode bundles it for iPhone, so edits there ship on the next build. */
abstract class BundleWebTask : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val webDir: DirectoryProperty

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @get:Inject
    abstract val fs: FileSystemOperations

    /** Release builds leave out the Social Lab (web/dev/), a dev-only tool. */
    @get:Input
    abstract val includeDev: Property<Boolean>

    @TaskAction
    fun bundle() {
        fs.sync {
            from(webDir)
            into(outputDir.dir("web"))
            // Web-only and tooling files: the phone-frame page, AdMob's app-ads.txt and vercel.json (monkeytrubble.app), the service
            // worker (register-sw.js stays; without sw.js it does nothing), build scripts, server SQL, concept art.
            exclude("frame.html", "sw.js", "app-ads.txt", "vercel.json", "tools/**", "supabase/**", "dl gfx/**", "**/.DS_Store", "README.md")
            if (!includeDev.get()) exclude("dev/**")
        }
    }
}

androidComponents {
    onVariants { variant ->
        val bundleWeb = tasks.register<BundleWebTask>("bundleWeb${variant.name.replaceFirstChar { it.uppercase() }}") {
            webDir.set(rootProject.layout.projectDirectory.dir("../web"))
            includeDev.set(variant.buildType != "release")
        }
        variant.sources.assets?.addGeneratedSourceDirectory(bundleWeb, BundleWebTask::outputDir)
    }
}
