# Monkey Trubble development backlog

The persistent backlog, kept by Claude (Master Development Directive, 2026-11-26). Newest first within each section.

**Labels:**
- `[sim]`: verified in headless Chrome, the Social Lab mock, or PGlite.
- `[device]`: verified on Paul's iPhone.
- `[code]`: implemented, not yet verified.

## Release: 1.1.8 (iOS build 26 / Android vc 35): APPROVED (Paul 12-18); submitted 2026-12-15

**PREPARED 12-15 (tag v1.1.8 = a5fe043, local, not pushed):** iOS 1.1.8 build 26 archive in Archives/2026-12-15, opened in Organizer; Android vc35 AAB at ~/Desktop/MonkeyTrubble-1.1.8-vc35.aab (jar verified). Store text `docs/release/1.1.8-store-text.md`. Suite `[sim]`: every check-*.mjs passes (deals: the known 24, unchanged), check-migrations passes.
- Needs Paul: device check on the Debug 1.1.8 build (on iPhone + iPad); run SQL `2026-12-15-official-tourney.sql` + `2026-12-15-duo-share.sql` (additive, safe for 1.1.7 players; before Dec 25); upload + submit both stores; OK to push main (pushing updates the website).
- SQL: both 12-15 files RUN by Paul 12-15 (verified read-only: official tournament id 2, Dec 25 08:00Z – Jan 1 08:00Z, CHAMP_NY2027; tourney_official_set + duo_claim_share exist).
- Approved 12-18 (Paul). Still: OK from Paul to push main (website → 1.1.8); 1.1.9 can now be prepared and submitted.

## Release: 1.1.9 (iOS build 27 / Android vc 36): PREPARED 2026-12-18, tag v1.1.9 (19c8b05)
| Channel | Prepared | Uploaded | Submitted | Approved | Live |
|---|---|---|---|---|---|
| Website (monkeytrubble.app) | ✓ | (n/a) | (n/a) | (n/a) | ✓ 2026-12-18: main = release-1.1.9 pushed with Paul's OK, sw v77 served |
| iOS 1.1.9 (27) | ✓ Archives/2026-12-18, opened in Organizer (no web/dev) | ✓ Paul | ✓ 2026-12-18 | | |
| Android 1.1.9 (vc 36) | ✓ ~/Desktop/MonkeyTrubble-1.1.9-vc36.aab (jar verified, no web/dev) | ✓ Paul | ✓ 2026-12-18 | | |
- 1.1.8: approved (Paul 12-18). Next build numbers: iOS 28, versionCode 37.

SHARE MY SCORE merged from `share-my-score-preview`; version bump, What's New + Spanish, store text `docs/release/1.1.9-store-text.md`, sw v77. Suite `[sim]` all pass (deals: the known 24), 144 cards render + QR scan. Share-sheet layout rerun done (check-share-sheet, bede276). 12-18: main merged in; store text updated with everything since 12-15 (Merry Monkeys, troop tournament break, shared puzzles in ALL PUZZLES, drag/results fixes; Play notes en 473 / es 490 chars); suite `[sim]` rerun 12-18: all pass (deals: the known 24). Next: archive iOS build 27 + Android vc36 AAB from this branch (1.1.8 approved 12-18). Main stays 1.1.8 until then; merge release-1.1.9 into main after 1.1.8 is pushed.
| Item | Cause / change | Status |
|---|---|---|
| Christmas card backs change constantly (iPhone 15 player) | paper picked by `:nth-child`; every cleared pair shifted the cards after it | Fixed `[sim]`: `data-paper` from the tile id; 0 of 17 backs changed through a clear |
| Streak scene button skipped the results (NEXT LEVEL) | streak + leaderboard-climb buttons auto-clicked NEXT LEVEL | Fixed `[sim]`: CONTINUE back to the results |
| Results slow, chest covered them | score box at 2.3-4.7s; chest ~0.1s after the count-up; new world record held 0.9s | Fixed `[sim]`: score ~1.3-1.9s, world record 0.25s, chest waits 1.5s after the score lands |
| Drag jitter (iPhone 15, 1.1.7) | follow spring unstable at frames over ~28ms (30fps = Low Power Mode): card flew ~50,000px in the test | Fixed `[sim]`: <=8ms sub-steps; check-drag 30fps case fails on old code |
| Display Zoom 320x693: Welcome season switch cut off; player card off the right edge | welcome art ignored safe areas; lightbox grid sized to content | Fixed `[sim]` with emulated insets (47/34) |
| SFX ducking music at low SFX volume | duck depth ignored the slider | Fixed `[code]`: no ducking when SFX < 80% (Paul's rule) |
| Music pitch changes (iPhone 14, many apps open) | likely hardware sample-rate switch under the AudioContext (unproven) | Diagnostics only `[code]`: audio diary logs sr/hw and `rate-mismatch` |
| NEW: official New Year's Tournament (Dec 25 08:00Z to Jan 1 08:00Z) | Settings JOIN OFFICIAL TOURNAMENTS (default on), auto-join, leave banks points, rejoin carries on; prizes 1st 20/15/15+3000XP+chest+CHAMP_NY2027, 2nd 10/8/8+1500+chest, 3rd 6/5/5+800, 4-10 4/3/3+300, scored 2/1/1+100; welcome card, home chip, sheet | `[sim]` tools/check-official.mjs (Social Lab), SQL `[pglite]`. **SQL run by Paul 12-15 (verified).** Champion art = Paul's gorilla painting (`source/art/champion/champ-ny2027.png`); it opens as a puzzle for everyone after the tournament (`ny-champ`, opens Jan 1 08:00Z) |
| NEW: shared puzzle XP by share | 500 XP x placed/12 + 100 last piece; falls back to flat 250 until SQL | `[sim]` check-social + `[pglite]`. SQL run by Paul 12-15 (verified) |
| Militant Monkeys puzzle set (war vet monkeys, 21 images; shared: IMG_7573, 7581, 7585 regen, 7595, 7600) | Codex 9:16 art, Paul-approved "mid" fit (tools/fit-warvet.py) | Done `[sim]`: 16 solo puzzles (MILITANT MONKEYS gallery section) + 5 Shared Puzzles; check-puzzles |
| Welcome ENGLISH / ESPAÑOL switch on every boot (player report) | shown to everyone | Fixed `[sim]`: first visit only; Settings still changes language |
| Older devices: hitches (Paul's iPad 10th gen, Low Power Mode = 30fps, like friends' Androids) | big moving layers and soft card shadows re-painted | Fixed `[device, iPad LPM, A/B 2 runs each]`, each behind an FX switch: chest worst frame 297→37ms (chestWarm, chestShakeLite); level start hitch moved under the card pile (swapSettle); play frames >50ms 7→1 (tileLayers); shakes move board+cage, not the whole screen (shakeLite, mockup shown to Paul); POLY open 76→43ms (holoWarm). On-device bench: Debug app + `MT_BENCH` |
- Not done: old apps (1.1.7) show Banana Giggles for a shared painting they don't know (duoView fallback); harmless, pieces still work.
- Device tests owed: Low Power Mode drag, SFX 20% ducking, Christmas backs, streak CONTINUE, results timing, Display Zoom welcome/player card.

## 1.1.9 add-on: results-screen fixes from 1.1.8 live (Paul 12-16), commit 6af7b95
| Item | Status |
|---|---|
| LEVEL N CLEAR! sign ran off the end at 3-digit levels (1.1.8 live, Paul's iPhone) | Fixed `[device]`: sign hangs under the card (Paul picked option E; never cover the face), as wide as its words, shrinks only when it must. Paul 12-16: "looks awesome" |
| Results card shrank to ~45% with the screen half empty (1.1.8 too) | Fixed `[sim]`: winGlide read the score row's offsetTop as 0 (a transform animation made #winScore its offsetParent); SHARE counted as content; sideways column measured outside the zoom; card spans the column's rows |
| check-win-sign.mjs | 12 sizes x en/es x levels 7/465/2026: sign on screen, words not cut, under the face, clear of the time, NEXT/Home on screen, card top on screen |
| Quick black flashes at level start, after a results screen (1.1.8 live, Paul) | Fixed `[device]` 12-16: on the iPhone the card spiral's fling-out (staggered delays) stopped the spiral-in animations holding the pile, so waiting cards snapped to rest and the scrim dropped out for a few frames. Pile pose + scrim now set inline before the fling, fling fills backwards. Found with 2 screen recordings + a dev frame label; tileLayers/chestWarm ruled out by Paul's switch tests; Chrome and the simulator didn't reproduce it. Paul: blink gone |
| BEST TIME SET printed on top of the WORLD RECORD line on a busy results screen (Paul 12-17, IMG_0053, level 510 with rank/tier/streak/chapter rows) | Fixed `[sim]`: rows are flex items with min-height:0, so when the column overflowed both crushed to 0px and their text overlapped; the crush also hid the overflow from winGlide's fit. Rows now `flex-shrink:0`, so the card shrinks instead. Device check owed |
| Shared puzzles in ALL PUZZLES › IN PROGRESS (Paul 12-17) | Built `[sim]`: after your own, small blue SHARED badge, placed count, red news count; pieces shown = those seen placed when last opened (no spoilers); tap opens it in SHARED. check-gallery-shared.mjs. Device check owed |
| Troop tournament lockout for the New Year's Tournament (Paul 12-17) | Built `[sim]`: no new friend tournament from 5 days before an official one starts (Dec 20 08:00Z) to its end; running ones finish, invites/adds still work. Server: `2026-12-17-official-lockout.sql` (status 'paused'; old apps show their generic error) — **DONE: Paul ran the SQL in Supabase 12-17. App: START hidden + explanation, official tournament takes the home chip from a friend one you're playing in while live. check-migrations (PGlite) + check-official + check-tourney pass |
| Merry Monkeys puzzle set (Paul 12-17) | Built `[sim]`: 17 Christmas-card puzzles (art v3, Codex-extended where needed) open for everyone Dec 25 08:00Z; while the New Year's Tournament runs every other puzzle is PAUSED (no pieces, no placing, tag in ALL PUZZLES, tray points to Merry Monkeys), so tournament puzzle points come from the same fresh set. After Jan 6 never-started ones close, started ones stay. New Year's Champion puzzle unaffected (opens Jan 1, stays). tools/check-newyear-puzzles.mjs. | Checked on Paul's iPhone 12-17 with the dev switch PRETEND IT'S ON: works |
| Tap after a drag just bounced the card, never caged it (Paul's 1.1.8 recording 12-17, another player too) | First fix 9299977 BROKE drag on the iPhone (Paul: letting go sent the card to the cage; Chrome didn't reproduce). Redone narrowly `[sim]`: drag code back as before; only a catch of a gliding card that never moves 14px and is let go within 500ms counts as a tap (lands it, plays it; drag-only peek goes face down first). check-drag: tap mid-glide (face-up/face-down) + let go = back in its spot (3 ways). Paul confirmed on his iPhone 12-17: "feels right" |

## 1.1.9 add-on: puzzle trophies + store review requests, MERGED into release-1.1.9 (c8aa2a6); Paul approved 12-15
Paul's brief 12-15. Debug build installed on Paul's iPhone 12-15 evening; Paul: "looks great, worked good".
| Item | Status |
|---|---|
| 6 puzzle trophies (1/3/10/25/50/100), worked out from puzzles finished (solo + shared, each painting once); retro on update = ONE celebration (top trophy + "and N more"); never replayed | `[sim]` tools/check-achievements.mjs (30 checks), `[device]` Paul |
| POLY presents the trophy (Paul's pick); TROPHIES row on your own player card; PUZZLES DONE uses the same count; What's New + Spanish | `[sim]` screenshots en/es at 390x844, 320x693, 932x430, 1133x744, 620x466 |
| Review asks: 3 / +15 & 90d & newer version / +30 & 90d & newer version, max 3 per 365d; separate counter from 1.1.9; only after a puzzle's show, never mid-level (waits for home) | `[sim]`; iOS AppStore.requestReview `[code]` (Debug build shows the sheet), Android Play In-App Review (review-ktx 2.0.2) compiles, sheet only on a Play-installed build |
| Local log only (progress.achLog, 50 entries); Dev Tools › TROPHIES & REVIEWS sandbox never writes the save (checked) | `[sim]` |
- Paul 12-15: Grandmaster stays at 100 (puzzle packs coming). Spanish approved: cabinet short titles NOVATO / AS / EXPERTO / MAESTRO / LEYENDA / GRAN MAESTRO; full titles + celebration use ROMPECABEZAS (NOVATO DE / AS DE / EXPERTO EN / MAESTRO DE / LEYENDA DE / GRAN MAESTRO DE ROMPECABEZAS). Fit `[sim]` at 8 sizes (390x844, 320x693, 375x667, 932x430, 614x320, 1133x744, 620x466, 890x626): nothing off screen; the longest title wraps to 3 lines on small landscape; trophy moved clear of POLY there. Merged into release-1.1.9 12-15 (Paul OK).
- Fixed 12-15 `[sim]` (Paul's sideways iPhone screenshot, level 463, couldn't reproduce): a card grabbed again while gliding home could freeze lifted when iOS refused the finger handover (setPointerCapture). Now it carries on home; plus a safety net in the drag loop (held card with no finger for 250ms goes home). check-drag covers it portrait + sideways (failed before the fix). What's New + Spanish.
- Done 12-15 `[sim]` (Paul approved): shared puzzles open on the one with the most news (duo_state 'news', no SQL), red counts on ‹ ›, NEXT: <friend> · N NEW in an empty tray or the finished box. A puzzle skipped on the way in keeps its count for the session (duo.carry). check-shared-news: logic + 9 sizes x en/es. Possible later: SQL so your own unplaced finds count as news.
- Done 12-15: realistic trophy art (Codex, Paul approved; cleaned by tools/clean-trophy.py), replacing the clip-art drafts.
- Done 12-15 (Paul): all Spanish says ROMPECABEZAS (52 lines; Latin American forms instead of vosotros in the 7 friend/shared lines). Player card kicker no longer runs under SHARE/COMPARTIR (stops short, wraps, steps the type down when a word won't fit); puzzle gallery title sized to fit. `[sim]` card at 6 sizes en+es, puzzle screen + gallery at 4 sizes es.
- **Future:** trophies on OTHER players' cards (needs SQL + profile sync of trophy ids; today they're device-only). Server analytics would need a privacy policy change.

## Release: 1.1.6 (iOS build 24 / Android vc 33), tag `v1.1.6`
| Channel | Prepared | Uploaded | Submitted | Approved | Live |
|---|---|---|---|---|---|
| iOS 1.1.6 (24) | ✓ Archives/2026-12-01, opened in Organizer (no web/dev) | ✓ Paul | ✓ 2026-12-01 | | |
| Android 1.1.6 (vc 33) | ✓ ~/Desktop/MonkeyTrubble-1.1.6-vc33.aab (same upload key as vc32) | ✓ Paul | ✓ 2026-12-01 | | |
| Website | main not pushed yet: push after approval (Paul) | | | | |
- Paul checked the debug build on his iPhone 12-01 ("everything looks great"). Store text: docs/release/1.1.6-store-text.md. Next: iOS 25, versionCode 34.
- Also in 1.1.6: Christmas MIXED really mixes (~half, seeded per level; was all Christmas), Settings HAPTICS switch.
| Item | Cause | Status |
|---|---|---|
| Watch Ad stuck on GETTING YOUR REWARD…, app restart needed (Duo, streak thaw) | `#adLoading` waited forever for the native side; a silent `present()` failure never answered. Page watchdog 15s → treated as unavailable (free reward, THIS ONE'S ON US), late answers ignored; iOS Ads.swift gives up on a present that never shows after 10s so `showing` can't stick | `[sim]` page watchdog (never-answering ad); iOS part `[code]` |
| What's New Christmas card: missing art (? icon) | path `art/seasons/christmas/1/poly-christmas.jpg` never existed → `cards/hero/poly-christmas.jpg`. check-release now fails on any literal image path that doesn't exist | `[sim]` check-release |
| Owl Eyes "UNDER HERE" left on the level-clear screen | eyes live on `body`; `finish()` now clears hints | `[sim]` |
| Duo landscape: portrait layout stretched sideways, tiny cards, cage overlapping | its ~867×669 viewport missed both landscape rules (iPad needed width ≥900; phone needs aspect ≥1.5). Device = **iPhone Duo** (Apple foldable, inner 1878×2670 px, outer 1398×2034). iPad layout now from width 760 (height still ≥600); phone-sideways layout from aspect 6/5 (was 3/2) because the outer screen sideways (~620×466) got **14px** cards | `[sim]` inner sideways 811–890×626 → 67–80px; outer sideways 560–678×466 → 57–73px (was 14); 932×430, 614×320, 1133×744 unchanged |
| Kevin (the eyes card) is often the last card, pointless to tap | a lone Kevin with an empty cage now pops off and the level ends (same as after a POLY payout); not in the tutorial | `[sim]` |
| Christmas board heads cut off (Geoffroy's tamarin crest, indri hat, olive baboon helmet) | make-card-images.sh bug: sips treats `--cropOffset 0 0` as "centre", so top-framed squares were centre-cropped; plus retuned tamarin/indri/olive square frames. tamarin, indri, olive baboon, chimpanzee changed; Paul approved 12-01 and kept the ring-tailed lemur as in 1.1.5 (frame set to centred) | `[sim]` contact sheet, Paul approved |
| Kevin dealt at the bottom of stacks (Paul 12-01) | level deals now keep at most 2 cards over Kevin (KEVIN_MAX_OVER, counting cards on cards). Deals that already met it are byte-identical; re-dealt levels (143/500 regular, 160/500 Christmas, Normal) get record key +7000 (KEVIN_CAP_DEAL), so only their world records start fresh. No SQL | `[sim]` board diff old vs new over 500 levels × 2 packs × Normal/Easy: every change flagged, keys bumped only there; check-deals max 2 over Kevin, no new problems |
| Settings › HAPTICS switch (Paul 12-01), on by default; off stops every haptic (both apps go through haptic()); row hidden in a browser; Spanish VIBRACIÓN; What's New + store text | new | `[sim]` fake bridge: on/off/saved/reload/Spanish |
| Dev tools: 1.1.6 RELEASE TESTING buttons (What's New cards, POLY notes, stuck ad 15s, Kevin last card, Owl Eyes then clear, level 221) | new | `[code]` |
| Level 221 cards very small | flat 6-wide starter shape on a tall phone. Christmas square-card boards now draw turned 90° when that gives bigger cards (the existing phone-sideways rule); drawing only, deals/records unchanged | `[sim]` 430×932: 63→75px; 390×844: 68px |
| Red colobus Christmas art: fur outside the scarf | Paul's Codex fix (newdldump/xmas colobus fixed 2.png) installed as the source, hero/thumb/square rebuilt 12-01 | done, checked by eye |
| Paul-tuned square crops (celebes, mountain gorilla, both Sumatran orangutans) | Paul 12-01: "my crops are perfect", unchanged | closed |
- What's New 1.1.6 lines (add with the version bump, + Spanish): "Watch Ad can no longer get stuck on the loading screen." · "Bigger cards on squarer landscape screens like foldables." · "Kevin no longer has to be tapped when he's the last card left." · "Christmas card fixes: missing art, cropped heads, bigger cards on some boards." · "Kevin is never buried deep under a stack."
- Pre-existing, seen 12-01 (not from these fixes, same on HEAD): check-drag "second finger on a lifted card" loses a card + crash; check-deals 24 problems (group balance on Christmas-season boards, easy 246 shuffle throw). Likely the checks assume a non-Christmas date; investigate.

## Release: 1.1.5 (iOS build 23 / Android vc 32), tag `v1.1.5` (commit 8d28d08)
| Channel | Prepared | Uploaded | Submitted | Approved | Live |
|---|---|---|---|---|---|
| Website (monkeytrubble.app) | ✓ | (n/a) | (n/a) | (n/a) | ✓ main pushed 2026-11-30 (tournaments on for web) |
| iOS 1.1.5 (23) | ✓ Archives/2026-11-30, opened in Organizer | ✓ Paul | ✓ 2026-11-30 | ✓ | ✓ 2026-12-01 (Paul) |
| Android 1.1.5 (vc 32) | ✓ ~/Desktop/MonkeyTrubble-1.1.5-vc32.aab (signed with the same upload key as vc31) | ✓ Paul | ✓ 2026-11-30 | ✓ | ✓ 2026-12-01 (Paul) |
- Contents: milestone rewards + make-up chest, Christmas Joker = Christmas Caulin plushie, Caulin/POLY avatars, tournament baseline fix (server SQL already live), ticker, no sideways drag, Display Zoom chest fit.
- Checks 11-30: 12 browser checks, 3 SQL suites, perf (no regressions). Release bundle has no web/dev. Not device-tested as a Release build.
- Store text: docs/release/1.1.5-store-text.md. Next build numbers: iOS 24, versionCode 33.

## Release: 1.1.4 "Tournament Edition" (iOS build 22 / Android vc 31), tag `v1.1.4` (commit 2db3ec0)
| Channel | Prepared | Uploaded | Submitted | Approved | Live |
|---|---|---|---|---|---|
| Server (Supabase) | ✓ | (n/a) | (n/a) | (n/a) | ✓ 2026-11-28: tournaments, push, push-cron, push-retention SQL run; push function deployed with secrets |
| Website (monkeytrubble.app) | ✓ | (n/a) | (n/a) | (n/a) | privacy policy live 11-28; **flags-on commit 2db3ec0 NOT pushed**: push main once the apps are approved (it turns tournaments on for web players) |
| iOS 1.1.4 (22) | ✓ Archives/2026-11-28 (export verified aps-environment=production) | ✓ Paul | ✓ 2026-11-28 | ✓ | ✓ by 2026-11-30 (Paul tested the store build) |
| Android 1.1.4 (vc 31) | ✓ ~/Desktop/MonkeyTrubble-1.1.4-vc31.aab (signed, Firebase in) | ✓ Paul | ✓ 2026-11-28 | ✓ | ✓ by 2026-11-30 (Paul tested the store build) |
- Verified on Paul's iPhone (Debug, sandbox APNs): real push delivered with the blip sound, tap opened FRIENDS. Not yet seen: a production-APNs push from the store build, an Android FCM push on a device.
- Checks 11-28: all 12 browser checks + 4 SQL/push suites pass; perf equals 1.1.3 on this machine (baseline is stale, re-baseline).
- Store privacy: App Store App Privacy (Device ID + App Functionality) and Play Data safety updated by Paul 11-28.
- Next build numbers: iOS 23, versionCode 32.
- After approval: push main (2db3ec0+), then watch push_log for the first production sends.
- Apple deadlines: Age rating questions (location sharing, dating: both No) by 2027-01-15; China mainland Security Assessment + AIGC declaration by 2027-01-31, or remove China mainland from availability (Paul decides).
- Dev-only fix after the build: the 1.1.4 RELEASE TESTING "TEST NOTIFICATION IN 10S" did nothing with push on (no local friend news); now falls back to the plain test. Not in build 22 (dev tools only).

## Release: 1.1.3 (iOS build 21 / Android vc 30), tag `v1.1.3`
| Channel | Prepared | Uploaded | Submitted | Approved | Live |
|---|---|---|---|---|---|
| Website (monkeytrubble.app) | ✓ | (n/a) | (n/a) | (n/a) | ✓ 2026-11-26 (sw v66) |
| iOS 1.1.3 (21) | ✓ | ✓ | ✓ | ✓ | ✓ 2026-11-27 |
| Android 1.1.3 (vc 30) | ✓ | ✓ | ✓ | ✓ | ✓ 2026-11-27 |
- Paul's device checks passed (2026-11-26). Tournaments are off; push is not included (branch push-1.1.4).
- Store text: docs/release/1.1.3-store-text.md.
- Next build numbers: iOS 22, versionCode 31.

## In progress: 1.1.4 real push (branch `push-1.1.4`)
- **Built:**
  - server SQL + Edge Function (on main, not deployed);
  - iOS APNs registration (Push enabled on the App ID through automatic signing);
  - Android FCM (off until google-services.json);
  - page registration with no local/remote doubles;
  - diagnostics.
- **Tests:** tests/sql/check-push.mjs (32), tests/push/check-sender.mjs (23), web/tools/check-push-client.mjs (13). All pass.
- **Waiting on Paul:** APNs key, Firebase project + google-services.json + service account, Supabase secrets, pg_cron/pg_net, approval to run the SQL and deploy. Steps: docs/proposals/push-notifications.md, "Go-live steps".
- **Tournaments go live with 1.1.4**, once push is working and 1.1.4 builds are in the stores.

### Also for 1.1.4 (built on main 2026-11-27, not pushed)
| Item | Status |
|---|---|
| Chapter-end "NEW AVATARS UNLOCKED!" ask (first clear of a chapter's last level that opens new avatar monkeys; once per chapter; SWITCH NOW opens the picker on the first new one; NOT NOW) + What's New line | `[sim]` tools/check-avatar-unlock.mjs at 430×932, 320×693, 932×430, 614×320 |
| Shared puzzles panel says why pieces aren't dropping (pending invite: "start once they accept"; active: Normal clears of new levels, up to 6 a day) | `[sim]` check-puzzles |
| Tournament prizes by place: 1st 10/8/8 + 1000 XP + big chest; 2nd 5/4/4 + 400 XP; 3rd 3/2/2 + 200 XP; others who scored 2/1/1 | `[sim]` check-tourney (Social Lab) |
| Tournament medals (gold/silver/bronze for top 3 with points): counted on the server at claim, shown on board/friends rows and the player card (TOURNAMENT MEDALS) | `[sim]` check-tourney; SQL `[pglite]` tests/sql/check-migrations.mjs |
| Champion monkey avatar CHAMP_TROOP (tournament gold only, enforced by set_avatar) + "Wear the champion monkey" on the win screen. **Placeholder art** (gold-tinted snub-nosed monkey) | `[sim]`; real art owed by Paul |
| Tournament rules (Paul 11-27): one live tournament at a time ('busy'); prizes/medals only when at least 2 players scored ('alone'); invite while busy says why | `[pglite]` + `[sim]` |
| Tournaments easier to find: TROOP TOURNAMENT button under leaderboard tabs (both tabs); home chip "Challenge your friends!" when you have friends and no tournament; trophies bigger with a glint; winner's chest says CHAMPION'S CHEST | `[sim]` 390×844, 844×390, 430×932, 932×430, 614×320 |

### What's in it
| Item | Status |
|---|---|
| Chapter puzzles stay open on later laps; started puzzles never relock; badge counts only placeable pieces | `[device]` + `[sim]` |
| Ice Age Battle Apes II puzzle + 6 more regular puzzles + 2 Christmas-season scenes | `[device]` (first batch), rest `[sim]` |
| Shared puzzle lifecycle: no relaunch needed, invite count syncs, late finds light the badge, chance 60% | `[sim]` (old code reproduced the bug) |
| Booster badge = free + bank | `[sim]` |
| Drag ghost (stuck big card) fix | `[sim]`: second finger, hide, blur, pagehide, rotate, puzzles open, rapid repeats |
| Streak milestone chests 14/30/60/100 (retroactive, once, union-merged) | `[sim]` |
| FRIEND NEWS setting, news straight into today's reminder, taps open the right screen, invite links, one-time "hear when they answer?" ask, DIAGNOSTICS | `[sim]`; Android tap routing verified on emulator (cold intent → waits for welcome → FRIENDS); **iPhone test owed** |
| SEND AN INVITE IN A MESSAGE (share sheet), `/f/CODE?duo=1` | `[code]`, **device test owed** |
| RATE MONKEY TRUBBLE button (voluntary only) | `[code]`, **device test owed** |
| What's New shows the installed version; check-release | `[sim]` |
| Ice Age thumbs re-framed on each face (Paul approved 11-26; sources and heroes untouched) | `[sim]`, on iPhone |
| Tournament polish: compact layout for short and sideways screens, side-by-side celebration, "waiting for friends", plurals | `[sim]` at 932×430, 614×320, 320×693, 375×667, 430×932, iPad |
| Release builds strip dev/lab, tools, SQL and concept art | `[sim]`: iOS Release bundle and Android release assets inspected |
| Public website can't enter dev mode | `[sim]` |

## Needs Paul
1. ~~Run duo_place lock SQL~~: run by Paul 2026-11-26.
2. ~~LabPaul cleanup~~: run by Paul 2026-11-26.
3. ~~Ice Age crops~~: approved and applied 11-26.
4. **Tournaments go live:** after you've played them in the lab, run `web/supabase/migrations/2026-11-26-tournaments.sql`, then I flip `TOURNEYS_LIVE`.
5. **Device tests:** see "Testing owed".
6. ~~Christmas Joker~~: Paul 11-30: the Christmas Caulin plushie is the Joker and no longer a Christmas pair (Christmas deal 2001 -> 2011).
7. **Push notifications:** create the Apple APNs key and the Firebase project (docs/proposals/push-notifications.md).
8. **Champion monkey art:** paint the Troop Champion avatar. Replace `web/cards/hero/champ-troop.jpg` (512×768) and `web/cards/thumb/champ-troop.jpg` (320×480); name/text are in CARD_DATA.CHAMP_TROOP.
9. The tournament SQL now also adds medals and replaces set_avatar (champion check). Still one file to run: `web/supabase/migrations/2026-11-26-tournaments.sql`.
10. ~~Tournament baseline SQL~~: run in production by Claude with Paul's OK on 2026-11-30, with the repair of tournament 1. Members PolymerJones, ssaammllzz and TinySurfer737 were re-based.
11. ~~14-day milestone reward~~: approved 11-30; milestones now 3/5/8/10 of each booster + 100/250/500/1000 XP + a guaranteed puzzle piece, praiseSting and a second burst. `[sim]` Make-up chest (STREAK MILESTONE BONUS) pays players who collected at the old amounts the difference once (progress.msTopped). Chest rewards fit Display Zoom 320x693 and 614x320.

## Testing owed (Paul's iPhone)
- Level-clear box on the phone: tier line + tournament pill in a real tournament (new level, replay), Spanish; Duo simulator home + clear screen sideways.
- Dev Tools › REMINDERS › DIAGNOSTICS, OPEN: DUO / OPEN: FRIEND, and TEST NEWS IN 10S, then tap the notification: does the right screen open (app closed, and app open)?
- Settings › FRIEND NEWS on with REMINDERS off: the hint text, and DIAGNOSTICS shows the "news-only" slots.
- Shared puzzles → INVITE A FRIEND → SEND AN INVITE IN A MESSAGE; open the link on another device.
- Settings › RATE MONKEY TRUBBLE opens the App Store review page.
- Social Lab: ENTER LAB, then play a whole tournament with TIME › "To tournament end" (exit with EXIT LAB; your real save is untouched).
- Drag ghost on a real device: second finger mid-drag, Notification Center pull-down mid-drag.

## Bugs and root causes
| Bug (reported) | Root cause | Status |
|---|---|---|
| Chapter puzzles / Ice Age Battle missing, badge stuck at 2 (11-25) | `chapterFor().number` restarts each 55-level lap | Fixed `[device]` |
| Can't start a new shared puzzle after finishing (11-25) | stale `duo.state` and `pz.duo` | Fixed `[sim]` |
| Few shared pieces (11-25) | stale skip, and dropped popups | Fixed `[sim]`, chance 60% |
| Power-ups show 1 not 40s (11-25) | display only | Fixed `[sim]` |
| Card stuck big over board (L135) | orphaned drag ghost (second finger) | Fixed `[sim]` |
| Shared puzzle may never finish | `duo_place` race | Fixed: SQL run by Paul 2026-11-26 |
| Christmas Joker isn't Christmas art | no art | Fixed `[sim]`: Christmas Caulin plushie |
| Tournament: puzzle history counted as tournament points (11-30) | join snapshot took pz totals of 0 before the app had ever sent them | Fixed `[sim]` (client sends totals before join/create; server SQL run 11-30) |
| 1.1.7 release (12-04) | — | SUBMITTED both stores 12-04 (Paul): Android vc34, iOS build 25. commit 938d562, tag v1.1.7. iOS 1.1.7 (25) archive opened in Organizer; Android vc34 AAB at ~/Desktop/MonkeyTrubble-1.1.7-vc34.aab; store text docs/release/1.1.7-store-text.md. Includes level-clear glide + fit (8bfbb51), hero title, sound button, mt-glow puzzle, tourney +5..+20 |
| Leaderboard score went down (12-03): a player at ~6000 dropped and wanted to uninstall | score was the rating (best 10 of last 20 + streak %), not a total | Fixed: score = grand total (XP), never goes down; rating only sets the tier. SQL `2026-12-03-total-score.sql` run by Paul 12-03, board checked live; app text (level-clear box, board hint, What's New, commas) on the web 12-03 (push 0efb685, sw v71); phones get it in 1.1.7 |
| iPhone Duo inner screen sideways (12-03, player screenshot): home cut off; level-clear NEXT LEVEL/Home cut off too | 600-799pt-tall landscape got the one-column iPad home and clear screen | Fixed `[headless]` (48a6cb2+): body.ls-short gives those two screens the phone two-column layouts; game, settings, What's New, streak, chest checked fine at 820x626. Duo simulator + Paul's phone still owed |
| Level-clear box lost the small per-level number (12-03, Paul) after the total-score change | the box only showed the total | Fixed `[headless]` 48a6cb2: tier-points line (▲ +34 / NO CHANGE, why, distance to next tier) + Troop Tournament pill (+10 / replays don't score, place); short totals (1.27M) on the clear box only, leaderboard stays full. In 1.1.7 |
| Players finished every puzzle; swiping 30+ was slow (12-03) | too few paintings, no overview | Fixed: ALL PUZZLES gallery (smart open: pieces waiting → that puzzle, incl. shared; else gallery), MT stamp on finished, no spoilers; + Monkey Patriots series (6, Codex 9:16 portraits) and 2 Christmas patriots. Web pushed 12-03 (ba5362a, sw v72); phones get it in 1.1.7 |
| Owl Eyes stuck on the board mid-level (12-04, Paul's phone) | tapping EYES while a hint showed swapped in a new hint (spent another) and orphaned the old eyes; eyes were also placed before render moved cards | Fixed `[headless]`: repeat taps re-blink the shown hint for free; eyes re-placed after each render/resize, strays swept, fade backstop. `tools/check-pz-owl.mjs` (fails on old code). sw v73, not pushed |
| Puzzle screen: ALL button off-screen, board/tray shifted right (12-04, Paul's phone) | 34 dots (one per puzzle) wider than the phone stretched the grid column | Fixed `[headless]`: column pinned to screen width; at most 13 dots around the current one, end dots shrink. sw v73, not pushed |
| Tournament: every level is a flat +10 (12-04, Paul: "don't think things are even") | points reward volume only (+10 level, +3 piece, +25 puzzle) | Built `[headless, lab server]` (Paul chose option A 12-04): each new level +5..+20 = clear points / (10 x (1+level/10)), par 10, clamped; app queues them, sends `tourney_levels` after submit_score; old apps / lost reports stay +10. NEEDS PAUL: run `supabase/migrations/2026-12-04-tourney-level-points.sql` (additive, not tested on real Postgres). App shows +10 until the server accepts once. Not pushed |

## Proposals and next projects (outside 1.1.3)
1. **Real push notifications:** built on branch push-1.1.4 (see In progress); needs Paul's keys and the go-live steps.
2. **Troop Tournaments go live:** built. Needs SQL + a flag, ideally after push.
3. **Staging Supabase project:** real two-client concurrency tests (duo_place race, tournament syncs).
4. **Long-term puzzle progression:** a new painting per lap, seasonal sets, "golden" re-builds of finished puzzles for small XP. More puzzle paintings wanted.
5. **Streak badge on the friend card** (highest milestone): needs a server field; deferred from 1.1.3.
6. **SHARE MY SCORE + tournament invitations (1.1.9, right after 1.1.8; Paul 12-15):** in-app preview on branch `share-my-score-preview` (worktree ../monkeytrubble-share-preview), Paul approved the look 12-15: players pick Green/Jungle/Gold, no glow; all links → https://www.paulfishermedia.com/games. Report `docs/proposals/share-my-score.md`; 57 PNGs in `docs/proposals/share-my-score/png/` (styles A Competitive / B Jungle Arcade / C Premium; player cards score/best/challenge/victory + tournament cards SAVE THE DATE / JOIN / IS ON / LAST CHANCE; square + portrait). Includes SHARE TOURNAMENT on the official sheet (upcoming + live), status-aware editable message, `/t/<slug>` page (slugs, not sequential ids), ~5 days. Analytics schema `docs/proposals/share-my-score-analytics.sql` `[pglite]`, not run; needs privacy policy ("no analytics" line) + store privacy answers first. Not in 1.1.8.
7. **ADD TO CALENDAR for upcoming tournaments (proposed):** static `/t/<slug>.ics` per official tournament (+ Google Calendar link on the web); no server code, no notifications. ~0.5 day, web deploy.
8. **Marketing Studio (future, dev-only):** same renderer; pick a tournament → GENERATE MARKETING PACK: upcoming, starts today, 24 h left, top five, champion, new version, Beat the Developer, monthly recap, seasonal. Preview: `zstudio-promo-*.png`.

## Tech debt
- **iCloud booster merge** takes `Math.max` per bank key, so spent boosters can come back. Deferred: it needs a design that never loses earned boosters (memory: no-inventory-loss).
- **perf-baseline.json is stale** for this machine and Chrome: 1.1.2 and 1.1.3 both read about 25–35% over it on startLevel. Re-baseline with `--update` on a quiet machine.
- **iOS 1.1 build 17 clients** ignore shared puzzles, but `duo_invite` can target them. Optional: a version guard (needs SQL).
- **Tests** extract functions from index.html by text, so renames break them.
- **check-tourney** failed once out of five runs (timing); it passed 3/3 on rerun. Make it wait on state instead of fixed sleeps.
- **The Android build** needs `JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`.
- **iPhone friend news with the daily reminder off** depends on iOS background refresh (best-effort). Push fixes it.

## Pending art
- Ice Age crop approval (above).
- Christmas Joker.
- More puzzle paintings.
- Madagascar, Savannah and Frozen rosters; seasonal POLY; Spanish lines (memory: pending-content).

## Release checklist (each store build)
- [ ] From `web/`, run `node tools/` + each of: check-deals (24-problem baseline), check-tutorial, check-scoring, check-release, check-puzzles, check-social, check-drag, check-streak, check-tourney
- [ ] `node tests/sql/check-migrations.mjs` when SQL changed
- [ ] `node tools/perf-check.mjs` (compare with the old build on the same machine if the baseline is stale)
- [ ] Display Zoom 320×693 and 614×320, iPad landscape
- [ ] RELEASE_NOTES version = MARKETING_VERSION = versionName (check-release)
- [ ] `sw.js` CACHE bumped
- [ ] Release bundle has no web/dev (iOS script phase; Android per-variant bundle)
- [x] Pending SQL run by Paul (duo_place lock, 2026-11-26); tournaments SQL waits for go-live
- [ ] PolyiPhonePro device test and Android emulator smoke test
- [ ] Paul authorizes push and store submission
