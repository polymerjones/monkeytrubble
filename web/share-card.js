// Preview branch only (share-my-score-preview): the in-game share-sheet renderer, built from docs/proposals/share-my-score/scorecard.js.
// Wrapped so its helper names (loc, txt, card, …) never collide with the game's globals.
(() => {
// SHARE MY SCORE (proposal, 2026-12-15): the reusable scorecard renderer, prototype. Plain canvas 2D, no libraries: the same
// code moves into web/index.html for 1.1.9 (next to friendCardImage), drawn only when the player taps SHARE MY SCORE.
//   scoreCard({style, type, shape, data, assets}) → canvas
//   style: 'A' competitive · 'B' jungle arcade · 'C' premium achievement
//   type:  player cards, real data only (Paul 12-15):
//            'score' SHARE MY SCORE · 'beat' BEAT MY SCORE · 'best' PERSONAL BEST (a level's best time) ·
//            'challenge' MY TOURNAMENT RANK (live) · 'victory' MY FINAL RESULT (finished)
//          tournament cards, anyone may share them (no score needed):
//            upcoming 'savedate' 'join' 'friends' · live 'live' 'join' 'lastchance' · finished 'results' 'champion'
//          'promo' (Marketing Studio preview)
//   shape: 'portrait' 1080×1920 (Stories) · 'square' 1080×1080 (Messages / feeds)
//   data:  {lang, name, score, mode, tourney, rank, rankFinal, lbRank, bestMs, prevMs, startsAt, endsAt, now, tz, prizeTop,
//           top: [{place, name, points}], champion: {name, points}, url, shortUrl, sample}
// Only real data is drawn: a line whose data is missing is left out. Countdowns and dates are worked out from startsAt/endsAt when
// the picture is made, in the viewer's time zone. data.sample stamps TEST DATA on the card (simulated tournament states).
// Portrait (Stories): the background fills the picture, the content sits inside y 250..1670, clear of the Instagram/Facebook bars.
// Names come from players: drawn as text only, shrunk to fit (never cut mid-word), never their ids or secrets.

const FONT = "'Lilita One', system-ui, sans-serif";

// ---- words, English and Spanish (Paul 12-15: the picture follows the game's language). The brand name and the address never change.
const STR = {
  en: {points: 'POINTS', finalScore: 'FINAL SCORE', bestTime: 'BEST TIME', was: 'WAS {0}', newBest: 'NEW PERSONAL BEST', beatMe: 'THINK YOU CAN BEAT ME?',
    beatTitle: 'BEAT MY SCORE!', yourTurn: 'YOUR TURN!', currentRank: 'CURRENT RANK #{0}', finalRank: 'FINAL RANK #{0}', lbRank: 'LEADERBOARD #{0}',
    champion: 'CHAMPION', second: '2ND PLACE', third: '3RD PLACE', finished: 'FINISHED #{0}', takeCrown: 'COME TAKE MY CROWN!', beatNext: 'BEAT THAT NEXT TIME!',
    leftBeat: '{0} LEFT TO BEAT ME!', saveDate: ['SAVE THE', 'DATE!'], join: ['JOIN THE', 'TOURNAMENT!'], friends: ['I CHALLENGE', 'YOU!'],
    live: ['THE TOURNAMENT', 'IS ON!'], last: ['LAST', 'CHANCE!'], results: ['FINAL', 'RESULTS'], champ: ['TOURNAMENT', 'CHAMPION'],
    startsIn: 'STARTS IN {0}', left: '{0} LEFT', remaining: '{0} REMAINING', ends: 'ENDS {0}', prizes: 'FREE · PRIZES FOR THE TOP {0}', free: 'FREE TO PLAY',
    winMonkey: 'WIN THE CHAMPION MONKEY!', playWithMe: 'COME PLAY WITH ME!', whoCrown: 'WHO WILL TAKE THE CROWN?', joinMe: 'JOIN ME · PLAY FREE',
    crown: 'CAN YOU TAKE THE CROWN?', congrats: 'CONGRATULATIONS!', nextTime: 'SEE YOU AT THE NEXT ONE!', pts: '{0} PTS', official: 'OFFICIAL TOURNAMENT',
    winAvatar: 'WIN THE CHAMPION AVATAR', extras: '+ XP, CHESTS & MEDALS', playFree: 'PLAY FREE', where: 'iPhone · Android · in your browser',
    sample: 'TEST DATA', day: ['DAY', 'DAYS'], hour: ['HOUR', 'HOURS'], minute: ['MINUTE', 'MINUTES']},
  es: {points: 'PUNTOS', finalScore: 'PUNTUACIÓN FINAL', bestTime: 'MEJOR TIEMPO', was: 'ANTES {0}', newBest: 'NUEVO RÉCORD PERSONAL', beatMe: '¿PUEDES SUPERARME?',
    beatTitle: '¡SUPERA MI PUNTUACIÓN!', yourTurn: '¡TE TOCA!', currentRank: 'PUESTO ACTUAL #{0}', finalRank: 'PUESTO FINAL #{0}', lbRank: 'CLASIFICACIÓN #{0}',
    champion: 'CAMPEÓN', second: '2.º PUESTO', third: '3.er PUESTO', finished: 'TERMINÉ #{0}', takeCrown: '¡VEN A QUITARME LA CORONA!', beatNext: '¡SUPÉRALO LA PRÓXIMA VEZ!',
    leftBeat: '¡QUEDAN {0} PARA SUPERARME!', saveDate: ['¡RESERVA', 'LA FECHA!'], join: ['¡ÚNETE AL', 'TORNEO!'], friends: ['¡TE', 'RETO!'],
    live: ['¡EL TORNEO', 'YA EMPEZÓ!'], last: ['¡ÚLTIMA', 'OPORTUNIDAD!'], results: ['RESULTADOS', 'FINALES'], champ: ['CAMPEÓN', 'DEL TORNEO'],
    startsIn: 'EMPIEZA EN {0}', left: 'QUEDAN {0}', remaining: 'QUEDAN {0}', ends: 'TERMINA {0}', prizes: 'GRATIS · PREMIOS PARA EL TOP {0}', free: 'GRATIS',
    winMonkey: '¡GANA EL MONO CAMPEÓN!', playWithMe: '¡VEN A JUGAR CONMIGO!', whoCrown: '¿QUIÉN SE LLEVARÁ LA CORONA?', joinMe: 'ÚNETE · JUEGA GRATIS',
    crown: '¿PUEDES LLEVARTE LA CORONA?', congrats: '¡FELICIDADES!', nextTime: '¡NOS VEMOS EN EL PRÓXIMO!', pts: '{0} PTS', official: 'TORNEO OFICIAL',
    winAvatar: 'GANA EL AVATAR DE CAMPEÓN', extras: '+ XP, COFRES Y MEDALLAS', playFree: 'JUEGA GRATIS', where: 'iPhone · Android · en tu navegador',
    sample: 'DATOS DE PRUEBA', day: ['DÍA', 'DÍAS'], hour: ['HORA', 'HORAS'], minute: ['MINUTO', 'MINUTOS']},
};
const T = d => STR[d.lang === 'es' ? 'es' : 'en'];
const fill = (str, ...v) => v.reduce((t, x, i) => t.replace(`{${i}}`, x), str);
const loc = lang => lang === 'es' ? 'es-ES' : 'en-US';

const fmt = (n, lang) => Number(n).toLocaleString(loc(lang));
const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// "9 DAYS" / "24 HOURS" / "40 MINUTES" from real times only, rounded down (under 2 days it counts hours).
function span(ms, lang) {
  const t = STR[lang === 'es' ? 'es' : 'en'], m = Math.floor(ms / 6e4), h = Math.floor(m / 60), dd = Math.floor(h / 24), u = (n, w) => `${n} ${w[n === 1 ? 0 : 1]}`;
  return dd >= 2 ? u(dd, t.day) : h >= 1 ? u(h, t.hour) : u(Math.max(1, m), t.minute);
}
const day = (t, tz, lang) => new Intl.DateTimeFormat(loc(lang), {month: 'short', day: 'numeric', timeZone: tz}).format(t).replace('.', '').toUpperCase();
// The days in the viewer's own time zone. The end is an instant (midnight), so the last day shown is the last day you can play.
const dateRange = (startsAt, endsAt, tz, lang) => `${day(startsAt, tz, lang)} – ${day(endsAt - 1, tz, lang)}`;
// When it ends, to the minute, in the viewer's zone ("DEC 31 · 11:59 PM"). A shared picture is static, so countdown cards also print this.
function endStamp(endsAt, tz, lang) {
  const t = endsAt - 6e4, time = new Intl.DateTimeFormat(loc(lang), {hour: 'numeric', minute: '2-digit', timeZone: tz}).format(t).toUpperCase().replace(/\s/g, ' ');
  return `${day(t, tz, lang)} · ${time}`;
}
const EVENT = new Set(['savedate', 'join', 'friends', 'live', 'lastchance', 'results', 'champion']);

// --- helpers -------------------------------------------------------------------------------------------------------------
function fit(x, text, maxW, size, min = 24) {           // the biggest size ≤ size that fits maxW
  let s = size; x.font = `${s}px ${FONT}`;
  while (s > min && x.measureText(text).width > maxW) { s -= 2; x.font = `${s}px ${FONT}`; }
  return s;
}
function txt(x, text, cx, y, {size, maxW = 960, fill = '#fff', stroke, strokeW = 0, shadow, glow, align = 'center', grad, min, track = 0} = {}) {
  x.letterSpacing = track ? `${track}px` : '0px';
  const s = fit(x, text, maxW, size, min); x.textAlign = align; x.textBaseline = 'alphabetic';
  x.save();
  if (glow) { x.shadowColor = glow; x.shadowBlur = s * 0.35; }
  if (shadow) { x.shadowColor = shadow; x.shadowBlur = 0; x.shadowOffsetY = Math.max(4, s * 0.06); }
  if (stroke) { x.lineJoin = 'round'; x.lineWidth = strokeW || s * 0.14; x.strokeStyle = stroke; x.strokeText(text, cx, y); }
  else if (shadow) { x.fillStyle = shadow; x.fillText(text, cx, y); }
  x.restore(); x.save();
  if (glow) { x.shadowColor = glow; x.shadowBlur = s * 0.25; }
  if (grad) { const g = x.createLinearGradient(0, y - s * 0.85, 0, y); grad.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; } else x.fillStyle = fill;
  x.textAlign = align; x.fillText(text, cx, y);
  x.restore(); x.letterSpacing = '0px';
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
  const t = T(d), L = d.lang, live = d.endsAt && d.now < d.endsAt, n = v => fmt(v, L);
  const dates = d.startsAt && d.endsAt ? dateRange(d.startsAt, d.endsAt, d.tz, L) : null, prize = d.prizeTop ? fill(t.prizes, d.prizeTop) : t.free;
  const ends = d.endsAt ? fill(t.ends, endStamp(d.endsAt, d.tz, L)) : null;
  const top = (d.top || []).slice(0, 3).map(p => `${p.place}. ${p.name.toUpperCase()} · ${fill(t.pts, n(p.points))}`);
  switch (type) {
    case 'best': return {kicker: t.newBest, num: fmtTime(d.bestMs), unit: d.mode ? `${t.bestTime} · ${d.mode}` : t.bestTime,
                         sub: d.prevMs ? fill(t.was, fmtTime(d.prevMs)) : null, challenge: t.beatMe};
    case 'beat': return {kicker: t.beatTitle, unit: t.points, sub: d.lbRank ? fill(t.lbRank, n(d.lbRank)) : null, challenge: t.yourTurn};
    case 'challenge': return {kicker: d.tourney, sub: d.rank ? fill(live ? t.currentRank : t.finalRank, n(d.rank)) : null, badge: d.rank ? `#${n(d.rank)}` : null,
                              unit: t.points, challenge: live ? fill(t.leftBeat, span(d.endsAt - d.now, L)) : t.beatMe};
    case 'victory': { const p = d.rankFinal; return {kicker: d.tourney, unit: t.finalScore, challenge: p === 1 ? t.takeCrown : t.beatNext,
                              sub: p ? ({1: t.champion, 2: t.second, 3: t.third}[p] || fill(t.finished, n(p))) : null, badge: p ? `#${n(p)}` : null}; }
    case 'promo': return {kicker: t.official, challenge: prize};
    // Tournament cards: big = the two-line headline; l1 / l2 = the facts under it, or list = the top three.
    case 'savedate': return {kicker: d.tourney, big: t.saveDate, l1: dates, l2: d.now < d.startsAt ? fill(t.startsIn, span(d.startsAt - d.now, L)) : null, challenge: t.winMonkey};
    case 'join': return {kicker: d.tourney, big: t.join, l1: live && d.now >= d.startsAt ? fill(t.left, span(d.endsAt - d.now, L)) : dates,
                         l2: live && d.now >= d.startsAt ? ends : prize, challenge: t.playWithMe};
    case 'friends': return {kicker: d.tourney, big: t.friends, l1: dates, l2: t.whoCrown, challenge: t.joinMe};
    case 'live': return {kicker: d.tourney, big: t.live, l1: fill(t.left, span(d.endsAt - d.now, L)), l2: ends, challenge: t.crown};
    case 'lastchance': return {kicker: d.tourney, big: t.last, l1: fill(t.remaining, span(d.endsAt - d.now, L)), l2: ends, challenge: t.crown};
    case 'results': return {kicker: d.tourney, big: t.results, list: top.length ? top : null, l1: top.length ? null : dates, challenge: t.nextTime};
    case 'champion': return {kicker: d.tourney, big: t.champ, l1: d.champion?.name?.toUpperCase(), l2: d.champion ? fill(t.pts, n(d.champion.points)) : null, challenge: t.congrats};
    default: return {kicker: d.mode || '', unit: t.points, sub: d.lbRank ? fill(t.lbRank, n(d.lbRank)) : null, challenge: t.beatMe};
  }
}
const bigNum = (w, d) => w.num ?? fmt(d.score, d.lang);

// Fixed zones per shape (baselines), so a long name or a 9-digit score shrinks in its zone and never pushes into the next.
const P = {logoY: 64, logoW: 600, kickerY: 330, heroY: 392, heroH: 430, nameY: 930, scoreY: 1250, scoreS: 270, unitY: 1330, tagY: 1440,
           chalY: 1585, chalS: 90, footH: 300};
const S = {logoY: 34, logoW: 420, kickerY: 228, heroY: 268, heroH: 230, nameY: 355, tagY: 435, scoreY: 735, scoreS: 205, unitY: 792,
           chalY: 872, chalS: 62, footH: 180};
const pillW = (x, text, size, pad, maxW) => { x.font = `${size}px ${FONT}`; return Math.min(maxW, x.measureText(text).width + pad); };
function card(x, img, bx, by, bw, bh, r, stroke, lw) { cover(x, img, bx, by, bw, bh, r); if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.beginPath(); x.roundRect(bx, by, bw, bh, r); x.stroke(); } }

// The PROMO body (developer card for an upcoming tournament): the award avatar, the name, dates, the prize line.
function promo(x, W, d, a, L, sq, accent, drawArt = true) {
  if (!sq) {
    const aw = L.heroH / 1.4; if (drawArt) card(x, a.award, W / 2 - aw / 2, L.heroY, aw, L.heroH, 28, accent, 10);
    const t = T(d), dates = dateRange(d.startsAt, d.endsAt, d.tz, d.lang);
    txt(x, d.tourney.toUpperCase(), W / 2, 1010, {size: 104, maxW: W - 140, fill: '#fff', stroke: '#000', strokeW: 14});
    txt(x, dates, W / 2, 1130, {size: 78, maxW: W - 160, fill: accent});
    txt(x, t.winAvatar, W / 2, 1250, {size: 62, maxW: W - 160, fill: '#fff', stroke: '#000', strokeW: 10});
    txt(x, t.extras, W / 2, 1340, {size: 54, maxW: W - 160, fill: 'rgba(255,255,255,.8)'});
  } else {
    const aw = L.heroH / 1.4 * 1.25, ah = L.heroH * 1.25; if (drawArt) card(x, a.award, 80, L.heroY, aw, ah, 20, accent, 7);
    const t = T(d), dates = dateRange(d.startsAt, d.endsAt, d.tz, d.lang), tx = drawArt ? 80 + aw + 44 : W / 2, al = drawArt ? 'left' : 'center', mw = drawArt ? W - tx - 70 : W - 140;
    txt(x, d.tourney.toUpperCase(), tx, L.heroY + 90, {size: 70, maxW: mw, align: al, fill: '#fff', stroke: '#000', strokeW: 10});
    txt(x, dates, tx, L.heroY + 170, {size: 56, maxW: mw, align: al, fill: accent});
    txt(x, t.winAvatar, tx, L.heroY + 240, {size: 44, maxW: mw, align: al, fill: '#fff'});
  }
}

// The facts under a tournament headline: a pill (l1) and a line (l2), or the top three (results). Portrait: centred under the headline;
// square: beside the art, starting at tx.
function facts(x, W, w, sq, k, tx) {
  if (!sq) {
    if (w.list) { w.list.forEach((s, i) => txt(x, s, W / 2, 1338 + i * 70, {size: 54, maxW: W - 160, fill: i ? k.line : k.first, stroke: k.lineStroke, strokeW: 10, shadow: k.shadow})); return; }
    if (w.l1) { const pw = pillW(x, w.l1, 62, 120, W - 140); pill(x, W / 2, 1330, pw, 100, k.pill, k.ring, 8); txt(x, w.l1, W / 2, 1352, {size: 62, maxW: pw - 70, fill: k.pillText}); }
    if (w.l2) txt(x, w.l2, W / 2, 1462, {size: 54, maxW: W - 160, fill: k.line, stroke: k.lineStroke, strokeW: 10, shadow: k.shadow});
  } else {
    const mw = W - tx - 60;
    if (w.list) { w.list.forEach((s, i) => txt(x, s, tx, 350 + i * 62, {size: 44, maxW: mw, align: 'left', fill: i ? k.line : k.first})); return; }
    if (w.l1) txt(x, w.l1, tx, 372, {size: 64, maxW: mw, align: 'left', fill: k.first});
    if (w.l2) txt(x, w.l2, tx, 450, {size: 46, maxW: mw, align: 'left', fill: k.line});
  }
}

// --- backgrounds: drawn full-bleed, outside the Stories safe area too
function bgA(x, W, H, a) {
  x.fillStyle = '#020905'; x.fillRect(0, 0, W, H);
  cover(x, a.bg, 0, 0, W, H, 0, 0.5); x.fillStyle = 'rgba(2,9,5,.72)'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, H * 0.6, 40, W / 2, H * 0.6, H * 0.7); g.addColorStop(0, 'rgba(50,255,109,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = .14; x.fillStyle = '#32ff6d';
  for (let i = 0; i < 8; i++) { x.beginPath(); const ox = -500 + i * 260; x.moveTo(ox, H); x.lineTo(ox + 90, H); x.lineTo(ox + 90 + H * .55, 0); x.lineTo(ox + H * .55, 0); x.fill(); }
  x.restore();
}
function bgB(x, W, H, a) {
  cover(x, a.jungle, 0, 0, W, H, 0, 0.4);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,60,20,.2)'); g.addColorStop(.5, 'rgba(6,40,14,.5)'); g.addColorStop(1, 'rgba(4,24,9,.94)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function bgC(x, W, H) {
  const g = x.createRadialGradient(W / 2, H * .35, 50, W / 2, H * .45, H * .8); g.addColorStop(0, '#103a1d'); g.addColorStop(1, '#010603'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = .05; x.strokeStyle = '#ffcf57'; x.lineWidth = 2; for (let i = -H; i < W; i += 28) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); } x.restore();
}

// --- A · COMPETITIVE: black + toxic green, slashes, a giant glowing score, an amber rank badge ------------------------------
function styleA(x, W, H, type, d, a, sq) {
  const w = words(type, d), L = sq ? S : P;
  logo(x, a.logo, W / 2, L.logoY, L.logoW);
  const ky = L.kickerY; x.fillStyle = '#ffcf57'; x.beginPath(); x.moveTo(100, ky - 66); x.lineTo(W - 70, ky - 66); x.lineTo(W - 100, ky + 18); x.lineTo(70, ky + 18); x.fill();
  txt(x, w.kicker.toUpperCase(), W / 2, ky, {size: sq ? 60 : 68, maxW: W - 240, fill: '#06160b'});
  if (type === 'promo') { promo(x, W, d, a, L, sq, '#32ff6d'); }
  else if (EVENT.has(type)) {
    const big = (t, y, size) => txt(x, t, W / 2, y, {size, maxW: W - 100, fill: '#fff', shadow: '#04210f', track: 2});
    // Paul 12-15: the crowned gorilla is the selling point, so the award art is ~45% bigger than the avatar on a score card.
    const look = {pill: '#06160b', ring: '#ffcf57', pillText: '#ffcf57', line: '#e9f5ea', lineStroke: null, shadow: '#000a', first: '#ffcf57'};
    if (!sq) {
      const ah = 620, aw = ah / 1.4; card(x, a.award, W / 2 - aw / 2, 380, aw, ah, 30, '#32ff6d', 10);
      big(w.big[0], 1118, 132); big(w.big[1], 1250, 132); facts(x, W, w, false, look);
    } else {
      const ah = 300, aw = ah / 1.4; card(x, a.award, 80, 262, aw, ah, 18, '#32ff6d', 6);
      facts(x, W, w, true, look, 80 + aw + 40); big(w.big[0], 664, 104); big(w.big[1], 772, 104);
    }
  }
  else if (!sq) {
    const aw = L.heroH / 1.4; card(x, a.avatar, W / 2 - aw / 2, L.heroY, aw, L.heroH, 26, '#32ff6d', 9);
    txt(x, d.name.toUpperCase(), W / 2, L.nameY + 60, {size: 96, maxW: W - 160, shadow: '#000', track: 2});
  } else {
    const aw = L.heroH / 1.4 * 1.05, ah = L.heroH * 1.05; card(x, a.avatar, 80, L.heroY, aw, ah, 18, '#32ff6d', 6);
    txt(x, d.name.toUpperCase(), 80 + aw + 40, L.nameY, {size: 80, maxW: W - aw - 200, align: 'left', stroke: '#000', strokeW: 12});
    if (w.sub) txt(x, w.sub, 80 + aw + 40, L.tagY, {size: 56, maxW: W - aw - 200, align: 'left', fill: '#ffcf57'});
  }
  if (type !== 'promo' && !EVENT.has(type)) {
    txt(x, bigNum(w, d), W / 2, L.scoreY, {size: L.scoreS, maxW: W - 90, fill: '#57ff86', shadow: '#04210f', track: 3});
    txt(x, w.unit, W / 2, L.unitY, {size: sq ? 46 : 62, maxW: W - 160, fill: '#57ff86'});
    if (!sq && w.sub) { const pw = pillW(x, w.sub, 70, 130, W - 160); pill(x, W / 2, L.tagY - 26, pw, 116, '#06160b', '#ffcf57', 8); txt(x, w.sub, W / 2, L.tagY + 12, {size: 70, maxW: pw - 70, fill: '#ffcf57'}); }
  }
  txt(x, w.challenge, W / 2, L.chalY, {size: L.chalS * .85, maxW: W - 110, fill: '#ffcf57', shadow: '#000', track: 1});
  footer(x, W, H, d, sq, L, {accent: '#32ff6d', text: '#e9f5ea', bar: 'rgba(6,22,11,.94)'});
}

// --- B · JUNGLE ARCADE: sunlit jungle, a fan of real cards, a bubbly banana-yellow score, a speech bubble ------------------
function styleB(x, W, H, type, d, a, sq) {
  const w = words(type, d), L = sq ? S : P, ev = EVENT.has(type);
  x.save(); x.translate(W / 2, sq ? 300 : 600); x.globalAlpha = .12; x.fillStyle = '#ffe36b';
  for (let i = 0; i < 16; i++) { x.rotate(Math.PI / 8); x.beginPath(); x.moveTo(0, 0); x.lineTo(-60, -1400); x.lineTo(60, -1400); x.fill(); } x.restore();
  // a dark halo behind the logo: its green TRUBBLE would melt into the green jungle
  { const ly = sq ? 26 : 56, lw = sq ? 380 : 560, lh0 = lw * a.logo.naturalHeight / a.logo.naturalWidth, hg = x.createRadialGradient(W / 2, ly + lh0 / 2, 10, W / 2, ly + lh0 / 2, lw * .62);
    hg.addColorStop(0, 'rgba(2,14,6,.82)'); hg.addColorStop(.6, 'rgba(2,14,6,.55)'); hg.addColorStop(1, 'rgba(2,14,6,0)');
    x.save(); x.translate(W / 2, ly + lh0 / 2); x.scale(1, .45); x.translate(-W / 2, -(ly + lh0 / 2)); x.fillStyle = hg; x.fillRect(W / 2 - lw, ly + lh0 / 2 - lw, lw * 2, lw * 2); x.restore();
    x.save(); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 18; logo(x, a.logo, W / 2, ly, lw); x.restore(); }
  const lh = (sq ? 380 : 560) * a.logo.naturalHeight / a.logo.naturalWidth;
  // the fan: the player's avatar (or the award, on a promo) in front, two jungle species behind
  const top = Math.max(sq ? 150 : 250, (sq ? 26 : 56) + lh + 14), ch = sq ? (ev ? 300 : 270) : (ev ? 600 : 470), cw = ch / 1.45, front = type === 'promo' || EVENT.has(type) ? a.award : a.avatar;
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
      const b1 = by + bh + 120; bigB(w.big[0], b1, 124); bigB(w.big[1], b1 + 120, 124);
      facts(x, W, w, false, {pill: '#ff5577', ring: '#fff', pillText: '#fff', line: '#fff', lineStroke: '#0c3019', first: '#ffe36b'});
    } else {
      const b1 = by + bh + 86; bigB(w.big[0], b1, 90); bigB(w.big[1], b1 + 86, 90);
      const line = w.list ? w.list[0] : type === 'savedate' && w.l2 ? `${w.l1} · ${w.l2}` : [w.l1, w.l2].filter(Boolean).join(' · ');
      txt(x, line, W / 2, b1 + 86 + 60, {size: 48, maxW: W - 120, fill: '#fff', stroke: '#0c3019', strokeW: 10});
    }
  } else if (type === 'promo') {
    const t = T(d), dates = d.startsAt ? dateRange(d.startsAt, d.endsAt, d.tz, d.lang) : '';
    if (!sq) { txt(x, d.tourney.toUpperCase(), W / 2, 1080, {size: 100, maxW: W - 140, fill: '#ffe36b', stroke: '#3a1d00', strokeW: 22, shadow: '#3a1d00'});
      txt(x, dates, W / 2, 1200, {size: 80, maxW: W - 160, fill: '#fff', stroke: '#0c3019', strokeW: 12});
      txt(x, t.winAvatar, W / 2, 1320, {size: 62, maxW: W - 160, fill: '#fff', stroke: '#0c3019', strokeW: 10}); }
    else { txt(x, d.tourney.toUpperCase(), W / 2, 700, {size: 84, maxW: W - 120, fill: '#ffe36b', stroke: '#3a1d00', strokeW: 18, shadow: '#3a1d00'});
      txt(x, `${dates} · ${t.winAvatar}`, W / 2, 790, {size: 46, maxW: W - 120, fill: '#fff', stroke: '#0c3019', strokeW: 8}); }
  } else if (!sq) {
    txt(x, d.name.toUpperCase(), W / 2, 975, {size: 84, maxW: W - 160, stroke: '#0c3019', strokeW: 16});
    txt(x, bigNum(w, d), W / 2, L.scoreY, {size: 260, maxW: W - 90, stroke: '#3a1d00', strokeW: 30, shadow: '#3a1d00', grad: [[0, '#fff6a8'], [.5, '#ffd84d'], [1, '#ff9d1f']]});
    txt(x, w.unit, W / 2, L.unitY, {size: 58, maxW: W - 160, fill: '#fff', stroke: '#0c3019', strokeW: 10});
    if (w.sub) { const pw = pillW(x, w.sub, 66, 130, W - 160); pill(x, W / 2, L.tagY - 24, pw, 112, '#ff5577', '#fff', 8); txt(x, w.sub, W / 2, L.tagY + 12, {size: 66, maxW: pw - 70, fill: '#fff'}); }
  } else {
    txt(x, bigNum(w, d), W / 2, 745, {size: 200, maxW: W - 90, stroke: '#3a1d00', strokeW: 26, shadow: '#3a1d00', grad: [[0, '#fff6a8'], [.5, '#ffd84d'], [1, '#ff9d1f']]});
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
  const gs = goldStroke(x, W, H); x.strokeStyle = gs; x.lineWidth = 10; x.beginPath(); x.roundRect(30, 30, W - 60, H - 60, 36); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.roundRect(52, 52, W - 104, H - 104, 26); x.stroke();
  logo(x, a.logo, W / 2, sq ? 76 : 100, sq ? 360 : 500);
  const ky = sq ? 252 : 318; txt(x, w.kicker.toUpperCase(), W / 2, ky, {size: sq ? 50 : 62, maxW: W - 260, grad: GOLD}); x.fillStyle = gs; x.fillRect(120, ky + 24, W - 240, 3);
  const gold = (t, y, s, mw = W - 200) => txt(x, t, W / 2, y, {size: s, maxW: mw, grad: GOLD, shadow: 'rgba(0,0,0,.65)'});
  if (EVENT.has(type)) {
    if (!sq) {
      arch(x, a.award, W / 2, 372, 470, 600, gs);
      gold(w.big[0], 1090, 120, W - 160); gold(w.big[1], 1215, 120, W - 160);
      if (w.list) w.list.forEach((t, i) => txt(x, t, W / 2, 1300 + i * 60, {size: 50, maxW: W - 220, fill: i ? '#f4ecd6' : '#ffcf57'}));
      else { if (w.l1) txt(x, w.l1, W / 2, 1318, {size: 64, maxW: W - 220, fill: '#f4ecd6'}); if (w.l2) txt(x, w.l2, W / 2, 1404, {size: 50, maxW: W - 220, fill: '#ffcf57'}); }
    } else {
      arch(x, a.award, 200, 280, 190, 250, gs);
      if (w.list) w.list.forEach((t, i) => txt(x, t, 330, 350 + i * 60, {size: 42, maxW: W - 410, align: 'left', fill: i ? '#f4ecd6' : '#ffcf57'}));
      else { if (w.l1) txt(x, w.l1, 330, 382, {size: 62, maxW: W - 410, align: 'left', fill: '#f4ecd6'}); if (w.l2) txt(x, w.l2, 330, 452, {size: 44, maxW: W - 410, align: 'left', fill: '#ffcf57'}); }
      gold(w.big[0], 614, 86, W - 180); gold(w.big[1], 702, 86, W - 180);
    }
  } else if (type === 'promo') {
    const t = T(d), dates = d.startsAt ? dateRange(d.startsAt, d.endsAt, d.tz, d.lang) : '';
    if (!sq) { const pw = 380, ph = 500, py = 380; arch(x, a.award, W / 2, py, pw, ph, gs);
      gold(d.tourney.toUpperCase(), 1040, 96); txt(x, dates, W / 2, 1140, {size: 70, fill: '#f4ecd6'});
      txt(x, t.winAvatar, W / 2, 1250, {size: 58, maxW: W - 220, fill: '#ffcf57'}); txt(x, t.extras, W / 2, 1330, {size: 48, maxW: W - 220, fill: '#d8c79a'}); }
    else { gold(d.tourney.toUpperCase(), 470, 92); txt(x, dates, W / 2, 570, {size: 64, fill: '#f4ecd6'}); txt(x, t.winAvatar, W / 2, 670, {size: 52, maxW: W - 220, fill: '#ffcf57'}); }
  } else if (!sq) {
    const pw = 360, ph = 470, py = 372; arch(x, a.avatar, W / 2, py, pw, ph, gs);
    if (w.badge) { const my = py + ph, mr = 84; x.save(); x.beginPath(); x.arc(W / 2, my, mr, 0, Math.PI * 2); x.fillStyle = gs; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; x.fill(); x.restore();
      x.beginPath(); x.arc(W / 2, my, mr - 13, 0, Math.PI * 2); x.fillStyle = '#071b0d'; x.fill(); txt(x, w.badge, W / 2, my + 30, {size: 88, maxW: mr * 1.55, grad: GOLD, min: 30}); }
    txt(x, d.name.toUpperCase(), W / 2, 1035, {size: 80, maxW: W - 240, fill: '#f4ecd6'});
    const sub = w.badge && w.sub ? w.sub.replace(/ #[\d.,]+$/, '') : w.sub; // the medallion carries the number
    if (sub) txt(x, sub, W / 2, 1105, {size: 50, maxW: W - 260, fill: '#ffcf57'});
    gold(bigNum(w, d), 1340, 250);
    txt(x, w.unit, W / 2, 1415, {size: 50, maxW: W - 240, fill: '#d8c79a'});
  } else {
    txt(x, d.name.toUpperCase(), W / 2, 350, {size: 72, maxW: W - 240, fill: '#f4ecd6'});
    if (w.sub) txt(x, w.sub, W / 2, 418, {size: 46, maxW: W - 260, fill: '#ffcf57'});
    gold(bigNum(w, d), 625, 200);
    txt(x, w.unit, W / 2, 684, {size: 42, maxW: W - 240, fill: '#d8c79a'});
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
  const t = T(d); fh = fh || L.footH; const fy = H - fh - inset;
  if (bar && d._story) { x.fillStyle = bar; x.beginPath(); x.roundRect(0, fy, W, fh, 40); x.fill(); x.fillStyle = accent; x.fillRect(40, fy, W - 80, 6); }
  else if (bar) { x.fillStyle = bar; x.fillRect(0, fy, W, fh); x.fillStyle = accent; x.fillRect(0, fy, W, 6); }
  else { x.fillStyle = accent; x.globalAlpha = .5; x.fillRect(inset + 40, fy, W - 2 * inset - 80, 3); x.globalAlpha = 1; }
  const qs = fh - (sq ? 28 : 36), qx = W - qs - (sq ? 40 : 60) - inset, qy = fy + (fh - qs) / 2 + 3;
  qr(x, d.url, qx, qy, qs);
  const tx = (sq ? 50 : 70) + inset, mw = qx - tx - 30;
  if (sq) { txt(x, t.playFree, tx, fy + fh * .42, {size: 44, maxW: mw, align: 'left', fill: accent}); txt(x, d.shortUrl, tx, fy + fh * .85, {size: 60, maxW: mw, align: 'left', fill: text}); }
  else { txt(x, t.playFree, tx, fy + fh * .38, {size: 70, maxW: mw, align: 'left', fill: accent}); txt(x, d.shortUrl, tx, fy + fh * .68, {size: 76, maxW: mw, align: 'left', fill: text});
         txt(x, t.where, tx, fy + fh * .87, {size: 38, maxW: mw, align: 'left', fill: 'rgba(233,245,234,.75)'}); }
}

// TEST DATA: a picture made from a simulated tournament state or sample standings is stamped, so it can't pass as real.
function sampleStamp(x, W, top, d) {
  x.save(); x.translate(W - 160, top + 160); x.rotate(Math.PI / 4); x.fillStyle = 'rgba(255,60,100,.92)'; x.fillRect(-460, -44, 920, 88);
  txt(x, T(d).sample, 0, 20, {size: 50, maxW: 520, fill: '#fff'}); x.restore();
}
const SAFE = {top: 250, bottom: 1670}; // Instagram / Facebook Stories draw their own bars over ~250 px at the top and bottom
function scoreCard({style, type, shape, data, assets}) {
  const sq = shape === 'square', W = 1080, H = sq ? 1080 : 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = {...data, _story: !sq};
  ({A: bgA, B: bgB, C: bgC})[style](x, W, H, assets);
  const draw = ({A: styleA, B: styleB, C: styleC})[style];
  if (sq) draw(x, W, H, type, d, assets, true);
  else { const k = (SAFE.bottom - SAFE.top) / H; x.save(); x.translate(W * (1 - k) / 2, SAFE.top); x.scale(k, k); draw(x, W, H, type, d, assets, false); x.restore(); }
  if (d.sample) sampleStamp(x, W, sq ? 0 : SAFE.top, d);
  return c;
}
window.ShareCard = {scoreCard, span, dateRange, endStamp, fmt, fmtTime, EVENT};
})();
