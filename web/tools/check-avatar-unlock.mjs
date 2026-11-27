// Chapter-end avatar ask (2026-11-27): the first clear of a chapter's last level that opens new avatar monkeys asks once,
// SWITCH NOW opens the picker on the first new monkey, and the win screen goes on after. Fresh temp profile; Supabase blocked.
// Run from web/: node tools/check-avatar-unlock.mjs   (SHOTS=dir saves screenshots)
import {writeFile} from 'node:fs/promises';
import {startBrowser, checker, sleep} from './lib/browser.mjs';

const W = +(process.env.W || 430), H = +(process.env.H || 932);
const b = await startBrowser({width: W, height: H}), c = checker('check-avatar-unlock');
const shot = async name => { if (!process.env.SHOTS) return; const {data} = await b.send('Page.captureScreenshot'); await writeFile(`${process.env.SHOTS}/${name}-${W}x${H}.png`, Buffer.from(data, 'base64')) };
const shown = id => b.evaluate(`document.querySelector('${id}').classList.contains('show')`);
// A real (not dev) win of a level: every card cleared, then finish(true).
const win = level => b.evaluate(`($('#nameDialog').classList.remove('show'),progress.level=Math.max(progress.level,${level}),saveProgress(),startLevel(${level},{silent:true}),new Promise(r=>setTimeout(()=>{startClock();state.tiles.forEach(t=>{t.active=false;t.temporaryReveal=false});state.tray=[];render();finish(true);r(1)},600)))`);
const tapThrough = async (until, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await b.evaluate(until).catch(() => false)) return true;
  await b.evaluate(`(document.querySelector('#csActions .cs-collect')?.click(),document.querySelector('#chestScene:not([hidden])')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})),document.querySelector('.streak-scene:not([hidden]) button')?.click(),1)`); await sleep(400) } return false };
try {
  await b.go();
  await b.evaluate(`(progress.player=null,progress.avatarAskedLevel=0,progress.level=2,saveProgress(),1)`);

  c.section('which clears ask');
  const due = await b.evaluate(`JSON.stringify([4,5,10,5].map((l,i)=>{const r={level:l,reached:i<3,dev:false};const d=avatarUnlockDue(r);return d&&{n:d.ids.length,at:d.at,ch:d.ch.number}}))`).then(JSON.parse);
  c.ok(due[0] === null, 'a mid-chapter clear never asks', due[0]);
  c.ok(due[1]?.at === 6 && due[1].n > 0 && due[1].ch === 2, 'beating level 5 asks about chapter 2', due[1]);
  c.ok(due[2]?.at === 11, 'beating level 10 asks about chapter 3', due[2]);
  c.ok(due[3] === null, 'a replay (not a first clear) never asks', due[3]);
  c.ok(await b.evaluate(`avatarUnlockDue({level:5,reached:true,dev:true})===null`), 'dev wins never ask');
  const lap = await b.evaluate(`(()=>{const L=CHAPTERS.length*CHAPTER_LEN;return avatarUnlockDue({level:L+5,reached:true,dev:false})})()`);
  c.ok(lap === null, 'a later lap opens nothing new, so it never asks', lap);

  c.section('a real chapter-end win');
  await win(5);
  const asked = await tapThrough(`document.querySelector('#avatarUnlock').classList.contains('show')`);
  c.ok(asked, 'the ask shows after the win show');
  await shot('ask');
  const ask = await b.evaluate(`JSON.stringify({t:$('#avatarUnlockTitle').textContent,x:$('#avatarUnlockText').textContent,imgs:$('#avatarUnlockRow').children.length,btnsHidden:$('#nextLevel').style.visibility,saved:progress.avatarAskedLevel})`).then(JSON.parse);
  c.ok(ask.imgs > 0 && /Chapter 2/.test(ask.x), 'shows the new monkeys and the chapter', ask);
  c.ok(ask.btnsHidden === 'hidden', 'win buttons wait behind it', ask.btnsHidden);
  c.ok(ask.saved === 6, 'asked once is saved', ask.saved);
  await b.evaluate(`$('#avatarUnlockYes').click()`); await sleep(700);
  c.ok(await shown('#avatarDialog') && !(await shown('#avatarUnlock')), 'SWITCH NOW opens the picker');
  const front = await b.evaluate(`JSON.stringify({front:avRing.ids[avRing.front],ch:CHAPTERS.indexOf(avatarChapter(avRing.ids[avRing.front]))+1,locked:avRing.locked.has(avRing.ids[avRing.front])})`).then(JSON.parse);
  c.ok(front.ch === 2 && !front.locked, 'the picker is turned to a new chapter 2 monkey', front);
  await shot('picker');
  await b.evaluate(`$('#avatarChoose').click()`); await sleep(900);
  c.ok(await b.evaluate(`progress.avatar`) === front.front, 'choosing sets the avatar', front.front);
  c.ok(await b.evaluate(`$('#nextLevel').style.visibility===''`), 'win buttons come back after the picker closes');
  await shot('after');

  c.section('NOT NOW and no second ask');
  c.ok(!b.errors.length, 'no page errors so far', b.errors.slice(0, 3));
  await b.go();
  await win(10);
  c.ok(await tapThrough(`document.querySelector('#avatarUnlock').classList.contains('show')`), 'chapter 3 asks');
  await b.evaluate(`$('#avatarUnlockNo').click()`); await sleep(500);
  c.ok(!(await shown('#avatarUnlock')) && !(await shown('#avatarDialog')), 'NOT NOW just closes');
  c.ok(await b.evaluate(`$('#nextLevel').style.visibility===''`), 'win buttons come back');
  c.ok(await b.evaluate(`avatarUnlockDue({level:10,reached:true,dev:false})===null`), 'chapter 3 never asks again');
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
