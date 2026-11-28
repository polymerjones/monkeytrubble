// Push, the page side (1.1.4), in the Social Lab with a fake native bridge: FRIEND NEWS on + allowed → the app is asked to
// register; a token registers with the (fake) server; while registered, local reminders stop carrying friend news (no doubles);
// FRIEND NEWS off → unregistered and local friend news is back. Run from web/: node tools/check-push-client.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
const b = await startBrowser(), c = checker('check-push-client');
try {
  await b.go();
  await b.evaluate(`localStorage.setItem('monkeyTrubble.lab','1'),['monkeyTrubble.lab.server','monkeyTrubble.lab.save.v1','monkeyTrubble.push'].forEach(k=>localStorage.removeItem(k))`);
  await b.go();
  if (!await b.evaluate(`labReady.then(r=>!!r&&LAB)`)) throw new Error('lab not on');
  await b.evaluate(`(async()=>{progress.player={id:crypto.randomUUID(),secret:crypto.randomUUID(),name:'Paul'};Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:40});saveProgress();await syncProfile();window.__lab.A.addFriend();window.__lab.A.inviteMe();fr.newsAt=0;await lbCall('my_news',lbAuth()).then(n=>fr.news=n);return 1})()`);
  // A fake native bridge that records what the page asks for.
  await b.evaluate(`(window.__sent=[],remind.bridge={postMessage:m=>window.__sent.push(m)},remind.on=true,remind.social=true,1)`);
  c.section('local friend news before push');
  c.ok(await b.evaluate(`!!reminderNews()`), 'reminders carry friend news (no push yet)');
  c.ok(await b.evaluate(`(()=>{const t=reminderItems().find(i=>i.slot===0);return !t||t.kind==='duo'||t.kind==='daily'})()`), "today's reminder can carry the invite");
  c.section('register');
  await b.evaluate(`(window.__monkeyReminders({status:'on',asked:false}),1)`); await sleep(300);
  const asked = await b.evaluate(`JSON.stringify(__sent.filter(m=>m.op==='push'))`).then(JSON.parse);
  c.ok(asked.length === 1 && asked[0].on === true, 'FRIEND NEWS on + allowed → asks the app for a token', asked);
  await b.evaluate(`window.__monkeyPushToken({platform:'ios',token:'a'.repeat(64),env:'sandbox'})`); await sleep(400);
  const saved = await b.evaluate(`JSON.stringify(pushSaved())`).then(JSON.parse);
  c.ok(saved?.ok && saved.platform === 'ios', 'token registered with the server', saved);
  c.ok(await b.evaluate(`Object.keys(window.__lab.state().devices||{}).length`) === 1, 'server has the device');
  c.ok(await b.evaluate(`reminderNews()===null`), 'while push is active, local reminders stop carrying friend news (no doubles)');
  c.ok(await b.evaluate(`reminderItems().every(i=>i.kind==='daily'&&!i.newsOnly||!remind.on)`), 'the daily reminder stays a silly line');
  const calls = await b.evaluate(`window.__lab.state().log.filter(l=>/device registered/.test(l)).length`);
  await b.evaluate(`window.__monkeyPushToken({platform:'ios',token:'a'.repeat(64),env:'sandbox'})`); await sleep(300);
  c.ok(await b.evaluate(`window.__lab.state().log.filter(l=>/device registered/.test(l)).length`) === calls, 'the same token is not re-sent every launch');
  c.section('turn off');
  await b.evaluate(`(remind.social=false,syncPush(),1)`); await sleep(200);
  c.ok(await b.evaluate(`__sent.filter(m=>m.op==='push').at(-1).on===false`), 'FRIEND NEWS off → asks the app to drop the token');
  await b.evaluate(`window.__monkeyPushToken({off:true})`); await sleep(400);
  c.ok(await b.evaluate(`pushSaved()===null&&Object.keys(window.__lab.state().devices||{}).length===0`), 'unregistered on the server and on the device');
  await b.evaluate(`(remind.social=true,1)`);
  c.ok(await b.evaluate(`!!reminderNews()`), 'local friend news is back once push is off');
  c.section('failure falls back to local');
  await b.evaluate(`(window.__lab.A.offline(),1)`);
  await b.evaluate(`window.__monkeyPushToken({platform:'android',token:'b'.repeat(80)})`); await sleep(400);
  c.ok(await b.evaluate(`pushSaved()===null&&!!reminderNews()`), 'server unreachable → not registered, local friend news continues');
  await b.evaluate(`(window.__lab.A.offline(),1)`);
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
