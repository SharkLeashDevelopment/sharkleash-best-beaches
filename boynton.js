const fs=require('fs');const out={};
const J=async(u,h)=>{for(let i=0;i<4;i++){try{const r=await fetch(u,{headers:Object.assign({'User-Agent':'SharkLeash beach check (sharkleashfishing.com)'},h||{})});if(r.ok)return await r.json();out.err=(out.err||[]).concat(r.status+' '+u.slice(0,90));}catch(e){out.err=(out.err||[]).concat(e.message);}await new Promise(r=>setTimeout(r,2500));}return null;};
const DEM='https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_global_mosaic/ImageServer/getSamples';
async function line(lat,lon,az,m,step){const n=Math.round(m/step)+1,a=az*Math.PI/180,P=k=>[+(lon+Math.sin(a)*k*step/(111320*Math.cos(lat*Math.PI/180))).toFixed(6),+(lat+Math.cos(a)*k*step/110574).toFixed(6)];
  let v=[];for(let s=0;s<n;s+=80){const pts=[];for(let k=s;k<Math.min(n,s+80);k++)pts.push(P(k));const j=await J(DEM+'?f=json&returnFirstValueOnly=true&geometryType=esriGeometryMultipoint&geometry='+encodeURIComponent(JSON.stringify({points:pts,spatialReference:{wkid:4326}})));
    const r=new Array(pts.length).fill(null);((j&&j.samples)||[]).forEach(x=>{r[x.locationId]=+x.value;});v=v.concat(r);}return v;}
(async()=>{
 out.datum={};for(const s of['8722670','8722706','8722862'])out.datum[s]=await J('https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/'+s+'/datums.json?units=metric');
 for(const q of['Boynton Beach Oceanfront Park, Ocean Ridge, Florida','6415 North Ocean Boulevard, Ocean Ridge, Florida','Ocean Ridge Hammock Park, Florida','Boynton Beach Inlet, Florida'])(out.osm=out.osm||{})[q]=((await J('https://nominatim.openstreetmap.org/search?format=json&limit=3&q='+encodeURIComponent(q)))||[]).map(x=>[x.display_name.slice(0,90),+x.lat,+x.lon,x.boundingbox]),await new Promise(r=>setTimeout(r,1300));
 out.T={};const lines=[['lakeworth',26.612,-80.0364],['delray',26.46,-80.0574]];for(let la=26.510;la<=26.5421;la+=0.002)lines.push(['b'+la.toFixed(3),la,-80.0520]);
 for(const[n,la,lo]of lines)out.T[n]={lat:la,lon:lo,step:8,v:await line(la,lo,90,n[0]==='b'?1700:1000,8)};
 out.nws=await J('https://api.weather.gov/points/26.5270,-80.0465',{Accept:'application/geo+json'});
 out.tidest=((await J('https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions'))||{stations:[]}).stations.filter(s=>Math.abs(s.lat-26.527)<.2&&Math.abs(s.lng+80.04)<.1).map(s=>[s.id,s.name,s.lat,s.lng]);
 fs.mkdirSync('test-out',{recursive:true});fs.writeFileSync('test-out/boynton.json',JSON.stringify(out));
})();
