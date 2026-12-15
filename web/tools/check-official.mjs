// The official New Year's Tournament end to end in the Social Lab (fake server, time warp; Supabase blocked by the harness):
// coming up (chip, welcome card, Settings switch), auto-join when it starts, leave keeps points / play while out counts nothing /
// rejoin carries on, others play, the end, claim once with the 1st-place prize and the award avatar.
// Run from web/: node tools/check-official.mjs      (SHOTS=/some/dir to keep screenshots; W=320 H=693 for another size)
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync} from 'node:fs';

const W = +process.env.W || 430, H = +process.env.H || 932;
const b = await startBrowser({width: W, height: H}), c = checker('check-official'), SHOTS = process.env.SHOTS;
const shot = async name => { if (!SHOTS) return; const r = await b.send('Page.captureScreenshot', {format: 'png'}); writeFileSync(`${SHOTS}/official-${name}-${W}x${H}.png`, Buffer.from(r.data, 'base64')) };
const O = () => b.evaluate(`refreshTourneys(true).then(()=>new Promise(r=>setTimeout(r,700))).then(()=>refreshTourneys(true)).then(()=>JSON.stringify(officialNow()))`).then(JSON.parse);
const myPts = o => o?.standings.find(x => x.me)?.points ?? 0;
const play = n => b.evaluate(`(()=>{progress.level+=${n};saveProgress();return syncProfile()})()`).then(() => sleep(600));
try {
  await b.send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: 2, mobile: true});
  await b.go();
  await b.evaluate(`localStorage.setItem('monkeyTrubble.lab','1'),['monkeyTrubble.lab.server','monkeyTrubble.lab.save.v1','monkeyTrubble.lab.clock'].forEach(k=>localStorage.removeItem(k))`);
  await b.go();
  const on = await b.evaluate(`labReady.then(r=>!!r&&LAB)`);
  c.ok(on, 'Social Lab is on'); if (!on) throw new Error('lab not on: stopping');
  await b.evaluate(`(()=>{progress.player={id:crypto.randomUUID(),secret:crypto.randomUUID(),name:'Paul'};Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:40,mapIntro:true,bank:{undo:10,shuffle:10,hint:10}});saveProgress();return syncProfile()})()`);
  const A = a => b.evaluate(`(window.__lab.A.${a}(),window.__labPoke(),1)`).then(() => sleep(500));
  await A('addFriend'); await A('addFriend'); await A('addFriend');
  await b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),showHome?.(),renderHome(),1)`); await sleep(800);

  c.section('coming up');
  // The lab clock starts at real time; put the tournament a day ahead so this check works on any date.
  await b.evaluate(`(()=>{const S=JSON.parse(localStorage.getItem('monkeyTrubble.lab.server'));return 1})()`);
  await b.evaluate(`(window.__lab.A.officialStart(),1)`);
  await b.evaluate(`(()=>{const k='monkeyTrubble.lab.server',S=JSON.parse(localStorage.getItem(k)),t=S.tourneys.find(x=>x.official);const n=Date.now()+(Number(localStorage.getItem('monkeyTrubble.lab.clock'))||0);t.starts=n+864e5;t.ends=n+8*864e5;localStorage.setItem(k,JSON.stringify(S));return 1})()`);
  await b.go(); await b.evaluate(`labReady`);
  await b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),$('#welcome').hidden=true,showHome?.(),renderHome(),1)`);
  let o = await O();
  c.ok(o?.status === 'soon' && o.my_status === null, 'state: coming up, not a member yet', o && {s: o.status, m: o.my_status});
  await b.evaluate(`(renderTourneyChip(),1)`);
  const chip = await b.evaluate(`JSON.stringify({hidden:$('#homeTourney').hidden,view:$('#homeTourney').dataset.view,text:$('#homeTourneyText').textContent,sub:$('#homeTourneySub').textContent})`).then(JSON.parse);
  c.ok(!chip.hidden && chip.view === 'official' && /New Year/.test(chip.text) && /STARTS IN/.test(chip.sub), 'home chip announces it', chip);
  c.ok(await b.evaluate(`welcomeCards(false).some(x=>x.id==='ny-tourney-2027')`), 'welcome card announces it');
  await b.evaluate(`(openSettings?openSettings():$('#settings').classList.add('show'),renderSettings(),1)`); await sleep(400);
  c.ok(await b.evaluate(`!$('#officialRow').hidden&&$('#officialRow [data-value="on"]').getAttribute('aria-checked')==='true'`), 'Settings › JOIN OFFICIAL TOURNAMENTS is on by default');
  await b.evaluate(`($('#settings').classList.remove('show'),1)`);
  await b.evaluate(`(openTourney('official'),1)`); await sleep(900); await shot('1-soon');
  c.ok(await b.evaluate(`/NEW YEAR/.test($('#tourneyBody h2').textContent)&&!!$('#tourneyBody .t-award img')`), 'sheet shows the tournament and the award monkey');

  c.section('starts: auto-join, leave, rejoin');
  await b.evaluate(`(closeTourney(),window.__lab.A.officialStart(),1)`);
  o = await O();
  c.ok(o?.status === 'live' && o.my_status === 'joined', 'joined automatically once live', o && {s: o.status, m: o.my_status});
  await play(2); o = await O(); c.ok(myPts(o) === 20, 'two new levels = 20', myPts(o));
  await b.evaluate(`(setOfficial(false),1)`); o = await O();
  c.ok(o.my_status === 'left' && myPts(o) === 20 && !(await b.evaluate(`officialOn()`)), 'leaving keeps 20 and turns the switch off', {m: o.my_status, p: myPts(o)});
  await play(1); o = await O(); c.ok(myPts(o) === 20 && o.my_status === 'left', 'play while out counts nothing (and no auto-rejoin)', myPts(o));
  await b.evaluate(`(setOfficial(true),1)`); o = await O(); c.ok(o.my_status === 'joined' && myPts(o) === 20, 'rejoin keeps the 20', {m: o.my_status, p: myPts(o)});
  await play(6); o = await O(); c.ok(myPts(o) === 80, 'play after rejoining adds on', myPts(o));
  await A('officialBots'); o = await O();
  c.ok(o.standings.length === 4 && o.players === 4, 'others play: 4 on the board', {n: o.standings.length, p: o.players});
  await b.evaluate(`(renderTourneyChip(),1)`);
  c.ok(await b.evaluate(`/New Year/.test($('#homeTourneyText').textContent)&&/PTS/.test($('#homeTourneySub').textContent)`), 'chip shows your place and points', await b.evaluate(`$('#homeTourneyText').textContent+' | '+$('#homeTourneySub').textContent`));
  await b.evaluate(`(openTourney('official'),1)`); await sleep(900); await shot('2-live');
  c.ok(await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].some(x=>/Leave the tournament/.test(x.textContent))`), 'live sheet offers Leave');
  const fits = await b.evaluate(`[...document.querySelectorAll('#tourneySheet *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.t-ticker')).length`);
  c.ok(fits === 0, 'nothing runs off the right edge', fits);

  c.section('the end');
  await b.evaluate(`(closeTourney(),1)`); await A('officialEnd'); o = await O();
  c.ok(o.status === 'finished' && !o.claimed, 'finished, not collected', {s: o.status, c: o.claimed});
  const bank0 = await b.evaluate(`JSON.stringify({b:progress.bank,xp:progress.stats.xp})`).then(JSON.parse);
  await b.evaluate(`(openTourney('official'),1)`); await sleep(900);
  await b.evaluate(`[...document.querySelectorAll('#tourneyBody button')].find(x=>/SEE WHO WON/.test(x.textContent)).click()`); await sleep(1500); await shot('3-won');
  const bank1 = await b.evaluate(`JSON.stringify({b:progress.bank,xp:progress.stats.xp,aw:progress.awards})`).then(JSON.parse);
  c.ok(bank1.b.undo - bank0.b.undo === 20 && bank1.b.shuffle - bank0.b.shuffle === 15 && bank1.b.hint - bank0.b.hint === 15 && bank1.xp - bank0.xp === 3000, '1st place prize: 20/15/15 + 3000 XP', {bank0, bank1});
  c.ok(bank1.aw?.includes('CHAMP_NY2027') && await b.evaluate(`avatarChoices().includes('CHAMP_NY2027')`), 'the New Year champion monkey is unlocked');
  c.ok(await b.evaluate(`/New Year/.test($('#tourneyBody').textContent)`), 'celebration names the award');
  const again = await b.evaluate(`lbCall('tourney_claim',{...lbAuth(),p_tourney:officialNow().id}).then(r=>JSON.stringify(r))`).then(JSON.parse);
  c.ok(again.ok === false, 'second claim refused', again);
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
