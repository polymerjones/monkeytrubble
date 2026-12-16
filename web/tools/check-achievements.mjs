// Puzzle trophies + review requests (1.1.9). A fake `review` bridge records every ask (sessionStorage, so it survives reloads).
// Run from web/: node tools/check-achievements.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';

const b = await startBrowser(), c = checker('check-achievements');
const DAY = 864e5;
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', {source: `window.webkit={messageHandlers:{review:{postMessage:m=>{const a=JSON.parse(sessionStorage.asks||'[]');a.push(m);sessionStorage.asks=JSON.stringify(a)}}}}`});
  const asks = () => b.evaluate(`JSON.parse(sessionStorage.asks||'[]').length`);
  const st = () => b.evaluate(`JSON.stringify({rev:progress.review,seen:progress.ach?.seen||{},log:progress.achLog||[],n:puzzlesFinished(),pend:reviewPending,show:!$('#achShow').hidden})`).then(JSON.parse);
  // A save with a player and today's welcome seen, so home is calm (no name dialog / welcome in front).
  const seed = async (extra = {}) => { await b.go(); await b.evaluate(`sessionStorage.removeItem('asks');localStorage.setItem(SAVE_KEY,JSON.stringify(Object.assign(freshProgress(),{player:{id:'00000000-0000-0000-0000-00000000test',name:'CHECK'},welcomeDay:localDate(),annSeen:welcomeCards(false).map(x=>x.id),remindAsked:true},${JSON.stringify(extra)})))`); await b.go(); await b.evaluate(`(!$('#welcome').hidden&&closeWelcome(),1)`); await sleep(600) };
  const dismiss = async () => { await b.until(`!$('#achShow').hidden`, 6000, 'the trophy celebration'); await sleep(1600); await b.evaluate(`$('#achShow').click()`); await b.until(`$('#achShow').hidden`, 2000, 'the celebration to close') };
  const finish = (k, wait = 2400) => b.evaluate(`(()=>{puzzleSave().done.push(${JSON.stringify(k)});achPuzzleDone(${JSON.stringify(k)});return 1})()`).then(() => sleep(wait));

  c.section('new player');
  await seed();
  let s = await st();
  c.ok(s.rev && s.rev.since === '1.1.9' && s.rev.count === 0 && s.rev.asks.length === 0, 'review counter starts at 0 on 1.1.9', s.rev);
  c.ok(!s.show, 'no celebration with no puzzles finished');
  await finish('poly'); await dismiss(); s = await st();
  c.ok(s.seen.pz1 && !s.seen.pz3, 'first puzzle → PUZZLE ROOKIE', s.seen);
  c.ok(s.log.some(x => x.ev === 'ach_unlock' && x.id === 'pz1'), 'unlock logged on the device', s.log);
  c.ok(await asks() === 0, 'no review ask after 1 puzzle');
  await finish(1); c.ok(await asks() === 0, 'no ask after 2');
  await finish(2, 0); await dismiss(); await sleep(400); s = await st();
  c.ok(s.seen.pz3, 'third puzzle → PUZZLE MEISTER');
  c.ok(await asks() === 1 && s.rev.asks.length === 1 && s.rev.asks[0].count === 3, 'review asked once, after the celebration closed', s.rev.asks);
  c.ok(s.log.some(x => x.ev === 'review_ask'), 'ask logged');
  await b.go(); await sleep(3000); s = await st();
  c.ok(!s.show && s.rev.asks.length === 1, 'reload: no repeat celebration, attempt kept');

  c.section('duplicates');
  await finish(2, 300); s = await st();
  c.ok(s.rev.count === 3 && s.n === 3, 'the same painting twice counts once', {count: s.rev.count, n: s.n});
  await b.evaluate(`(progress.sharedDone=['together-1'],1)`); await finish('together-1', 300); s = await st();
  c.ok(s.n === 4 && s.rev.count === 4, 'a shared painting counts once', {n: s.n, count: s.rev.count});

  c.section('second ask: 15 more, 90 days, newer version');
  await b.evaluate(`(()=>{for(let i=0;i<15;i++){const k='x'+i;puzzleSave().done.push(k);achPuzzleDone(k)}return 1})()`);
  await sleep(2600); if (await b.evaluate(`!$('#achShow').hidden`)) await dismiss(); await sleep(400);
  c.ok(await asks() === 1, '15 more within 90 days: no ask');
  await b.evaluate(`(progress.review.asks[0].at-=91*${DAY},1)`); await finish('y1'); if (await b.evaluate(`!$('#achShow').hidden`)) await dismiss();
  c.ok(await asks() === 1, '90 days passed but same version: no ask');
  await b.evaluate(`(progress.review.asks[0].ver='1.1.8',1)`); await finish('y2'); await sleep(300);
  s = await st(); c.ok(await asks() === 2 && s.rev.asks.length === 2, 'newer version: second ask', {asks:s.rev.asks,count:s.rev.count,pend:s.pend,calm:await b.evaluate('reviewCalm()'),due:await b.evaluate('reviewDue(achReal())')});
  await b.evaluate(`(progress.review.asks.forEach(a=>{a.at-=200*${DAY};a.ver='1.0'}),1)`);
  await b.evaluate(`(()=>{for(let i=0;i<31;i++){const k='z'+i;puzzleSave().done.push(k);progress.review.keys.push(k);progress.review.count++}return 1})()`);
  await finish('z-last'); if (await b.evaluate(`!$('#achShow').hidden`)) await dismiss(); await sleep(300);
  c.ok(await asks() === 3, 'third ask after 30 more + 90 days + newer version');
  await b.evaluate(`(progress.review.asks.forEach(a=>{a.at=Date.now()-100*${DAY};a.ver='1.0'}),progress.review.asks.push({at:Date.now()-95*${DAY},ver:'1.0',count:0}),1)`);
  await b.evaluate(`(progress.review.asks=progress.review.asks.slice(-3),progress.review.count+=40,1)`); await finish('cap'); await sleep(300);
  c.ok(await asks() === 3, 'never more than 3 in 365 days');

  c.section('existing player (30 done, from 1.1.8)');
  const keys = Array.from({length: 30}, (_, i) => `e${i}`);
  await seed({puzzle: {got: {}, placed: {}, levels: [], done: keys, starter: true}});
  await dismiss(); s = await st();
  c.ok(['pz1', 'pz3', 'pz10', 'pz25'].every(k => s.seen[k]) && !s.seen.pz50, 'four trophies earned retroactively', s.seen);
  c.ok(s.log.filter(x => x.ev === 'ach_retro').length === 4, 'logged as retro');
  const one = await b.evaluate(`JSON.stringify({name:$('#achName').textContent,shelf:$('#achShelf').children.length,more:$('#achMore').textContent})`).then(JSON.parse);
  c.ok(one.name === 'PUZZLE MASTER' && one.shelf === 4 && /3 more/.test(one.more), 'one consolidated show: top trophy + "and 3 more"', one);
  c.ok(s.rev.count === 0 && s.rev.keys.length === 30 && s.n === 30, 'lifetime 30 kept; review counter starts at 0', {count: s.rev.count, n: s.n});
  await b.go(); await sleep(3200); c.ok(!(await st()).show, 'no second retro celebration after reload');

  c.section('never during a level');
  await b.evaluate(`(progress.review.count=2,1)`);
  await b.evaluate(`($('#puzzleScreen').hidden=false,pz.inGame=true,$('#home').classList.add('hidden'),1)`);
  await finish('g1', 2600); s = await st();
  c.ok(await asks() === 0 && s.pend, 'puzzle finished from inside a level: ask waits', {pend: s.pend});
  await b.evaluate(`($('#puzzleScreen').hidden=true,pz.inGame=false,showHome(),1)`); await sleep(2200);
  c.ok(await asks() === 1, 'asked once home is back');

  c.section('dev sandbox never touches the save');
  const before = await b.evaluate(`JSON.stringify([progress.ach,progress.review,progress.achLog,progress.puzzle.done.length])`);
  await b.evaluate(`(achSim=achSimNew(),achSim.t0=achSim.now,achSim.puzzles=2,achSim.review.count=2,1)`);
  await b.evaluate(`(achSim.puzzles++,achSim.review.count++,achAfterPuzzle(),1)`); await dismiss(); await sleep(300);
  const sim = await b.evaluate(`JSON.stringify({asks:achSim.review.asks.length,seen:Object.keys(achSim.seen)})`).then(JSON.parse);
  c.ok(sim.asks === 1 && sim.seen.includes('pz3'), 'sandbox records its own ask and trophies', sim);
  c.ok(await asks() === 1, 'sandbox ask did not reach the store bridge');
  const after = await b.evaluate(`(achSim=null,JSON.stringify([progress.ach,progress.review,progress.achLog,progress.puzzle.done.length]))`);
  c.ok(before === after, 'real trophies, review state and log unchanged');

  c.section('player card + Spanish');
  const row = await b.evaluate(`(fillPlayerStats({score:1,rank:1,xp:0,level:2},true),JSON.stringify({imgs:document.querySelectorAll('#lightboxStats .trophies img').length,locked:document.querySelectorAll('#lightboxStats .trophies img.locked').length,cap:$('#lightboxStats .trophies small').textContent,done:[...$('#lightboxStats').children].find(d=>d.textContent.includes('PUZZLES DONE'))?.querySelector('b').textContent}))`).then(JSON.parse);
  c.ok(row.imgs === 6 && row.locked === 2 && /LEGEND · 31\/50/.test(row.cap), 'TROPHIES row: 6, two locked, next = LEGEND 31/50', row);
  c.ok(row.done === '31', 'PUZZLES DONE uses the same count', row.done);
  const esRow = await b.evaluate(`(()=>{const l=lang;lang='es';fillPlayerStats({score:1,rank:1,xp:0,level:2},true);const cap=document.querySelector('#lightboxStats .trophies small').textContent;const names=ACHIEVEMENTS.map(a=>loc(a.short));lang=l;return JSON.stringify({cap,names})})()`).then(JSON.parse);
  c.ok(esRow.cap === 'LEYENDA · 31/50', 'Spanish cabinet uses the short title', esRow.cap);
  c.ok(esRow.names.join() === 'NOVATO,AS,EXPERTO,MAESTRO,LEYENDA,GRAN MAESTRO', 'Spanish short titles (Paul 12-15)', esRow.names);
  const es = await b.evaluate(`JSON.stringify([...ACHIEVEMENTS.map(a=>a.name),...ACHIEVEMENTS.map(a=>a.short),'NEW TROPHY!','TAP TO CONTINUE','{0} puzzles finished','and {0} more trophies on your player card','and 1 more trophy on your player card','Look what you earned!','Look what you’ve earned!','See it on your player card','Your first puzzle finished!','EARNED','EVERY PUZZLE TROPHY!',RELEASE_NOTES.lines[0]].filter(k=>!window.ES_TEXT?.[k]))`).then(JSON.parse);
  c.ok(!es.length, 'every new line has Spanish', es);
  const art = await b.evaluate(`Promise.all(ACHIEVEMENTS.map(a=>fetch(a.art).then(r=>r.ok)))`);
  c.ok(art.every(Boolean), 'all six trophy images load');
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
