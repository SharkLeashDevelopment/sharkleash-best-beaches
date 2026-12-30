// SharkLeash water temp control charts (SPC), Dec 29 2026. WATCH ONLY: never changes a reading or a score. (Idea: David Lucas, fab SPC rules.)
// Each beach gets a chart of tonight's water temp against its own normal for the date (five years, +-10 days) and its own spread (+-22 days).
// Rules, chosen by a five-year replay (claude/spc-water-temp-2026-12-29.md):
//   shift: 8 nights in a row on one side of normal AND their average at least START_SD away. It stays on until the average is back inside END_SD.
//          The textbook run-of-8 rule alone is on 47% of nights, because water remembers yesterday (one-night autocorrelation 0.87).
//   fast:  the 3-night average has moved FAST_SD of its usual 6-night move. Says "this changed quickly", NOT "it will keep going": it usually gives some back.
//   spring: for beaches still under TH F, the date the 7-night average should reach it, from normal plus today's gap fading over TAU days. Spring only: it did not beat the calendar in fall.
// we: which Western Electric rules fire tonight (1 one point past 3 sd, 2 two of three past 2, 3 four of five past 1, 4 eight on one side). All four are recorded;
//     only rule 4 with the START_SD guard is shown to anglers, because together the plain rules fire on half of all nights.
// app: what the beach page may show (David OK'd Dec 29). It goes into best-beaches.json as "wtr" on that beach's row, nothing else in the row changes:
//     warm/cold = shift is on, and the last 3 nights and tonight still agree, 1F or more off normal, and nearby beaches are off the same way (at least half as much). up/down = the plain 3-night average moved MOVE_F or more in 6 nights
//     and nearby beaches moved the same way (at least half as much), so one odd sensor doesn't make a trend.
//     ly = last year's average water temp for these same 7 nights, vs = this year's minus last year's (David: "Temperature last year versus temperature this year").
// Run after score.js. Reads data/past/*.json. Writes data/shadow/spc.json and one line per new event to data/shadow/spc-events.csv.
const fs=require('fs');
const START_SD=1.5,END_SD=0.75,RUN=8,FAST_SD=2.5,TAU=20,TH=68,MIN_SD=0.8,LEARN_GAP=60,MOVE_F=3,NEAR_KM=100,DAY=864e5;
const doyOf=d=>Math.min(365,Math.round((Date.parse(d)-Date.parse(d.slice(0,4)+'-01-01'))/DAY)+1);
const gap=(a,b)=>{const g=Math.abs(a-b);return Math.min(g,365-g);};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
// normal and spread by day of year, from nights the keep() test accepts
function normals(N){
  const by=Array.from({length:366},()=>[]);N.forEach(x=>by[x.doy].push(x.t));
  const raw=[],m=[],sd=[];
  for(let d=1;d<=365;d++){let s=0,c=0;for(let k=-10;k<=10;k++){const q=by[(d+k+364)%365+1];q.forEach(t=>{s+=t;c++;});}raw[d]=c>=20?s/c:null;}
  for(let d=1;d<=365;d++){const v=[];for(let k=-7;k<=7;k++){const x=raw[(d+k+364)%365+1];if(x!=null)v.push(x);}m[d]=v.length?mean(v):null;}
  const an=Array.from({length:366},()=>[]);N.forEach(x=>{if(m[x.doy]!=null)an[x.doy].push(x.t-m[x.doy]);});
  for(let d=1;d<=365;d++){let v=[];for(let k=-22;k<=22;k++)v=v.concat(an[(d+k+364)%365+1]);if(v.length<30){sd[d]=null;continue;}const u=mean(v);sd[d]=Math.max(MIN_SD,Math.sqrt(mean(v.map(x=>(x-u)**2))));}
  return {m,sd};}
function chart(days,opt){opt=opt||{};
  const L=Object.keys(days).sort().filter(d=>days[d]&&days[d][4]!=null).map(d=>({d,t:days[d][4],doy:doyOf(d)}));
  if(L.length<400)return null;const last=Date.parse(L[L.length-1].d);
  const C=normals(L.filter(x=>opt.leaveYear?x.d.slice(0,4)!==opt.leaveYear:last-Date.parse(x.d)>LEARN_GAP*DAY));
  L.forEach(x=>{x.n=C.m[x.doy];x.a=x.n==null?null:x.t-x.n;x.z=x.a==null||!C.sd[x.doy]?null:x.a/C.sd[x.doy];});
  const a3=i=>i<2?null:mean([L[i].a,L[i-1].a,L[i-2].a]),mv=[];for(let i=8;i<L.length;i++)mv.push(a3(i)-a3(i-6));
  const msd=Math.sqrt(mean(mv.map(x=>x*x)));let on=0,since=null;
  for(let i=0;i<L.length;i++){const x=L[i];x.shift=on;x.fast=0;if(i<RUN-1)continue;const w=L.slice(i-RUN+1,i+1);if(w.some(y=>y.z==null)||Date.parse(x.d)-Date.parse(w[0].d)>(RUN+2)*DAY){on=0;x.shift=0;continue;}
    const z=mean(w.map(y=>y.z));if(on&&z*on<END_SD)on=0;if(!on&&Math.abs(z)>=START_SD&&w.every(y=>y.z*z>0)){on=z>0?1:-1;since=w[0].d;}x.shift=on;x.since=on?since:null;x.z8=z;
    if(i>=8){const m=(a3(i)-a3(i-6));x.move=m;if(Math.abs(m)/msd>=FAST_SD)x.fast=m>0?1:-1;}}
  return {L,C};}
function western(L){const z=L.slice(-8).map(x=>x.z);if(z.length<8||z.some(x=>x==null))return [];const o=[],n=(k,m,t)=>[1,-1].some(g=>z.slice(-k).filter(x=>x*g>t).length>=m&&z[7]*g>t);
  if(n(1,1,3))o.push(1);if(n(3,2,2))o.push(2);if(n(5,4,1))o.push(3);if(n(8,8,0))o.push(4);return o;}
const km=(a,b)=>{const r=Math.PI/180,h=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(h));};
// what the app may show for one beach; raw = plain change of the 3-night average over 6 nights; near = the same number at beaches within NEAR_KM
function forApp(L,raw,near,nearA){const x=L[L.length-1],o={};const a3=mean(L.slice(-3).map(y=>y.a));
  const ok=(v,q)=>{v=v.slice().sort((p,r)=>p-r);return v.length>=2&&(v[(v.length-1)>>1]+v[v.length>>1])/2*Math.sign(q)>=Math.abs(q)/2;};
  if(x.shift&&x.a*x.shift>0&&a3*x.shift>=1&&ok(nearA,a3)){o.s=x.shift;o.off=Math.round(Math.abs(a3));o.since=x.since;}
  if(raw!=null&&Math.abs(raw)>=MOVE_F)if(ok(near,raw)){o.m=Math.sign(raw);o.by=Math.round(Math.abs(raw));}
  if(!o.s&&!o.m)return null;o.d=x.d;return o;}
// this week against the same week in earlier years: 7-night averages around the same dates (at least 5 nights each)
function years(days,last){const wk=y=>{const v=[];for(let k=0;k<7;k++){const d=new Date(Date.parse(last)-k*DAY),q=(+d.toISOString().slice(0,4)-y)+d.toISOString().slice(4,10),x=days[q];if(x&&x[4]!=null)v.push(x[4]);}return v.length>=5?Math.round(mean(v)*10)/10:null;};
  return [0,1,2,3,4].map(wk);}
function rawMove(L){const n=L.length;if(n<9||Date.parse(L[n-1].d)-Date.parse(L[n-9].d)>10*DAY)return null;const t=i=>mean([L[i].t,L[i-1].t,L[i-2].t]);return t(n-1)-t(n-7);}
// first date the 7-night average should reach TH, and the plain calendar date for it
function spring(L,C){const x=L[L.length-1],a=mean(L.slice(-8).map(y=>y.a)),t7=mean(L.slice(-7).map(y=>y.t));if(t7>=TH||x.doy<32||x.doy>180)return null; /* Feb to June only */
  let cal=null,est=null;for(let k=1;k<=200;k++){const n=C.m[(x.doy+k-1)%365+1];if(n==null)return null;if(cal==null&&n>=TH)cal=k;if(est==null&&n+a*Math.exp(-k/TAU)>=TH)est=k;}
  if(cal==null||est==null||cal>30)return null; /* past 30 days out it is no better than the calendar */
  const f=k=>new Date(Date.parse(x.d)+k*DAY).toISOString().slice(0,10);return {calendar:f(cal),expected:f(est),daysEarly:cal-est};}
function run(dir,out,csv){const R={_readme:'Water temp control charts (spc.js). Watch only, never changes a score.',at:new Date().toISOString(),rules:{START_SD,END_SD,RUN,FAST_SD,TAU,TH},beaches:{}},ev=[],KEEP={};
  for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort()){let p;try{p=JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));}catch(e){continue;}if(!p||!p.days)continue;
    const c=chart(p.days);if(!c)continue;KEEP[p.id]=c.L.slice(-12);const x=c.L[c.L.length-1],r=v=>v==null?null:Math.round(v*10)/10;
    R.beaches[p.id]={d:x.d,t:x.t,normal:r(x.n),z8:r(x.z8),we:western(c.L),shift:x.shift,since:x.since||null,fast:x.fast,move6:r(x.move),spring:spring(c.L,c.C),yr:years(p.days,x.d)};
    const y=c.L[c.L.length-2];if(x.shift&&!y.shift)ev.push([x.d,p.id,x.shift>0?'warm shift':'cold shift',x.t,r(x.n)]);if(!x.shift&&y.shift)ev.push([x.d,p.id,'back to normal',x.t,r(x.n)]);if(x.fast&&!y.fast)ev.push([x.d,p.id,x.fast>0?'fast warming':'fast cooling',x.t,r(x.n)]);}
  R._L=KEEP;if(out)fs.writeFileSync(out,JSON.stringify(Object.assign({},R,{_L:undefined})));
  if(csv){const old=fs.existsSync(csv)?fs.readFileSync(csv,'utf8'):'date,beach,event,temp,normal\n',seen=new Set(old.split('\n'));const add=ev.map(e=>e.join(',')).filter(l=>!seen.has(l));fs.writeFileSync(csv,old+add.map(l=>l+'\n').join(''));}
  const B=Object.values(R.beaches);console.log('Water temp charts: '+B.length+' beaches, warm shift '+B.filter(b=>b.shift>0).length+', cold shift '+B.filter(b=>b.shift<0).length+', fast change '+B.filter(b=>b.fast).length);return R;}
// add "wtr" to the beach rows of best-beaches.json (written to a temp file first, so a crash can't leave a broken file)
function tag(R,file){const J=JSON.parse(fs.readFileSync(file,'utf8')),B=J.beaches,mv={};let n=0;for(const id in R._L)mv[id]=rawMove(R._L[id]);
  for(const b of B){delete b.wtr;const L=R._L[b.id];if(!L||Date.now()-Date.parse(L[L.length-1].d)>3*DAY)continue;
    const nb=B.filter(q=>q!==b&&mv[q.id]!=null&&km(b,q)<=NEAR_KM),o=forApp(L,mv[b.id],nb.map(q=>mv[q.id]),nb.map(q=>mean(R._L[q.id].slice(-3).map(y=>y.a))));const Y=R.beaches[b.id].yr;if(o)n++;const w=o||{d:L[L.length-1].d};if(Y[0]!=null&&Y[1]!=null){w.ly=Math.round(Y[1]);w.vs=Math.round(Y[0]-Y[1]);}if(o||w.ly!=null)b.wtr=w;}
  fs.writeFileSync(file+'.tmp',JSON.stringify(J));fs.renameSync(file+'.tmp',file);console.log('Water trend shown at '+n+' beaches');return J;}
module.exports={western,forApp,rawMove,tag,chart,normals,spring,run,doyOf};
if(require.main===module){fs.mkdirSync('data/shadow',{recursive:true});const R=run('data/past','data/shadow/spc.json','data/shadow/spc-events.csv');tag(R,'data/best-beaches.json');}
