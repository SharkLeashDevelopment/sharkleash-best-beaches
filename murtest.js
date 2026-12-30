// TEST: monthly satellite water temps (JPL MUR, NOAA CoastWatch monthly set) 2002 on, nearest ocean cell to each beach. No live changes.
const fs=require('fs');const B=JSON.parse(fs.readFileSync('data/best-beaches.json','utf8')).beaches;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const H=['https://coastwatch.pfeg.noaa.gov','https://upwell.pfeg.noaa.gov'];const out={months:[],b:{}};B.forEach(b=>out.b[b.id]={});const log=[];
const km=(a,o,c,d)=>{const r=Math.PI/180;return 111.2*Math.hypot(c-a,(d-o)*Math.cos(a*r));};
(async()=>{for(let y=2002;y<=2026;y++){let ok=false,t0=y===2002?'2002-07-01':y+'-01-01',t1=y===2026?'last':'('+y+'-12-31T00:00:00Z)';
 for(let k=0;k<6&&!ok;k++){const q='sst[('+t0+'T00:00:00Z):1:'+(t1==='last'?'(last)':t1)+'][(24.4):20:(45)][(-98):20:(-66.5)]',u=H[k%2]+'/erddap/griddap/jplMURSST41mday.csv?'+encodeURIComponent(q);
  try{const r=await fetch(u,{headers:{'User-Agent':'SharkLeash test (sharkleashfishing.com)'},signal:AbortSignal.timeout(240000)});if(!r.ok)throw new Error('HTTP '+r.status+' '+(await r.text()).slice(0,160));
   const M={};(await r.text()).split('\n').slice(2).forEach(l=>{const p=l.split(',');if(p.length<4||p[3]===''||p[3]==='NaN')return;(M[p[0].slice(0,7)]=M[p[0].slice(0,7)]||[]).push([+p[1],+p[2],+p[3]]);});
   for(const m in M){out.months.push(m);for(const b of B){let g=null,d=40;for(const c of M[m]){if(Math.abs(c[0]-b.lat)>.45||Math.abs(c[1]-b.lon)>.5)continue;const x=km(b.lat,b.lon,c[0],c[1]);if(x<d){d=x;g=c;}}if(g)out.b[b.id][m]=Math.round((g[2]*9/5+32)*10)/10;}}
   ok=true;log.push(y+' '+Object.keys(M).length);}catch(e){log.push(y+' try '+k+' '+e.message);await sleep(8000);}}}
 fs.mkdirSync('test-out',{recursive:true});fs.writeFileSync('test-out/mur.json',JSON.stringify(out));fs.writeFileSync('test-out/log.txt',log.join('\n'));})();
