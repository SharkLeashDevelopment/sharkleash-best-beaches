// El Nino / La Nina tags for every season (Dec 29 2026, David: "Let's do it"). Record keeping and labels only: never changes a reading or a score.
// Source: NOAA Climate Prediction Center, Relative Oceanic Nino Index (RONI), three-month averages. NOAA's own rule: 0.5 or more either way for at least five
// overlapping three-month seasons in a row is an El Nino (+) or La Nina (-). A run that is still going counts as "so far" (sofar) until it has five.
// Refreshed at most once a day; if NOAA doesn't answer or the list looks wrong, the last good copy stays. Writes data/enso.json.
const fs=require('fs');const OUT='data/enso.json',URL='https://www.cpc.ncep.noaa.gov/data/indices/RONI.ascii.txt';
const S=['DJF','JFM','FMA','MAM','AMJ','MJJ','JJA','JAS','ASO','SON','OND','NDJ']; // centre month = index + 1 (DJF = January)
function parse(t){return t.split('\n').map(l=>l.trim().split(/\s+/)).filter(p=>S.includes(p[0])&&/^\d{4}$/.test(p[1])&&!isNaN(+p[p.length-1])).map(p=>({m:p[1]+'-'+String(S.indexOf(p[0])+1).padStart(2,'0'),v:+p[p.length-1]}));}
function tag(L){const r=L.map(x=>x.v>=0.5?1:x.v<=-0.5?-1:0),o={};for(let i=0;i<L.length;){let j=i;while(j<L.length&&r[j]===r[i])j++;const open=j===L.length;for(let k=i;k<j;k++)o[L[k].m]=!r[i]?'neutral':j-i>=5||open?(r[i]>0?'nino':'nina'):'neutral';i=j;}return o;}
// strength from the biggest value in that winter (NOAA words): 0.5 weak, 1.0 moderate, 1.5 strong, 2.0 very strong
const word=v=>{v=Math.abs(v);return v>=2?'very strong':v>=1.5?'strong':v>=1?'moderate':'weak';};
function winters(L,T){const W={};for(let y=2020;y<=2100;y++){const ms=[y+'-11',y+'-12',(y+1)+'-01',(y+1)+'-02'],h=L.filter(x=>ms.includes(x.m));if(!h.length)continue;
  const c={};h.forEach(x=>{c[T[x.m]]=(c[T[x.m]]||0)+1;});const k=Object.keys(c).sort((a,b)=>c[b]-c[a])[0],pk=h.reduce((a,x)=>Math.abs(x.v)>Math.abs(a)?x.v:a,0);W[y+'-'+String(y+1).slice(2)]={type:k,peak:pk,strength:k==='neutral'?null:word(pk),months:h.length};}return W;}
async function main(){let old=null;try{old=JSON.parse(fs.readFileSync(OUT,'utf8'));}catch(e){}
  if(old&&Date.now()-Date.parse(old.at)<20*36e5&&process.env.FORCE!=='1')return;
  let L;try{const r=await fetch(URL,{headers:{'User-Agent':'SharkLeash (sharkleashfishing.com)'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error('HTTP '+r.status);L=parse(await r.text());if(L.length<600||old&&L.length<old.count)throw new Error('short list '+L.length);}
  catch(e){console.log('El Nino list not refreshed ('+e.message+'), last good copy kept');return;}
  const T=tag(L),R=L.filter(x=>x.m>='2020-06'),n=L[L.length-1];
  fs.writeFileSync(OUT,JSON.stringify({_readme:'El Nino / La Nina by month (centre of a three-month average), from NOAA CPC RONI. enso.js. Labels only, never changes a score.',at:new Date().toISOString(),count:L.length,source:URL,now:{month:n.m,index:n.v,type:T[n.m]},months:Object.fromEntries(R.map(x=>[x.m,[x.v,T[x.m]]])),winters:winters(L,T)}));
  console.log('El Nino list: through '+n.m+', '+n.v+' '+T[n.m]);}
module.exports={parse,tag,winters};if(require.main===module)main();
