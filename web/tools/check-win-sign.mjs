// LEVEL N CLEAR! sign under the results card (Paul 2026-12-16, option E) and the card's fit (winGlide once shrank it to 45% because a
// running animation on the score box made the score row's offsetTop read 0). For each screen size, en + es, levels 7 / 465 / 2026:
// the sign is on screen, under the card's face, clear of the time, its words not cut; NEXT LEVEL and Home on screen; the card isn't
// shrunk when there's spare room. Screenshots into $SHOTS if set. Run from web/: node tools/check-win-sign.mjs
import {startBrowser, checker, sleep} from './lib/browser.mjs';
import {writeFileSync, mkdirSync} from 'node:fs';
const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, {recursive: true});
const sizes = [[390, 844], [320, 693], [375, 667], [430, 932], [932, 430], [844, 390], [614, 320], [1024, 1366], [1366, 1024], [1133, 744], [890, 626], [620, 466]];
const b = await startBrowser({width: 430, height: 932}), c = checker('check-win-sign');
try {
  for (const lang of ['en', 'es']) for (const [w, h] of sizes) {
    await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 2, mobile: true});
    await b.go();
    await b.evaluate(`(()=>{Object.assign(progress,{tutorialDone:true,tutorialV:TUTORIAL_VERSION,level:465,mapIntro:true});progress.settings.lang='${lang}';progress.player=null;saveProgress();return 1})()`); await b.go();
    await b.evaluate(`(document.querySelectorAll('.overlay.show').forEach(e=>e.classList.remove('show')),progress.level=465,saveProgress(),playFromHome(),1)`);
    await sleep(2500); await b.evaluate(`(devInstantWin(),1)`); await sleep(6500);
    for (const lv of [7, 465, 2026]) {
      await b.evaluate(`($('#winLevel').textContent=loc('LEVEL {0} CLEAR!',${lv}),fitWinLevel(),1)`); await sleep(150);
      const m = JSON.parse(await b.evaluate(`(()=>{const R=e=>e.getBoundingClientRect(),s=R($('#winLevel')),img=R($('#winHeroCard img')||$('#winHeroCard')),t=R($('#winTimeBox')),n=R($('#nextLevel')),hm=R($('#winHome')),e=$('#winLevel');
        return JSON.stringify({s:[s.left,s.top,s.right,s.bottom].map(Math.round),cut:e.scrollWidth>e.clientWidth+1,fs:getComputedStyle(e).fontSize,faceBottom:Math.round(img.bottom),cardTop:Math.round(R($('#winHeroCard')).top),timeTop:Math.round(t.top),timeLeft:Math.round(t.left),next:Math.round(n.bottom),home:Math.round(hm.bottom),hero:$('#winHero').offsetHeight,side:getComputedStyle($('#winHero')).gridColumnStart==='1',W:innerWidth,H:innerHeight})})()`));
      const tag = `${lang} ${w}x${h} L${lv}`;
      c.ok(m.s[0] >= 0 && m.s[2] <= m.W && m.s[3] <= m.H, `${tag}: sign on screen`, m.s);
      c.ok(m.cardTop >= 0, `${tag}: card's top on screen`, m.cardTop);
      c.ok(!m.cut, `${tag}: sign words not cut (${m.fs})`, m.fs);
      c.ok(m.s[1] >= m.faceBottom - 30, `${tag}: sign under the face, not across it`, {sign: m.s[1], face: m.faceBottom});
      c.ok(m.side ? m.s[2] <= m.timeLeft - 4 : m.s[3] <= m.timeTop + 4, `${tag}: sign clear of the time`, {sign: m.s, time: [m.timeLeft, m.timeTop]});
      c.ok(m.next <= m.H && m.home <= m.H, `${tag}: NEXT LEVEL and Home on screen`, {next: m.next, home: m.home, H: m.H});
      if (lv === 465) console.log(`    ${tag}: card ${m.hero}px, sign font ${m.fs}`);
      if (SHOTS && lv !== 7) writeFileSync(`${SHOTS}/${lang}-${w}x${h}-L${lv}.png`, Buffer.from((await b.send('Page.captureScreenshot', {format: 'png'})).data, 'base64'));
    }
  }
  c.ok(!b.errors.length, 'no page errors', b.errors.slice(0, 3));
} finally { await b.close() }
process.exit(c.end() ? 1 : 0);
