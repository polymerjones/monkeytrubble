// Troop Tournaments end to end in the Social Lab (fake server, time warp; Supabase blocked by the harness): create with friends,
// friends join and play, your levels and puzzles score once (re-sent syncs don't double), an incoming invite needs JOIN, warp to
// the deadline, results freeze, claim once with the reward, celebration. Saves screenshots to $SHOTS if set.
// Run from web/: node tools/check-tourney.mjs      (SHOTS=/some/dir to keep screenshots)
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync} from 'node:fs';

const b = await startBrowser(), c = checker('check-tourney'), SHOTS = process.env.SHOTS;
const shot = async name => { if (!SHOTS) return; const r = await b.send('Page.captureScreenshot', {format: 'png'}); writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(r.data, 'base64')) };
try {
  await b.send('Emulation.setDeviceMetricsOverride', {width: 430, height: 932, deviceScaleFactor: 2, mobile: true});
  await b.go();
  await b.evaluate(`localStorage.setItem('monkeyTrubble.lab','1'),['monkeyTrubble.lab.server','monkeyTrubble.lab.save.v1','monkeyTrubble.lab.clock'].forEach(k=>localStorage.removeItem(k))`);
  await b.go();
  const on = await b.evaluate(`labReady.then(r=>!!r&&LAB)`);
  c.ok(on, 'Social Lab is on'); if (!on) throw new Error('lab not on: stopping');
  await b.evaluate(`(()=>{progress.player={id:crypto.randomUUID(),secret:crypto.randomUUID(),name:'Paul'};Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:40,mapIntro:true,bank:{undo:10,shuffle:10,hint:10}});saveProgress();return syncProfile()})()`);
  const A = a => b.evaluate(`(window.__lab.A.${a}(),window.__labPoke(),1)`).then(() => sleep(500));
  await A('addFriend'); await A('addFriend'); await A('addFriend');
  await b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),showHome?.(),renderHome(),1)`); await sleep(800);
  c.ok(await b.evaluate(`document.querySelector('#homeTourney').hidden||document.querySelector('#homeTourney').dataset.view==='official'`), 'no friend-tournament chip before any tournament (the official one may announce itself)');

  c.section('create');
  await b.evaluate(`(openTourney(),1)`); await sleep(800); await shot('1-intro');
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/START ONE/.test(x.textContent)).click()`); await sleep(900);
  const boxes = await b.evaluate(`document.querySelectorAll('#tourneyBody input[type=checkbox]').length`);
  c.ok(boxes === 3, 'friend picker lists the 3 friends', boxes);
  await b.evaluate(`(()=>{const cbs=[...document.querySelectorAll('#tourneyBody input[type=checkbox]')];cbs[0].click();cbs[1].click();return 1})()`); await shot('2-picker');
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/START THE TOURNAMENT/.test(x.textContent)).click()`); await sleep(1200);
  let st = await b.evaluate(`JSON.stringify(tourneyNow())`).then(JSON.parse);
  c.ok(st?.status === 'live' && st.my_status === 'joined' && st.standings.length === 1 && st.invited.length === 2, 'tournament is live: you joined, 2 invited', st && {s: st.status, m: st.my_status, n: st.standings.length, i: st.invited?.length});
  c.ok(Date.parse(st.ends_at) - Date.parse(st.starts_at) === 5 * 864e5, 'runs exactly 5 days');

  c.section('friends join, everyone plays');
  await A('botsJoin'); await A('botsPlay');
  await b.evaluate(`(()=>{progress.level+=3;const p=puzzleSave();p.placed.poly=[...new Set([...(p.placed.poly||[]),0,1,2,3,4,5,6,7,8,9,10,11])];if(!p.done.includes('poly'))p.done.push('poly');saveProgress();return syncProfile()})()`); await sleep(900);
  st = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify(tourneyNow()))`).then(JSON.parse);
  const me = st.standings.find(x => x.me);
  c.ok(st.standings.length === 3, 'both friends joined', st.standings.length);
  c.ok(me.levels === 3 && me.points === 30 + me.pieces * 3 + me.puzzles * 25, 'your new levels and puzzles score', me);
  await b.evaluate(`syncProfile()`); await b.evaluate(`syncProfile()`); await sleep(600);
  const me2 = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify(tourneyNow().standings.find(x=>x.me)))`).then(JSON.parse);
  c.ok(me2.points === me.points, 're-sent syncs do not count twice', {before: me.points, after: me2.points});
  await b.evaluate(`(progress.level=Math.max(1,progress.level-2),saveProgress(),syncProfile())`); await sleep(500);
  const me3 = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify(tourneyNow().standings.find(x=>x.me)))`).then(JSON.parse);
  c.ok(me3.points === me.points, 'replaying older levels adds nothing', me3.points);
  c.section('level points by how well it went (2026-12-04)');
  const tp = await b.evaluate(`JSON.stringify({par40:tourneyLevelPts(40,levelPoints(40,levelPar(40),0)),wr327:tourneyLevelPts(327,8088),slow:tourneyLevelPts(100,levelPoints(100,levelPar(100)*3,8))})`).then(JSON.parse);
  c.ok(tp.par40 === 10 && tp.wr327 === 20 && tp.slow === 5, 'par = 10, Paul\'s 0:36 world record = 20, slow with help = 5', tp);
  await b.evaluate(`(()=>{progress.level+=2;const L=progress.level;progress.tourneyLv=[[L,20],[L+1,5]];progress.level+=2;saveProgress();return syncProfile()})()`); await sleep(900);
  const me4 = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify({me:tourneyNow().standings.find(x=>x.me),q:progress.tourneyLv.length,on:progress.tourneyScaled}))`).then(JSON.parse);
  c.ok(me4.me.points === me.points + 25 && me4.me.levels === 5, 'a 20 and a 5 add 25 (not 20)', {before: me.points, after: me4.me.points, levels: me4.me.levels});
  c.ok(me4.q === 0 && me4.on === true, 'queue sent, app knows the server scores by quality', me4);
  await b.evaluate(`(()=>{const L=progress.level;progress.tourneyLv=[[L-2,20],[L-1,20],[L,20]];saveProgress();return syncProfile()})()`); await sleep(900);
  const me5 = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify(tourneyNow().standings.find(x=>x.me)))`).then(JSON.parse);
  c.ok(me5.points === me4.me.points, 'resent or not-yet-reached levels add nothing', {before: me4.me.points, after: me5.points});
  await b.evaluate(`(openTourney(),1)`); await sleep(900); await shot('3-standings');
  await b.evaluate(`(closeTourney(),renderHome(),1)`); await sleep(600);
  const chip = await b.evaluate(`document.querySelector('#homeTourney').hidden?'hidden':document.querySelector('#homeTourney').textContent`);
  c.ok(/of 3/.test(chip) && /LEFT/.test(chip), 'home chip shows place and countdown', chip); await shot('4-home-chip');

  c.section('an invite while you are in one');
  await A('tourneyInviteMe'); await sleep(400);
  st = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify(tourneyNow()))`).then(JSON.parse);
  c.ok(st.my_status === 'invited', 'the invite shows first, not auto-joined', st.my_status);
  const n = await b.evaluate(`lbCall('my_news',lbAuth()).then(n=>JSON.stringify(n.tourney))`).then(JSON.parse);
  c.ok(n?.invites === 1, 'news carries the tournament invite', n);
  await b.evaluate(`(openTourney(),1)`); await sleep(700); await shot('5-invite');
  // One live tournament at a time: you're in your own, so the invite says so and offers only No thanks.
  const inv = await b.evaluate(`JSON.stringify({text:$('#tourneyBody').textContent,join:[...document.querySelectorAll('#tourneyBody button')].some(x=>/JOIN THE TOURNAMENT/.test(x.textContent))})`).then(JSON.parse);
  c.ok(!inv.join && /already in a tournament/.test(inv.text), 'already in one: no JOIN, says why', inv);
  const other = await b.evaluate(`refreshTourneys(true).then(()=>tr.state.tourneys.find(t=>t.host.name!=='Paul').id)`);
  c.ok(await b.evaluate(`lbCall('tourney_answer',{...lbAuth(),p_tourney:${other},p_join:true})`) === 'busy', 'the server refuses a second one too');
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/No thanks/.test(x.textContent)).click()`); await sleep(1000);
  st = await b.evaluate(`JSON.stringify(tr.state.tourneys.find(t=>t.id===${other})||null)`).then(JSON.parse);
  c.ok(!st || st.my_status === 'declined', 'No thanks declines it', st?.my_status);
  await b.evaluate(`(closeTourney(),1)`);

  c.section('time warp to the end, claim once');
  await b.evaluate(`(window.__lab.warp(5*864e5+120e3),window.__labPoke(),1)`); await sleep(900);
  await b.evaluate(`(progress.level+=5,saveProgress(),syncProfile())`); await sleep(700);
  const mine = await b.evaluate(`refreshTourneys(true).then(()=>JSON.stringify(tr.state.tourneys.find(t=>t.host.name==='Paul')))`).then(JSON.parse);
  c.ok(mine.status === 'finished', 'deadline passed: finished');
  c.ok(mine.standings.find(x => x.me).points === me5.points, 'levels after the deadline do not count', mine.standings.find(x => x.me).points);
  await b.evaluate(`(renderHome(),1)`); await sleep(500);
  const chip2 = await b.evaluate(`document.querySelector('#homeTourney').textContent`);
  c.ok(/over/i.test(chip2), 'home chip says it is over', chip2);
  const bank0 = await b.evaluate(`JSON.stringify(progress.bank)`).then(JSON.parse);
  await b.evaluate(`(openTourney(${mine.id}),1)`); await sleep(800);
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/SEE WHO WON/.test(x.textContent)).click()`); await sleep(1500); await shot('6-celebration');
  const cel = await b.evaluate(`document.querySelector('#tourneyBody .t-win')?.textContent||''`);
  c.ok(/WON|finished/.test(cel), 'celebration shows the result', cel);
  const bank1 = await b.evaluate(`JSON.stringify(progress.bank)`).then(JSON.parse);
  c.ok(bank1.undo > bank0.undo, 'reward landed in the bank', {bank0, bank1});
  const dup = await b.evaluate(`lbCall('tourney_claim',{...lbAuth(),p_tourney:${mine.id}}).then(r=>JSON.stringify(r))`).then(JSON.parse);
  c.ok(dup.ok === false, 'a second claim is refused');

  c.section('medals, champion monkey, chest');
  c.ok(bank1.undo - bank0.undo === 10 && bank1.hint - bank0.hint === 8, 'winner prize is 10 undo / 8 owl eyes', {bank0, bank1});
  const med = await b.evaluate(`JSON.stringify(progress.medals)`).then(JSON.parse);
  c.ok(med?.gold === 1, 'a gold medal is saved', med);
  c.ok(/GOLD MEDAL/.test(cel) && /Champion/.test(cel), 'celebration names the medal and the champion monkey', cel);
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/champion monkey/i.test(x.textContent)).click()`); await sleep(900);
  const av = await b.evaluate(`JSON.stringify({mine:progress.avatar,server:window.__lab.S?.players?.[progress.player.id]?.avatar??null})`).then(JSON.parse);
  c.ok(av.mine === 'CHAMP_TROOP', 'wearing the champion monkey sets the avatar', av);
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/OPEN YOUR CHEST/.test(x.textContent)).click()`); await sleep(1500);
  c.ok(await b.evaluate(`!document.querySelector('#chestScene').hidden`), 'the winner opens the big chest'); await shot('7-chest');
  for (let i = 0; i < 10 && !(await b.evaluate(`!!document.querySelector('#csActions .cs-collect')`)); i++) { await b.evaluate(`document.querySelector('#chestScene').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`); await sleep(500) }
  await sleep(1200); await b.evaluate(`document.querySelector('#csActions .cs-collect')?.click()`); await sleep(1500);
  const bank2 = await b.evaluate(`JSON.stringify(progress.bank)`).then(JSON.parse);
  c.ok(['undo', 'shuffle', 'hint'].reduce((a, k) => a + bank2[k] - bank1[k], 0) >= 2, 'the chest paid out', {bank1, bank2});
  const pick = await b.evaluate(`JSON.stringify({open:avatarChoices().includes('CHAMP_TROOP')})`).then(JSON.parse);
  c.ok(pick.open, 'the champion monkey is open in the picker');
  await b.evaluate(`(fillPlayerStats({...localRow(),id:progress.player.id},true),1)`);
  const stats = await b.evaluate(`document.querySelector('#lightboxStats .medals')?.textContent||''`);
  c.ok(/🥇 1/.test(stats) && /TOURNAMENT MEDALS/.test(stats), 'player card shows the medals', stats);
  await b.evaluate(`(showLeaders(),1)`); await sleep(2500); await shot('8-board');
  const rows = await b.evaluate(`[...document.querySelectorAll('#leadersList .lb-row small')].map(x=>x.textContent).join('|')`);
  c.ok(/🥇/.test(rows), 'board rows show medals', rows.slice(0, 200));
  await b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),$('#leaders')?.classList.add('hidden'),1)`);

  c.section('ties share first');
  await b.evaluate(`(window.__lab.resetClock(),1)`);
  await b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),1)`);
  const tie = await b.evaluate(`(async()=>{const f=fr.home?.friends?.filter(x=>x.id!==progress.player.id).map(x=>x.id)||(await fetchFriendsHome()).friends.filter(x=>x.id!==progress.player.id).map(x=>x.id);
    window.__lab.state().tourneys.forEach(t=>{t.ends=Math.min(t.ends,window.__lab.now()-1)});const r=await lbCall('tourney_create',{...lbAuth(),p_friends:f.slice(0,1),p_name:'Tie'});window.__lab.A.botsJoin();const st=await lbCall('tourney_state',lbAuth());const t=st.tourneys.find(x=>x.id===r.id);return JSON.stringify(t.standings.map(s=>s.place))})()`).then(JSON.parse);
  c.ok(tie.length === 2 && tie.every(p => p === 1), 'equal points share 1st place', tie);
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
