// Shared puzzles with news (Paul 12-15, 1.1.9): the puzzle screen opens on the shared puzzle with the most new pieces, red counts on
// ‹ › show where the rest are, and an empty tray offers NEXT: <friend> · N NEW. Social Lab fake server only (Supabase blocked).
// Also screenshots the screen at the display matrix (en + es) into $SHOTS if set. Run from web/: node tools/check-shared-news.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync, mkdirSync} from 'node:fs';

const b = await startBrowser(), c = checker('check-shared-news'), SHOTS = process.env.SHOTS;
const setup = (samNews = 0) => b.evaluate(`(()=>{const L=window.__lab,S=L.state(),me=progress.player.id,now=L.now(),H=36e5;
  while(Object.values(S.players).filter(p=>p.id!==me).length<3)L.A.addFriend();
  const fr=Object.values(S.players).filter(p=>p.id!==me).slice(0,3);['Sam','Alexandria-Rose','Jordan'].forEach((n,i)=>fr[i].name=n);S.duos=[];S.pieces=[];
  const mk=(f,art,ageH,old,recent)=>{const d={id:S.seq++,a:me,b:f.id,art,status:'active',a_claimed:false,b_claimed:false,created:now-ageH*H,a_seen:now-H,b_seen:now};S.duos.push(d);let p=0;
    for(let k=0;k<old;k++,p++)S.pieces.push({duo:d.id,piece:p,found_by:k%2?f.id:me,level:k+1,found:now-30*H,placed_by:k%2?me:f.id,placed:now-29*H});
    for(const r of recent)S.pieces.push({duo:d.id,piece:p++,found_by:f.id,level:50+p,found:now-6e5,placed_by:r==='placed'?f.id:null,placed:r==='placed'?now-3e5:null});return d};
  const ids={sam:mk(fr[0],'together-2',72,4,Array(${samNews}).fill('placed')).id,alex:mk(fr[1],'together-3',48,5,['placed']).id,jordan:mk(fr[2],'together-4',24,3,['found','found','found']).id};
  sessionStorage.ids=JSON.stringify(ids);duo.state=null;duo.view=null;duo.carry=null;pz.duo=ids.sam;return 1})()`);
const view = () => b.evaluate(`JSON.stringify({duo:pz.duo,ids:JSON.parse(sessionStorage.ids),prev:$('#pzPrev .pz-arrow-news').hidden?0:+$('#pzPrev .pz-arrow-news').textContent,next:$('#pzNext .pz-arrow-news').hidden?0:+$('#pzNext .pz-arrow-news').textContent,btn:$('#pzTray .pz-news-next')?.textContent||null,loose:$('#pzTray').querySelectorAll('.pz-piece,[data-piece]').length})`).then(JSON.parse);
const open = async () => { await b.evaluate(`($('#puzzleScreen').hidden||closePuzzle(),1)`); await sleep(900); await b.evaluate(`(openPuzzle({mode:'shared'}),1)`); await sleep(2500) };
const closeDialogs = () => b.evaluate(`(document.querySelectorAll('.dialog.show,.overlay.show').forEach(e=>e.classList.remove('show')),$('#welcome').hidden=true,1)`);
try {
  await b.go();
  await b.evaluate(`localStorage.setItem('monkeyTrubble.lab','1'),localStorage.removeItem('monkeyTrubble.lab.server'),localStorage.removeItem('monkeyTrubble.lab.save.v1'),localStorage.removeItem('monkeyTrubble.lab.clock')`);
  await b.go();
  const lab = await b.evaluate(`labReady.then(r=>LAB&&!!r&&SAVE_KEY.includes('lab'))`);
  c.ok(lab, 'Social Lab is on with its own save'); if (!lab) throw new Error('lab off: stopping before any server call');
  await b.evaluate(`(()=>{progress.player={id:crypto.randomUUID(),secret:crypto.randomUUID(),name:'Tester'};Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:120,mapIntro:true});saveProgress();return syncProfile()})()`);
  await closeDialogs();

  c.section('opens on the puzzle with the most news');
  await setup(); await open(); let v = await view();
  c.ok(v.duo === v.ids.jordan, 'last looked at Sam (nothing new): opens Jordan (3 new)', v);
  c.ok(v.prev === 1 && v.next === 0, 'red 1 on ‹ (Alex), none on ›', v);
  c.ok(!v.btn, 'no NEXT while Jordan has pieces to place', v);

  c.section('NEXT after the tray empties');
  await b.evaluate(`(()=>{const w=duo.view,k=w.key;for(const i of w.got[k])if(!w.placed[k].includes(i)){w.placed[k].push(i);duoPlace(i)}renderPuzzle();return 1})()`); await sleep(600);
  v = await view();
  c.ok(/Alexandria-Rose/.test(v.btn || '') && /1/.test(v.btn || ''), 'empty tray shows NEXT: Alexandria-Rose · 1 NEW', v);
  await b.evaluate(`($('#pzTray .pz-news-next').click(),1)`); await sleep(1500); v = await view();
  c.ok(v.duo === v.ids.alex, 'NEXT opens Alex', v);
  c.ok(v.prev === 0 && v.next === 0 && !v.btn, 'no news left anywhere: no counts, no NEXT', v);

  c.section('a skipped puzzle keeps its count');
  await setup(2); await open(); v = await view();
  c.ok(v.duo === v.ids.jordan, 'Sam 2 new, Jordan 3: opens Jordan', v);
  c.ok(v.prev === 3, '‹ counts Sam 2 + Alex 1', v);
  await b.evaluate(`(pzTurn(-1),1)`); await sleep(1500); await b.evaluate(`(pzTurn(-1),1)`); await sleep(1500); v = await view();
  c.ok(v.duo === v.ids.sam && v.next === 0, 'visited Sam and Alex: counts cleared', v);

  c.section('no news: opens like before');
  await setup(); await b.evaluate(`(()=>{const S=window.__lab.state();S.pieces=S.pieces.filter(p=>p.found<window.__lab.now()-36e5);return 1})()`);
  await open(); v = await view();
  c.ok(v.duo === v.ids.sam && v.prev === 0 && v.next === 0, 'stays on the last one looked at', v);
  c.section('solo puzzles');
  await b.evaluate(`($('#pzMode [data-mode=mine]').click(),1)`); await sleep(900); v = await view();
  c.ok(v.prev === 0 && v.next === 0, 'no red counts on solo arrows', v);

  if (SHOTS) {
    mkdirSync(SHOTS, {recursive: true});
    const sizes = [[390, 844], [320, 693], [375, 667], [430, 932], [932, 430], [614, 320], [1133, 744], [890, 626], [620, 466]];
    for (const lang of ['en', 'es']) {
      await b.evaluate(`(progress.settings.lang='${lang}',saveProgress(),1)`);
      for (const [w, h] of sizes) {
        await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: true}); await b.go(); await b.evaluate(`labReady`); await closeDialogs();
        await setup(); await open();
        const fit = await b.evaluate(`JSON.stringify([...document.querySelectorAll('#pzPrev:not([hidden]) .pz-arrow-news:not([hidden]),#pzNext .pz-arrow-news:not([hidden])')].map(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0}))`).then(JSON.parse);
        c.ok(fit.length === 1 && fit.every(Boolean), `${lang} ${w}x${h}: arrow count on screen`, fit);
        writeFileSync(`${SHOTS}/${lang}-${w}x${h}-a.png`, Buffer.from((await b.send('Page.captureScreenshot', {format: 'png'})).data, 'base64'));
        await b.evaluate(`(()=>{const w=duo.view,k=w.key;for(const i of w.got[k])if(!w.placed[k].includes(i)){w.placed[k].push(i);duoPlace(i)}renderPuzzle();return 1})()`); await sleep(700);
        const bt = await b.evaluate(`(()=>{const e=$('#pzTray .pz-news-next'),t=$('#pzTray');if(!e)return 'null';const r=e.getBoundingClientRect(),q=t.getBoundingClientRect();return JSON.stringify({in:r.left>=q.left-1&&r.right<=q.right+1&&r.top>=q.top-1&&r.bottom<=q.bottom+1,clip:e.scrollWidth>e.clientWidth+1,count:(()=>{const l=e.lastElementChild?.getBoundingClientRect(),f=e.firstElementChild?.getBoundingClientRect();return !!l&&l.right<=r.right+1&&l.width>10&&f.width>40&&e.firstElementChild.scrollWidth<=e.firstElementChild.clientWidth+1})(),h:Math.round(r.height)})})()`).then(JSON.parse);
        c.ok(bt && bt.in && bt.count && bt.h >= 40, `${lang} ${w}x${h}: NEXT button inside the tray, tappable`, bt);
        writeFileSync(`${SHOTS}/${lang}-${w}x${h}-b.png`, Buffer.from((await b.send('Page.captureScreenshot', {format: 'png'})).data, 'base64'));
      }
    }
  }
  c.ok(b.errors.length === 0, 'no page errors', b.errors.slice(0, 3));
} catch (e) { c.ok(false, 'ran without crashing', e.message) }
await b.close();
process.exit(c.end() ? 1 : 0);
