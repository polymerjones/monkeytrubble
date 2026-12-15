# SHARE MY SCORE + tournament invitations: proposal (2026-12-15)

**Status:** investigation and mockups only, for Paul's creative review. Nothing here is in 1.1.8. No app code, website, database or native code was changed, and nothing is pushed or deployed.

**Files:**
- `docs/proposals/share-my-score/`: the renderer prototype (`scorecard.js`), the mockup page and `render.sh`.
- `png/`: the 57 PNGs; `png/feed-390/` holds the 390 px and 260 px previews.
- `docs/proposals/share-my-score-analytics.sql`: the analytics schema (a file only, never run).

## 1. Goal
The growth loop: **PLAY → SCORE → SHARE → CHALLENGE FRIENDS → NEW PLAYERS → TOURNAMENT PARTICIPATION → MORE SHARING.**

The tournament lifecycle cards add **ANNOUNCE → INVITE → PARTICIPATE → COMPETE → SHARE → CELEBRATE → REPEAT**.

Players make a branded picture of a moment they're proud of, or an invitation to the next tournament, and send it anywhere their phone can share. The card carries a readable address and a QR code that opens the game.

## 2. What exists today (checked against the code on 12-15)
| Area | Finding | Where |
|---|---|---|
| Screens | Everything is a DOM overlay in one file | `web/index.html` |
| Level results | `showLevelComplete(r)`; NEW BEST stamp; tournament pill `#winTourney` | index.html:3785 |
| Official tournament | `OFFICIAL` = Dec 25 08:00Z to Jan 1 08:00Z, award `CHAMP_NY2027`; sheet `renderOfficial()`; podium/claim `claimTourney()`; Welcome Back announcement card | :5496, :5572, :5607, :5880 |
| Canvas share cards | `friendCardImage()` (1080×1350 with a QR code) and `sharePuzzle()` already draw branded PNGs and share them | :6147, :5269 |
| Native sharing | iOS: `messageHandlers.share` `{image,name,text,url,save}` → share sheet + save to Photos. Android: `Share.kt` (ACTION_SEND text/image, MediaStore save, no permission). **No native code needed for score cards** | GameWebView.swift:23, Share.kt |
| Browser fallback | `navigator.canShare({files})` → `navigator.share`, else download / clipboard | :5279, :6145, :4097 |
| QR | `web/qr.js` `qrMatrix()` (byte mode, up to 78 bytes) | web/qr.js |
| Website | monkeytrubble.app on Vercel; only rewrite `/f/:code` → `friend.html`, which has OG tags, the Safari app banner, and App Store + Play links | web/vercel.json, web/friend.html |
| Deep links | Universal Links and Android App Links cover **`/f/*` only** | .well-known/apple-app-site-association, AndroidManifest.xml:75 |
| Analytics | **None.** The privacy policy says outright "It has no accounts and no analytics." | web/privacy.html:34 |
| Brand | `art/home/logo.png` (640×187), Lilita One, `--accent-glow #32ff6d`, `--amber #ffcf57`, card heroes, chapter backdrops, Paul's New Year's champion painting | |
| Tournament ids | `tournaments.id` is a **sequential bigint** | migrations/2026-11-26-tournaments.sql |
| Names | Display names are 2–16 characters (`cleanName`) | :4999 |

The other session's investigation was accurate. Two corrections:
- iOS can't yet tell us whether a share actually completed: `completionWithItemsHandler` isn't wired.
- Sequential tournament ids rule out `/t/<id>` as a public URL for friend tournaments (see §6).

## 3. The cards
One renderer, `scoreCard({style, type, shape, data, assets})`, plain canvas 2D with no libraries. Every card comes in **portrait 1080×1920** (Stories, full screen) and **square 1080×1080** (Messages, feeds).

**Player cards** (need a name and a score; rank only when real):

| Type | When it's offered | Shows |
|---|---|---|
| `score` | Any level result | name, score, the level, THINK YOU CAN BEAT ME? |
| `best` | NEW BEST | name, score, "WAS 117,900" (the previous best) |
| `challenge` | Tournament live and the player has scored | name, score, **CURRENT RANK #n** (from `tourney_state`), "3 DAYS LEFT TO BEAT ME!" computed from `ends_at` |
| `victory` | After `tourney_claim` | name, final score, CHAMPION / 2ND / 3RD / FINISHED #n, COME TAKE MY CROWN! |

**Tournament cards** (Paul's addition; **no name, score or rank needed**; anyone can share them):

| Type | When | Shows |
|---|---|---|
| `savedate` | Before the start | SAVE THE DATE!, dates, STARTS IN 9 DAYS, WIN THE CHAMPION MONKEY! |
| `join` | Any time before the end | JOIN THE TOURNAMENT!, dates, FREE · PRIZES FOR THE TOP 10, COME PLAY WITH ME! |
| `live` | While it runs | THE TOURNAMENT IS ON!, 3 DAYS LEFT, PLAY NOW · JOIN FREE, CAN YOU TAKE THE CROWN? |
| `lastchance` | Under 48 h left | LAST CHANCE!, 24 HOURS REMAINING, CAN YOU TAKE THE CROWN? |

**Rules the renderer enforces:**
- Every countdown is computed from `starts_at` / `ends_at` at draw time (`span()`); nothing is typed in.
- "CURRENT RANK" appears only while live, "FINAL" only after the claim.
- A line is left out when its data is missing.
- **Dates are shown in the viewer's own time zone**, ending on the last day played. Los Angeles sees DEC 25 – DEC 31 (matching the in-game "Dec 25 to New Year's Eve"); London sees DEC 25 – JAN 1, because the end is 08:00 on Jan 1 there. *Decision for Paul, see §10.*
- Names and scores shrink to fit their own area, so they never push into the next line. Stress test: the widest 16-character name, a 9-digit score, rank #1,234.
- Nothing private is drawn: only the display name. No player id, secret, or other players' names.
- The printed address is always **monkeytrubble.app**, big enough to type. The QR code carries the exact link.

## 4. The three creative directions (mockups)
All 57 PNGs are in `docs/proposals/share-my-score/png/`, named `<style>-<type>-<shape>.png`:
- each style × 8 types × 2 shapes;
- a stress test per style, in both shapes;
- `zstudio-promo`: a Marketing Studio preview.

All the example tournament cards use the real New Year's art, Paul's crowned gorilla painting, shown as the prize.

- **A · Competitive:** near-black with toxic green slashes, a giant glowing score or headline, an amber banner and rank pill. Built for challenges.
- **B · Jungle Arcade:** the sunlit chapter-2 jungle (real game art, `art/chapters/2/far.jpg`), a fan of real cards (mandrill, golden lion tamarin) around the player's avatar or the champion, a speech bubble, a bubbly banana-gold score.
- **C · Premium Achievement:** a gold-foil frame on deep green, an arched portrait, a rank medallion, an engraved gold score. A collectible trophy card.

**Checks done (all by me; every PNG was looked at):**
- No overlaps or clipping in any style, type or shape, including the stress test. Fixed along the way:
  - B's logo melted into the jungle (it now has a dark halo);
  - C showed the rank twice;
  - long addresses were unreadable in portrait;
  - C square was crowded once its QR grew.
- Readable at feed size: every card was shrunk to **390 px** wide (Instagram/Facebook) and **260 px** (iMessage bubble). The score or headline and the address stay readable even at 260 px. Sheets: `png/feed-390/_sheet-*.jpg`.
- **QR codes:** all 57 decode to the intended link, both full size and shrunk to 390 px wide (Chrome's `BarcodeDetector`). Style C's square QR failed at 390 px at first and was enlarged until it passed.
  - Tournament cards → `https://monkeytrubble.app/t/ny2027`. **This is the proposed route; it isn't deployed and gives a 404 today.**
  - Score and best cards → `https://monkeytrubble.app/?from=share&c=score|best`, which works today (the parameter is ignored until analytics exists).

## 5. Player experience and button locations
**SHARE MY SCORE** or **SHARE TOURNAMENT** opens a preview sheet built on the existing lightbox. It offers:
- the card;
- a **STORY | SQUARE** toggle (Paul 12-15): STORY = 1080×1920 for Instagram/TikTok/Snapchat stories and status; SQUARE = 1080×1080 for messages and feeds. Square is the default the first time; after that the player's last choice is remembered. The preview redraws straight away when they switch;
- an **editable message**, prefilled per card and status (English and Spanish);
- **SHARE · SAVE IMAGE · COPY LINK · CLOSE**.

**Mockup of the share screen:** `share-my-score/sheet.html` (`?type=&shape=story|square&lang=es&stress`). Checked in headless Chrome with emulated notch and home-bar insets, 4 variants each (English square and story, Spanish story, stress):

| Screen | Size (points) |
|---|---|
| iPhone 14 Display Zoom | 320×693 |
| iPhone 14 | 390×844 |
| Pro Max | 430×932 |
| iPhone sideways | 844×390 |
| Display Zoom sideways | 614×320 |
| Duo outer (folded), upright and sideways | 466×678 / 678×466 |
| Duo inner (unfolded), upright and sideways | 626×890 / 890×626 |
| iPad | 820×1180 |

- An automatic check confirms nothing goes off-screen or under the notch, no label is cut off, every tap target is at least 32 points, and the card preview is at least 140 points wide.
- I looked at every screenshot. Fixed along the way: long Spanish labels (GUARDAR IMAGEN, COPIAR ENLACE) wrap to two lines instead of being cut; titles wrap on sideways screens; the message box shows whole lines only.
- Sideways screens put the card on the left and the controls on the right.
- Screenshots: `png/sheet/<screen>--<variant>.png`.

Nothing opens by itself, and nothing interrupts play. The card is drawn only when the button is tapped, and its canvas is released when the sheet closes, so it costs nothing in play.

| Place | Button | Card |
|---|---|---|
| Level results, under the score (next to NEXT LEVEL) | SHARE MY SCORE | `best` on a NEW BEST, else `score`; `challenge` when the level also scored tournament points |
| Official tournament sheet, **upcoming** | SHARE TOURNAMENT (+ ADD TO CALENDAR, §8) | `savedate` / `join` |
| Official tournament sheet, **live** | SHARE TOURNAMENT, and SHARE MY SCORE once the player has scored | `live` / `lastchance`; `challenge` |
| Podium / claim screen | SHARE MY RESULT | `victory` |
| Welcome Back tournament page | small SHARE icon | `savedate` / `join` / `live` |
| Leaderboard (own row) and player card | SHARE | `score` / `challenge` |

**The message follows the tournament's real status and dates**, computed like the card:
- Upcoming: "I'm inviting you to the Monkey Trubble New Year's Tournament! It runs December 25 through December 31. Come play with us for free! monkeytrubble.app/t/ny2027"
- Live: "The Monkey Trubble New Year's Tournament is on! 3 days left. Come play for free: …"
- Last chance: "LAST CHANCE! 24 hours left in the Monkey Trubble New Year's Tournament. Can you take the crown? …"
- Challenge: "I just scored 128,450 points in the Monkey Trubble New Year's Tournament! Think you can beat me? Play free at monkeytrubble.app/t/ny2027"
- Ended: "I finished #3 in the Monkey Trubble New Year's Tournament! Play free at monkeytrubble.app"

## 6. Links and the tournament page
**`/t/<slug>`** serves a new `challenge.html`, cloned from `friend.html`, which already has the OG tags, the Safari app banner, and the App Store and Play buttons. It offers:
- **PLAY NOW IN YOUR BROWSER** (`/?t=<slug>&from=share`): desktop and Android web players start immediately;
- **App Store** and **Google Play** buttons;
- the tournament's name, art, status, dates and live time left, read from a new read-only public RPC `tourney_public(slug)` that returns only title, award, starts_at, ends_at, status and a top-5 of display names and points. **Never ids.**
- **After the end:** the final podium plus "the next tournament" (or "play now") as the fallback.

**Slugs, not ids.** Tournament ids are sequential, so `/t/123` would let anyone page through every friend tournament.
- Official tournaments get a short slug column (`ny2027`).
- Friend (Troop) tournaments get a random share code, like friend codes, or stay unshareable at first.

**In the app:**
- Add `/t/*` to the apple-app-site-association file and the Android intent filter, so the link opens the game straight onto the tournament sheet. This needs a new app version (native).
- `index.html` reads `?t=`.
- Until the app is updated, `/t/` links still work through the web page.

## 7. Rendering approach (for the 1.1.9 build)
- Move `scorecard.js` into `index.html` next to `friendCardImage` (same patterns: `load()`, `qrMatrix`, the share bridge).
- Pick **one** style, or one style for player cards and one for tournament cards, so the code stays small.
- Lilita One is already loaded in the game. The art comes from the card hero images (`cardImage()`) and the award's hero image.
- Output goes through the existing bridge (iOS/Android) or `navigator.share` with files, falling back to download.

## 8. ADD TO CALENDAR (proposed enhancement only)
The simplest robust version needs no server code and no notifications. It's a static **`.ics` file per official tournament** on the website (`/t/ny2027.ics`): one VEVENT with UTC start/end, the title, and the `/t/` link.
- iOS: opening an `.ics` link offers "Add to Calendar" directly. It must open outside the WebView, using the same external-link path the game already uses for store links; to verify.
- Android: same file; most calendar apps import it. An `Intent.ACTION_INSERT` calendar intent is the native alternative.
- Web: also offer a "Google Calendar" link (`calendar.google.com/calendar/render?action=TEMPLATE&...`).
- Effort: about 0.5 day. It's a web deploy, so it needs Paul's OK.

## 9. Analytics (approved in principle; not deployed)
The schema is in `docs/proposals/share-my-score-analytics.sql` (a file only, never run). Summary:
- **Events:**
  - card_generated, preview_opened, share_tapped, share_completed (iOS only), image_saved, link_copied, calendar_added;
  - on the website: link_visit, play_web, store_click;
  - in the game: first_open_from_share, tournament_join_from_share, return_from_share.
- **What's stored:** event, card type, shape, tournament slug, platform, app version, day (UTC date, not a timestamp), an **anonymous install id**, and a client event uuid. **No player id, name, IP, device id or advertising id.**
- **Retention:** raw events for 90 days, then a nightly job rolls them into `share_daily` (counts per day/event/card/platform/tournament) and deletes the raw rows. The aggregates are kept.
- **Rate limits:** inside the insert RPC, at most 60 events per install per hour and 500 per day; plus a per-IP-hash cap. The hash is sha256 of IP plus a daily salt, kept only in an in-memory counter table that is cleared daily and never stored with events.
- **Validation:**
  - event, card type, shape and platform are enums;
  - the tournament slug must exist;
  - strings are length-clamped;
  - the day is set by the server;
  - the RPC is insert-only (`security definer`), and anon has **no select** on either table. Paul reads them in the Supabase dashboard.
- **No duplicates:** a unique `(install, event_uuid)`; a retry with the same uuid is ignored.
- **New vs returning players:**
  - The install id is a random UUID made on first launch and stored apart from `progress.player`; it never touches the player id.
  - On the first launch only, if the game was opened from a share link (`?from=share`), it sends `first_open_from_share` once and remembers `firstFromShare`.
  - Later tournament joins send `tournament_join_from_share` once per tournament.
  - Returning players are counted as distinct days per install after the first.
- **Attribution across web and apps:**
  - Web: `?from=share&c=<card>&t=<slug>` survives the link.
  - Apps opened through Universal Links / App Links receive the same URL.
  - **App Store / Play installs lose the parameter.** A new app player who came from a share can only be estimated: store-button clicks on the page vs new installs that day. Play's install referrer could carry it on Android later (native work). Apple offers nothing equivalent without third-party SDKs.
- **Share completion:**
  - iOS's `UIActivityViewController.completionWithItemsHandler` reports completed and the target app, but needs a small native change.
  - Android ACTION_SEND and the web's `navigator.share` can't confirm a share. We count `share_tapped` only.
- **Disclosures, required before analytics ships:**
  - Rewrite the privacy policy's "no analytics" line.
  - App Store privacy label: *Usage Data → Product Interaction*, **not linked to identity, not used for tracking**. No ATT prompt is needed, since nothing is used for tracking.
  - Google Play Data safety: *App activity → App interactions*, collected, not shared, not linked.
- **Never sent:** secrets, player ids, names, contacts, or the message text.

## 10. Decisions for Paul
1. **Creative:** pick A, B or C, or a mix (e.g. A for challenges, C for victory and invitations). Nothing is final until you approve.
2. **Dates:** show computed local dates (DEC 25 – DEC 31 in the US, matching "to New Year's Eve") or always print "DEC 25 – JAN 1"?
3. **Champion art on invites:** the crowned gorilla appears as the prize (as on the Welcome Back card). OK to use it this way on shareable cards?
4. **Analytics:** go ahead with the table, the privacy-policy change and the store privacy answers in 1.1.9, or ship sharing first without analytics?
5. **Friend (Troop) tournaments:** shareable with random codes, or official tournaments only at first?
6. **Release slot:** 1.1.9 after 1.1.8 is approved. The web game and `/t/` page could go first, but a website push also ships everything in main (memory: web pushes wait for store approval).

## 11. Effort and release fit
| Piece | Estimate |
|---|---|
| Renderer (one chosen style, 8 card types, 2 shapes) + preview sheet + messages EN/ES | ~2 days |
| Buttons in results, tournament sheet, podium, welcome card, leaderboard, player card | ~0.5 day |
| `/t/` page + `tourney_public` RPC + slugs + AASA/intent filter + `?t=` handling | ~1 day |
| Analytics (table, RPC, client events, privacy text) | ~0.5–1 day |
| ADD TO CALENDAR (.ics) | ~0.5 day |
| Device tests (iPhone, iPad, Android emulator, desktop browsers, Display Zoom) | ~0.5 day |
| **Total** | **~5 days, medium risk** |

It doesn't touch tournament scoring or saves: it reads tournament data and draws pictures.

**Not for 1.1.8** (P0, submit ~Dec 20). **Target 1.1.9.** Nobody can promise an App Store date, so the New Year's Tournament may end before 1.1.9 is live. The renderer and invitations are reusable for every tournament after it.

## 12. Future: Monkey Trubble Marketing Studio (backlog only)
A dev-only panel using the same renderer: pick a tournament → **GENERATE MARKETING PACK** → several ready-to-post PNGs. Templates:
- upcoming announcement
- starts today
- 24 hours left
- current top five
- champion
- new version
- Beat the Developer
- monthly recap
- seasonal promos

`zstudio-promo-*.png` is an early preview.
