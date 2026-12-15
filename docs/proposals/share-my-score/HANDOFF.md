# SHARE MY SCORE: handoff (2026-12-15)

> **Taken over by the Monkey Trubble session the same day.** The report is `docs/proposals/share-my-score.md`, the analytics schema is
> `docs/proposals/share-my-score-analytics.sql`. Since this note: tournament cards (savedate/join/live/lastchance, Paul's addition), every
> type in both shapes, the stress test uses the real 16-character name limit, the address is always `monkeytrubble.app` (the QR has the link),
> B's logo halo, C's duplicate rank and crowded square fixed, bigger QR codes, blank-render retry in render.sh. All 57 PNGs looked at;
> all 57 QR codes decode to the right link at full size and at 390 px. The notes below are the other session's, kept for history.


This work was started by mistake in an idiot boi session (a prompt meant for the Monkey Trubble session) and has now stopped.
Nothing is committed or pushed. `web/`, the apps, 1.1.8 and the database are untouched. The Monkey Trubble session owns everything here.

## What's here (all untracked)
- `scorecard.js`: a prototype of the reusable canvas renderer, `scoreCard({style, type, shape, data, assets})`.
  - Styles: A Competitive, B Jungle arcade, C Premium achievement.
  - Card types: score / best / challenge / victory / promo (the developer card for an upcoming tournament).
  - Shapes: portrait 1080×1920 and square 1080×1080.
  - Uses the real logo, the Lilita One font, the brand colours, the card heroes (POLY, the champ-ny2027 champion, mandrill, tamarin), the chapter 2 jungle backdrop and `web/qr.js`.
  - `timeLeftLine()` gives "3 DAYS LEFT TO BEAT ME!" and similar lines, worked out from ends_at.
- `mockup.html`: draws one card at a time with representative data. URL params: `?style=A|B|C&type=…&shape=…&stress`.
- `render.sh [outdir]`: serves the repo root on port 8799 and saves 7 cards per style as PNGs with headless Chrome (21 PNGs).
- `png/`: the latest render, copied from the scratch folder.

## Which picture comes from which code
- **Looked at:** only the first render (stacked layout), via contact sheets.
  - A was close, but in the square card the kicker bar cut into the logo.
  - B and C overlapped at the bottom: the score, challenge line, rank pill and footer ran into each other.
- **Not looked at:** the PNGs in `png/`. They came from a second version with fixed zones per shape (a P/S layout table) and are **unverified**. Look at every card before showing Paul.

## Visual checks still owed
- **No overlaps** in any style, type or shape, especially B square, C portrait (medallion vs name) and the promo cards.
- **Stress case** (`&stress`: a 28-character name, a 9-digit score, rank #1,234): everything has to shrink and still fit.
- **Readable at real feed sizes:** downscale to an iMessage bubble (~260 px wide), the Facebook/Instagram feed (~390 px) and Stories. Paul wants the score to be the dominant element and the URL readable, not only the QR code.
- **QR codes scan.** The mockups encode `https://monkeytrubble.app/t/ny2027`, which is a placeholder: the real link would use the tournament id.
- **B's backdrop:** `art/chapters/2/far.jpg` is a guess; confirm it's the right art.

## Not started
- `docs/proposals/share-my-score.md`, the report with the 10 answers from the brief. The investigation findings are in this conversation's plan, `~/.claude/plans/majestic-sprouting-eclipse-of-c5726179-57be-4d7c-b3bd-d974af39001d.md` (screens, data, existing share bridge, links, no analytics, branding, release fit = 1.1.9).
- The analytics schema SQL, as a file only, with notes on retention, rate limits, validation and new vs repeat players.
- The future-expansion list, including Paul's developer promo cards.
- A BACKLOG row. Opening the PNG folder in Finder for Paul.
