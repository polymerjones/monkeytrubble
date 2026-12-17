// SHARE MY SCORE sheet layout (1.1.9): at each screen size (phones incl. SE, Display Zoom, landscape, both Duo screens, iPad) in English
// and Spanish, square and story, my score and a simulated live tournament: every control is on screen (after scrolling to it), not
// covered, its text not clipped, and the card preview is a usable size. Supabase blocked. Run from web/: node tools/check-share-sheet.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync, mkdirSync} from 'node:fs';
const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const SIZES = [[430, 932, 'iPhone 14 Pro Max'], [390, 844, 'iPhone 14'], [375, 667, 'iPhone SE'], [320, 693, 'Display Zoom'], [932, 430, 'Pro Max landscape'],
  [614, 320, 'Zoom landscape'], [890, 626, 'Duo inner'], [620, 466, 'Duo outer'], [820, 1180, 'iPad'], [1180, 820, 'iPad landscape']];
const c = checker('check-share-sheet');
const b = await startBrowser({width: 430, height: 932});
try {
  await b.go(); await b.evaluate(`(localStorage.clear(),1)`); await b.go();
  await b.evaluate(`(()=>{progress.player={id:crypto.randomUUID(),secret:crypto.randomUUID(),name:'Tester McLongname'};Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:120,mapIntro:true});progress.stats.xp=123456;saveProgress();document.querySelectorAll('.dialog.show,.overlay.show').forEach(e=>e.classList.remove('show'));$('#welcome').hidden=true;return 1})()`);
  for (const [W, H, name] of SIZES) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: 2, mobile: true}); await sleep(300);
    for (const lang of ['en', 'es']) {
      await b.evaluate(`(setLanguage('${lang}'),1)`);
      for (const shape of ['square', 'story']) for (const ctx of [`{from:'mine'}`, `{from:'tourney',sim:'live'}`]) {
        await b.evaluate(`(localStorage.setItem('mtShareShape','${shape}'),$('#shareSheet').hidden=true,openShareSheet(${ctx}),1)`);
        await b.until?.(`!$('#shareSheet').hidden&&!!$('#shPreview canvas')`, 8000).catch(() => {}); await sleep(500);
        const r = JSON.parse(await b.evaluate(`JSON.stringify((()=>{const W=innerWidth,H=innerHeight,bad=[];
          if($('#shareSheet').hidden)return{bad:['sheet did not open']};
          const ctl=['#shClose','#shShare','#shSave','#shCopy','#shMsg',...[...$('#shShape').children,...$('#shStyle').children,...$('#shPick').children].map((e,i)=>e)];
          for(const sel of ctl){const e=typeof sel==='string'?$(sel):sel;if(!e||e.hidden||!e.offsetParent)continue;e.scrollIntoView({block:'nearest',inline:'nearest'});const q=e.getBoundingClientRect(),id=typeof sel==='string'?sel:(e.dataset.v||e.textContent);
            if(q.left<-1||q.right>W+1||q.top<-1||q.bottom>H+1)bad.push(id+' off screen '+[q.left,q.top,q.right,q.bottom].map(Math.round));
            else{const hit=document.elementFromPoint(Math.min(W-1,Math.max(0,(q.left+q.right)/2)),Math.min(H-1,Math.max(0,(q.top+q.bottom)/2)));if(hit&&!e.contains(hit)&&!hit.contains(e))bad.push(id+' covered by '+(hit.id||hit.className))}
            if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2)bad.push(id+' text clipped')}
          const cv=$('#shPreview canvas'),cq=cv?.getBoundingClientRect();if(!cq||cq.width<110||cq.height<110)bad.push('preview too small '+(cq?[cq.width,cq.height].map(Math.round):'none'));
          const box=$('#shareSheet .sh-box').getBoundingClientRect();if(box.left<-1||box.right>W+1)bad.push('sheet wider than screen');
          return{bad,pv:cq&&[cq.width,cq.height].map(Math.round)}})())`));
        const tag = `${name} ${W}x${H} ${lang} ${shape} ${ctx.includes('mine') ? 'mine' : 'tourney'}`;
        c.ok(!r.bad.length, tag, r.bad.join('; '));
        if (SHOTS && r.bad.length) writeFileSync(`${SHOTS}/${tag.replace(/\W+/g, '-')}.png`, Buffer.from((await b.send('Page.captureScreenshot', {format: 'png'})).data, 'base64'));
        await b.evaluate(`($('#shClose').click(),1)`); await sleep(200);
      }
    }
  }
} finally { await b.close() }
process.exit(c.end() ? 1 : 0);
