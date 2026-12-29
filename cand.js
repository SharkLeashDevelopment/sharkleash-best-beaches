/* which wind source comes closest to what the live job logged? graded at beaches and nights where the live wind is known */
const fs=require('fs'),L=require('./score.js'),src=fs.readFileSync('refill.js','utf8');
const pre=src.slice(src.indexOf("const fs="),src.indexOf("(async()=>{")).replace("const fs=require('fs'),L=require('./score.js'),","const ").replace(/async function windOf[\s\S]*?return \{H,idx,lastE,fill\};\}\n/,'');
const mod=new Function('fs','L',pre+';return {get,split,cl,windDay,DAYS,sleep,DIRS,W8};')(fs,L);const {get,split,cl,windDay,DAYS,sleep,DIRS,W8}=mod;
const km=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x));};
(async()=>{L.applyShared(await get('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json'));const {SPOTS,IDS,DEEP,REG,CLB}=L.G();
 const T=fs.readFileSync('data/history/2026-12.csv','utf8').trim().split('\n').map(split),I=n=>T[0].indexOf(n),R={};T.slice(1).forEach(r=>{(R[r[I('beach_id')]]=R[r[I('beach_id')]]||{})[r[0]]=r;});
 const live=(id,d)=>{const r=R[id]&&R[id][d];if(!r||r[I('wind_mph')]==='')return null;const x=DIRS.indexOf(r[I('wind_dir')]);return {avg:+r[I('wind_mph')],gust:r[I('wind_gust')]===''?null:+r[I('wind_gust')],dir:r[I('wind_dir')],dirDeg:x<0?null:x*22.5,used:r[I('wind_used')]};};
 const V='&hourly=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=GMT&start_date=2026-12-13&end_date=2026-12-29';
 const S={era5:(a,o)=>'https://archive-api.open-meteo.com/v1/archive?latitude='+Math.round(a*4)/4+'&longitude='+Math.round(o*4)/4+V,
  sea:(a,o)=>'https://archive-api.open-meteo.com/v1/archive?latitude='+a+'&longitude='+o+V+'&cell_selection=sea',
  hist:(a,o)=>'https://historical-forecast-api.open-meteo.com/v1/forecast?latitude='+a+'&longitude='+o+V,
  hrrr:(a,o)=>'https://historical-forecast-api.open-meteo.com/v1/forecast?latitude='+a+'&longitude='+o+V+'&models=gfs_hrrr&cell_selection=sea',
  nbm:(a,o)=>'https://historical-forecast-api.open-meteo.com/v1/forecast?latitude='+a+'&longitude='+o+V+'&models=ncep_nbm_conus'};
 /* graded beaches: the 4 nearest with live wind to each hole, plus some spread out */
 const ref=new Set(['cocoa-beach-fl','cape-hatteras-nc','galveston-tx','venice-fl','montauk-ny','virginia-beach-oceanfront-va','port-aransas-tx','folly-beach-sc']),nb={};
 IDS.forEach((id,i)=>{nb[id]=IDS.map((q,j)=>[q,km(SPOTS[i][1],SPOTS[i][2],SPOTS[j][1],SPOTS[j][2])]).filter(x=>x[0]!==id&&!W8.includes(x[0])).sort((a,b)=>a[1]-b[1]).slice(0,4);});
 W8.forEach(id=>nb[id].slice(0,3).forEach(x=>ref.add(x[0])));
 const E={},rows=[],fail=[];const pts=(i,w)=>{const b=L.score(SPOTS[i],w,2,66,DEEP[i],11,REG[i],null,null,null,null,CLB[i]&&CLB[i].faces).b;return b.wind+b.onshore;};
 const add=(k,id,d,w,t,i)=>{(E[k]=E[k]||[]).push([w.avg-t.avg,pts(i,w)-pts(i,t),W8.some(q=>nb[q].slice(0,3).some(x=>x[0]===id))]);};
 const fills={};
 for(const id of [...ref,...W8]){const i=IDS.indexOf(id),s=SPOTS[i];for(const k in S){let j;try{j=await get(S[k](s[1],s[2]),3);}catch(e){fail.push(id+' '+k+' '+e.message);continue;}await sleep(500);const H=j.hourly,idx={};if(!H||!H.wind_speed_10m)continue;H.time.forEach((t,x)=>{idx[Date.parse(t+':00Z')]=x;});
   for(const d of DAYS.concat('2026-12-29')){let w;try{w=windDay({H,idx},d,s[1],s[2]);}catch(e){w=null;}if(!w)continue;if(W8.includes(id)){((fills[id]=fills[id]||{})[d]=fills[id][d]||{})[k]=[w.avg,w.dir,w.gust];const t=d==='2026-12-29'&&live(id,d);if(t)(E['hole29_'+k]=E['hole29_'+k]||[]).push([w.avg-t.avg,pts(i,w)-pts(i,t),true]);}else{const t=live(id,d);if(t)add(k,id,d,w,t,i);}}}}
 /* nearest beach's live wind, everywhere it can be graded */
 IDS.forEach((id,i)=>{if(W8.includes(id))return;for(const d of DAYS){const t=live(id,d),n=nb[id][0],w=n&&n[1]<=40&&live(n[0],d);if(t&&w){(E['nearest_all']=E['nearest_all']||[]).push([w.avg-t.avg,pts(i,w)-pts(i,t),false]);if(ref.has(id))add('nearest',id,d,w,t,i);}}});
 W8.forEach(id=>{const i=IDS.indexOf(id);for(const d of DAYS.concat('2026-12-29')){const n=nb[id][0],w=live(n[0],d);if(w){((fills[id]=fills[id]||{})[d]=fills[id][d]||{}).nearest=[w.avg,w.dir,w.gust,n[0],Math.round(n[1]),w.used];const t=d==='2026-12-29'&&live(id,d);if(t)(E.hole29_nearest=E.hole29_nearest||[]).push([w.avg-t.avg,pts(i,w)-pts(i,t),true]);}}});
 const sm=a=>{const n=a.length,m=f=>Math.round(a.reduce((x,y)=>x+f(y),0)/n*10)/10;return {n,bias:m(x=>x[0]),mph:m(x=>Math.abs(x[0])),pts:m(x=>Math.abs(x[1])),within5:Math.round(100*a.filter(x=>Math.abs(x[1])<=5).length/n)};};
 const out={};for(const k in E){out[k]=sm(E[k]);const g=E[k].filter(x=>x[2]);if(g.length&&g.length<E[k].length)out[k+' (near holes)']=sm(g);}
 fs.mkdirSync('test-out',{recursive:true});fs.writeFileSync('test-out/cand.json',JSON.stringify({out,fail,nb:Object.fromEntries(W8.map(i=>[i,nb[i].map(x=>x[0]+' '+Math.round(x[1])+'km')])),fills}));
})().catch(e=>{console.error(e);process.exit(1);});
