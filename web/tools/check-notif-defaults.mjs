// 1.1.4 notification defaults (Paul 2026-11-28), with a fake native bridge: existing players who were never asked for permission
// are switched ON once; anyone who chose (a switch on, the in-game ask answered, or notifications allowed then turned off) keeps
// their choice; it runs once. Run from web/: node tools/check-notif-defaults.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
const b = await startBrowser(), c = checker('check-notif-defaults');
// One case: set the starting state, fake the bridge (it answers diag with `perm`), run the default, report the switches.
const run = (start, perm, ua = '') => b.evaluate(`(async()=>{
  Object.assign(remind,{on:${start.on},social:${start.social}});delete progress.notifDefaults114;
  progress.remindAsked=${!!start.asked};progress.remindAskedInvite=false;
  window.__sent=[];remind.bridge={postMessage:m=>{__sent.push(m);if(m.op==='diag')setTimeout(()=>window.__monkeyReminderDiag({permission:${JSON.stringify(perm)},pending:[]}),20)}};
  ${ua ? `Object.defineProperty(navigator,'userAgent',{value:${JSON.stringify(ua)},configurable:true});` : ''}
  notifDefaults114();await new Promise(r=>setTimeout(r,120));
  return JSON.stringify({on:remind.on,social:remind.social,flag:!!progress.notifDefaults114,asks:__sent.filter(m=>m.op==='ask').length,sched:__sent.filter(m=>m.op==='schedule').length})})()`).then(JSON.parse);
try {
  await b.go();
  c.section('switched on once');
  let r = await run({on: false, social: false}, 'not asked');
  c.ok(r.on && r.social && r.flag, 'iOS never asked, never saw the ask → both ON', r);
  c.ok(r.asks === 0 && r.sched === 1, 'no system pop-up: a normal schedule (iOS goes quiet/provisional)', r);
  r = await b.evaluate(`(async()=>{remind.on=false;remind.social=false;window.__sent=[];notifDefaults114();await new Promise(r=>setTimeout(r,120));return JSON.stringify({on:remind.on,d:__sent.length})})()`).then(JSON.parse);
  c.ok(!r.on && r.d === 0, 'runs only once (flag set)', r);
  c.section('choices kept');
  r = await run({on: false, social: false}, 'on');
  c.ok(!r.on && !r.social && r.flag, 'allowed in iOS, switches off → kept off (explicit opt-out)', r);
  r = await run({on: false, social: false}, 'denied in iOS Settings');
  c.ok(!r.on && !r.social, 'denied in iOS Settings → kept off', r);
  r = await run({on: false, social: false, asked: true}, 'not asked');
  c.ok(!r.on && !r.social, 'answered the in-game ask ("Not now") → kept off', r);
  r = await run({on: true, social: false}, 'on');
  c.ok(r.on && !r.social, 'daily on, FRIEND NEWS off → kept as is', r);
  c.section('Android');
  r = await run({on: false, social: false}, 'off or denied', 'Mozilla/5.0 (Linux; Android 14)');
  c.ok(r.on && r.social && r.asks === 0, 'Android without permission, never asked in game → ON, no pop-up', r);
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
