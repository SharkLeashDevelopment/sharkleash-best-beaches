const fs=require('fs');const out={};
const J=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(u,{headers:{'User-Agent':'SharkLeash tide check (sharkleashfishing.com)'}});if(r.ok)return await r.json();}catch(e){}await new Promise(r=>setTimeout(r,1500*(i+1)));}return null;};
const km=(a,b,c,d)=>{const R=Math.PI/180,x=Math.sin((c-a)*R/2)**2+Math.cos(a*R)*Math.cos(c*R)*Math.sin((d-b)*R/2)**2;return 12742*Math.asin(Math.sqrt(x));};
(async()=>{
 const T=await J('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/tide-stations.json'),S=await J('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json'),N=(await J('https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions')).stations;
 const cur=JSON.parse(fs.readFileSync('data/tide-saved.json')).by,need={};out.b={};
 S.beaches.forEach(b=>{const k=b.name+', '+b.state,c=cur[k];const L=N.map(s=>[String(s.id),s.name,+s.lat,+s.lng,+km(b.lat,b.lon,+s.lat,+s.lng).toFixed(1),s.type]).filter(x=>x[4]<=45).sort((x,y)=>x[4]-y[4]).slice(0,14);
  out.b[k]={lat:b.lat,lon:b.lon,faces:b.faces,cur:c,ov:!!T.beaches[k],near:L};if(c)need[c.id]=1;L.forEach(x=>need[x[0]]=1);});
 const ids=Object.keys(need);out.p={};console.log(ids.length);
 const work=async()=>{while(ids.length){const id=ids.pop();const j=await J('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&interval=hilo&datum=MLLW&time_zone=gmt&units=english&format=json&application=SharkLeash&station='+id+'&begin_date=20270103&end_date=20270116');out.p[id]=((j&&j.predictions)||[]).map(p=>[Date.parse(p.t.replace(' ','T')+'Z')/6e4,p.type,+p.v]);}};
 await Promise.all([1,2,3,4,5,6].map(work));fs.mkdirSync('test-out',{recursive:true});fs.writeFileSync('test-out/tides.json',JSON.stringify(out));
})();
