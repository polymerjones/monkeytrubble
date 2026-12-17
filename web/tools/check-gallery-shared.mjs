// Shared puzzles in ALL PUZZLES › IN PROGRESS (Paul 2026-12-17): each shared puzzle going shows after your own in-progress ones,
// with a small SHARED badge, its placed count and news; no spoilers (only pieces seen placed are uncovered); a tap opens it in SHARED.
// Social Lab fake server only (Supabase blocked). Screenshots into $SHOTS if set. Run from web/: node tools/check-gallery-shared.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync, mkdirSync} from 'node:fs';
const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const b = await startBrowser({width: 430, height: 932}), c = checker('check-gallery-shared');
const shot = async name => { if (SHOTS) writeFileSync(`${SHOTS}/${name}.png`, Buffer.from((await b.send('Page.captureScreenshot', {format: 'png'})).data, 'base64')) };
try {
  await b.send('Emulation.setDeviceMetricsOverride', {width: 430, height: 932, deviceScaleFactor: 2, mobile: true});
  await b.go();
  await b.evaluate(`localStorage.setItem('monkeyTrubble.lab','1'),localStorage.removeItem('monkeyTrubble.lab.server'),localStorage.removeItem('monkeyTrubble.lab.save.v1'),localStorage.removeItem('monkeyTrubble.lab.clock')`);
  await b.go();
  const lab = await b.evaluate(`labReady.then(r=>LAB&&!!r&&SAVE_KEY.includes('lab'))`);
  c.ok(lab, 'Social Lab is on with its own save'); if (!lab) throw new Error('lab off: stopping before any server call');
  await b.evaluate(`(()=>{progress.player={id:crypto.randomUUID(),secret:crypto.randomUUID(),name:'Tester'};Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:120,mapIntro:true});saveProgress();return syncProfile()})()`);
  await b.evaluate(`(document.querySelectorAll('.dialog.show,.overlay.show').forEach(e=>e.classList.remove('show')),$('#welcome').hidden=true,1)`);
  // Two shared puzzles: Sam (4 placed, seen before), Jordan (2 placed + 3 found by Jordan: news). One of your own started.
  await b.evaluate(`(()=>{const L=window.__lab,S=L.state(),me=progress.player.id,now=L.now(),H=36e5;
    while(Object.values(S.players).filter(p=>p.id!==me).length<2)L.A.addFriend();
    const fr=Object.values(S.players).filter(p=>p.id!==me).slice(0,2);fr[0].name='Sam';fr[1].name='Jordan';S.duos=[];S.pieces=[];
    const mk=(f,art,placed,found)=>{const d={id:S.seq++,a:me,b:f.id,art,status:'active',a_claimed:false,b_claimed:false,created:now-48*H,a_seen:now-H,b_seen:now};S.duos.push(d);let p=0;
      for(let k=0;k<placed;k++,p++)S.pieces.push({duo:d.id,piece:p,found_by:me,level:k+1,found:now-30*H,placed_by:me,placed:now-29*H});
      for(let k=0;k<found;k++,p++)S.pieces.push({duo:d.id,piece:p,found_by:f.id,level:60+k,found:now-6e5,placed_by:null,placed:null});return d.id};
    sessionStorage.ids=JSON.stringify({sam:mk(fr[0],'together-2',4,0),jordan:mk(fr[1],'mm-7573',2,3)});duo.state=null;duo.view=null;duo.carry=null;duo.placedSeen=null;pz.duo=null;
    const ps=puzzleSave(),k=puzzlesOpen()[0].key;ps.got[k]=[0,1];ps.placed[k]=[0,1];saveProgress();return 1})()`);
  // Open on the gallery (nothing waiting in MINE; Jordan's found pieces would jump to SHARED, so open ALL from MINE instead).
  await b.evaluate(`(openPuzzle({mode:'mine'}),1)`); await sleep(2500);
  await b.evaluate(`(pz.mode='mine',renderPuzzle(),openPzGallery(),1)`); await sleep(800);
  const g = JSON.parse(await b.evaluate(`JSON.stringify((()=>{const grid=$('#pzgList .pzg-grid');const t=[...grid.children];return{n:t.length,own:t.filter(x=>!x.classList.contains('shared')).length,
    shared:t.filter(x=>x.classList.contains('shared')).map(x=>({badge:x.querySelector('.pzg-shared')?.textContent,count:x.querySelector('.pzg-n')?.textContent,news:x.querySelector('.pzg-wait')?.textContent||null,open:x.querySelectorAll('.pzg-mask i.on').length,label:x.getAttribute('aria-label'),
      badgeBox:(r=>[r.left,r.top,r.width,r.height].map(Math.round))(x.querySelector('.pzg-shared').getBoundingClientRect()),tile:(r=>[r.left,r.top,r.width].map(Math.round))(x.getBoundingClientRect())})),
    head:$('#pzgList .pzg-sec')?.firstChild?.textContent}})())`));
  console.log(JSON.stringify(g, null, 1));
  c.ok(g.head === 'IN PROGRESS', 'first section is IN PROGRESS', g.head);
  c.ok(g.own >= 1 && g.shared.length === 2, 'own puzzle then both shared ones in IN PROGRESS', g);
  c.ok(g.shared.every(s => s.badge === 'SHARED'), 'each shared tile has a SHARED badge', g.shared);
  c.ok(g.shared[0].count === '4/12' && g.shared[1].count === '2/12', 'placed counts from the list', g.shared.map(s => s.count));
  c.ok(g.shared.every(s => s.badgeBox[2] < s.tile[2] - 8 && s.badgeBox[0] >= s.tile[0]), 'badge small and inside the tile', g.shared);
  c.ok(g.shared.every(s => s.open <= +s.count.split('/')[0]), 'no spoilers: never more uncovered than placed', g.shared);
  await shot('gallery-en');
  // Tap Jordan's: opens SHARED on that puzzle.
  await b.evaluate(`([...$('#pzgList .pzg-grid').children].filter(x=>x.classList.contains('shared'))[1].click(),1)`); await sleep(2000);
  const v = JSON.parse(await b.evaluate(`JSON.stringify({mode:pz.mode,duo:pz.duo,ids:JSON.parse(sessionStorage.ids),gallery:$('#pzGallery').hidden,sub:$('#pzSub').textContent})`));
  c.ok(v.mode === 'shared' && v.duo === v.ids.jordan && v.gallery, 'tap opens the shared puzzle with Jordan', v);
  await shot('opened-en');
  // Back to the gallery: Jordan's now uncovers the pieces seen placed.
  await b.evaluate(`(pz.mode='mine',renderPuzzle(),openPzGallery(),1)`); await sleep(800);
  const o = JSON.parse(await b.evaluate(`JSON.stringify([...$('#pzgList .pzg-grid').children].filter(x=>x.classList.contains('shared')).map(x=>x.querySelectorAll('.pzg-mask i.on').length))`));
  c.ok(o[1] === 2, 'after opening, Jordan’s tile uncovers its 2 placed pieces', o);
  // Spanish.
  await b.evaluate(`(setLanguage('es'),renderPzGallery(),1)`).catch(() => {}); await sleep(400);
  const es = await b.evaluate(`$('#pzgList .pzg-shared')?.textContent`);
  c.ok(es === 'COMPARTIDOS', 'Spanish badge', es);
  await shot('gallery-es');
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} finally { await b.close() }
process.exit(c.end() ? 1 : 0);
