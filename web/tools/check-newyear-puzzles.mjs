// New Year's Tournament puzzle set (Paul 2026-12-17): 17 Christmas-card puzzles open for everyone when the tournament starts
// (NYT.starts); while it runs every other puzzle is paused (no pieces drop into it, no placing, PAUSED in the gallery), so pieces only go
// to the set. After the season (Jan 6) the set's puzzles never started close; started ones stay until finished.
// The page's clock is shifted (Date) to each moment. Supabase blocked. Run from web/: node tools/check-newyear-puzzles.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync, mkdirSync} from 'node:fs';
const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const c = checker('check-newyear-puzzles');
async function at(iso, fn) {
  const b = await startBrowser({width: 430, height: 932});
  try {
    await b.send('Emulation.setDeviceMetricsOverride', {width: 430, height: 932, deviceScaleFactor: 2, mobile: true});
    await b.send('Page.addScriptToEvaluateOnNewDocument', {source: `(()=>{const D=Date,off=D.parse('${iso}')-D.now();class F extends D{constructor(...a){super(...(a.length?a:[D.now()+off]))}static now(){return D.now()+off}}window.Date=F})()`});
    await b.go();
    await b.evaluate(`(localStorage.clear(),1)`); await b.go();
    await b.evaluate(`(()=>{Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:120,mapIntro:true});saveProgress();document.querySelectorAll('.dialog.show,.overlay.show').forEach(e=>e.classList.remove('show'));$('#welcome').hidden=true;return 1})()`);
    const shot = async name => { if (SHOTS) writeFileSync(`${SHOTS}/${name}.png`, Buffer.from((await b.send('Page.captureScreenshot', {format: 'png'})).data, 'base64')) };
    await fn(b, shot);
  } finally { await b.close() }
}
const NY = `PUZZLES.filter(e=>e.series==='newyear').map(e=>e.key)`;
// A player mid-way through an old puzzle (bg3: 5 found, 3 placed) and with 2 loose pieces in it.
const SEED = `(()=>{const p=puzzleSave();p.got.bg3=[0,1,2,3,4];p.placed.bg3=[0,1,2];saveProgress();return 1})()`;

await at('2026-12-20T12:00:00Z', async (b) => {
  await b.evaluate(SEED);
  const r = JSON.parse(await b.evaluate(`JSON.stringify({ny:${NY}.length,open:puzzlesOpen().filter(e=>e.series==='newyear').length,paused:puzzlePaused('bg3'),cur:currentPuzzle(),wait:piecesWaiting()})`));
  c.ok(r.ny === 17, '17 puzzles in the set', r.ny);
  c.ok(r.open === 0, 'Dec 20: the set is not open yet', r);
  c.ok(!r.paused && r.cur != null && r.wait >= 2, 'Dec 20: nothing paused, pieces still drop and count', r);
});

await at('2026-12-27T12:00:00Z', async (b, shot) => {
  await b.evaluate(SEED);
  const r = JSON.parse(await b.evaluate(`JSON.stringify((()=>{const cur=currentPuzzle();const got=[];for(let i=0;i<14;i++){const a=awardPiece();if(a)got.push(a.n)}
    return{open:puzzlesOpen().filter(e=>e.series==='newyear').length,paused:puzzlePaused('bg3'),nyPaused:puzzlePaused('nyt-capuchin'),cur,got:[...new Set(got)],wait:piecesWaiting(),bg3:puzzleSave().got.bg3.length}})())`));
  c.ok(r.open === 17, 'Dec 27: all 17 open', r.open);
  c.ok(r.paused && !r.nyPaused, 'Dec 27: old puzzles paused, the set is not', r);
  c.ok(String(r.cur).startsWith('nyt-') && r.got.every(n => String(n).startsWith('nyt-')), 'Dec 27: every new piece goes to the set', r.got);
  c.ok(r.bg3 === 5, 'Dec 27: the old puzzle keeps its pieces', r.bg3);
  c.ok(r.wait === 14, 'Dec 27: the badge counts only the set’s loose pieces (old loose ones paused)', r.wait);
  // The paused old puzzle: tray says paused and offers the set; gallery shows PAUSED and the NEW YEAR'S section.
  await b.evaluate(`(openPuzzle({mode:'mine'}),1)`); await sleep(1500);
  await b.evaluate(`(pz.mode='mine',pz.n='bg3',renderPuzzle(),1)`); await sleep(800);
  const t = JSON.parse(await b.evaluate(`JSON.stringify({msg:$('#pzTray .pz-paused b')?.textContent||null,btn:$('#pzTray .pz-paused button')?.textContent||null,slots:$('#pzTray').querySelectorAll('.pz-slot,.pz-piece').length})`));
  await shot('ny-paused-tray');
  c.ok(t.msg && /Paused/.test(t.msg) && t.btn === 'MERRY MONKEYS', 'paused puzzle: message and MERRY MONKEYS button, no pieces to drag', t);
  await b.evaluate(`($('#pzTray .pz-paused button').click(),1)`); await sleep(600);
  c.ok(String(await b.evaluate(`pz.n`)).startsWith('nyt-'), 'the button opens a New Year’s puzzle', await b.evaluate(`pz.n`));
  await b.evaluate(`(openPzGallery(),1)`); await sleep(800);
  const g = JSON.parse(await b.evaluate(`JSON.stringify({secs:[...document.querySelectorAll('#pzgList .pzg-sec')].map(s=>s.firstChild.textContent),pausedTags:document.querySelectorAll('#pzgList .pzg-paused').length,nyTiles:[...document.querySelectorAll('#pzgList .pzg-sec')].find(s=>s.firstChild.textContent.startsWith('MERRY'))?.nextElementSibling?.children.length})`));
  await shot('ny-gallery');
  c.ok(g.secs.some(s => s.startsWith('MERRY MONKEYS')), 'gallery has a MERRY MONKEYS section', g.secs);
  c.ok(g.nyTiles === 17, 'with all 17', g.nyTiles);
  c.ok(g.pausedTags >= 1, 'old in-progress puzzle tagged PAUSED', g.pausedTags);
  await b.evaluate(`(setLanguage('es'),openPzGallery(),1)`); await sleep(500);
  const es = await b.evaluate(`[...document.querySelectorAll('#pzgList .pzg-paused')][0]?.textContent`);
  c.ok(es && es !== 'PAUSED', 'Spanish PAUSED tag', es);
});

await at('2027-01-02T12:00:00Z', async (b) => {
  await b.evaluate(SEED);
  const r = JSON.parse(await b.evaluate(`JSON.stringify({paused:puzzlePaused('bg3'),open:puzzlesOpen().filter(e=>e.series==='newyear').length})`));
  c.ok(!r.paused, 'Jan 2: tournament over, old puzzles playable again', r);
  c.ok(r.open === 17, 'Jan 2: still Christmas season, the set stays open', r.open);
});

await at('2027-01-10T12:00:00Z', async (b) => {
  await b.evaluate(`(()=>{const p=puzzleSave();p.got['nyt-gibbon']=[0,1,2];p.placed['nyt-gibbon']=[0];saveProgress();return 1})()`);
  const r = JSON.parse(await b.evaluate(`JSON.stringify({open:puzzlesOpen().filter(e=>e.series==='newyear').map(e=>e.key),cur:currentPuzzle()})`));
  c.ok(r.open.length === 1 && r.open[0] === 'nyt-gibbon', 'Jan 10: never-started ones retired, the started one stays', r.open);
});
process.exit(c.end() ? 1 : 0);
