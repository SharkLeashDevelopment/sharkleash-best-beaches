// One-off, test branch only: a month of NOAA's public wave model and buoy readings, to grade a wave fill-in. Not part of the live scoring.
const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const tries=[];
const UA={'User-Agent':'SharkLeash Best Beaches (sharkleashfishing.com)'};
async function get(u,n,gap,json){for(let k=0;k<n;k++){const t=Date.now();try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(90000)});tries.push([new URL(u).host,k,r.status,Date.now()-t]);if(r.ok)return json?await r.json():await r.text();}catch(e){tries.push([new URL(u).host,k,String(e.cause&&e.cause.code||e.name),Date.now()-t]);}await sleep(gap);}return null;}
(async()=>{
  const out={model:null,buoys:{}},box='[(24):1:(45.5)][(262):1:(294)]',M={};
  const chunks=[['2026-11-29','2026-12-05'],['2026-12-06','2026-12-12'],['2026-12-13','2026-12-19'],['2026-12-20','2026-12-26'],['2026-12-27','2026-12-29']];
  for(const [a,b] of chunks){const v='[('+a+'T00:00:00Z):3:('+b+(b==='2026-12-29'?'T12':'T21')+':00:00Z)][(0.0)]'+box;const j=await get('https://upwell.pfeg.noaa.gov/erddap/griddap/NWW3_Global_Best.json?'+encodeURIComponent('Thgt'+v+',Tper'+v+',Tdir'+v),8,20000,true);if(!j){console.log('chunk failed',a);continue;}
    const c=j.table.columnNames,I=n=>c.indexOf(n);j.table.rows.forEach(r=>{if(r[I('Thgt')]==null)return;const k=r[I('latitude')]+','+(r[I('longitude')]-360);(M[k]=M[k]||[]).push([Date.parse(r[I('time')])/36e5,Math.round(r[I('Thgt')]*100)/100,Math.round(r[I('Tper')]*10)/10,Math.round(r[I('Tdir')])]);});console.log('chunk',a,j.table.rows.length);}
  out.model=M;
  const lo=await get('https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt',4,4000),st=[];
  if(lo){const L=lo.split('\n'),h=L[0].replace('#','').trim().split(/\s+/),A=h.indexOf('LAT'),O=h.indexOf('LON'),W=h.indexOf('WVHT');L.slice(2).forEach(l=>{const a=l.trim().split(/\s+/);if(+a[A]>=24&&+a[A]<=45.5&&+a[O]>=-98&&+a[O]<=-66&&a[W]!=='MM')st.push([a[0],+a[A],+a[O]]);});}
  console.log('wave buoys',st.length);
  for(const [id,la,lg] of st){const t=await get('https://www.ndbc.noaa.gov/data/realtime2/'+id+'.txt',3,2000);if(!t)continue;const L=t.split('\n'),h=L[0].replace('#','').trim().split(/\s+/),W=h.indexOf('WVHT'),P=h.indexOf('DPD'),D=h.indexOf('MWD'),n=x=>x==='MM'||x==null?null:+x,r=[];let last=0;
    L.slice(2).forEach(l=>{const a=l.trim().split(/\s+/);if(a.length<10||a[W]==='MM')return;const T=Date.UTC(+a[0],+a[1]-1,+a[2],+a[3],+a[4])/36e5;if(T<Date.UTC(2026,10,29)/36e5||(last&&last-T<0.8))return;last=T;r.push([Math.round(T*100)/100,n(a[W]),n(a[P]),n(a[D])]);});out.buoys[id]={lat:la,lon:lg,r:r.reverse()};await sleep(200);}
  // does the 48 h ask the test copy makes get refused more than the 1-hour ask? alternate them
  const now=new Date();now.setUTCMinutes(0,0,0);const z=d=>d.toISOString().replace('.000',''),probe=[];
  for(let k=0;k<8;k++){const w=k%2?'('+z(now)+'):3:('+z(new Date(+now+48*36e5))+')':'('+z(now)+')',v='['+w+'][(0.0)]'+box,t=Date.now();let s,n=0;try{const r=await fetch('https://upwell.pfeg.noaa.gov/erddap/griddap/NWW3_Global_Best.json?'+encodeURIComponent('Thgt'+v+',Tper'+v+',Tdir'+v),{headers:UA,signal:AbortSignal.timeout(60000)});s=r.status;n=(await r.text()).length;}catch(e){s=String(e.cause&&e.cause.code||e.name);}probe.push([k%2?'48h':'1h',s,Date.now()-t,n]);await sleep(25000);}
  out.tries=tries.filter(x=>/upwell/.test(x[0]));out.probe=probe;console.log(JSON.stringify(out.tries),JSON.stringify(probe));fs.writeFileSync('wavetest/data.json',JSON.stringify(out));
})();
