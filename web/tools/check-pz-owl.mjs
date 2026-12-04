// Puzzle screen fits a phone with 30+ puzzles (ALL button on screen), and Owl Eyes never linger off their cards (Paul 2026-12-04).
// Run from web/: node tools/check-pz-owl.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
const b = await startBrowser({width: 393, height: 852}), c = checker('check-pz-owl');
try {
  await b.go();
  c.section('puzzle screen, every puzzle open');
  await b.evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(SAVE_KEY))||freshProgress();s.level=327;s.puzzle={got:{poly:[0,1,2,3,4,5,6,7,8,9,10,11]},placed:{poly:[0,1]},levels:[],done:[],starter:true};localStorage.setItem(SAVE_KEY,JSON.stringify(s))})()`); await b.go();
  const r = await b.evaluate(`(openPuzzle(),new Promise(res=>setTimeout(()=>{const W=innerWidth,all=$('#pzAll').getBoundingClientRect(),sc=$('#puzzleScreen'),d=$('#pzDots');res(JSON.stringify({W,open:puzzlesOpen().length,allR:all.right,allW:all.width,scroll:sc.scrollWidth,dots:d.children.length,dotsR:d.getBoundingClientRect().right,tray:$('#pzTray').getBoundingClientRect().right}))},600)))`).then(JSON.parse);
  c.ok(r.open > 13, 'more puzzles than dots', r.open);
  c.ok(r.allW > 0 && r.allR <= r.W, 'ALL button on screen', r);
  c.ok(r.scroll <= r.W && r.dotsR <= r.W && r.tray <= r.W, 'nothing wider than the phone', r);
  c.ok(r.dots <= 13, 'dots windowed', r.dots);
  await b.evaluate(`closePuzzle()`);
  c.section('owl eyes follow their cards and never orphan');
  const o = await b.evaluate(`(async()=>{startLevel(327);await new Promise(r=>setTimeout(r,2500));state.hintsLeft=3;useHint();await new Promise(r=>setTimeout(r,400));
    const near=()=>[...hintEyes].every(([k,e])=>{const n=k==='slot'?tray.children[state.hintSlot]:board.querySelector('[data-id="'+k+'"]'),r=n.getBoundingClientRect(),x=parseFloat(e.style.left);return x>=r.left-1&&x<=r.right+1});
    const a=near(),stray=document.createElement('div');stray.className='hint-eyes';document.body.append(stray);
    for(const n of board.querySelectorAll('.board-tile'))n.style.left=(parseFloat(n.style.left)+40)+'px';render();await new Promise(r=>setTimeout(r,100));
    const n0=document.querySelectorAll('.hint-eyes').length,b2=near();clearHint(true);await new Promise(r=>setTimeout(r,1200));
    return JSON.stringify({a,b2,n0,eyes:hintEyes.size,left:document.querySelectorAll('.hint-eyes').length})})()`).then(JSON.parse);
  c.ok(o.a, 'eyes sit on their cards', o);
  c.ok(o.n0 <= 3, 'stray eyes swept', o);
  c.ok(o.eyes === 0 && o.left === 0, 'all eyes gone after the hint clears', o);
  c.section('spamming Owl Eyes');
  const sp = await b.evaluate(`(async()=>{state.hintsLeft=3;for(let i=0;i<5;i++){$('#hint').click();await new Promise(r=>setTimeout(r,60))}await new Promise(r=>setTimeout(r,800));
    const showing=document.querySelectorAll('.hint-eyes:not(.fading)').length,left=state.hintsLeft;clearHint(true);await new Promise(r=>setTimeout(r,1200));return JSON.stringify({showing,left,after:document.querySelectorAll('.hint-eyes').length})})()`).then(JSON.parse);
  c.ok(sp.left === 2, 'five taps spend one Owl Eyes', sp);
  c.ok(sp.showing <= 3 && sp.after === 0, 'one hint worth of eyes, none left after', sp);
} finally { await b.close(); c.end(); }
