/* TEST ONLY: evening-window wind Nov 17 - Dec 28 2026 at real gauges near each beach, plus the NWS blend (NBM), to referee the ERA5 history against the live log. */
const fs=require('fs'),L=require('./score.js'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u,j,t=4){let w='';for(let k=0;k<t;k++){try{const r=await fetch(u,{headers:{'User-Agent':'SharkLeash (sharkleashfishing.com)'},signal:AbortSignal.timeout(90000)});if(r.ok)return j?await r.json():await r.text();w='HTTP '+r.status;if(r.status===404)break;}catch(e){w=e.message;}await sleep(4000*(k+1));}throw new Error(w);}
const km=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2),y=Math.sin((d-b)*r/2);return 12742*Math.asin(Math.sqrt(x*x+Math.cos(a*r)*Math.cos(c*r)*y*y));};
const cl=(d,lat,lon)=>{const [y,m,dd]=d.split('-').map(Number),ss=L.sunsetMs(y,m-1,dd,lat,lon);return Math.round((ss-L.EVE_PRE*36e5)/36e5)*36e5;};
const range=(a,b)=>{const o=[];for(let t=Date.parse(a+'T12:00Z');t<=Date.parse(b+'T12:00Z');t+=864e5)o.push(new Date(t).toISOString().slice(0,10));return o;};
const D=range('2026-11-17','2026-12-28');
function win(obs,d,lat,lon){const t0=cl(d,lat,lon),b=[[],[],[],[],[],[]];for(const [t,v] of obs){const k=Math.floor((t-t0+18e5)/36e5);if(k>=0&&k<6)b[k].push(v);}const h=b.filter(x=>x.length).map(x=>x.reduce((a,c)=>a+c,0)/x.length);return h.length>=5?Math.round(h.reduce((a,c)=>a+c,0)/h.length*10)/10:null;}
(async()=>{
  L.applyShared(await get('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json',1));const {SPOTS,IDS}=L.G();
  const out={ndbc:{},asos:{},nbm:{},season:{}};
  try{const x=await get('https://www.ndbc.noaa.gov/activestations.xml'),st=[...x.matchAll(/<station ([^>]*)>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(z=>[z[1],z[2]])));
    const near=st.map(s=>({id:s.id.toUpperCase(),name:s.name,type:s.type,owner:s.owner,lat:+s.lat,lon:+s.lon,b:SPOTS.map((p,i)=>[IDS[i],Math.round(km(p[1],p[2],+s.lat,+s.lon)*10)/10]).filter(z=>z[1]<=25)})).filter(s=>s.b.length);
    console.log('ndbc near',near.length);
    for(const s of near){try{const t=await get('https://www.ndbc.noaa.gov/data/realtime2/'+s.id+'.txt',0,3),o=[];t.split('\n').forEach(l=>{const c=l.trim().split(/\s+/);if(c[0][0]==='#'||c.length<8||c[6]==='MM')return;o.push([Date.UTC(+c[0],c[1]-1,+c[2],+c[3],+c[4]),+c[6]*2.23694]);});if(o.length<200)continue;s.d={};D.forEach(d=>{const v=win(o,d,s.lat,s.lon);if(v!=null)s.d[d]=v;});out.ndbc[s.id]=s;}catch(e){}await sleep(150);}
  }catch(e){console.log('ndbc',e.message);}
  try{for(const S of ['TX','LA','MS','AL','FL','GA','SC','NC','VA','MD','DE','NJ','NY','CT','RI','MA','NH','ME']){let g;try{g=await get('https://mesonet.agron.iastate.edu/geojson/network/'+S+'_ASOS.geojson',1);}catch(e){console.log(S,e.message);continue;}
    for(const f of g.features){const [lon,lat]=f.geometry.coordinates,b=SPOTS.map((p,i)=>[IDS[i],Math.round(km(p[1],p[2],lat,lon)*10)/10]).filter(z=>z[1]<=15);if(!b.length)continue;
      try{const t=await get('https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station='+f.id+'&data=sknt&year1=2026&month1=11&day1=17&year2=2026&month2=12&day2=29&tz=Etc/UTC&format=onlycomma&missing=M&trace=T&report_type=3&report_type=4',0,3),o=[];t.split('\n').slice(1).forEach(l=>{const c=l.split(',');if(c.length<3||c[2]==='M')return;o.push([Date.parse(c[1].replace(' ','T')+'Z'),+c[2]*1.15078]);});if(o.length<200)continue;const s={id:f.id,name:f.properties.sname,lat,lon,b,d:{}};D.forEach(d=>{const v=win(o,d,lat,lon);if(v!=null)s.d[d]=v;});out.asos[f.id]=s;}catch(e){}await sleep(1100);}}
  }catch(e){console.log('asos',e.message);}
  const nbm=async(i,a,b,m)=>{const j=await get('https://historical-forecast-api.open-meteo.com/v1/forecast?latitude='+SPOTS[i][1]+'&longitude='+SPOTS[i][2]+'&hourly=wind_speed_10m&wind_speed_unit=mph&timezone=GMT&start_date='+a+'&end_date='+b+'&models='+m,1),o=j.hourly.time.map((t,k)=>[Date.parse(t+':00Z'),j.hourly.wind_speed_10m[k]]).filter(z=>z[1]!=null),r={};range(a,b).slice(0,-1).forEach(d=>{const v=win(o,d,SPOTS[i][1],SPOTS[i][2]);if(v!=null)r[d]=v;});await sleep(350);return r;};
  let bad=0;for(let i=0;i<IDS.length;i++){try{out.nbm[IDS[i]]=await nbm(i,'2026-11-17','2026-12-29','ncep_nbm_conus');}catch(e){if(bad++<5)console.log('nbm',IDS[i],e.message);}}
  for(let i=0;i<IDS.length;i+=4){const r={};for(const [a,b] of [['2026-01-10','2026-02-07'],['2026-04-10','2026-05-08'],['2026-07-10','2026-08-07'],['2026-09-10','2026-10-08'],['2025-11-17','2025-12-14']]){try{Object.assign(r,await nbm(i,a,b,'ncep_nbm_conus'));}catch(e){if(bad++<15)console.log('season',IDS[i],a,e.message);}}out.season[IDS[i]]=r;}
  console.log('ndbc',Object.keys(out.ndbc).length,'asos',Object.keys(out.asos).length,'nbm',Object.keys(out.nbm).length,'season',Object.keys(out.season).length);
  fs.writeFileSync('test-out/wc.json',JSON.stringify(out));
})().catch(e=>{console.error(e);process.exit(1);});
