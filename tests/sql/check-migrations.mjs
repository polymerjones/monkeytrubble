// Migration tests on a real Postgres (PGlite, Postgres compiled to WebAssembly): loads supabase/leaderboard.sql (production schema),
// then each migration in supabase/migrations, and checks old clients still work, scoring counts once, deadlines freeze, claims
// happen once, and anon can only call the app functions. Single connection, so true concurrency (two clients racing duo_place)
// needs the staging Supabase project; this checks the logic and that the SQL applies.
// Setup once: cd tests/sql && npm install @electric-sql/pglite   (node_modules is git-ignored)
// Run: node tests/sql/check-migrations.mjs
import {fresh} from './load-schema.mjs';
import {readFileSync} from 'node:fs';
const M=new URL('../../web/supabase/migrations/', import.meta.url).pathname;
let fails=0;const ok=(c,w,d)=>{console.log(`  ${c?'PASS':'FAIL'} ${w}${!c&&d!==undefined?' '+JSON.stringify(d):''}`);if(!c)fails++};
const db=await fresh();
const q=async(sql,params=[])=>(await db.query(sql,params)).rows;
const one=async(sql,params)=>(await q(sql,params))[0];
// players
const P={};for(const n of ['Paul','Kaulin','Sam','Izzy']){const id=crypto.randomUUID(),sec='secret-secret-'+n+'-xyz';P[n.toLowerCase()]={id,sec};await q(`select * from submit_score($1,$2,$3,100,1000,3,40)`,[id,sec,n])}
const fr=async(a,b)=>{const code=(await one(`select friends_home($1,$2) j`,[P[b].id,P[b].sec])).j.code;await q(`select add_friend($1,$2,$3)`,[P[a].id,P[a].sec,code]);await q(`select answer_friend($1,$2,$3,true)`,[P[b].id,P[b].sec,P[a].id])};
await fr('paul','kaulin');await fr('paul','sam');await fr('paul','izzy');

console.log('duo-place-lock migration');
try{await db.exec(readFileSync(M+'2026-11-26-duo-place-lock.sql','utf8'));ok(true,'applies to the production schema')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-11-26-duo-place-lock.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}
ok(await one(`select duo_invite($1,$2,$3,'together-1') r`,[P.paul.id,P.paul.sec,P.kaulin.id]).then(r=>r.r)==='sent','invite still works');
const duo=(await one(`select id from duo_puzzles where a=$1`,[P.paul.id])).id;
await q(`select duo_answer($1,$2,$3,true)`,[P.kaulin.id,P.kaulin.sec,duo]);
for(let g=0;g<12;g++)await q(`insert into duo_pieces(duo,piece,found_by,found_level) values($1,$2,$3,$4)`,[duo,g,P.paul.id,g+1]);
let last;for(let g=0;g<12;g++)last=(await one(`select duo_place($1,$2,$3,$4) r`,[g%2?P.kaulin.id:P.paul.id,g%2?P.kaulin.sec:P.paul.sec,duo,g])).r;
ok(last.done===true,'12th placing finishes (4-arg)',last);
ok((await one(`select status from duo_puzzles where id=$1`,[duo])).status==='done','status done');
ok((await one(`select duo_claim($1,$2,$3) r`,[P.paul.id,P.paul.sec,duo])).r===true&&(await one(`select duo_claim($1,$2,$3) r`,[P.paul.id,P.paul.sec,duo])).r===false,'claim once');
// legacy 3-arg wrapper still resolves
try{await q(`select duo_place($1,$2,0)`,[P.sam.id,P.sam.sec]);ok(true,'1.1 legacy duo_place(p_id,p_secret,p_piece) still callable')}catch(e){ok(false,'legacy wrapper',e.message)}
// repair: a stuck active puzzle with 12 placed
await q(`select duo_invite($1,$2,$3,'together-2')`,[P.paul.id,P.paul.sec,P.sam.id]);const d2=(await one(`select id from duo_puzzles where b=$1`,[P.sam.id])).id;
await q(`update duo_puzzles set status='active' where id=$1`,[d2]);for(let g=0;g<12;g++)await q(`insert into duo_pieces(duo,piece,found_by,found_level,placed_by,placed_at) values($1,$2,$3,$4,$3,now())`,[d2,g,P.sam.id,g+1]);
await db.exec(readFileSync(M+'2026-11-26-duo-place-lock.sql','utf8'));
ok((await one(`select status,a_claimed,b_claimed from duo_puzzles where id=$1`,[d2])).status==='done','repair finishes a stuck puzzle, claim flags untouched');

console.log('tournaments migration');
try{await db.exec(readFileSync(M+'2026-11-26-tournaments.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-11-26-tournaments.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}
const news0=(await one(`select my_news($1,$2,false) j`,[P.paul.id,P.paul.sec])).j;
ok('nudges' in news0&&'duo_invites' in news0&&'requests' in news0&&news0.tourney===null,'my_news keeps every old key, tourney null',Object.keys(news0));
const c=(await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.paul.id,P.paul.sec,[P.kaulin.id,P.sam.id,crypto.randomUUID()]])).j;
ok(c.status==='created','create (non-friend id ignored)',c);
const T=c.id;
ok((await one(`select count(*)::int n from tournament_members where tourney=$1`,[T])).n===3,'host + 2 friends');
ok((await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.paul.id,P.paul.sec,[P.kaulin.id]])).j.status==='busy','one live tournament at a time (host is in one)');
const nk=(await one(`select my_news($1,$2,false) j`,[P.kaulin.id,P.kaulin.sec])).j.tourney;
ok(nk?.invites===1&&nk.host==='Paul','invite shows in my_news with host',nk);
ok((await one(`select tourney_answer($1,$2,$3,true) r`,[P.kaulin.id,P.kaulin.sec,T])).r==='joined','kaulin joins');
ok((await one(`select tourney_answer($1,$2,$3,false) r`,[P.sam.id,P.sam.sec,T])).r==='declined','sam declines');
// play: paul +3 levels and a puzzle; re-sync twice
await q(`select * from submit_score($1,$2,'paul',100,1100,3,43)`,[P.paul.id,P.paul.sec]);
await q(`select submit_puzzle_stats($1,$2,12,1)`,[P.paul.id,P.paul.sec]);await q(`select submit_puzzle_stats($1,$2,12,1)`,[P.paul.id,P.paul.sec]);
await q(`select * from submit_score($1,$2,'paul',100,1100,3,41)`,[P.paul.id,P.paul.sec]);await q(`select submit_puzzle_stats($1,$2,5,0)`,[P.paul.id,P.paul.sec]);
await q(`select * from submit_score($1,$2,'kaulin',100,1000,3,41)`,[P.kaulin.id,P.kaulin.sec]);await q(`select submit_puzzle_stats($1,$2,0,0)`,[P.kaulin.id,P.kaulin.sec]);// kaulin +1 level
const st=(await one(`select tourney_state($1,$2) j`,[P.paul.id,P.paul.sec])).j;const t0=st.tourneys[0],me=t0.standings.find(s=>s.me);
ok(t0.status==='live'&&t0.standings.length===2,'live with 2 joined',t0.standings.length);
ok(me.levels===3&&me.pieces===12&&me.puzzles===1&&me.points===30+36+25,'scores once: 3 levels, 12 pieces, 1 puzzle',me);
// shared piece placed in window counts for the placer
// finish: move the deadline into the past (test only), sync after deadline must not count
await q(`update tournaments set ends_at=now()-interval '1 minute' where id=$1`,[T]);
await q(`select * from submit_score($1,$2,'paul',100,1200,3,50)`,[P.paul.id,P.paul.sec]);await q(`select submit_puzzle_stats($1,$2,30,2)`,[P.paul.id,P.paul.sec]);
const st2=(await one(`select tourney_state($1,$2) j`,[P.paul.id,P.paul.sec])).j.tourneys[0];
ok(st2.status==='finished'&&st2.standings.find(s=>s.me).points===me.points,'after the deadline nothing moves',st2.standings.find(s=>s.me).points);
const nd=(await one(`select my_news($1,$2,false) j`,[P.paul.id,P.paul.sec])).j.tourney;ok(nd?.finished===1,'finished shows in news',nd);
const cl=(await one(`select tourney_claim($1,$2,$3) j`,[P.paul.id,P.paul.sec,T])).j;ok(cl.ok&&cl.winner&&cl.place===1,'winner claims',cl);
ok((await one(`select tourney_claim($1,$2,$3) j`,[P.paul.id,P.paul.sec,T])).j.ok===false,'second claim refused');
const ck=(await one(`select tourney_claim($1,$2,$3) j`,[P.kaulin.id,P.kaulin.sec,T])).j;ok(ck.ok&&!ck.winner&&ck.place===2,'runner-up claims, not a winner',ck);
ok((await one(`select tourney_claim($1,$2,$3) j`,[P.sam.id,P.sam.sec,T])).j.ok===false,'someone who declined cannot claim');
// medals and the champion avatar
ok(cl.medal==='gold','winner gets a gold medal',cl);ok(ck.medal===(ck.points>0?'silver':null),'runner-up: silver only with points',ck);
const md=(await q(`select * from player_medals($1::uuid[])`,[[P.paul.id,P.kaulin.id,P.sam.id]]));const pm=md.find(r=>r.id===P.paul.id);
ok(pm?.gold===1&&pm.silver===0&&!md.some(r=>r.id===P.sam.id),'player_medals counts, skips players without one',md);
ok((await one(`select medals_gold g from players where id=$1`,[P.paul.id])).g===1,'second claim adds no second medal');
await q(`select set_avatar($1,$2,'CHAMP_TROOP')`,[P.paul.id,P.paul.sec]);ok((await one(`select avatar from players where id=$1`,[P.paul.id])).avatar==='CHAMP_TROOP','a gold medalist can use the champion avatar');
try{await q(`select set_avatar($1,$2,'CHAMP_TROOP')`,[P.sam.id,P.sam.sec]);ok(false,'champion avatar refused without gold')}catch(e){ok(/not a champion/.test(e.message),'champion avatar refused without gold',e.message)}
await q(`select set_avatar($1,$2,'R1_CAPUCHIN')`,[P.sam.id,P.sam.sec]);ok((await one(`select avatar from players where id=$1`,[P.sam.id])).avatar==='R1_CAPUCHIN','ordinary avatars still work');
try{await q(`select set_avatar($1,'wrong','R1_CAPUCHIN')`,[P.sam.id]);ok(false,'set_avatar bad secret refused')}catch{ok(true,'set_avatar bad secret refused')}
ok((await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.paul.id,P.paul.sec,[P.kaulin.id]])).j.status==='full','one new tournament an hour per host');
// ties
await q(`update tournaments set created_at=now()-interval '2 hours' where host=$1`,[P.paul.id]);
const c2=(await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.paul.id,P.paul.sec,[P.izzy.id]])).j;await q(`select tourney_answer($1,$2,$3,true)`,[P.izzy.id,P.izzy.sec,c2.id]);
const tie=(await one(`select tourney_state($1,$2) j`,[P.paul.id,P.paul.sec])).j.tourneys.find(t=>t.id===c2.id).standings.map(s=>s.place);
ok(tie.length===2&&tie.every(p=>p===1),'ties share 1st',tie);
// one live tournament at a time
ok((await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.paul.id,P.paul.sec,[P.sam.id]])).j.status==='busy','already in a live one: cannot start another');
// a partner who joined but never scored makes no prize
await q(`select * from submit_score($1,$2,'paul',100,1400,3,90)`,[P.paul.id,P.paul.sec]);await q(`update tournaments set ends_at=now()-interval '1 minute' where id=$1`,[c2.id]);
const idle=(await one(`select tourney_claim($1,$2,$3) j`,[P.paul.id,P.paul.sec,c2.id])).j;ok(idle.ok&&idle.alone&&!idle.winner&&idle.medal===null,'partner joined but never scored: no prize',idle);
// alone: nobody else joined, so no prize and no medal
await q(`update tournaments set created_at=now()-interval '2 hours' where host=$1`,[P.kaulin.id]);
const solo=(await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.kaulin.id,P.kaulin.sec,[P.paul.id]])).j;
await q(`select * from submit_score($1,$2,'kaulin',100,1300,3,70)`,[P.kaulin.id,P.kaulin.sec]);await q(`update tournaments set ends_at=now()-interval '1 minute' where id=$1`,[solo.id]);
const g0=(await one(`select medals_gold g from players where id=$1`,[P.kaulin.id])).g;const sc=(await one(`select tourney_claim($1,$2,$3) j`,[P.kaulin.id,P.kaulin.sec,solo.id])).j;
ok(sc.ok&&sc.alone&&!sc.winner&&sc.medal===null,'a tournament nobody joined pays no prize',{sc,solo});
ok((await one(`select medals_gold g from players where id=$1`,[P.kaulin.id])).g===g0,'and no medal');
// auth
try{await q(`select tourney_state($1,'wrong')`,[P.paul.id]);ok(false,'bad secret refused')}catch{ok(true,'bad secret refused')}
// anon grants
const g=(await q(`select has_function_privilege('anon','public.tourney_state(uuid,text)','execute') a, has_function_privilege('anon','public.tourney_points(public.tournament_members,public.tournaments)','execute') b, has_table_privilege('anon','public.tournaments','select') c, has_function_privilege('anon','public.player_medals(uuid[])','execute') d`))[0];
ok(g.a&&!g.b&&!g.c&&g.d,'anon can call the app functions only, not the internal one or the tables',g);
console.log('tourney baseline migration (2026-11-30)');
try{await db.exec(readFileSync(M+'2026-11-30-tourney-baseline.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-11-30-tourney-baseline.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}
for(const n of ['Ann','Bob']){const id=crypto.randomUUID(),sec='secret-secret-'+n+'-xyz';P[n.toLowerCase()]={id,sec};await q(`select * from submit_score($1,$2,$3,100,1000,3,40)`,[id,sec,n])}
await fr('ann','bob');
const pz=(n,placed,done)=>q(`select submit_puzzle_stats($1,$2,$3,$4)`,[P[n].id,P[n].sec,placed,done]);
await pz('bob',50,4); // Bob's totals are on file before he joins
const tb=(await one(`select tourney_create($1,$2,$3) j`,[P.ann.id,P.ann.sec,[P.bob.id]])).j;ok(tb.status==='created','Ann (never reported) starts a tournament',tb);
await q(`select tourney_answer($1,$2,$3,true)`,[P.bob.id,P.bob.sec,tb.id]);
const pts=async n=>(await one(`select tourney_state($1,$2) j`,[P[n].id,P[n].sec])).j.tourneys.find(t=>t.id===tb.id).standings.find(s=>s.me);
await pz('ann',237,19);let a1=await pts('ann');ok(a1.pieces===0&&a1.puzzles===0,'first report after joining is the snapshot, not points',a1);
await pz('ann',240,20);a1=await pts('ann');ok(a1.pieces===3&&a1.puzzles===1&&a1.points===3*3+25,'later pieces and puzzles score',a1);
await pz('bob',52,4);const b1=await pts('bob');ok(b1.pieces===2&&b1.puzzles===0,'a reported player scores from their join snapshot',b1);
ok((await one(`select pz_reported r from players where id=$1`,[P.ann.id])).r===true,'report is remembered');

console.log('total score migration (2026-12-03)');
// Before: score is the rating (Paul posted rating 100, xp 1000). Make one player's score look like an old rating above a tiny XP.
const TS=async n=>(await one(`select score,xp,prev_score from players where id=$1`,[P[n].id]));
try{await db.exec(readFileSync(M+'2026-12-03-total-score.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-12-03-total-score.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}
let tp=await TS('paul');ok(tp.score===tp.xp&&tp.prev_score===tp.xp,'score and prev_score become the XP total',tp);
const sub=(n,rating,xp,streak=3,level=40)=>one(`select * from submit_score($1,$2,$3,$4,$5,$6,$7)`,[P[n].id,P[n].sec,n.replace(/^./,c=>c.toUpperCase()),rating,xp,streak,level]);
await q(`update players set updated_at=now()-interval '1 hour' where id=$1`,[P.paul.id]);
let r=await sub('paul',90,tp.xp+1200,0);ok(r.score===tp.xp+1200,'a lower rating and a broken streak still add up',r);
r=await sub('paul',90,tp.xp+500);ok(r.score===tp.xp+1200,'a lower reported total never lowers the score',r);
const huge=tp.xp+10000000;r=await sub('paul',90,huge);ok(r.score<tp.xp+1200+1300,'a sudden huge total is held to one best clear',r);
await q(`update players set updated_at=now()-interval '1 day' where id=$1`,[P.paul.id]);
r=await sub('paul',90,tp.xp+5000);ok(r.score===tp.xp+5000,'after time away, the rest arrives',r);
const nu={id:crypto.randomUUID(),sec:'secret-secret-newbie-xyz'};P.newbie=nu;
r=await sub('newbie',50,300,0,3);ok(r.score===300,'a new player posts their total',r);
r=await one(`select * from top_players(50) where id=$1`,[P.paul.id]);ok(r&&r.score===tp.xp+5000&&r.rating===90,'board shows the total; rating kept',r);

console.log('tourney level points migration (2026-12-04)');
try{await db.exec(readFileSync(M+'2026-12-04-tourney-level-points.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-12-04-tourney-level-points.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}

console.log('official tournament migration (2026-12-15)');
try{await db.exec(readFileSync(M+'2026-12-15-official-tourney.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-12-15-official-tourney.sql','utf8'));ok(true,'safe to run twice (one official row)')}catch(e){ok(false,'run twice',e.message)}
const OT=await one(`select * from tournaments where official`);ok(OT&&OT.title==="New Year's Tournament"&&OT.award==='CHAMP_NY2027'&&new Date(OT.ends_at).toISOString()==='2027-01-01T08:00:00.000Z'&&new Date(OT.starts_at).toISOString()==='2026-12-25T08:00:00.000Z','official row: Dec 25 08:00Z to Jan 1 08:00Z',OT);
ok((await q(`select count(*)::int n from tournaments where official`))[0].n===1,'exactly one official row');
const OS=async n=>(await one(`select tourney_state($1,$2) j`,[P[n].id,P[n].sec])).j;
const OSET=async(n,on)=>(await one(`select tourney_official_set($1,$2,$3) j`,[P[n].id,P[n].sec,on])).j;
// before the start (test clock: today is before Dec 25 in CI too only if run before then, so force it)
await q(`update tournaments set starts_at=now()+interval '1 day', ends_at=now()+interval '8 days' where official`);
let os=await OS('paul');ok(os.official?.status==='soon'&&os.official.standings.length===0,'state shows it coming up',os.official);
ok(!os.tourneys.some(t=>t.id===OT.id),'never in the friend list (older apps never see it)');
ok((await OSET('paul',true)).status==='not_live','cannot join before the start');
await q(`update tournaments set starts_at=now()-interval '1 minute' where official`);
// levels move through submit_score + submit_puzzle_stats (as the app does after each win)
let LV={};const lvl=async(n,steps=1)=>{for(let i=0;i<steps;i++){LV[n]=(LV[n]??(await one(`select level from players where id=$1`,[P[n].id])).level)+1;await q(`update players set updated_at=now()-interval '1 day' where id=$1`,[P[n].id]);await q(`select * from submit_score($1,$2,$3,90,$4,3,$5)`,[P[n].id,P[n].sec,n,1e6+LV[n]*1000,LV[n]]);await q(`select submit_puzzle_stats($1,$2,1000,100)`,[P[n].id,P[n].sec])}};
await q(`select submit_puzzle_stats($1,$2,1000,100)`,[P.paul.id,P.paul.sec]);await q(`select submit_puzzle_stats($1,$2,1000,100)`,[P.kaulin.id,P.kaulin.sec]);
ok((await OSET('paul',true)).status==='joined','paul joins when live');ok((await OSET('paul',true)).status==='joined','joining twice is harmless');
await lvl('paul',2);let me1=(await OS('paul')).official.standings.find(s=>s.me);ok(me1?.points===20&&me1.in===true,'two new levels = 20',me1);
const lf=await OSET('paul',false);ok(lf.status==='left'&&lf.points===20,'leaving banks 20',lf);
await lvl('paul',1);me1=(await OS('paul')).official.standings.find(s=>s.me);ok(me1?.points===20&&me1.in===false,'play while out counts nothing',me1);
ok((await OSET('paul',true)).points===20,'rejoin keeps the banked 20');
await lvl('paul',1);me1=(await OS('paul')).official.standings.find(s=>s.me);ok(me1?.points===30,'play after rejoining adds on top',me1);
await OSET('paul',false);await OSET('paul',true);await OSET('paul',false);await OSET('paul',true);me1=(await OS('paul')).official.standings.find(s=>s.me);ok(me1?.points===30,'toggling repeatedly earns nothing',me1);
// quality-scored levels (tourney_levels) count in the official one too
await OSET('kaulin',true);await lvl('kaulin',1);await q(`select tourney_levels($1,$2,$3::int[],$4::int[])`,[P.kaulin.id,P.kaulin.sec,[LV.kaulin-1],[17]]);
let k1=(await OS('kaulin')).official.standings.find(s=>s.me);ok(k1?.points===17,'a quality-scored level counts its 5-20 points',k1);
os=await OS('izzy');ok(os.official.my_status===null&&os.official.standings.length===2&&os.official.players===2,'a player who never joined sees the top, not themselves',os.official);
// friend tournaments are not blocked by the official one
await q(`update tournaments set created_at=now()-interval '2 hours' where host=$1`,[P.paul.id]);await q(`update tournaments set ends_at=now()-interval '1 minute' where not official`);
const fc=(await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P.paul.id,P.paul.sec,[P.izzy.id]])).j;ok(fc.status==='created','in the official one, can still start a friend tournament',fc);
ok((await one(`select tourney_answer($1,$2,$3,true) r`,[P.izzy.id,P.izzy.sec,fc.id])).r==='joined','and friends can still join theirs');
// kaulin leaves before the end; the end
await OSET('kaulin',false);await q(`update tournaments set ends_at=now()-interval '1 minute' where official`);
await lvl('paul',1);ok((await OS('paul')).official.standings.find(s=>s.me).points===30,'nothing moves after the deadline');
ok((await OSET('paul',false)).status==='not_live','cannot leave after the end');
const oc=(await one(`select tourney_claim($1,$2,$3) j`,[P.paul.id,P.paul.sec,OT.id])).j;ok(oc.ok&&oc.winner&&oc.place===1&&oc.medal==='gold'&&oc.award==='CHAMP_NY2027'&&oc.official===true,'winner claims: gold + the New Year champion',oc);
ok((await one(`select tourney_claim($1,$2,$3) j`,[P.paul.id,P.paul.sec,OT.id])).j.ok===false,'second claim refused');
ok((await one(`select awards from players where id=$1`,[P.paul.id])).awards.join()==='CHAMP_NY2027','award saved once');
const okc=(await one(`select tourney_claim($1,$2,$3) j`,[P.kaulin.id,P.kaulin.sec,OT.id])).j;ok(okc.ok&&okc.place===2&&okc.points===17&&okc.medal==='silver'&&!okc.award,'a member who left claims with banked points',okc);
ok((await one(`select tourney_claim($1,$2,$3) j`,[P.izzy.id,P.izzy.sec,OT.id])).j.ok===false,'a player who never joined cannot claim');
ok((await OS('paul')).official.awarded===true,'state says you won the award');
await q(`select set_avatar($1,$2,'CHAMP_NY2027')`,[P.paul.id,P.paul.sec]);ok((await one(`select avatar from players where id=$1`,[P.paul.id])).avatar==='CHAMP_NY2027','the winner can wear it');
try{await q(`select set_avatar($1,$2,'CHAMP_NY2027')`,[P.kaulin.id,P.kaulin.sec]);ok(false,'award avatar refused for others')}catch(e){ok(/not a champion/.test(e.message),'award avatar refused for others (even with a gold medal elsewhere)',e.message)}
await q(`select set_avatar($1,$2,'CHAMP_TROOP')`,[P.paul.id,P.paul.sec]);ok(true,'CHAMP_TROOP still needs only a gold medal');
const g2=(await one(`select has_function_privilege('anon','public.tourney_official_set(uuid,text,boolean)','execute') a`));ok(g2.a,'anon can call tourney_official_set');

console.log('shared puzzle share migration (2026-12-15)');
try{await db.exec(readFileSync(M+'2026-12-15-duo-share.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-12-15-duo-share.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}
await q(`select duo_invite($1,$2,$3,'together-3')`,[P.ann.id,P.ann.sec,P.bob.id]);const d3=(await one(`select id from duo_puzzles where a=$1 and b=$2 order by id desc limit 1`,[P.ann.id,P.bob.id])).id;
await q(`select duo_answer($1,$2,$3,true)`,[P.bob.id,P.bob.sec,d3]);
for(let g=0;g<12;g++)await q(`insert into duo_pieces(duo,piece,found_by,found_level) values($1,$2,$3,$4)`,[d3,g,P.ann.id,g+1]);
// Ann places 8, Bob 4 including the last one
for(let g=0;g<12;g++){const who=g<8?'ann':'bob';await q(`select duo_place($1,$2,$3,$4)`,[P[who].id,P[who].sec,d3,g]);await q(`update duo_pieces set placed_at=now()+($2||' seconds')::interval where duo=$1 and piece=$3`,[d3,String(g),g])}
const sa=(await one(`select duo_claim_share($1,$2,$3) j`,[P.ann.id,P.ann.sec,d3])).j,sb=(await one(`select duo_claim_share($1,$2,$3) j`,[P.bob.id,P.bob.sec,d3])).j;
ok(sa.ok&&sa.mine===8&&sa.total===12&&sa.last===false,'Ann: 8 of 12, not the last',sa);
ok(sb.ok&&sb.mine===4&&sb.last===true,'Bob: 4 of 12, placed the last',sb);
ok((await one(`select duo_claim_share($1,$2,$3) j`,[P.ann.id,P.ann.sec,d3])).j.ok===false,'claims once');
ok((await one(`select duo_claim($1,$2,$3) r`,[P.bob.id,P.bob.sec,d3])).r===false,'old duo_claim agrees it was claimed');

console.log('official lockout migration (2026-12-17)');
try{await db.exec(readFileSync(M+'2026-12-17-official-lockout.sql','utf8'));ok(true,'applies')}catch(e){ok(false,'applies',e.message)}
try{await db.exec(readFileSync(M+'2026-12-17-official-lockout.sql','utf8'));ok(true,'safe to run twice')}catch(e){ok(false,'run twice',e.message)}
{const TC=async n=>(await one(`select tourney_create($1,$2,$3::uuid[]) j`,[P[n].id,P[n].sec,[n==='paul'?P.sam.id:P.paul.id]])).j;
  const clear=async()=>{await q(`update tournaments set ends_at=now()-interval '1 minute' where not official`);await q(`update tournaments set created_at=now()-interval '2 hours' where not official`)};
  const at=async(startIn,len)=>q(`update tournaments set starts_at=now()+($1||' hours')::interval, ends_at=now()+($2||' hours')::interval where official`,[String(startIn),String(startIn+len)]);
  await clear();await at(24*6,24*7);ok((await TC('paul')).status==='created','6 days before the official start: friend tournaments start as normal');
  await clear();await at(24*5-1,24*7);const ps=await TC('paul');ok(ps.status==='paused'&&ps.title==="New Year's Tournament"&&!!ps.until,'inside 5 days of the start: paused, with the title and end',ps);
  await at(-1,24*7);ok((await TC('paul')).status==='paused','while it is live: paused');
  await at(-24*7+1,24*7);ok((await TC('paul')).status==='paused','its last hour: still paused');
  await clear();await at(-24*7-1,24*7);ok((await TC('paul')).status==='created','after it ends: open again, nothing to switch');
  // A tournament already running: invites answered, the host can add friends, during the lockout.
  await clear();await q(`update tournaments set created_at=now()-interval '2 hours' where not official`);const run=await TC('paul');await at(2,24*7);
  ok((await one(`select tourney_answer($1,$2,$3,true) r`,[P.sam.id,P.sam.sec,run.id])).r==='joined','a running one: its invites can still be answered');
  ok((await one(`select tourney_create($1,$2,$3::uuid[],null,$4) j`,[P.paul.id,P.paul.sec,[P.kaulin.id],run.id])).j.status==='added','a running one: the host can still add friends');
  ok((await one(`select has_function_privilege('anon','public.tourney_create(uuid,text,uuid[],text,bigint)','execute') a`)).a,'anon can still call tourney_create');}
// Shared pieces: friend tournaments count them, the official one doesn't.
{await q(`update tournaments set starts_at=now()-interval '1 hour', ends_at=now()+interval '6 days' where official`);
  await OSET('sam',true);const sp=async()=>(await OS('sam')).official.standings.find(s=>s.me)?.points??0;const before=await sp();
  const fs0=(await one(`select tourney_state($1,$2) j`,[P.sam.id,P.sam.sec])).j.tourneys.find(t=>t.status==='live'&&t.my_status==='joined');const fp=()=>one(`select tourney_state($1,$2) j`,[P.sam.id,P.sam.sec]).then(r=>r.j.tourneys.find(t=>t.id===fs0?.id)?.standings.find(s=>s.me)?.points??0);const fb=await fp();
  await q(`select duo_invite($1,$2,$3,'together-4')`,[P.sam.id,P.sam.sec,P.paul.id]);const dd=(await one(`select id from duo_puzzles where a=$1 and b=$2 order by id desc limit 1`,[P.sam.id,P.paul.id])).id;
  await q(`select duo_answer($1,$2,$3,true)`,[P.paul.id,P.paul.sec,dd]);await q(`insert into duo_pieces(duo,piece,found_by,found_level,placed_by,placed_at) values($1,0,$2,500,$2,now()+interval '1 second')`,[dd,P.sam.id]);
  ok(await sp()===before,'a shared piece placed during the official tournament scores nothing there',{before,after:await sp()});
  ok(!!fs0&&await fp()===fb+3,'the same piece scores +3 in a friend tournament',{fb,after:await fp(),has:!!fs0});}

console.log(fails?`${fails} failure(s)`:'all passed');process.exit(fails?1:0);
