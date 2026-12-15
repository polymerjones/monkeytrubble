// SHARE MY SCORE (proposal, 2026-12-15): the reusable scorecard renderer, prototype. Plain canvas 2D, no libraries: the same
// code moves into web/index.html for 1.1.9 (next to friendCardImage), drawn only when the player taps SHARE MY SCORE.
//   scoreCard({style, type, shape, data, assets}) → canvas
//   style: 'A' competitive · 'B' jungle arcade · 'C' premium achievement
//   type:  'score' · 'best' · 'challenge' · 'victory'   (player cards: need a name and a score)
//          'savedate' · 'join' · 'live' · 'lastchance'   (tournament cards, Paul 12-15: no name, score or rank needed)
//          'promo'                                       (Marketing Studio preview: developer card for an upcoming tournament)
//   shape: 'portrait' 1080×1920 (Stories) · 'square' 1080×1080 (Messages / feeds)
//   data:  {name, score, mode, tourney, rank, rankFinal, startsAt, endsAt, now, tz, url, shortUrl, prevBest}
// Only real data is drawn: no rank line without a rank; "CURRENT RANK" while live, "FINAL" only once finished.
// Names come from players: drawn as text only, shrunk to fit (never cut mid-word), never their ids or secrets.

const FONT = "'Lilita One', system-ui, sans-serif";

function timeLeftLine(endsAt, now) {
  const ms = endsAt - now; if (!(ms > 0)) return null;
  const h = Math.floor(ms / 36e5), d = Math.floor(h / 24);
  if (d >= 2) return `${d} DAYS LEFT TO BEAT ME!`;
  if (d === 1) return `1 DAY LEFT TO BEAT ME!`;
  if (h >= 1) return `${h} HOUR${h > 1 ? 'S' : ''} LEFT TO BEAT ME!`;
  return `LAST CHANCE TO BEAT ME!`;
}
const fmt = n => Number(n).toLocaleString('en-US');
// "9 DAYS" / "1 DAY" / "24 HOURS" / "40 MINUTES": whole units, rounded down, from real times only.
function span(ms) {
  const m = Math.floor(ms / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d >= 2 ? `${d} DAYS` : h >= 2 ? `${h} HOURS` : h === 1 ? '1 HOUR' : `${Math.max(1, m)} MINUTES`;
}
// The dates in the viewer's own time zone; the end is shown as the last day played (ends at midnight → the day before).
function dateRange(startsAt, endsAt, tz) {
  const f = t => new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', timeZone: tz}).format(t).toUpperCase();
  return `${f(startsAt)} – ${f(endsAt - 1)}`;
}
const EVENT = new Set(['savedate', 'join', 'live', 'lastchance']);

// --- helpers -------------------------------------------------------------------------------------------------------------
function fit(x, text, maxW, size, min = 24) {           // the biggest size ≤ size that fits maxW
  let s = size; x.font = `${s}px ${FONT}`;
  while (s > min && x.measureText(text).width > maxW) { s -= 2; x.font = `${s}px ${FONT}`; }
  return s;
}
function txt(x, text, cx, y, {size, maxW = 960, fill = '#fff', stroke, strokeW = 0, shadow, glow, align = 'center', grad, min} = {}) {
  const s = fit(x, text, maxW, size, min); x.textAlign = align; x.textBaseline = 'alphabetic';
  x.save();
  if (glow) { x.shadowColor = glow; x.shadowBlur = s * 0.35; }
  if (shadow) { x.shadowColor = shadow; x.shadowBlur = 0; x.shadowOffsetY = Math.max(4, s * 0.06); }
  if (stroke) { x.lineJoin = 'round'; x.lineWidth = strokeW || s * 0.14; x.strokeStyle = stroke; x.strokeText(text, cx, y); }
  x.restore(); x.save();
  if (glow) { x.shadowColor = glow; x.shadowBlur = s * 0.25; }
  if (grad) { const g = x.createLinearGradient(0, y - s * 0.85, 0, y); grad.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; } else x.fillStyle = fill;
  x.textAlign = align; x.fillText(text, cx, y);
  x.restore();
  return s;
}
function cover(x, img, bx, by, bw, bh, r = 0, focusY = 0.35) {
  x.save(); if (r) { x.beginPath(); x.roundRect(bx, by, bw, bh, r); x.clip(); }
  const sc = Math.max(bw / img.naturalWidth, bh / img.naturalHeight), w = img.naturalWidth * sc, h = img.naturalHeight * sc;
  x.drawImage(img, bx + (bw - w) / 2, by + (bh - h) * focusY, w, h); x.restore();
}
function qr(x, text, qx, qy, size, {dark = '#06160b', light = '#fff', r = 20} = {}) {
  const m = window.qrMatrix(text); if (!m) return;
  const cell = size / (m.length + 6);
  x.fillStyle = light; x.beginPath(); x.roundRect(qx, qy, size, size, r); x.fill(); x.fillStyle = dark;
  m.forEach((row, rr) => row.forEach((d, k) => { if (d) x.fillRect(qx + (k + 3) * cell, qy + (rr + 3) * cell, Math.ceil(cell), Math.ceil(cell)); }));
}
function pill(x, cx, cy, w, h, fill, stroke, lw = 6) {
  x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); x.fillStyle = fill; x.fill();
  if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); }
}
function logo(x, img, cx, y, w) { const h = w * img.naturalHeight / img.naturalWidth; x.drawImage(img, cx - w / 2, y, w, h); return h; }

// What each card type says (headline, the line under the score, the challenge).
function words(type, d) {
  const live = d.endsAt && d.now < d.endsAt;
  switch (type) {
    case 'best': return {kicker: 'NEW PERSONAL BEST', sub: d.prevBest ? `WAS ${fmt(d.prevBest)}` : null, unit: 'POINTS', challenge: 'THINK YOU CAN BEAT ME?'};
    case 'challenge': return {kicker: d.tourney, sub: d.rank ? `${live ? 'CURRENT RANK' : 'FINAL RANK'} #${fmt(d.rank)}` : null, badge: d.rank ? `#${fmt(d.rank)}` : null,
                              unit: 'POINTS', challenge: live ? timeLeftLine(d.endsAt, d.now) : 'THINK YOU CAN BEAT ME?'};
    case 'victory': { const p = d.rankFinal; return {kicker: d.tourney, unit: 'FINAL SCORE', challenge: p === 1 ? 'COME TAKE MY CROWN!' : 'BEAT THAT NEXT TIME!',
                              sub: p ? ({1: 'CHAMPION', 2: '2ND PLACE', 3: '3RD PLACE'}[p] || `FINISHED #${fmt(p)}`) : null, badge: p ? `#${fmt(p)}` : null}; }
    case 'promo': return {kicker: 'OFFICIAL TOURNAMENT', challenge: 'JOIN FREE · PRIZES FOR THE TOP 10'};
    // Tournament cards: big = the two-line headline, l1/l2 = the facts under it. Every time line comes from startsAt/endsAt.
    case 'savedate': return {kicker: d.tourney, big: ['SAVE THE', 'DATE!'], l1: dateRange(d.startsAt, d.endsAt, d.tz),
                             l2: d.now < d.startsAt ? `STARTS IN ${span(d.startsAt - d.now)}` : null, challenge: 'WIN THE CHAMPION MONKEY!'};
    case 'join': return {kicker: d.tourney, big: ['JOIN THE', 'TOURNAMENT!'], l1: dateRange(d.startsAt, d.endsAt, d.tz), l2: 'FREE · PRIZES FOR THE TOP 10',
                         challenge: 'COME PLAY WITH ME!'};
    case 'live': return {kicker: d.tourney, big: ['THE TOURNAMENT', 'IS ON!'], l1: `${span(d.endsAt - d.now)} LEFT`, l2: 'PLAY NOW · JOIN FREE',
                         challenge: 'CAN YOU TAKE THE CROWN?'};
    case 'lastchance': return {kicker: d.tourney, big: ['LAST', 'CHANCE!'], l1: `${span(d.endsAt - d.now)} REMAINING`, l2: 'PLAY NOW · JOIN FREE',
                               challenge: 'CAN YOU TAKE THE CROWN?'};
    default: return {kicker: d.mode || 'MY SCORE', sub: null, unit: 'POINTS', challenge: 'THINK YOU CAN BEAT ME?'};
  }
}

// Fixed zones per shape (baselines), so a long name or a 9-digit score shrinks in its zone and never pushes into the next.
const P = {logoY: 64, logoW: 600, kickerY: 330, heroY: 392, heroH: 430, nameY: 930, scoreY: 1250, scoreS: 270, unitY: 1330, tagY: 1440,
           chalY: 1585, chalS: 90, footH: 300};
const S = {logoY: 34, logoW: 420, kickerY: 228, heroY: 268, heroH: 230, nameY: 355, tagY: 435, scoreY: 735, scoreS: 205, unitY: 792,
           chalY: 872, chalS: 62, footH: 180};
function card(x, img, bx, by, bw, bh, r, stroke, lw) { cover(x, img, bx, by, bw, bh, r); if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.beginPath(); x.roundRect(bx, by, bw, bh, r); x.stroke(); } }

// The PROMO body (developer card for an upcoming tournament): the award avatar, the name, dates, the prize line.
function promo(x, W, d, a, L, sq, accent, drawArt = true) {
  if (!sq) {
    const aw = L.heroH / 1.4; if (drawArt) card(x, a.award, W / 2 - aw / 2, L.heroY, aw, L.heroH, 28, accent, 10);
    txt(x, d.tourney.toUpperCase(), W / 2, 1010, {size: 104, maxW: W - 140, fill: '#fff', stroke: '#000', strokeW: 14});
    txt(x, d.dates, W / 2, 1130, {size: 78, maxW: W - 160, fill: accent});
    txt(x, 'WIN THE CHAMPION AVATAR', W / 2, 1250, {size: 62, maxW: W - 160, fill: '#fff', stroke: '#000', strokeW: 10});
    txt(x, '+ XP, CHESTS & MEDALS', W / 2, 1340, {size: 54, maxW: W - 160, fill: 'rgba(255,255,255,.8)'});
  } else {
    const aw = L.heroH / 1.4 * 1.25, ah = L.heroH * 1.25; if (drawArt) card(x, a.award, 80, L.heroY, aw, ah, 20, accent, 7);
    const tx = drawArt ? 80 + aw + 44 : W / 2, al = drawArt ? 'left' : 'center', mw = drawArt ? W - tx - 70 : W - 140;
    txt(x, d.tourney.toUpperCase(), tx, L.heroY + 90, {size: 70, maxW: mw, align: al, fill: '#fff', stroke: '#000', strokeW: 10});
    txt(x, d.dates, tx, L.heroY + 170, {size: 56, maxW: mw, align: al, fill: accent});
    txt(x, 'WIN THE CHAMPION AVATAR', tx, L.heroY + 240, {size: 44, maxW: mw, align: al, fill: '#fff'});
  }
}

// --- A · COMPETITIVE: black + toxic green, slashes, a giant glowing score, an amber rank badge ------------------------------
function styleA(x, W, H, type, d, a, sq) {
  const w = words(type, d), L = sq ? S : P;
  x.fillStyle = '#020905'; x.fillRect(0, 0, W, H);
  cover(x, a.bg, 0, 0, W, H, 0, 0.5); x.fillStyle = 'rgba(2,9,5,.72)'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, H * 0.6, 40, W / 2, H * 0.6, H * 0.7); g.addColorStop(0, 'rgba(50,255,109,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = .14; x.fillStyle = '#32ff6d';
  for (let i = 0; i < 8; i++) { x.beginPath(); const ox = -500 + i * 260; x.moveTo(ox, H); x.lineTo(ox + 90, H); x.lineTo(ox + 90 + H * .55, 0); x.lineTo(ox + H * .55, 0); x.fill(); }
  x.restore();
  logo(x, a.logo, W / 2, L.logoY, L.logoW);
  const ky = L.kickerY; x.fillStyle = '#ffcf57'; x.beginPath(); x.moveTo(100, ky - 66); x.lineTo(W - 70, ky - 66); x.lineTo(W - 100, ky + 18); x.lineTo(70, ky + 18); x.fill();
  txt(x, w.kicker.toUpperCase(), W / 2, ky, {size: sq ? 60 : 68, maxW: W - 240, fill: '#06160b'});
  if (type === 'promo') { promo(x, W, d, a, L, sq, '#32ff6d'); }
  else if (EVENT.has(type)) {
    const big = (t, y, size) => txt(x, t, W / 2, y, {size, maxW: W - 100, stroke: '#06160b', strokeW: 20, glow: '#32ff6d', grad: [[0, '#ffffff'], [1, '#8dffb0']]});
    if (!sq) {
      const aw = L.heroH / 1.4; card(x, a.award, W / 2 - aw / 2, L.heroY, aw, L.heroH, 26, '#32ff6d', 9);
      big(w.big[0], 1010, 165); big(w.big[1], 1175, 165);
      pill(x, W / 2, 1290, Math.min(W - 160, 160 + w.l1.length * 38), 112, '#06160b', '#ffcf57', 8); txt(x, w.l1, W / 2, 1316, {size: 70, maxW: W - 280, fill: '#ffcf57'});
      if (w.l2) txt(x, w.l2, W / 2, 1440, {size: 60, maxW: W - 160, fill: '#fff', stroke: '#000', strokeW: 10});
    } else {
      const aw = L.heroH / 1.4 * 1.05, ah = L.heroH * 1.05; card(x, a.award, 80, L.heroY, aw, ah, 18, '#32ff6d', 6);
      txt(x, w.l1, 80 + aw + 40, 370, {size: 66, maxW: W - aw - 200, align: 'left', fill: '#ffcf57'});
      if (w.l2) txt(x, w.l2, 80 + aw + 40, 450, {size: 46, maxW: W - aw - 200, align: 'left', fill: '#fff'});
      big(w.big[0], 650, 112); big(w.big[1], 770, 112);
    }
  }
  else if (!sq) {
    const aw = L.heroH / 1.4; card(x, a.avatar, W / 2 - aw / 2, L.heroY, aw, L.heroH, 26, '#32ff6d', 9);
    txt(x, d.name.toUpperCase(), W / 2, L.nameY + 60, {size: 96, maxW: W - 160, stroke: '#000', strokeW: 14});
  } else {
    const aw = L.heroH / 1.4 * 1.05, ah = L.heroH * 1.05; card(x, a.avatar, 80, L.heroY, aw, ah, 18, '#32ff6d', 6);
    txt(x, d.name.toUpperCase(), 80 + aw + 40, L.nameY, {size: 80, maxW: W - aw - 200, align: 'left', stroke: '#000', strokeW: 12});
    if (w.sub) txt(x, w.sub, 80 + aw + 40, L.tagY, {size: 56, maxW: W - aw - 200, align: 'left', fill: '#ffcf57'});
  }
  if (type !== 'promo' && !EVENT.has(type)) {
    txt(x, fmt(d.score), W / 2, L.scoreY, {size: L.scoreS, maxW: W - 90, stroke: '#06160b', strokeW: 22, glow: '#32ff6d', grad: [[0, '#ffffff'], [1, '#8dffb0']]});
    txt(x, w.unit, W / 2, L.unitY, {size: sq ? 46 : 62, fill: '#57ff86'});
    if (!sq && w.sub) { pill(x, W / 2, L.tagY - 26, Math.min(W - 160, 160 + w.sub.length * 36), 116, '#06160b', '#ffcf57', 8); txt(x, w.sub, W / 2, L.tagY + 12, {size: 70, maxW: W - 280, fill: '#ffcf57'}); }
  }
  txt(x, w.challenge, W / 2, L.chalY, {size: L.chalS, maxW: W - 110, fill: '#fff', stroke: '#000', strokeW: 14, glow: 'rgba(255,207,87,.6)'});
  footer(x, W, H, d, sq, L, {accent: '#32ff6d', text: '#e9f5ea', bar: 'rgba(6,22,11,.94)'});
}

// --- B · JUNGLE ARCADE: sunlit jungle, a fan of real cards, a bubbly banana-yellow score, a speech bubble ------------------
function styleB(x, W, H, type, d, a, sq) {
  const w = words(type, d), L = sq ? S : P;
  cover(x, a.jungle, 0, 0, W, H, 0, 0.4);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,60,20,.2)'); g.addColorStop(.5, 'rgba(6,40,14,.5)'); g.addColorStop(1, 'rgba(4,24,9,.94)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.translate(W / 2, sq ? 300 : 600); x.globalAlpha = .12; x.fillStyle = '#ffe36b';
  for (let i = 0; i < 16; i++) { x.rotate(Math.PI / 8); x.beginPath(); x.moveTo(0, 0); x.lineTo(-60, -1400); x.lineTo(60, -1400); x.fill(); } x.restore();
  // a dark halo behind the logo: its green TRUBBLE would melt into the green jungle
  { const ly = sq ? 26 : 56, lw = sq ? 380 : 560, lh0 = lw * a.logo.naturalHeight / a.logo.naturalWidth, hg = x.createRadialGradient(W / 2, ly + lh0 / 2, 10, W / 2, ly + lh0 / 2, lw * .62);
    hg.addColorStop(0, 'rgba(2,14,6,.82)'); hg.addColorStop(.6, 'rgba(2,14,6,.55)'); hg.addColorStop(1, 'rgba(2,14,6,0)');
    x.save(); x.translate(W / 2, ly + lh0 / 2); x.scale(1, .45); x.translate(-W / 2, -(ly + lh0 / 2)); x.fillStyle = hg; x.fillRect(W / 2 - lw, ly + lh0 / 2 - lw, lw * 2, lw * 2); x.restore();
    x.save(); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 18; logo(x, a.logo, W / 2, ly, lw); x.restore(); }
  const lh = (sq ? 380 : 560) * a.logo.naturalHeight / a.logo.naturalWidth;
  // the fan: the player's avatar (or the award, on a promo) in front, two jungle species behind
  const top = Math.max(sq ? 150 : 250, (sq ? 26 : 56) + lh + 14), ch = sq ? 270 : 470, cw = ch / 1.45, front = type === 'promo' || EVENT.has(type) ? a.award : a.avatar;
  for (const [img, rot, dx] of [[a.side1, -0.2, -cw * .64], [a.side2, 0.2, cw * .64], [front, 0, 0]]) {
    x.save(); x.translate(W / 2 + dx, top + ch / 2 + (rot ? 26 : 0)); x.rotate(rot);
    x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-cw / 2 - 10, -ch / 2 - 10, cw + 20, ch + 20, 30); x.fill(); x.shadowBlur = 0;
    cover(x, img, -cw / 2, -ch / 2, cw, ch, 22); x.restore();
  }
  // the speech bubble: the kicker, "said" by the front card
  const by = top + ch + (sq ? 26 : 44), bw = Math.min(W - 120, 880), bh = sq ? 84 : 116;
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(W / 2 - bw / 2, by, bw, bh, bh / 2); x.fill(); x.beginPath(); x.moveTo(W / 2 - 30, by + 2); x.lineTo(W / 2, by - 34); x.lineTo(W / 2 + 30, by + 2); x.fill();
  txt(x, w.kicker.toUpperCase(), W / 2, by + bh * 0.72, {size: sq ? 50 : 66, maxW: bw - 80, fill: '#0c3019'});
  const bigB = (t, y, size) => txt(x, t, W / 2, y, {size, maxW: W - 90, stroke: '#3a1d00', strokeW: 26, shadow: '#3a1d00', grad: [[0, '#fff6a8'], [.5, '#ffd84d'], [1, '#ff9d1f']]});
  if (EVENT.has(type)) {
    if (!sq) {
      bigB(w.big[0], 1040, 160); bigB(w.big[1], 1200, 160);
      pill(x, W / 2, 1310, Math.min(W - 160, 150 + w.l1.length * 36), 108, '#ff5577', '#fff', 8); txt(x, w.l1, W / 2, 1336, {size: 64, maxW: W - 260, fill: '#fff'});
      if (w.l2) txt(x, w.l2, W / 2, 1450, {size: 58, maxW: W - 160, fill: '#fff', stroke: '#0c3019', strokeW: 10});
    } else {
      bigB(w.big[0], 630, 104); bigB(w.big[1], 735, 104);
      txt(x, type === 'savedate' && w.l2 ? `${w.l1} · ${w.l2}` : w.l1, W / 2, 805, {size: 52, maxW: W - 120, fill: '#fff', stroke: '#0c3019', strokeW: 10});
    }
  } else if (type === 'promo') {
    if (!sq) { txt(x, d.tourney.toUpperCase(), W / 2, 1080, {size: 100, maxW: W - 140, fill: '#ffe36b', stroke: '#3a1d00', strokeW: 22, shadow: '#3a1d00'});
      txt(x, d.dates, W / 2, 1200, {size: 80, maxW: W - 160, fill: '#fff', stroke: '#0c3019', strokeW: 12});
      txt(x, 'WIN THE CHAMPION AVATAR', W / 2, 1320, {size: 62, maxW: W - 160, fill: '#fff', stroke: '#0c3019', strokeW: 10}); }
    else { txt(x, d.tourney.toUpperCase(), W / 2, 700, {size: 84, maxW: W - 120, fill: '#ffe36b', stroke: '#3a1d00', strokeW: 18, shadow: '#3a1d00'});
      txt(x, `${d.dates} · WIN THE CHAMPION AVATAR`, W / 2, 790, {size: 46, maxW: W - 120, fill: '#fff', stroke: '#0c3019', strokeW: 8}); }
  } else if (!sq) {
    txt(x, d.name.toUpperCase(), W / 2, 975, {size: 84, maxW: W - 160, stroke: '#0c3019', strokeW: 16});
    txt(x, fmt(d.score), W / 2, L.scoreY, {size: 260, maxW: W - 90, stroke: '#3a1d00', strokeW: 30, shadow: '#3a1d00', grad: [[0, '#fff6a8'], [.5, '#ffd84d'], [1, '#ff9d1f']]});
    txt(x, w.unit, W / 2, L.unitY, {size: 58, fill: '#fff', stroke: '#0c3019', strokeW: 10});
    if (w.sub) { pill(x, W / 2, L.tagY - 24, Math.min(W - 160, 150 + w.sub.length * 34), 112, '#ff5577', '#fff', 8); txt(x, w.sub, W / 2, L.tagY + 12, {size: 66, maxW: W - 260, fill: '#fff'}); }
  } else {
    txt(x, fmt(d.score), W / 2, 745, {size: 200, maxW: W - 90, stroke: '#3a1d00', strokeW: 26, shadow: '#3a1d00', grad: [[0, '#fff6a8'], [.5, '#ffd84d'], [1, '#ff9d1f']]});
    txt(x, [d.name.toUpperCase(), w.sub || w.unit].join(' · '), W / 2, 812, {size: 50, maxW: W - 140, fill: '#fff', stroke: '#0c3019', strokeW: 10});
  }
  txt(x, w.challenge, W / 2, L.chalY, {size: L.chalS, maxW: W - 100, fill: '#ffe36b', stroke: '#0c3019', strokeW: 16});
  footer(x, W, H, d, sq, L, {accent: '#ffe36b', text: '#fff', bar: 'rgba(4,24,9,.95)'});
}

// --- C · PREMIUM ACHIEVEMENT: black-green + gold foil frame, an arched portrait, a medallion, an engraved gold score -------
const GOLD = [[0, '#fff3c4'], [.45, '#ffcf57'], [.55, '#d9962b'], [1, '#ffe7a3']];
function goldStroke(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); [[0, '#8a5a12'], [.3, '#ffe7a3'], [.5, '#d9962b'], [.7, '#fff3c4'], [1, '#8a5a12']].forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function styleC(x, W, H, type, d, a, sq) {
  const w = words(type, d);
  const g = x.createRadialGradient(W / 2, H * .35, 50, W / 2, H * .45, H * .8); g.addColorStop(0, '#103a1d'); g.addColorStop(1, '#010603'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = .05; x.strokeStyle = '#ffcf57'; x.lineWidth = 2; for (let i = -H; i < W; i += 28) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); } x.restore();
  const gs = goldStroke(x, W, H); x.strokeStyle = gs; x.lineWidth = 10; x.beginPath(); x.roundRect(30, 30, W - 60, H - 60, 36); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.roundRect(52, 52, W - 104, H - 104, 26); x.stroke();
  logo(x, a.logo, W / 2, sq ? 76 : 100, sq ? 360 : 500);
  const ky = sq ? 252 : 318; txt(x, w.kicker.toUpperCase(), W / 2, ky, {size: sq ? 50 : 62, maxW: W - 260, grad: GOLD}); x.fillStyle = gs; x.fillRect(120, ky + 24, W - 240, 3);
  const gold = (t, y, s, mw = W - 200) => txt(x, t, W / 2, y, {size: s, maxW: mw, grad: GOLD, shadow: 'rgba(0,0,0,.65)'});
  if (EVENT.has(type)) {
    if (!sq) {
      arch(x, a.award, W / 2, 372, 360, 470, gs);
      gold(w.big[0], 1010, 150, W - 160); gold(w.big[1], 1160, 150, W - 160);
      txt(x, w.l1, W / 2, 1270, {size: 70, maxW: W - 220, fill: '#f4ecd6'});
      if (w.l2) txt(x, w.l2, W / 2, 1370, {size: 54, maxW: W - 220, fill: '#ffcf57'});
    } else {
      arch(x, a.award, 200, 292, 172, 222, gs);
      txt(x, w.l1, 330, 390, {size: 62, maxW: W - 410, align: 'left', fill: '#f4ecd6'});
      if (w.l2) txt(x, w.l2, 330, 460, {size: 44, maxW: W - 410, align: 'left', fill: '#ffcf57'});
      gold(w.big[0], 608, 90, W - 180); gold(w.big[1], 698, 90, W - 180);
    }
  } else if (type === 'promo') {
    if (!sq) { const pw = 380, ph = 500, py = 380; arch(x, a.award, W / 2, py, pw, ph, gs);
      gold(d.tourney.toUpperCase(), 1040, 96); txt(x, d.dates, W / 2, 1140, {size: 70, fill: '#f4ecd6'});
      txt(x, 'WIN THE CHAMPION AVATAR', W / 2, 1250, {size: 58, maxW: W - 220, fill: '#ffcf57'}); txt(x, '+ XP, CHESTS & MEDALS', W / 2, 1330, {size: 48, fill: '#d8c79a'}); }
    else { gold(d.tourney.toUpperCase(), 470, 92); txt(x, d.dates, W / 2, 570, {size: 64, fill: '#f4ecd6'}); txt(x, 'WIN THE CHAMPION AVATAR', W / 2, 670, {size: 52, maxW: W - 220, fill: '#ffcf57'}); }
  } else if (!sq) {
    const pw = 360, ph = 470, py = 372; arch(x, a.avatar, W / 2, py, pw, ph, gs);
    if (w.badge) { const my = py + ph, mr = 84; x.save(); x.beginPath(); x.arc(W / 2, my, mr, 0, Math.PI * 2); x.fillStyle = gs; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; x.fill(); x.restore();
      x.beginPath(); x.arc(W / 2, my, mr - 13, 0, Math.PI * 2); x.fillStyle = '#071b0d'; x.fill(); txt(x, w.badge, W / 2, my + 30, {size: 88, maxW: mr * 1.55, grad: GOLD, min: 30}); }
    txt(x, d.name.toUpperCase(), W / 2, 1035, {size: 80, maxW: W - 240, fill: '#f4ecd6'});
    const sub = w.badge && w.sub ? w.sub.replace(/ #[\d,]+$/, '') : w.sub; // the medallion carries the number
    if (sub) txt(x, sub, W / 2, 1105, {size: 50, maxW: W - 260, fill: '#ffcf57'});
    gold(fmt(d.score), 1340, 250);
    txt(x, w.unit, W / 2, 1415, {size: 50, fill: '#d8c79a'});
  } else {
    txt(x, d.name.toUpperCase(), W / 2, 350, {size: 72, maxW: W - 240, fill: '#f4ecd6'});
    if (w.sub) txt(x, w.sub, W / 2, 418, {size: 46, maxW: W - 260, fill: '#ffcf57'});
    gold(fmt(d.score), 625, 200);
    txt(x, w.unit, W / 2, 684, {size: 42, fill: '#d8c79a'});
  }
  txt(x, w.challenge, W / 2, sq ? 782 : 1500, {size: sq ? 56 : 74, maxW: W - 220, fill: '#fff3c4'});
  footer(x, W, H, d, sq, sq ? S : P, {accent: '#ffcf57', text: '#f4ecd6', inset: 64, fh: sq ? 200 : 280});
}
function arch(x, img, cx, y, pw, ph, stroke) {
  x.save(); x.beginPath(); x.moveTo(cx - pw / 2, y + ph); x.lineTo(cx - pw / 2, y + pw / 2); x.arc(cx, y + pw / 2, pw / 2, Math.PI, 0); x.lineTo(cx + pw / 2, y + ph); x.closePath();
  x.save(); x.clip(); cover(x, img, cx - pw / 2, y, pw, ph, 0, 0.3); x.restore(); x.lineWidth = 10; x.strokeStyle = stroke; x.stroke(); x.restore();
}

// Bottom strip: PLAY FREE + the website in big readable type + the QR (Paul 12-15: the address must be readable, not only scannable).
function footer(x, W, H, d, sq, L, {accent, text, bar, inset = 0, fh}) {
  fh = fh || L.footH; const fy = H - fh - inset;
  if (bar) { x.fillStyle = bar; x.fillRect(0, fy, W, fh); x.fillStyle = accent; x.fillRect(0, fy, W, 6); }
  else { x.fillStyle = accent; x.globalAlpha = .5; x.fillRect(inset + 40, fy, W - 2 * inset - 80, 3); x.globalAlpha = 1; }
  const qs = fh - (sq ? 28 : 36), qx = W - qs - (sq ? 40 : 60) - inset, qy = fy + (fh - qs) / 2 + 3;
  qr(x, d.url, qx, qy, qs);
  const tx = (sq ? 50 : 70) + inset, mw = qx - tx - 30;
  if (sq) { txt(x, 'PLAY FREE', tx, fy + fh * .42, {size: 44, maxW: mw, align: 'left', fill: accent}); txt(x, d.shortUrl, tx, fy + fh * .85, {size: 60, maxW: mw, align: 'left', fill: text}); }
  else { txt(x, 'PLAY FREE', tx, fy + fh * .38, {size: 70, maxW: mw, align: 'left', fill: accent}); txt(x, d.shortUrl, tx, fy + fh * .68, {size: 76, maxW: mw, align: 'left', fill: text});
         txt(x, 'iPhone · Android · in your browser', tx, fy + fh * .87, {size: 38, maxW: mw, align: 'left', fill: 'rgba(233,245,234,.75)'}); }
}

function scoreCard({style, type, shape, data, assets}) {
  const sq = shape === 'square', W = 1080, H = sq ? 1080 : 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  ({A: styleA, B: styleB, C: styleC})[style](x, W, H, type, data, assets, sq);
  return c;
}
// Preview branch only (share-my-score-preview): the renderer for the in-game share sheet.
window.ShareCard = {scoreCard, span, dateRange, fmt, EVENT};
