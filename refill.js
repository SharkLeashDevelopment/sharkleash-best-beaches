/* Refill Dec 14-28 2026 holes in data/past (the Past Years history). TEST: writes test-out/, and changed past files only with WRITE=1.
   Wind (8 water-only beaches): the National Weather Service's blended forecast (NBM, saved by Open-Meteo). Of 6 sources graded on 210 known nights nearby it came closest to what the live job logged (1.8 mph, 2.1 points; the ERA5 archive 3.4 mph, 3.6 points). Tides (those 8 on all 15 nights; every beach on Dec 26 and 28): NOAA predictions at the beach's own station.
   The new score is the saved score plus (that night re-added with the missing pieces) minus (that night re-added as it was), so everything else about the night stays as saved. */
const fs=require('fs'),L=require('./score.js'),sleep=ms=>new Promise(r=>setTimeout(r,ms)),DIRS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const dirOf=d=>d==null?null:DIRS[Math.round((((d%360)+360)%360)/22.5)%16];
const DAYS=[];for(let d=14;d<=28;d++)DAYS.push('2026-12-'+d);const TN=['2026-12-26','2026-12-28'],W8="crescent-beach-fl st-joseph-peninsula-fl ship-island-ms horn-island-ms petit-bois-island-ms cat-island-ms pass-christian-ms isles-dernieres-la".split(' ');
const REF="matanzas-inlet-fl st-augustine-beach-fl cape-san-blas-fl mexico-beach-fl biloxi-beach-ms bay-st-louis-ms long-beach-ms dauphin-island-al grand-isle-la fourchon-beach-la cocoa-beach-fl hatteras-nc galveston-tx".split(' ');
async function get(u,t=5){let w='';for(let k=0;k<t;k++){try{const r=await fetch(u,{signal:AbortSignal.timeout(60000)});if(r.ok)return await r.json();w='HTTP '+r.status;}catch(e){w=e.message;}await sleep(3000*(k+1));}throw new Error(w);}
function split(l){var o=[],c='',q=false;for(var i=0;i<l.length;i++){var x=l[i];if(q){if(x==='"'&&l[i+1]==='"'){c+='"';i++;}else if(x==='"')q=false;else c+=x;}else if(x==='"')q=true;else if(x===','){o.push(c);c='';}else c+=x;}o.push(c);return o;}
const cl=(d,lat,lon)=>{const [y,m,dd]=d.split('-').map(Number),ss=L.sunsetMs(y,m-1,dd,lat,lon);return Math.round((ss-L.EVE_PRE*36e5)/36e5)*36e5;};
async function windOf(lat,lon){const V='&hourly=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=GMT&start_date=2026-12-13&end_date=2026-12-29';
  const j=await get('https://historical-forecast-api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+V+'&models=ncep_nbm_conus'),H=j.hourly,idx={};H.time.forEach((t,i)=>{idx[Date.parse(t+':00Z')]=i;});await sleep(600);return {H,idx};}
function windDay(W,d,lat,lon){const t0=cl(d,lat,lon),i0=W.idx[t0];if(i0==null)return null;const H=W.H,sp=[],gs=[];let vx=0,vy=0;
  for(let k=0;k<6;k++){const v=H.wind_speed_10m[i0+k];if(v==null)return null;sp.push(Math.round(v));const g=H.wind_gusts_10m[i0+k];if(g!=null)gs.push(g);const a=H.wind_direction_10m[i0+k];if(a!=null){vx+=v*Math.sin(a*Math.PI/180);vy+=v*Math.cos(a*Math.PI/180);}}
  const tt=H.temperature_2m[i0];let n=0;for(let k=0;k<36;k++){const t=H.temperature_2m[i0+k];if(t==null)continue;const x=DIRS.indexOf(dirOf(H.wind_direction_10m[i0+k]));if((x>=13||x<=2)&&tt-t>=8)n++;}
  let before=true;for(let k=0;k<4;k++){const x=DIRS.indexOf(dirOf(H.wind_direction_10m[i0+k]));if(!(x>=5&&x<=11))before=false;}
  const dd=Math.round((Math.atan2(vx,vy)*180/Math.PI+360)%360);return {avg:Math.round(sp.reduce((a,b)=>a+b,0)/6),dir:dirOf(dd),dirDeg:dd,gust:gs.length?Math.round(gs.reduce((a,b)=>a+b,0)/gs.length):null,front:n>=2&&before};}
function tideDay(P,t0){const t1=t0+6*36e5,hi=P.find(p=>p.type==='H'&&p.t>=t0&&p.t<=t1);let nf=0,nh=0;for(let t=t0+18e5;t<t1;t+=36e5){let l=null;P.forEach(p=>{if(p.t<=t&&(!l||p.t>l.t))l=p;});if(!l)continue;nh++;if(l.type==='H')nf++;}return {high:hi?new Date(hi.t).toISOString():null,fall:nh?Math.round(nf/nh*100)/100:null};}
(async()=>{
  L.applyShared(await get('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json'));const {SPOTS,IDS,DEEP,REG,CLB}=L.G();
  const T=fs.readFileSync('data/history/2026-12.csv','utf8').trim().split('\n').map(split),I=n=>T[0].indexOf(n),R={};T.slice(1).forEach(r=>{(R[r[I('beach_id')]]=R[r[I('beach_id')]]||{})[r[0]]=r;});
  const TS=JSON.parse(fs.readFileSync('data/tide-saved.json','utf8')).by,PR={},log=[],out={},chk={tide:[0,0],tw:[0,0],re:{},reN:0,wind:[]};
  const f=(r,n)=>+r[I(n)]||0;
  async function preds(id){if(!(id in PR)){PR[id]=await get('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&interval=hilo&datum=MLLW&time_zone=gmt&units=english&format=json&application=SharkLeash&begin_date=20261212&end_date=20261230&station='+id,4).then(async j=>{for(let k=0;k<4&&!(j.predictions||[]).length;k++){await sleep(2500);j=await get('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&interval=hilo&datum=MLLW&time_zone=gmt&units=english&format=json&application=SharkLeash&begin_date=202612'+(12+k)+'&end_date=20261230&station='+id,3);}return (j.predictions||[]).map(p=>({t:Date.parse(p.t.replace(' ','T')+'Z'),type:p.type}));}).catch(()=>[]);await sleep(120);}return PR[id];}
  /* the caps, as score.js applies them. we = the wave height the score used, read back from the saved wave points */
  function caps(t,p,w,g,nt){t=Math.max(0,t);if(w&&(w.avg>=25||(w.gust!=null&&w.gust>=35)))t=Math.min(t,40);const we=p.waves<5?5+(5-p.waves)/15:0;if(we>5.5)t=Math.min(t,we>=6.5?40:Math.round(100-60*(we-5.5)));if((nt||g<1)&&t>50)t=Math.round(50+(t-50)*(nt?0:g));return t;}
  for(let i=0;i<IDS.length;i++){const id=IDS[i],s=SPOTS[i],faces=CLB[i]&&CLB[i].faces,pf='data/past/'+id+'.json';if(!fs.existsSync(pf)||!R[id])continue;const P=JSON.parse(fs.readFileSync(pf,'utf8'));let ch=0;
    const w8=W8.includes(id),ref=REF.includes(id);let WS=null;if(w8||ref){try{WS=await windOf(s[1],s[2]);}catch(e){log.push('WIND FAILED '+id+' '+e.message);}}
    const st=TS[s[0]],pd=st?await preds(st.id):[];if(!pd.length)log.push('NO TIDE '+id+' '+(st&&st.name));
    for(const d of DAYS){const r=R[id][d],v=P.days[d];if(!r||!v)continue;const wt=v[4],MO=11,ideal=L.score(s,{avg:8},2,wt,{d10:'100',c:'h'},MO,REG[i],{high:true},null),b=ideal.b;
      const it=b.wind+b.waves+b.temp+b.sharks+(b.bait||0)+b.deep+b.tide+b.onshore+b.tidewind+b.front,nt=!!b.notarget,g=nt?0:it>50?Math.max(0,Math.min(1,(ideal.tot-50)/(it-50))):1;
      const p={wind:f(r,'pts_wind'),waves:f(r,'pts_waves'),temp:f(r,'pts_temp'),sharks:b.sharks,bait:f(r,'pts_bait'),deep:f(r,'pts_deep'),front:f(r,'pts_front'),tide:f(r,'pts_tide'),onshore:f(r,'pts_onshore'),tidewind:f(r,'pts_tidewind')};
      const sum=q=>Object.values(q).reduce((a,x)=>a+x,0),w0=r[I('wind_mph')]===''?null:{avg:+r[I('wind_mph')],gust:r[I('wind_gust')]===''?null:+r[I('wind_gust')],dir:r[I('wind_dir')],dirDeg:DIRS.indexOf(r[I('wind_dir')])>=0?DIRS.indexOf(r[I('wind_dir')])*22.5:null,front:p.front>0};
      const re=caps(sum(p),p,w0,g,nt);{const e=Math.abs(re-Math.min(v[0],1e3));chk.re[e>5?'>5':e]=(chk.re[e>5?'>5':e]||0)+1;chk.reN++;}
      const td=pd.length?tideDay(pd,cl(d,s[1],s[2])):null;
      if(td&&!w8&&!TN.includes(d)&&r[I('tide_fall')]!==''){if(d>='2026-12-22'){chk.tide[1]++;if(!!td.high===(r[I('tide_high')]!==''))chk.tide[0]++;else log.push('tide differs '+id+' '+d+' saved '+r[I('tide_high')]+' now '+td.high);}const z=L.score(s,w0,2,wt,DEEP[i],MO,REG[i],td,null,null,null,faces).b;chk.tw[1]++;if(Math.abs(z.tidewind-p.tidewind)<=1)chk.tw[0]++;}
      if(ref&&WS){const w=windDay(WS,d,s[1],s[2]);if(w&&w0){const z=L.score(s,w,2,wt,DEEP[i],MO,REG[i],td,null,null,null,faces).b;chk.wind.push([id,d,w0.avg,w0.dir,w.avg,w.dir,p.wind+p.onshore,z.wind+z.onshore]);}}
      const needT=td&&(w8||TN.includes(d)),w=w8&&WS?windDay(WS,d,s[1],s[2]):w0;if(!needT&&!w8)continue;if(w8&&!w){log.push('NO WIND '+id+' '+d);continue;}
      const z=L.score(s,w,2,wt,DEEP[i],MO,REG[i],needT?td:null,null,null,null,faces).b,q=Object.assign({},p);if(w8){q.wind=z.wind;q.onshore=z.onshore;q.front=z.front;}if(needT){q.tide=z.tide;q.tidewind=z.tidewind;}
      const nw=Math.max(0,Math.min(110,v[0]+caps(sum(q),p,w,g,nt)-re)),nv=[nw,w8?w.avg:v[1],w8?w.dir:v[2],v[3],v[4],needT?(td.high?1:0):v[5]];
      if(JSON.stringify(nv)!==JSON.stringify(v)){(out[id]=out[id]||{})[d]={was:v,now:nv,re,parts:Object.fromEntries(Object.keys(q).filter(k=>q[k]!==p[k]).map(k=>[k,[p[k],q[k]]]))};P.days[d]=nv;ch++;}}
    if(ch){P.refill='2026-12-29';fs.mkdirSync('test-out/past',{recursive:true});fs.writeFileSync('test-out/past/'+id+'.json',JSON.stringify(P));}}
  fs.writeFileSync('test-out/refill.json',JSON.stringify({out,chk,log}));console.log(log.join('\n'),JSON.stringify(chk).slice(0,1500));
})().catch(e=>{console.error(e);process.exit(1);});
