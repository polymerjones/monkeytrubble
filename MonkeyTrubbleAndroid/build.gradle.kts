plugins {
    id("com.android.application") version "9.4.1" apply false
    // Push (1.1.4): applied by app/ only when app/google-services.json is present (from the Firebase project; kept out of git).
    id("com.google.gms.google-services") version "4.4.2" apply false
}
