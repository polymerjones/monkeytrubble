// Board drag robustness (2026-11-25 stuck card at level 135: a second finger on a lifted card left a 1.5x drag copy frozen over the
// board) plus booster badge totals. Drives real touch events in headless Chrome on a level-30 board. Every interruption must leave
// no .drag-ghost behind and must never remove a real card; normal play (taps, drag into the cage, two-finger pair, pair clear) must
// still work. Run from web/: node tools/check-drag.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';

const b = await startBrowser(), c = checker('check-drag');
const T = (type, pts) => b.touch(type, pts);
const snap = () => b.evaluate(`JSON.stringify({ghosts:document.querySelectorAll('#dragLayer .drag-ghost').length,lifted:document.querySelectorAll('.board-tile.lifted').length,peek:document.body.classList.contains('peek-drag'),active:state.tiles.filter(t=>t.active).length,nodes:document.querySelectorAll('#board .board-tile').length,cage:(state.tray||[]).length})`).then(JSON.parse);
const freeCard = () => b.evaluate(`(()=>{const isFree=t=>t&&t.active&&t.revealed&&![KEVIN,JOKER,POLY].includes(t.symbol)&&!(t.blockers||[]).some(b=>state.tiles.find(x=>x.id===b)?.active);const n=[...document.querySelectorAll('#board .board-tile')].find(n=>{const t=tileOf(n);return isFree(t)&&!n.classList.contains('lifted')&&n.peekBound});if(!n)return 'null';const r=n.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2,id:n.dataset.id})})()`).then(JSON.parse);
const drag = async (p, id, dx, dy, steps = 6) => { await T('touchStart', [{x: p.x, y: p.y, id}]); for (let k = 1; k <= steps; k++) { await T('touchMove', [{x: p.x + dx * k / steps, y: p.y + dy * k / steps, id}]); await sleep(25) } };
const clean = (s, what, before) => { c.ok(s.ghosts === 0 && s.lifted === 0 && !s.peek, `${what}: no drag copy left`, s); if (before) c.ok(s.active === before.active && s.nodes === s.active, `${what}: no card lost`, {before: before.active, after: s.active, nodes: s.nodes}) };
try {
  await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
  await b.go();
  await b.evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(SAVE_KEY))||freshProgress();Object.assign(s,{level:30,tutorialDone:true,tutorialV:TUTORIAL_VERSION,mapIntro:true,bank:{undo:43,shuffle:40,hint:41}});localStorage.setItem(SAVE_KEY,JSON.stringify(s))})()`);
  await b.go();
  await b.evaluate(`(document.querySelectorAll('.show').forEach(e=>e.classList.remove('show')),document.querySelector('#homePlay').click(),1)`); await sleep(1500);
  await b.evaluate(`(document.querySelectorAll('.dialog.show').forEach(e=>e.classList.remove('show')),1)`); await sleep(3000);
  c.ok(await b.evaluate(`document.querySelector('#home').classList.contains('hidden')&&state.tiles.length>20`), 'a real level is on screen');

  c.section('booster badges = free + banked');
  const badges = () => b.evaluate(`['undo','shuffle','hint'].map(k=>document.querySelector('#'+k+'Count').textContent).join(' ')`);
  const exp = await b.evaluate(`[state.undosLeft+progress.bank.undo,state.shufflesLeft+progress.bank.shuffle,state.hintsLeft+progress.bank.hint].join(' ')`);
  c.ok(await badges() === exp, 'level start shows the totals', {shown: await badges(), exp});

  c.section('interrupted drags');
  let p = await freeCard(), before = await snap();
  await drag(p, 1, 48, 60); await T('touchStart', [{x: p.x + 48, y: p.y + 60, id: 1}, {x: p.x, y: p.y, id: 2}]); await sleep(60);
  for (let k = 1; k <= 6; k++) { await T('touchMove', [{x: p.x + 48 + k * 4, y: p.y + 60 + k * 4, id: 1}, {x: p.x - k * 8, y: p.y + k * 8, id: 2}]); await sleep(30) }
  await T('touchEnd', [{x: p.x, y: p.y, id: 2}]); await T('touchEnd', []); await sleep(1800);
  clean(await snap(), 'second finger on a lifted card', before);
  for (const [what, js] of [['app hidden mid-drag', `Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}),document.dispatchEvent(new Event('visibilitychange')),delete document.hidden`],
    ['Notification Center (blur) mid-drag', `dispatchEvent(new Event('blur'))`], ['pagehide mid-drag', `dispatchEvent(new Event('pagehide'))`], ['rotation mid-drag', `cancelDragForRotate()`]]) {
    p = await freeCard(); before = await snap(); await drag(p, 3, 40, -50);
    const mid = await snap(); c.ok(mid.ghosts === 1, `${what}: drag was live`, mid);
    await b.evaluate(`(${js},1)`); await sleep(1800); await T('touchCancel', []); await sleep(300);
    clean(await snap(), what, before);
  }
  p = await freeCard(); before = await snap(); await drag(p, 4, -40, -30);
  await b.evaluate(`(openPuzzle(),1)`); await sleep(1500); await b.evaluate(`(closePuzzle(),1)`); await T('touchCancel', []); await sleep(800);
  clean(await snap(), 'puzzles opened mid-drag', before);
  p = await freeCard(); before = await snap();
  for (let r = 0; r < 6; r++) { await T('touchStart', [{x: p.x, y: p.y, id: 10 + r}]); for (let k = 1; k <= 4; k++) { await T('touchMove', [{x: p.x + k * 6, y: p.y + k * 6, id: 10 + r}]); await sleep(16) } await T('touchEnd', []); await sleep(30) }
  await sleep(1800); clean(await snap(), 'rapid repeated drags', before);

  // Paul's 1.1.9 screenshot (iPhone, sideways): a card grabbed again while gliding home stayed lifted for good. The catch hands the
  // finger to the card (setPointerCapture); when iOS refuses (the touch began on the gliding copy), nothing ever let the card go.
  // Simulated by making setPointerCapture throw for the catch; checked portrait and sideways.
  for (const [w, h, tag] of [[430, 932, 'portrait'], [932, 430, 'sideways']]) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 2, mobile: true}); await sleep(900);
    p = await freeCard(); before = await snap(); await drag(p, 20, 60, 50, 8); await T('touchEnd', []); await sleep(90);
    const g = await b.evaluate(`(()=>{const g=document.querySelector('#dragLayer .drag-ghost.settling');if(!g)return 'null';const r=g.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`).then(JSON.parse);
    c.ok(!!g, `${tag}: card is gliding home`, g);
    if (g) {
      await b.evaluate(`(window.__spc=Element.prototype.setPointerCapture,Element.prototype.setPointerCapture=function(){throw new DOMException('refused','InvalidStateError')},1)`);
      // A drag (not a tap: a still touch on a gliding card is a tap since 2026-12-17) that iOS won't hand to the card.
      await T('touchStart', [{x: g.x, y: g.y, id: 21}]); for (let k = 1; k <= 5; k++) { await T('touchMove', [{x: g.x - k * 8, y: g.y + k * 8, id: 21}]); await sleep(20) } await T('touchEnd', []);
      await b.evaluate(`(Element.prototype.setPointerCapture=window.__spc,1)`); await sleep(1600);
      clean(await snap(), `${tag}: caught mid-glide, iOS refused the finger`, before);
    }
    p = await freeCard(); before = await snap(); await drag(p, 22, 50, 40, 8); await T('touchEnd', []); await sleep(90);
    const g2 = await b.evaluate(`(()=>{const g=document.querySelector('#dragLayer .drag-ghost.settling');if(!g)return 'null';const r=g.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`).then(JSON.parse);
    if (g2) { await drag(g2, 23, -30, 30, 6); const held = await snap(); c.ok(held.ghosts === 1, `${tag}: catching mid-glide still works (card held)`, held); await sleep(500); c.ok((await snap()).ghosts === 1, `${tag}: a still finger keeps holding it`); await T('touchEnd', []); await sleep(1600); clean(await snap(), `${tag}: normal catch then release`, before) }
  }
  await b.send('Emulation.setDeviceMetricsOverride', {width: 430, height: 932, deviceScaleFactor: 1, mobile: true}); await sleep(900);

  // 30fps (iPhone Low Power Mode): the follow spring used to blow up at 33ms frames, so the lifted card jittered around a still finger
  // (1.1.8 report, iPhone 15). Hold the finger still after a drag and watch the card's centre: it must settle, not shake.
  c.section('drag at 30fps');
  await b.evaluate(`(window.__raf=window.requestAnimationFrame,window.requestAnimationFrame=f=>setTimeout(()=>window.__raf(f),33),1)`);
  p = await freeCard(); before = await snap(); await drag(p, 50, 50, 70, 8); await sleep(400);
  const xs = []; for (let k = 0; k < 15; k++) { xs.push(await b.evaluate(`(()=>{const g=document.querySelector('#dragLayer .drag-ghost');if(!g)return 'null';const r=g.getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+r.height/2])})()`).then(JSON.parse)); await sleep(40) }
  const got = xs.filter(Boolean), spread = got.length ? Math.max(...['0', '1'].map(i => Math.max(...got.map(q => q[i])) - Math.min(...got.map(q => q[i])))) : Infinity;
  c.ok(got.length === xs.length && spread < 2, 'the lifted card holds still under a still finger at 30fps', {samples: got.length, spread: Math.round(spread)});
  await T('touchEnd', []); await sleep(1800); await b.evaluate(`(window.requestAnimationFrame=window.__raf,1)`);
  clean(await snap(), 'drag at 30fps', before);

  // Paul's 1.1.8 recording (2026-12-17, another player too): drag a card, let go, tap it while it still glides home (the glide's tail
  // runs ~1s after it looks home): the tap re-lifted it and it bounced home again, never going to the cage. A still tap mid-glide must
  // play the card; a card only turned up for the drag is flipped by the tap (the normal turn), never sent off unseen.
  c.section('tap on a card gliding home');
  const findRev = rev => b.evaluate(`(()=>{const isFree=t=>t&&t.active&&t.revealed===${rev}&&![KEVIN,JOKER,POLY].includes(t.symbol)&&!(t.blockers||[]).some(b=>state.tiles.find(x=>x.id===b)?.active);const n=[...document.querySelectorAll('#board .board-tile')].find(n=>isFree(tileOf(n))&&n.peekBound&&!n.classList.contains('lifted'));if(!n)return 'null';const r=n.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2,id:n.dataset.id})})()`).then(JSON.parse);
  const tileState = id => b.evaluate(`(()=>{const t=state.tiles.find(t=>t.id==='${id}');return JSON.stringify({active:t.active,revealed:t.revealed,flips:state.history.filter(h=>h.kind==='flip').length})})()`).then(JSON.parse);
  for (const rev of [true, false]) {
    const q = await findRev(rev); if (!q) { c.ok(true, `tap mid-glide, ${rev ? 'face-up' : 'face-down'} card (none free on this board, skipped)`); continue }
    before = await snap(); const t0 = await tileState(q.id);
    await T('touchStart', [{x: q.x, y: q.y, id: 60}]); for (let k = 1; k <= 6; k++) { await T('touchMove', [{x: q.x + k * 5, y: q.y - k * 6, id: 60}]); await sleep(25) } await T('touchEnd', []); await sleep(400);
    c.ok((await snap()).ghosts === 1, `${rev ? 'face-up' : 'face-down'}: card is still gliding home`);
    await T('touchStart', [{x: q.x, y: q.y, id: 61}]); await sleep(60); await T('touchEnd', []); await sleep(1800);
    const t1 = await tileState(q.id), s1 = await snap();
    if (rev) c.ok(!t1.active, 'face-up card tapped mid-glide goes to the cage', {t0, t1});
    else c.ok(!t1.active || (t1.revealed && t1.flips === t0.flips + 1), 'face-down card tapped mid-glide takes the normal flip turn', {t0, t1});
    c.ok(s1.ghosts === 0 && s1.lifted === 0 && !s1.peek, `${rev ? 'face-up' : 'face-down'}: no drag copy left`, s1);
    if ((await b.evaluate(`state.tray.length`)) >= 3) { await b.evaluate(`(undo(),undo(),1)`); await sleep(1500) }
  }

  // Paul 12-17 (first try at the fix above broke this): letting go of a drag over nothing puts the card back, never in the cage,
  // also when it was grabbed again mid-glide and let go, and when the drag ends back near where it started.
  c.section('let go = back in its spot');
  for (const [what, moves] of [['drag and let go', [[50, 60]]], ['drag, let go, grab again mid-glide, let go', [[50, 60], [-40, 30]]], ['drag out and back to the start, let go', [[60, 70], [-60, -70]]]]) {
    const q = await findRev(true); if (!q) continue; const t0 = await tileState(q.id), cage0 = await b.evaluate(`state.tray.length`);
    let at = {x: q.x, y: q.y};
    for (const [i, [dx, dy]] of moves.entries()) {
      if (what.startsWith('drag out') && i) { for (let k = 1; k <= 6; k++) { await T('touchMove', [{x: at.x + dx * k / 6, y: at.y + dy * k / 6, id: 70}]); await sleep(25) } continue }
      if (i) { await sleep(150); const g = await b.evaluate(`(()=>{const g=document.querySelector('#dragLayer .drag-ghost.settling');if(!g)return 'null';const r=g.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`).then(JSON.parse); if (g) at = g }
      await T('touchStart', [{x: at.x, y: at.y, id: 70 + i}]); for (let k = 1; k <= 6; k++) { await T('touchMove', [{x: at.x + dx * k / 6, y: at.y + dy * k / 6, id: 70 + i}]); await sleep(25) }
      at = {x: at.x + dx, y: at.y + dy}; if (!what.startsWith('drag out')) await T('touchEnd', []);
    }
    if (what.startsWith('drag out')) await T('touchEnd', []);
    await sleep(1800); const t1 = await tileState(q.id), cage1 = await b.evaluate(`state.tray.length`), s1 = await snap();
    c.ok(t1.active && cage1 === cage0 && s1.ghosts === 0 && s1.lifted === 0, `${what}: card back in its spot, not caged`, {t1, cage0, cage1, s1});
  }

  c.section('normal play still works');
  const pair = await b.evaluate(`(()=>{const isFree=t=>t&&t.active&&t.revealed&&![KEVIN,JOKER,POLY].includes(t.symbol)&&!(t.blockers||[]).some(b=>state.tiles.find(x=>x.id===b)?.active);const f=[...document.querySelectorAll('#board .board-tile')].map(n=>tileOf(n)).filter(isFree);const by={};for(const t of f)(by[t.symbol]??=[]).push(t.id);return JSON.stringify(Object.values(by).find(a=>a.length>=2)||null)})()`).then(JSON.parse);
  if (pair) { const pos = id => b.evaluate(`(()=>{const r=document.querySelector('#board [data-id="${id}"]').getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`).then(JSON.parse);
    const a1 = await pos(pair[0]), a2 = await pos(pair[1]); before = await snap();
    await T('touchStart', [{x: a1.x, y: a1.y, id: 20}, {x: a2.x, y: a2.y, id: 21}]); await sleep(80); await T('touchEnd', []); await sleep(2500);
    const s = await snap(); c.ok(s.active === before.active - 2, 'two-finger pair clears the pair', {before: before.active, after: s.active}) }
  else c.ok(true, 'two-finger pair (no free pair on this board, skipped)');
  before = await snap(); p = await freeCard(); await T('touchStart', [{x: p.x, y: p.y, id: 30}]); await sleep(60); await T('touchEnd', []); await sleep(1500);
  let s = await snap(); c.ok(s.active === before.active - 1 && s.cage === before.cage + 1, 'a tap sends the card to the cage', {before, s});
  before = s; p = await freeCard();
  const tr = await b.evaluate(`(()=>{const r=document.querySelector('#tray, .tray').getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`).then(JSON.parse);
  await drag(p, 31, tr.x - p.x, tr.y - p.y, 12); await T('touchEnd', []); await sleep(2000);
  s = await snap(); c.ok(s.active === before.active - 1 && s.cage === before.cage + 1 && s.ghosts === 0, 'dragging a card into the cage plays it', {before, s});
  // A match in the cage: tap a free card whose symbol is already caged (or any two of a kind).
  before = s;
  const mate = await b.evaluate(`(()=>{const isFree=t=>t&&t.active&&t.revealed&&![KEVIN,JOKER,POLY].includes(t.symbol)&&!(t.blockers||[]).some(b=>state.tiles.find(x=>x.id===b)?.active);const caged=new Set((state.tray||[]).map(x=>x.symbol));const n=[...document.querySelectorAll('#board .board-tile')].find(n=>{const t=tileOf(n);return isFree(t)&&caged.has(t.symbol)});if(!n)return 'null';const r=n.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`).then(JSON.parse);
  if (mate) { await T('touchStart', [{x: mate.x, y: mate.y, id: 40}]); await sleep(60); await T('touchEnd', []); await sleep(2200); s = await snap(); c.ok(s.cage === before.cage - 1 && s.active === before.active - 1, 'a caged match clears the pair', {before, s}) }
  else c.ok(true, 'caged match (no matching free card on this board, skipped)');

  c.section('boosters after play, home and back');
  const exp2 = await b.evaluate(`[state.undosLeft+progress.bank.undo,state.shufflesLeft+progress.bank.shuffle,state.hintsLeft+progress.bank.hint].join(' ')`);
  c.ok(await badges() === exp2, 'mid-level totals', {shown: await badges(), exp: exp2});
  await b.evaluate(`(showHome(),1)`); await sleep(800); await b.evaluate(`(document.querySelector('#homePlay').click(),1)`); await sleep(2500);
  const exp3 = await b.evaluate(`[state.undosLeft+progress.bank.undo,state.shufflesLeft+progress.bank.shuffle,state.hintsLeft+progress.bank.hint].join(' ')`);
  c.ok(await badges() === exp3, 'after home and back', {shown: await badges(), exp: exp3});
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
