// Level title on the hero card (2026-12-04): a tap on the title dismisses it and never opens the hero card's lightbox underneath
// (Paul saw a placeholder flash); after the title, the hero card opens as usual; touching the board dismisses it at once.
// Run from web/: node tools/check-hero-title.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
const b = await startBrowser({width: 430, height: 932}), c = checker('check-hero-title');
try {
  await b.send('Emulation.setDeviceMetricsOverride', {width: 430, height: 932, deviceScaleFactor: 2, mobile: true});
  await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 1});
  await b.go();
  await b.evaluate(`(()=>{Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:47,mapIntro:true});progress.player=null;saveProgress();return 1})()`); await b.go();
  const start = lv => b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),progress.level=${lv},saveProgress(),playFromHome(),1)`);
  const tapAt = async sel => { const p = JSON.parse(await b.evaluate(`(()=>{const r=$('${sel}').getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
    await b.touch('touchStart', [{x: p.x, y: p.y}]); await sleep(60); await b.touch('touchEnd', []) };
  const st = () => b.evaluate(`JSON.stringify({up:heroTitleUp,lb:!$('#lightbox').hidden,op:+getComputedStyle($('#heroTitle')).opacity,kick:$('.hud .featured-kicker').textContent})`).then(JSON.parse);

  c.section('title shows on the hero card');
  await start(47); await sleep(200);
  let s = await st();
  c.ok(s.up && s.op > .9, 'title already fully up 0.2 s after the level starts', s);
  await sleep(800); s = await st();
  c.ok(s.up && s.op > .9 && /CHAPTER/.test(s.kick), 'title up, tab reads CHAPTER', s);
  c.ok(await b.evaluate(`$('#levelBanner').getAnimations().length===0&&getComputedStyle($('#levelBanner')).opacity==='0'`), 'old banner over the board stays hidden');

  c.section('tap the hero card during the title');
  await tapAt('#featuredArt'); await sleep(700);
  s = await st();
  c.ok(!s.lb, 'no lightbox (no placeholder flash)', s);
  c.ok(!s.up && s.op < .05 && /CURRENT CARD/.test(s.kick), 'title dismissed, tab back to CURRENT CARD', s);

  c.section('after the title, the hero card works as before');
  { const p = JSON.parse(await b.evaluate(`(()=>{const ids=new Set(state.tiles.filter(t=>t.active&&isFree(t)).map(t=>String(t.id)));const n=[...board.querySelectorAll('.board-tile')].find(n=>ids.has(n.dataset.id));const r=n.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
    await b.touch('touchStart', [{x: p.x, y: p.y}]); await sleep(60); await b.touch('touchEnd', []); await sleep(1200) }
  await tapAt('#featuredArt'); await sleep(900);
  s = await st();
  c.ok(s.lb, 'hero card opens its lightbox', s);
  await b.evaluate(`(closeLightbox({instant:true}),1)`);

  c.section('touching the board dismisses it at once');
  await b.evaluate(`(showHome(),1)`); await sleep(400); await start(48); await sleep(1000);
  c.ok((await st()).up, 'title up on the next level');
  const p = JSON.parse(await b.evaluate(`(()=>{const ids=new Set(state.tiles.filter(t=>t.active&&isFree(t)).map(t=>String(t.id)));const n=[...board.querySelectorAll('.board-tile')].find(n=>ids.has(n.dataset.id));const r=n.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
  await b.touch('touchStart', [{x: p.x, y: p.y}]); await sleep(60); await b.touch('touchEnd', []); await sleep(250);
  s = await st();
  c.ok(!s.up && s.op < .05, 'title gone within 0.25 s of the first tap', s);
  c.ok(await b.evaluate(`state.tray.length+state.tiles.filter(t=>t.revealed).length>0`), 'the tap still played the card');
} finally { await b.close(); process.exitCode = c.end() ? 1 : 0 }
