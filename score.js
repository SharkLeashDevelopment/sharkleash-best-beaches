// SharkLeash Best Beaches: scores every beach for tonight's drop window (2 hours before sunset to 4 hours after, each beach's own sunset) and writes data/best-beaches.json
// Runs every hour. During the window it scores what's left of tonight; once it ends it moves to tomorrow evening.
// Morning runs (4-8 AM Eastern) also score this morning's 5-11 AM window: data/best-mornings.json + post images in data/post/am.
// Runs on GitHub Actions on a schedule. Data: NWS hourly forecast, NOAA NDBC buoys and MUR satellite water temp (via CoastWatch ERDDAP).
const fs = require('fs');
const trains=require('./trains.js');
var SPX={sk:{n:'Silky',t:[70,88]},bn:{n:'Blacknose',t:[70,88]},sb:{n:'Sandbar',t:[58,82]},st:{n:'Sand tiger',t:[55,76]},du:{n:'Dusky',t:[62,80]},bt:{n:'Blacktip',t:[68,86]},sp:{n:'Spinner',t:[68,86]},
  sn:{n:'Atlantic sharpnose',t:[66,88]},bo:{n:'Bonnethead',t:[68,90]},ft:{n:'Finetooth',t:[70,88]},bu:{n:'Bull',t:[70,92]},le:{n:'Lemon',t:[70,90]},
  ti:{n:'Tiger',t:[72,90]},nu:{n:'Nurse',t:[72,90]},sh:{n:'Scalloped hammerhead',t:[72,88]},gh:{n:'Great hammerhead',t:[72,88]},
  sm:{n:'Smooth dogfish',t:[50,72]},sd:{n:'Spiny dogfish',t:[40,64]},
  /* Dec 17 2026 (David): white sharks, shown and counted wherever they can bite a line */
  wh:{n:'White shark',t:[54,75]}};
var PROT_ALL=['sb','st','du','wh'],PROT_ST={FL:['le','ti','sh','gh']};
// Beaches, depth, species tables and drone-ban states come from the shared data file (edit them there, not here):
const DATA_URL='https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json';
var SPOTS=[],IDS=[],SPM={},DEEP=[],BAN={},REG=[],LBAN=[],PBAN=[],SEAS=[],CLB=[],BAIT={},BAITN={};
/* a local ban with banMonths (1-12, e.g. [5,6,7,8,9]) only applies in those months, Eastern time */
function banOn(b){if(!b||!b.localBan)return false;var m=b.banMonths;if(!m||!m.length)return true;var mo=+new Intl.DateTimeFormat('en-US',{month:'numeric',timeZone:'America/New_York'}).format(new Date());return m.indexOf(mo)>=0;}

const {updateClarity,waveDirFactor}=require('./clarity.js');
async function loadShared(){var j=null;for(let k=0;k<4&&!j;k++){try{const r=await fetch(DATA_URL+'?t='+Date.now());if(r.ok)j=await r.json();}catch(e){}if(!j)await sleep(2000);}
  if(!j||!Array.isArray(j.beaches)||!j.beaches.length){console.error('Could not load shark-data.json; keeping the previous file.');process.exit(1);}
  applyShared(j);}
/* the parsing half of loadShared, also used by the history backfill (sharkleash-private), which loads this file to score with the same math */
function applyShared(j){
  var C={high:'h',medium:'m',low:'l',inlet:'i'},f=v=>v==null?'':String(v).replace(/^>\s*/,'+');
  SPOTS=j.beaches.map(b=>[b.name+', '+b.state,b.lat,b.lon]);
  /* permanent beach ids (shark-data.json "id"); a beach without one falls back to its name-state slug */
  IDS=j.beaches.map(b=>b.id||String(b.name+', '+b.state).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
  DEEP=j.beaches.map(b=>{var d=b.depth||{};return {d10:f(d.to10ftYd),c:C[d.confidence]||'m'};});
  SPM=Object.assign({},j.speciesByMonth||{},j.speciesByRegion||{});
  REG=j.beaches.map(b=>b.speciesRegion&&SPM[b.speciesRegion]?b.speciesRegion:b.state);
  /* seasonal bans out of season don't flag the beach; the rule rides along as "seasonal" so it can still be shown */
  /* Dec 16 2026 (David): partialBan beaches (the ban covers only part of the shore, e.g. Martin County's guarded parks) are scored and ranked like any beach; the rule rides along as a note */
  LBAN=j.beaches.map(b=>banOn(b)&&!b.partialBan?b.localBan:'');SEAS=j.beaches.map(b=>b.localBan&&!banOn(b)?b.localBan:'');
  PBAN=j.beaches.map(b=>banOn(b)&&b.partialBan?b.localBan:'');
  CLB=j.beaches.map(b=>({faces:b.faces,clarityBase:b.clarityBase||0}));
  PARK={};PRIV={};j.beaches.forEach(b=>{var k=b.name+', '+b.state;if(b.noDrones)PARK[k]=b.noDrones;if(b.privateLaunch)PRIV[k]=1;});
  if(!Object.keys(PARK).length){console.error('No no-drone parks in shark-data.json (old copy?); keeping the previous file.');process.exit(1);}
  if(j.protected)PROT_ST=j.protected;
  BAIT=j.baitByRegion||{};BAITN={};(j.baitSpecies||[]).forEach(b=>{BAITN[b.code]=b.short||b.name;});
  BAN={};(j.states||[]).forEach(s=>{if(s.drone&&s.drone.status==='ban')BAN[s.ab]=1;});
  console.log('Loaded '+SPOTS.length+' beaches ('+Object.keys(PARK).length+' no-drone parks), '+Object.keys(SPM).length+' species tables; drone bans: '+Object.keys(BAN).join(', '));}
var PARK={},PRIV={};
const UA={'User-Agent':'SharkLeash Best Beaches (sharkleashfishing.com)','Accept':'application/geo+json'};
const DIRS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const TZ='America/New_York';
function km(a,b,c,d){var r=Math.PI/180,x=Math.sin((c-a)*r/2),y=Math.sin((d-b)*r/2);return 12742*Math.asin(Math.sqrt(x*x+Math.cos(a*r)*Math.cos(c*r)*y*y));}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* angler reports (same Apps Script as the clarity buttons) and NOAA tide stations */
const REPORT_URL='https://script.google.com/macros/s/AKfycbzO-9-krA8DIvmFRk1N-uIw6rYV1O75beHxxIi9IRthrOnoGBBSci6MONJU9apbPecACA/exec';
const TIDE_URL='https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/tide-stations.json';
const NOFLY_MPH=25,NOFLY_CAP=40; /* evening average wind at or over this: "too windy to fly", total capped */
/* Dec 13 2026: wind as it really blows. Average wind alone scored the Treasure Coast 95-98 on Dec 12 while Lake Worth Pier measured ESE 15 mph, gusts to 25.
   1) Gusts: NWS gridpoint windGust over the window. Scored wind = average + half the gap up to the gusts (16 avg / 28 gusts scores as 22).
   2) Measured wind: on runs from 8 hours before tonight's window to its end, the nearest station's measured wind and gusts (last 3 hours) are used
      when they are higher than the forecast. Offshore buoys read stronger than the beach, so they count at 85%.
   3) Onshore wind: wind blowing in off the water over 8 mph (scored wind) stacks the surf, chops it up and pushes baits and line back to the beach: up to -14 at 16 mph+ straight onshore.
   4) Wind against the tide: an incoming tide with wind blowing off the land behind you builds the waves up (David, Dec 13: e.g. Hatteras or Virginia Beach facing east,
      wind from the west on a rising tide). Every beach, not tied to inlets. Up to -5 when the tide is coming in with wind off the land the whole window.
   Gusts of 35 mph+ also count as too windy to fly. */
const DIRFIX_DEG=30,DIRFIX_MPH=5,DIRFIX_HRS=2,SHADOW=[];
/* shadow log: what the score would have been with the measured-direction fix */
function shadow(win,s,w,sc,rescore){if(!w||!w.dirFix)return;try{var s2=rescore(Object.assign({},w,{dirDeg:w.dirFix.dirDeg}));SHADOW.push({win:win,name:s[0],live:sc.tot,shadow:s2.tot,f:w.dirFix,liveDeg:w.dirDeg,obs:w.obs});}catch(e){}}
const ROUGH_FT=6.5,ROUGH_START=5.5,ROUGH_CAP=40,GUST_W=0.5,OBS_KM=40,OBS_BUOY=0.85,ONSHORE_MAX=14,TIDEWIND_MAX=5,NOFLY_GUST=35,DIRDEG={};
['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'].forEach((d,i)=>{DIRDEG[d]=i*22.5;});
/* degrees (wind blowing FROM) -> 16-point label */
function compass(deg){return DIRS[Math.round(((deg%360)+360)%360/22.5)%16];}
/* how straight onshore the wind is: 1 head-on (blowing from the way the beach faces), 0 along the beach or offshore */
function onshoreF(fromDeg,faces){if(fromDeg==null||isNaN(fromDeg)||faces==null)return 0;var d=Math.abs(fromDeg-faces)%360;if(d>180)d=360-d;return d>=90?0:Math.cos(d*Math.PI/180);}
function effWind(avg,gust){return avg==null?null:gust!=null&&gust>avg?avg+GUST_W*(gust-avg):avg;}
/* NWS gridpoint time series ("2026-12-13T18:00:00+00:00/PT3H") to a value at time t; km/h to mph */
function gridAt(vals,t){if(!vals)return null;for(var i=0;i<vals.length;i++){var p=String(vals[i].validTime).split('/'),a=Date.parse(p[0]),m=/P(?:(\d+)D)?T?(?:(\d+)H)?/.exec(p[1]||'')||[],dur=((+m[1]||0)*24+(+m[2]||0))*36e5||36e5;
  if(t>=a&&t<a+dur)return vals[i].value==null?null:vals[i].value*0.621371;}return null;}
/* Dec 4 2026: only real land-based targets count toward the shark part. Sharpnose, bonnethead, blacknose, finetooth, silky, dusky and dogfish don't.
   If no target species is running at all (occasional, common or peak) this month at tonight's water temp, the whole score is capped at NOTARGET_CAP ("no target sharks running"). */
/* Dec 7 2026: dusky added as a target (anglers target them and they run well past 4 ft). Tiger gets a preferred water temp (PREF):
   full points from 75 to 84 F, sliding to half points at the edges of its 72-90 range (tagging: most time at 73-79 F off Western Australia,
   79-86 F off Brazil). TARGETS_1204 and OLDF keep the Dec 4 formula available for converting history. */
/* Dec 17 2026 (David): the score is the chance of catching a shark, any shark that can bite a shark rig, protected or not. White sharks count too. */
const TARGETS=['bt','sp','bu','ti','le','gh','sh','sb','st','nu','du','wh'],TARGETS_1204=['bt','sp','bu','ti','le','gh','sh','sb','st','nu'],NOTARGET_CAP=50;
const PREF={ti:[75,84]};var OLDF=false;
/* Dec 29 2026 (David): no hard edge on a shark's water temp range. Its share fades on an S-curve: half strength right at the listed limit, under 10% (about 2.2F past it) counts as not there. */
const FADE_S=1,FADE_SHOW=0.5,FADE_MIN=0.1;var NOFADE=false; /* NOFADE = the hard-edge formula, only for converting saved nights */
function fadeF(wt,t){if(wt==null)return 1;return 1/(1+Math.exp(-(wt-t[0])/FADE_S))*1/(1+Math.exp((wt-t[1])/FADE_S));}
function prefF(code,wt,t){var p=PREF[code];if(OLDF||!p||wt==null||(wt>=p[0]&&wt<=p[1]))return 1;
  return wt<p[0]?1-0.5*Math.min(1,(p[0]-wt)/Math.max(1,p[0]-t[0])):1-0.5*Math.min(1,(wt-p[1])/Math.max(1,t[1]-p[1]));}
/* "Bait showing tonight?" reports from the last 24 h: {"Name, ST":{counts:{yes,no},trusted}} */
async function baitReports(){try{var r=await fetch(REPORT_URL+'?type=bait',{signal:AbortSignal.timeout(30000)});var j=await r.json();return j&&j.ok?j.beaches||{}:{};}catch(e){console.log('Bait reports unavailable: '+e.message);return {};}}
/* high tide inside the evening window: nearest NOAA station within 30 km, hi/lo predictions */
var TST=[],TSTX=[],TCACHE={},TOV={};
/* red tide: FWC's last 8 days of Karenia brevis samples (Florida only). A beach gets a warning when a medium or high sample is within RT_MI miles. */
const HAB_URL='https://gis.myfwc.com/mapping/rest/services/Projects_FWC/HAB_forDEP_Dashboard/MapServer/0/query?where=1%3D1&outFields=SampleDate_t,LOCATION,LATITUDE,LONGITUDE,Abundance&returnGeometry=false&resultRecordCount=2000&f=json';
const RT_MI=10,RT_LV=['background','very low','low','medium','high'];
function rtLevel(a){a=String(a||'').toLowerCase();return a.startsWith('high')?4:a.startsWith('medium')?3:a.startsWith('very low')?1:a.startsWith('low')?2:0;}
async function redTide(){try{var j=await getJ(HAB_URL,UA,3);var out=(j.features||[]).map(f=>f.attributes||{}).filter(a=>a.LATITUDE!=null&&a.LONGITUDE!=null)
  .map(a=>({lat:+a.LATITUDE,lon:+a.LONGITUDE,lv:rtLevel(a.Abundance),where:a.LOCATION||'',date:a.SampleDate_t||''}));
  console.log('Red tide: '+out.length+' FWC samples, '+out.filter(x=>x.lv>=3).length+' medium or high');return out;}catch(e){console.log('Red tide data unavailable: '+e.message);return null;}}
function rtNear(H,lat,lon){if(!H)return undefined;var best=null;H.forEach(h=>{if(h.lv<3)return;var mi=km(lat,lon,h.lat,h.lon)*0.621371;if(mi>RT_MI)return;
  if(!best||h.lv>best.lv||(h.lv===best.lv&&mi<best.mi))best={lv:h.lv,mi:mi,where:h.where,date:h.date};});
  return best?{level:RT_LV[best.lv],mi:Math.round(best.mi),where:best.where,date:best.date}:undefined;}
/* Sky and space weather logged next to the score (Dec 20, 2026). Recorded only: none of it changes the score.
   Moon: low-precision Meeus (ch. 47-48): illumination within ~1%, distance within ~1,000 km. Kp: NOAA SWPC planetary K index, max of the last 24 h. */
var KP24=null;
function moonAt(ms){var d=ms/864e5+2440587.5-2451545.0,r=Math.PI/180,n=x=>((x%360)+360)%360;
  var D=n(297.8501921+12.19074912*d),M=n(357.5291092+0.98560028*d),Mp=n(134.9633964+13.06499295*d);
  var dist=385000.56-20905.355*Math.cos(Mp*r)-3699.111*Math.cos((2*D-Mp)*r)-2955.968*Math.cos(2*D*r)-569.925*Math.cos(2*Mp*r);
  var i=180-D-6.289*Math.sin(Mp*r)+2.1*Math.sin(M*r)-1.274*Math.sin((2*D-Mp)*r)-0.658*Math.sin(2*D*r)-0.214*Math.sin(2*Mp*r)-0.11*Math.sin(D*r);
  var k=(1+Math.cos(i*r))/2,wax=D<180;
  var ph=k<0.03?'new':k>0.97?'full':k<0.35?(wax?'waxing crescent':'waning crescent'):k<=0.65?(wax?'first quarter':'last quarter'):(wax?'waxing gibbous':'waning gibbous');
  return {illum:Math.round(k*100),phase:ph,distKm:Math.round(dist)};}
async function loadKp(){try{var r=await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error('HTTP '+r.status);
    var j=await r.json(),cut=Date.now()-864e5,v=[];
    (Array.isArray(j)?j:[]).forEach((x,ix)=>{var t,k;if(Array.isArray(x)){if(ix===0&&isNaN(+x[1]))return;t=x[0];k=x[1];}else{t=x.time_tag;k=x.Kp!=null?x.Kp:x.kp_index;}
      t=Date.parse(String(t).replace(' ','T')+(/Z|[+-]\d\d:?\d\d$/.test(String(t))?'':'Z'));k=+k;if(isFinite(t)&&t>=cut&&isFinite(k))v.push(k);});
    KP24=v.length?Math.max.apply(null,v):null;console.log('Kp (24 h max): '+KP24);}
  catch(e){KP24=null;console.log('Kp unavailable: '+e.message);}}
/* Dec 29 2026: tides vanished at all 246 beaches on 5 runs (Dec 26-28) because one failed download of the station list (GitHub 503) skipped every beach, with no retry.
   Now: the list is retried, each beach remembers its station, and each station's highs and lows are saved about 10 days ahead (they are predictions, so a saved copy is as good
   as a new one). data/tide-saved.json: by = beach -> station, pred = station -> [minutes since 1970, H or L, feet]. */
const TIDE_SAVE='data/tide-saved.json';let TSV={by:{},pred:{}},TLISTS={own:false,noaa:false},TNEW=0,TOLD=0;
try{var tsv=JSON.parse(fs.readFileSync(TIDE_SAVE,'utf8'));if(tsv&&tsv.by&&tsv.pred)TSV=tsv;}catch(e){}
function saveTides(){var cut=(Date.now()-3*864e5)/6e4,o={at:new Date().toISOString(),by:TSV.by,pred:{}},used={};Object.keys(TSV.by).forEach(k=>{used[TSV.by[k].id]=1;});
  Object.keys(TSV.pred).sort().forEach(id=>{var p=TSV.pred[id];if((used[id]||p.keep)&&p.p.length&&p.p[p.p.length-1][0]>cut)o.pred[id]=p;});if(TNEW||!fs.existsSync(TIDE_SAVE))fs.writeFileSync(TIDE_SAVE,JSON.stringify(o));}
/* the station a beach reads. If either station list didn't load this run, the beach keeps the station it had */
function tideStation(s){var old=TSV.by[s[0]];if(!(TLISTS.own&&TLISTS.noaa)&&old)return old;
  var x=TOV[s[0]]||near(TST,s[1],s[2],30,()=>true)||near(TSTX,s[1],s[2],30,()=>true)||near(TST.concat(TSTX),s[1],s[2],60,()=>true);
  if(x&&TLISTS.own&&TLISTS.noaa&&(!old||old.id!==x.id)){TSV.by[s[0]]={id:String(x.id),name:x.name,lat:x.lat,lon:x.lon};TNEW++;}return x||old||null;}
/* tide for one beach: its own station, or if that has nothing, the nearest other station within 60 km that does (marked with near:1) */
async function tideFor(s,start,hrs){var a=tideStation(s);if(!a)return null;var t=await tideHi(a,start,hrs);if(t&&t.fall!=null)return t;
  var C=Object.keys(TSV.by).map(k=>TSV.by[k]).concat(TST,TSTX),seen={};seen[a.id]=1;C=C.filter(x=>{if(seen[x.id])return false;seen[x.id]=1;return km(s[1],s[2],x.lat,x.lon)<=60;}).sort((x,y)=>km(s[1],s[2],x.lat,x.lon)-km(s[1],s[2],y.lat,y.lon)).slice(0,3);
  for(var i=0;i<C.length;i++){var u=await tideHi(C[i],start,hrs);if(u&&u.fall!=null){u.near=1;console.log('Tide from a neighbour station: '+s[0]+' <- '+C[i].name);return u;}}return t;}
async function loadTides(){try{var tj=await getJ(TIDE_URL);if(!(tj.stations||[]).length)throw new Error('empty list');TLISTS.own=true;TST=(tj.stations||[]).map(x=>({id:x[0],name:x[1],lat:x[2],lon:x[3]}));/* Dec 22 2026: open-coast station per beach where the nearest one is inside a lagoon/sound/creek (same list the app uses) */TOV={};Object.keys(tj.beaches||{}).forEach(k=>{var b=tj.beaches[k];if(b&&b.id)TOV[k]={id:String(b.id),name:b.name,lat:+b.lat,lon:+b.lon};});console.log('Ocean-side tide overrides: '+Object.keys(TOV).length);}catch(e){TST=[];console.log('Tide station list unavailable ('+e.message+'); beaches keep their saved stations ('+Object.keys(TSV.by).length+')');}
  /* fallback: tide-stations.json is Atlantic only, so the whole Gulf (and a few Atlantic spots) had no station and never got the tide bonus.
     A beach with no listed station within 30 km uses the nearest NOAA prediction station instead; beaches with a listed station keep it.
     Dec 13 2026: with neither within 30 km, the nearest station of either kind within 60 km (same rule as the app, so both show the same tide). */
  try{var g=await getJ('https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions',{'User-Agent':UA['User-Agent']},3),have={};TST.forEach(t=>{have[t.id]=1;});
    TSTX=(g.stations||[]).map(x=>({id:String(x.id),name:x.name,lat:+x.lat,lon:+x.lng})).filter(x=>!have[x.id]&&x.lat>=24&&x.lat<=45.5&&x.lon>=-98&&x.lon<=-66);
    TLISTS.noaa=TSTX.length>0;console.log('Tide stations: '+TST.length+' listed + '+TSTX.length+' NOAA fallback');}catch(e){TSTX=[];console.log('NOAA tide station list unavailable: '+e.message);}}
async function tideHi(st,startIso,hrs){var d=new Date(startIso),key=st.id+'_'+d.toISOString().slice(0,10);
  var W0=d.getTime(),W1=W0+(hrs||6)*36e5,covers=(L,a,b)=>L&&L.some(p=>p.t<=a)&&L.some(p=>p.t>=b),from=x=>x?x.p.map(p=>({t:p[0]*6e4,type:p[1],v:p[2]})):null;
  if(!(key in TCACHE)){var sv=from(TSV.pred[st.id]);
    if(covers(sv,W0,W1+2*864e5)){TOLD++;TCACHE[key]=Promise.resolve(sv);}
    else{var bd=new Date(W0-30*36e5).toISOString().slice(0,10).replace(/-/g,'');
      var ask=rg=>getJ('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&interval=hilo&datum=MLLW&time_zone=gmt&units=english&format=json&application=SharkLeash&range='+rg+'&station='+st.id+'&begin_date='+bd,{'User-Agent':UA['User-Agent']},3).then(j=>{if(!(j.predictions||[]).length)throw new Error(String(j.error&&j.error.message||'no predictions').slice(0,90));return j;});
      /* NOAA now and then answers "no predictions" for a station that has them: ask again, then ask for fewer days */
      TCACHE[key]=ask(288).catch(()=>sleep(1500).then(()=>ask(288))).catch(()=>sleep(1500).then(()=>ask(72)))
        .then(j=>{var L=(j.predictions||[]).map(p=>({t:Date.parse(p.t.replace(' ','T')+'Z'),type:p.type,v:+p.v}));if(!covers(L,W0,W1))throw new Error('no predictions');
          TSV.pred[st.id]={p:L.map(p=>[Math.round(p.t/6e4),p.type,p.v])};TNEW++;return L;})
        .catch(e=>{console.log('Tide lookup failed at '+st.id+' ('+e.message+')'+(covers(sv,W0,W1)?', using the saved copy':''));return covers(sv,W0,W1)?sv:null;});}}
  var P=await TCACHE[key];if(!P)return null;var t0=d.getTime(),t1=t0+(hrs||6)*36e5;
  var hi=P.find(p=>p.type==='H'&&p.t>=t0&&p.t<=t1);
  /* Dec 13 2026: share of the window hours with the tide going out (last high/low before that hour was a high) */
  var nf=0,nh=0;for(var t=t0+18e5;t<t1;t+=36e5){var last=null;P.forEach(p=>{if(p.t<=t&&(!last||p.t>last.t))last=p;});if(!last)continue;nh++;if(last.type==='H')nf++;}
  return {station:st.name,high:hi?new Date(hi.t).toISOString():null,fall:nh?Math.round(nf/nh*100)/100:null};}
async function getJ(u,h,t=4){var why='';for(let k=0;k<t;k++){try{const r=await fetch(u,{headers:h||UA,signal:AbortSignal.timeout(45000)});if(r.ok)return await r.json();why='HTTP '+r.status;}catch(e){why=e.message;}await sleep(1500*(k+1));}throw new Error(why||'failed');}
function st(s){var m=/,\s*([A-Z]{2})$/.exec(s[0]);return m?m[1]:'';}
function hourNY(d){return +new Intl.DateTimeFormat('en-US',{hour:'numeric',hour12:false,timeZone:TZ}).format(d)%24;}
/* Dec 28 2026: CoastWatch keeps only each station's newest row, and many shore stations leave water temp blank on it, so good sensors came and went
   between runs (41067, VCAF1, KYWF1, CWBF1...). Blank or missing water temps are now filled from NDBC's own latest file. Waves are not touched. */
function fillTemps(main,extra){var by={},n=0;main.forEach(p=>{by[String(p.id).toUpperCase()]=p;});
  (extra||[]).forEach(e=>{if(e.wt==null||isNaN(e.wt))return;var p=by[String(e.id).toUpperCase()];
    if(!p){main.push({id:e.id,lat:e.lat,lon:e.lon,wv:null,wp:null,wd:null,wt:e.wt});n++;}else if(p.wt==null||isNaN(p.wt)){p.wt=e.wt;n++;}});
  if(n)console.log('Water temp: '+n+' stations filled from NDBC latest observations');return main;}
/* Dec 30 2026: NOAA's two feeds list the same buoy in slightly different spots. Buoy 41114 is 39.4 km from Stuart Beach in one and 40.7 in the other, so with a 40 km limit
   Stuart swapped the buoy (69F) for the satellite (78F) every time the main feed went down. Each station now keeps one saved position, whichever feed is up.
   A station more than SPOT_MOVED_KM from its saved spot has really been moved: use the feed's position and say so. New stations on the main feed are added to the file. */
const SPOT_FILE='data/buoy-spots.json',SPOT_MOVED_KM=15;
function pinSpots(list,mainIds){try{var j=JSON.parse(fs.readFileSync(SPOT_FILE,'utf8')),P=j.spots,add=0,pin=0,M={};(mainIds||[]).forEach(id=>{M[id]=1;});
    list.forEach(p=>{if(p.lat==null||p.lon==null)return;var q=P[p.id];if(!q){if(M[p.id]){P[p.id]=[p.lat,p.lon];add++;}return;}
      var d=km(p.lat,p.lon,q[0],q[1]);if(d>SPOT_MOVED_KM){console.log('Station '+p.id+' is '+Math.round(d)+' km from its saved spot; using the feed position. Update '+SPOT_FILE+' if it was moved for good.');return;}
      if(d>0){p.lat=q[0];p.lon=q[1];pin++;}});
    if(add){var ks=Object.keys(P).sort();fs.writeFileSync(SPOT_FILE,'{\n "_readme": '+JSON.stringify(j._readme)+',\n "spots": {\n'+ks.map(k=>'  '+JSON.stringify(k)+': ['+P[k][0]+', '+P[k][1]+']').join(',\n')+'\n }\n}\n');}
    console.log('Station positions: '+pin+' set to their saved spot, '+add+' new saved');}catch(e){console.log('Saved station positions not used ('+e.message+')');}return list;}
async function buoys(){var q=['station,latitude,longitude,time,WVHT,DPD,MWD,WTMP','time>=now-6hours','latitude>=24','latitude<=45.5','longitude>=-98','longitude<=-66','orderByMax("station,time")'].map(encodeURIComponent).join('&');
  try{var j=await getJ('https://coastwatch.pfeg.noaa.gov/erddap/tabledap/cwwcNDBCMet.json?'+q,{'User-Agent':UA['User-Agent']});var c=j.table.columnNames,I=n=>c.indexOf(n);var out=j.table.rows.map(r=>({id:r[I('station')],lat:r[I('latitude')],lon:r[I('longitude')],wv:r[I('WVHT')],wp:r[I('DPD')],wd:r[I('MWD')],wt:r[I('WTMP')]}));return pinSpots(fillTemps(out,await ndbcLatest()),out.map(p=>p.id));}catch(e){console.log('CoastWatch buoys failed ('+e.message+'); trying NDBC latest observations');return pinSpots(await ndbcLatest());}}
/* measured wind and gusts, last 3 hours, every NDBC/C-MAN station (m/s in the feed). One average per station. */
async function windObs(){var q=['station,latitude,longitude,time,WD,WSPD,GST','time>=now-3hours','latitude>=24','latitude<=45.5','longitude>=-98','longitude<=-66'].map(encodeURIComponent).join('&');
  try{var j=await getJ('https://coastwatch.pfeg.noaa.gov/erddap/tabledap/cwwcNDBCMet.json?'+q,{'User-Agent':UA['User-Agent']},2);var c=j.table.columnNames,I=n=>c.indexOf(n),S={};
    j.table.rows.forEach(r=>{var id=r[I('station')],w=r[I('WSPD')];if(w==null||isNaN(w))return;var o=S[id]=S[id]||{id:id,lat:r[I('latitude')],lon:r[I('longitude')],n:0,w:0,g:[],x:0,y:0};
      o.n++;o.w+=w;var g=r[I('GST')];if(g!=null&&!isNaN(g))o.g.push(g);var d=r[I('WD')];if(d!=null&&!isNaN(d)){o.x+=w*Math.sin(d*Math.PI/180);o.y+=w*Math.cos(d*Math.PI/180);}});
    var out=Object.values(S).map(o=>{var k=/^\d{5}$/.test(String(o.id))?OBS_BUOY:1,mph=2.23694*k;
      return {id:o.id,lat:o.lat,lon:o.lon,avg:o.w/o.n*mph,gust:o.g.length?o.g.reduce((a,b)=>a+b,0)/o.g.length*mph:null,dir:o.x||o.y?(Math.atan2(o.x,o.y)*180/Math.PI+360)%360:null};});
    console.log('Measured wind: '+out.length+' stations');return out;}catch(e){console.log('Measured wind unavailable from CoastWatch ('+e.message+'); trying NDBC latest observations');return await ndbcWind();}}
/* backup: NDBC's latest observation file (one reading per station, m/s), same stations */
async function ndbcWind(){try{var r=await fetch('https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt',{headers:{'User-Agent':UA['User-Agent']},signal:AbortSignal.timeout(45000)});if(!r.ok)throw new Error('HTTP '+r.status);
  var L=(await r.text()).split('\n'),h=L[0].replace('#','').trim().split(/\s+/),iA=h.indexOf('LAT'),iO=h.indexOf('LON'),iS=h.indexOf('WSPD'),iG=h.indexOf('GST'),iD=h.indexOf('WDIR'),n=v=>v==null||v==='MM'?null:+v;
  if(iS<0)throw new Error('no WSPD column');
  var out=L.filter(l=>l&&l[0]!=='#').map(l=>l.trim().split(/\s+/)).filter(a=>+a[iA]>=24&&+a[iA]<=45.5&&+a[iO]>=-98&&+a[iO]<=-66&&n(a[iS])!=null).map(a=>{var k=/^\d{5}$/.test(a[0])?OBS_BUOY:1,mph=2.23694*k,g=iG<0?null:n(a[iG]);
    return {id:a[0],lat:+a[iA],lon:+a[iO],avg:n(a[iS])*mph,gust:g==null?null:g*mph,dir:iD<0?null:n(a[iD])};});
  console.log('Measured wind (NDBC latest): '+out.length+' stations');return out;}catch(e){console.log('Measured wind unavailable ('+e.message+')');return [];}}
/* use the measured wind for a window that starts within 8 hours (or is under way) when it is stronger than the forecast */
function withObs(w,o){if(!w||!o||!w.start)return w;var t0=Date.parse(w.start),now=Date.now(),hrs=w.hrs||6;if(!(now>=t0-8*36e5&&now<t0+hrs*36e5))return w;
  var x=Object.assign({},w,{obs:{id:o.id,avg:Math.round(o.avg),gust:o.gust==null?null:Math.round(o.gust),dir:o.dir==null?null:Math.round(o.dir)}});
  /* Dec 15 2026: the forecast direction can be plainly wrong right now (Venice: forecast SSW, station E). When a station reading of 5 mph or more
     is over 30 degrees off the forecast, the window hours within 2 hours of now would use the measured direction; later hours keep the forecast (fronts swing the wind).
     SHADOW MODE: this only proposes the direction (w.dirFix). Scores and posts still use the forecast; the difference is logged to data/shadow/dirfix-YYYY-MM.csv for review. */
  var H=w.hours;if(o.dir!=null&&o.avg>=DIRFIX_MPH&&H&&H.length){var near=H.filter(h=>h.d!=null&&h.t<now+DIRFIX_HRS*36e5&&h.t+36e5>now);
    if(near.length){var fd=near[0].d,dif=Math.abs(o.dir-fd)%360;if(dif>180)dif=360-dif;
      if(dif>DIRFIX_DEG){var vx=0,vy=0;H.forEach(h=>{var d=near.indexOf(h)>=0?o.dir:h.d;if(d==null)return;vx+=h.sp*Math.sin(d*Math.PI/180);vy+=h.sp*Math.cos(d*Math.PI/180);});
        if((vx||vy)&&!(o.avg>w.avg)){var nd=Math.round((Math.atan2(vx,vy)*180/Math.PI+360)%360);x.dirFix={shadow:true,hrs:near.length,measured:Math.round(o.dir),forecast:Math.round(fd),dirDeg:nd,dir:compass(nd)};}}}}
  if(o.avg>w.avg){x.avg=Math.round(o.avg);x.dirDeg=o.dir==null?w.dirDeg:Math.round(o.dir);if(x.dirDeg!=null)x.dir=compass(x.dirDeg);x.used='measured';}
  if(o.gust!=null&&(w.gust==null||o.gust>w.gust)){x.gust=Math.round(o.gust);x.used='measured';}
  return x;}
async function ndbcLatest(){try{var r=await fetch('https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt',{headers:{'User-Agent':UA['User-Agent']},signal:AbortSignal.timeout(45000)});if(!r.ok)throw new Error('HTTP '+r.status);
  var L=(await r.text()).split('\n'),h=L[0].replace('#','').trim().split(/\s+/),iA=h.indexOf('LAT'),iO=h.indexOf('LON'),iW=h.indexOf('WVHT'),iP=h.indexOf('DPD'),iD=h.indexOf('MWD'),iT=h.indexOf('WTMP'),n=v=>v==null||v==='MM'?null:+v;
  var out=L.filter(l=>l&&l[0]!=='#').map(l=>l.trim().split(/\s+/)).filter(a=>+a[iA]>=24&&+a[iA]<=45.5&&+a[iO]>=-98&&+a[iO]<=-66).map(a=>({id:a[0],lat:+a[iA],lon:+a[iO],wv:n(a[iW]),wp:iP<0?null:n(a[iP]),wd:iD<0?null:n(a[iD]),wt:n(a[iT])}));
  console.log('NDBC latest observations: '+out.length+' stations');return out;}catch(e){console.log('NDBC latest observations failed ('+e.message+')');return [];}}
/* Dec 28 2026: when a buoy and the satellite are more than 6F apart, look at the other ocean buoys around that buoy (within TIE_KM).
   If the satellite is off by TIE_OFF_F or more the same way at those buoys too, the satellite is the odd one out: keep the buoy. If the other buoys
   agree with the satellite, this buoy is the odd one out: use the satellite (the old rule). Fewer than TIE_MIN other buoys: old rule.
   Decided once per buoy, so every beach on that buoy gets the same answer. */
const TIE_KM=150,TIE_OFF_F=4,TIE_MIN=2,TIE_MAX=5;
function buoyF(p){return p.wt*9/5+32;}
function satAtBuoys(used,S){return used.map(p=>{var x=near(S,p.lat,p.lon,25,()=>true);return x?{p:p,off:x.f-buoyF(p)}:null;}).filter(x=>x);}
function keepBuoy(b,own,offs){var v=offs.filter(x=>x.p!==b&&x.p.id!==b.id).map(x=>({d:km(b.lat,b.lon,x.p.lat,x.p.lon),o:x.off})).filter(x=>x.d<=TIE_KM).sort((a,c)=>a.d-c.d).slice(0,TIE_MAX).map(x=>x.o).sort((a,c)=>a-c);
  if(v.length<TIE_MIN)return false;var m=(v[(v.length-1)>>1]+v[v.length>>1])/2;return m*own>0&&Math.abs(m)>=TIE_OFF_F;}
/* Dec 28 2026: the satellite feed was missing on about a third of runs, and each time the readings (and scores) jumped to another source and back.
   The satellite only updates once a day, so the last good copy is kept (only cells near our beaches) and reused for up to SAT_KEEP_H hours. */
const SAT_FILE='data/last-satellite.json',SAT_KEEP_H=36;
function satKeep(S,file,now){file=file||SAT_FILE;now=now||Date.now();
  if(S.length){try{var c=S.filter(p=>SPOTS.some(s=>Math.abs(s[1]-p.lat)<0.5&&Math.abs(s[2]-p.lon)<0.6&&km(s[1],s[2],p.lat,p.lon)<=40)).map(p=>[p.lat,p.lon,Math.round(p.f*100)/100]);
      if(c.length){fs.mkdirSync('data',{recursive:true});fs.writeFileSync(file,JSON.stringify({at:new Date(now).toISOString(),cells:c}));}}catch(e){console.log('Satellite copy not saved: '+e.message);}return S;}
  try{var j=JSON.parse(fs.readFileSync(file,'utf8')),h=(now-Date.parse(j.at))/36e5;if(!(h>=0&&h<=SAT_KEEP_H)){console.log('Saved satellite copy is too old ('+Math.round(h)+' h), not used');return S;}
    console.log('Satellite feed is down: using the saved copy from '+(Math.round(h*10)/10)+' h ago');return j.cells.map(c=>({lat:c[0],lon:c[1],f:c[2],old:true,at:j.at}));}catch(e){return S;}}
async function sat(){var q='analysed_sst[(last)][(24.4):20:(45)][(-98):20:(-66.5)]';
  try{var j=await getJ('https://coastwatch.pfeg.noaa.gov/erddap/griddap/jplMURSST41F.json?'+encodeURIComponent(q),{'User-Agent':UA['User-Agent']});var c=j.table.columnNames,I=n=>c.indexOf(n);return j.table.rows.filter(r=>r[I('analysed_sst')]!=null).map(r=>({lat:r[I('latitude')],lon:r[I('longitude')],f:r[I('analysed_sst')]}));}catch(e){console.log('Satellite water temp failed ('+e.message+')');return [];}}
/* backup waves where no buoy is in range: NOAA WaveWatch III model, 0.5 degree grid, nearest hour */
async function ww3(){var t=new Date();t.setUTCMinutes(0,0,0);var T=t.toISOString().replace('.000','');
  /* upwell carries the current run (forecast days ahead); coastwatch's copy can lag a day, so it is only the backup */
  var tries=[['https://upwell.pfeg.noaa.gov','('+T+')'],['https://coastwatch.pfeg.noaa.gov','(last)']];
  for(var k=0;k<tries.length;k++){var box='['+tries[k][1]+'][(0.0)][(24):1:(45.5)][(262):1:(294)]',q='Thgt'+box+',Tper'+box+',Tdir'+box;
    try{var j=await getJ(tries[k][0]+'/erddap/griddap/NWW3_Global_Best.json?'+encodeURIComponent(q),{'User-Agent':UA['User-Agent']},2);var c=j.table.columnNames,I=n=>c.indexOf(n);
      var out=j.table.rows.filter(r=>r[I('Thgt')]!=null&&!isNaN(r[I('Thgt')])).map(r=>({lat:r[I('latitude')],lon:r[I('longitude')]-360,wv:r[I('Thgt')],wp:r[I('Tper')],wd:r[I('Tdir')]}));
      var tm=j.table.rows.length?j.table.rows[0][I('time')]:'?';
      console.log('Wave model: '+out.length+' ocean cells from '+tries[k][0].split('//')[1].split('.')[0]+' ('+tm+')');if(out.length)return out;}
    catch(e){console.log('Wave model failed on '+tries[k][0].split('//')[1].split('.')[0]+' ('+e.message+')');}}
  return [];}
/* a station counts for a beach only if it is out to sea from it: within the angle below of the way the beach faces, or right at the beach (a pier).
   This keeps harbor, bay and sound sensors behind or beside a beach from standing in for the ocean. */
function brg(a,b,c,d){var r=Math.PI/180,y=Math.sin((d-b)*r)*Math.cos(c*r),x=Math.cos(a*r)*Math.sin(c*r)-Math.sin(a*r)*Math.cos(c*r)*Math.cos((d-b)*r);return (Math.atan2(y,x)/r+360)%360;}
/* offshore buoys (5-digit ids) may sit up or down the coast, so they get 110 degrees; shore stations (letter ids, often in harbors) get 75. Ocean piers are allowed by name. */
var OCEAN_PIERS={LKWF1:1,MROS1:1,JMPN7:1,DUKN7:1};
function seaward(lat,lon,faces,p){if(faces==null||OCEAN_PIERS[p.id])return true;if(km(lat,lon,p.lat,p.lon)<=3)return true;var d=Math.abs(brg(lat,lon,p.lat,p.lon)-faces)%360;if(d>180)d=360-d;return d<=(/^\d{5}$/.test(String(p.id))?110:75);}
function near(list,lat,lon,maxKm,ok){var b=null,bd=1e9;list.forEach(p=>{if(!ok(p))return;var d=km(lat,lon,p.lat,p.lon);if(d<bd){bd=d;b=p;}});return bd<=maxKm?b:null;}
/* morning runs: 4-8 AM Eastern (the 5 and 7 AM runs in winter, 4, 6 and 8 AM in summer) */
const AM_RUN=(function(){var h=hourNY(new Date());return h>=4&&h<=8;})()||process.env.AM_RUN==='1';
let PTS={};try{PTS=JSON.parse(fs.readFileSync('data/points.json','utf8'));}catch(e){}
function gridP(g,tz,n){var V={},H=36e5,D16=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
["windSpeed","windDirection","temperature","skyCover","probabilityOfPrecipitation","weather"].forEach(function(k){var o=V[k]={};((g[k]&&g[k].values)||[]).forEach(function(v){var a=v.validTime.split('/'),m=/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/.exec(a[1]||'')||[],t=Math.floor(Date.parse(a[0])/H),c=(+m[1]||0)*24+(+m[2]||0)||1;for(var i=0;i<c;i++)o[t+i]=v.value;});});
var F=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}),P=[],two=function(x){return ('0'+x).slice(-2);};
var iso=function(ms){var p={};F.formatToParts(new Date(ms)).forEach(function(x){p[x.type]=x.value;});var h=+p.hour%24,o=Math.round((Date.UTC(+p.year,+p.month-1,+p.day,h,+p.minute,+p.second)-ms)/6e4),a=Math.abs(o);return p.year+'-'+p.month+'-'+p.day+'T'+two(h)+':'+p.minute+':'+p.second+(o<0?'-':'+')+two(Math.floor(a/60))+':'+two(a%60);};
for(var t=Math.floor(Date.now()/H),e=t+(n||156);t<e;t++){var w=V.windSpeed[t],d=V.windDirection[t],c=V.temperature[t];if(w==null||d==null||c==null){if(P.length)break;continue;}
var s=iso(t*H),hr=+s.slice(11,13),day=hr>=6&&hr<18,k=V.skyCover[t],pop=V.probabilityOfPrecipitation[t],wx=((V.weather[t]||[])[0]||{}).weather;if(pop==null)pop=null;
var sky=wx&&pop>=15?(pop<55?'Chance ':'')+String(wx).replace(/_/g,' ').replace(/\b[a-z]/g,function(x){return x.toUpperCase();}):k==null?'':k<=12?(day?'Sunny':'Clear'):k<=37?(day?'Mostly Sunny':'Mostly Clear'):k<=62?(day?'Partly Sunny':'Partly Cloudy'):k<=87?'Mostly Cloudy':'Cloudy';
P.push({startTime:s,endTime:iso((t+1)*H),isDaytime:day,temperature:Math.round(c*9/5+32),temperatureUnit:'F',windSpeed:Math.round(w/1.609344)+' mph',windDirection:D16[Math.round(d/22.5)%16],shortForecast:sky,probabilityOfPrecipitation:{value:pop}});}
return P;}
async function wind(s){var k=s[1]+','+s[2],h=PTS[k];
  if(!h){var j=await getJ('https://api.weather.gov/points/'+s[1].toFixed(4)+','+s[2].toFixed(4));h=j.properties.forecastHourly;PTS[k]=h;}
  /* Dec 29 2026: water-only NWS squares (8 beaches) have no hourly forecast, so they were scored with no wind: use that square's own raw numbers */
  var P=null,G=null;try{P=(await getJ(h)).properties.periods;}catch(e){var gu=String(h).replace(/\/forecast\/hourly.*$/,''),pt=(await getJ('https://api.weather.gov/points/'+s[1].toFixed(4)+','+s[2].toFixed(4))).properties;P=gridP((await getJ(gu)).properties,pt.timeZone);if(!P.length)throw e;P.raw=1;console.log('Wind from the raw NWS square: '+s[0]);}
  try{var g=await getJ(String(h).replace(/\/forecast\/hourly.*$/,''),UA,2);G=g.properties&&g.properties.windGust&&g.properties.windGust.values||null;}catch(e){G=null;}
  var ev=eveWin(P,s[1],s[2],G);if(P.raw&&ev)ev.src='raw';if(AM_RUN)ev.am=win(P,5,11,false,undefined,G);return ev;}
/* sunset for a calendar date (NOAA approximation, within a minute or two); returns epoch ms */
function sunsetMs(y,m,d,lat,lon){var R=Math.PI/180,J=Date.UTC(y,m,d,12)/864e5+2440587.5,n=Math.round(J-2451545+0.0008-lon/360),
  Js=2451545+0.0009-lon/360+n,M=(357.5291+0.98560028*(Js-2451545))%360,C=1.9148*Math.sin(M*R)+0.02*Math.sin(2*M*R)+0.0003*Math.sin(3*M*R),L=(M+C+180+102.9372)%360,
  Jt=Js+0.0053*Math.sin(M*R)-0.0069*Math.sin(2*L*R),dec=Math.asin(Math.sin(L*R)*Math.sin(23.44*R)),
  w=Math.acos((Math.sin(-0.833*R)-Math.sin(lat*R)*Math.sin(dec))/(Math.cos(lat*R)*Math.cos(dec)))/R/360;return (Jt+w-2440587.5)*864e5;}
/* evening drop window: from the hour nearest 2 h before sunset, 6 hours (to about 4 h after sunset). Anglers set baits an hour or two before dark.
   Nov in Florida ~3-9 PM; June in NC ~6:30 PM-12:30 AM. Once tonight's window is over it moves to tomorrow's. */
const EVE_PRE=2,EVE_HRS=6;
function eveStart(lat,lon,now){var t=new Date(now);for(var k=-1;k<=3;k++){var d=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()+k));
    var ss=sunsetMs(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),lat,lon),S=Math.round((ss-EVE_PRE*36e5)/36e5)*36e5;if(S+EVE_HRS*36e5>now)return S;}return null;}
function eveWin(P,lat,lon,G){var now=Date.now(),S=eveStart(lat,lon,now),i0=-1;
  if(S!=null)for(var i=0;i<P.length;i++){var t=Date.parse(P[i].startTime);if(t>=now-36e5&&t>=S&&t<S+EVE_HRS*36e5){i0=i;break;}}
  return win(P,16,22,true,i0,G);}
/* one 6-hour window from the hourly forecast: the evening (start index from eveWin; 4-10 PM local only if sunset can't be worked out) or morning 5-11 AM (h0=5), beach local time.
   The evening falls back to the first period if none is found (as before); the morning returns null instead. */
function win(P,h0,h1,fallback,i0,G){var now=Date.now();if(i0==null||i0<0)i0=-1;
  if(i0<0)for(var i=0;i<P.length;i++){var t=new Date(P[i].startTime);var hr=+String(P[i].startTime).slice(11,13);if(t.getTime()>=now-36e5&&hr>=h0&&hr<h1){i0=i;break;}}
  if(i0<0){if(!fallback)return null;i0=0;}
  /* evening: always 6 hours from the first window hour (unchanged); morning: only the hours left before 11 AM */
  var W=P.slice(i0,i0+(fallback?6:Math.max(1,Math.min(6,h1-+String(P[i0].startTime).slice(11,13)))));
  var sp=W.map(p=>Math.max.apply(null,(String(p.windSpeed).match(/\d+/g)||[0]).map(Number))),avg=sp.reduce((a,b)=>a+b,0)/sp.length;
  var A=P.slice(i0,i0+36),t0=A[0].temperature,n=0;A.forEach(p=>{var d=DIRS.indexOf(p.windDirection);if((d>=13||d<=2)&&t0-p.temperature>=8)n++;});
  var before=P.slice(i0,i0+4).every(p=>{var d=DIRS.indexOf(p.windDirection);return d>=5&&d<=11;});
  /* forecast gusts over the window hours (NWS leaves gusts out when they're close to the average wind) */
  var gs=W.map(p=>gridAt(G,Date.parse(p.startTime))).filter(v=>v!=null),gust=gs.length?gs.reduce((a,b)=>a+b,0)/gs.length:null;
  /* the window's main wind direction (vector average of the hours) for the onshore check */
  var vx=0,vy=0;W.forEach((p,k)=>{var d=DIRDEG[p.windDirection];if(d==null)return;vx+=sp[k]*Math.sin(d*Math.PI/180);vy+=sp[k]*Math.cos(d*Math.PI/180);});
  var dd=vx||vy?Math.round((Math.atan2(vx,vy)*180/Math.PI+360)%360):null;
  /* Dec 15 2026: the printed direction is the same window average the score uses (was the first hour only, which disagreed with the score when the wind swung) */
  var out={avg:Math.round(avg),dir:dd!=null?compass(dd):W[0].windDirection,dir0:W[0].windDirection,dirDeg:dd,gust:gust==null?null:Math.round(gust),front:n>=2&&before,start:W[0].startTime,hrs:fallback?undefined:W.length};
  Object.defineProperty(out,'hours',{value:W.map((p,k)=>({t:Date.parse(p.startTime),sp:sp[k],d:DIRDEG[p.windDirection]})),enumerable:false});
  return out;}
function lv(code,s,MO,rk){var rows=SPM[rk]||[];for(var i=0;i<rows.length;i++)if(rows[i][0]===code){var P=rows[i][1];if(code==='bu'&&rk==='FL'&&s[1]<27.6)P='222333333222';return +P.charAt(MO);}return 0;}
/* Dec 3 2026: wave period. Height alone missed how much power a swell carries. A long-period swell (over 9 s) breaks bigger and
   surges harder on the bottom than its height says, so it pulls sinkers and makes launching and landing harder: it is scored as if
   it were taller: breaker height grows with period^0.4 (Komar & Gaylord 1980), so x(period/9)^0.4, e.g. x1.26 at 16 s (capped at 20 s). Short wind chop (under 5 s, 2 ft or more) is messy, sloppy surf:
   minus 2 (only when it reaches the beach: effective height 2 ft+). Flat is bad and rough is bad (1-3 ft is best): swell or chop heading away from the beach leaves it flat, so it can score as flat. Direction: a swell hitting the beach head-on counts in full; one running along the beach or coming from behind it is
   blocked or bent, so it counts less (waveDirFactor in clarity.js, using each beach's "faces"). Missing period/direction = no change. */
function waveEff(wv,wp,wd,faces){if(wv==null)return wv;var e=wv*waveDirFactor(wd,faces);if(wp>9)e*=Math.pow(Math.min(wp,20)/9,0.4);return e;}
function score(s,w,wv,wt,dp,MO,rk,tide,brep,wp,wd,faces){var b={};rk=rk||st(s);
  var v=w?effWind(w.avg,w.gust):null;b.wind=v===null?10:v<5?10+3*v:v<=12?25:v>=29?0:Math.round(25*(29-v)/17);
  /* Dec 13 2026: onshore wind and wind against the tide (see the top of the file) */
  var on=w?onshoreF(w.dirDeg!=null?w.dirDeg:DIRDEG[w.dir],faces):0,str=v==null?0:Math.max(0,Math.min(1,(v-8)/8));
  b.onshore=-Math.round(ONSHORE_MAX*on*str);
  var fall=tide&&tide.fall!=null?tide.fall:null,dg=w?(w.dirDeg!=null?w.dirDeg:DIRDEG[w.dir]):null,off=dg==null?0:onshoreF((dg+180)%360,faces);
  var against=fall==null?0:(1-fall)*off;
  b.tidewind=v!=null?-Math.round(TIDEWIND_MAX*against*Math.max(0,Math.min(1,(v-8)/10))):0;
  var we=waveEff(wv,wp,wd,faces);b.waves=we==null?8:we<1?9:we<=3?15:we<=5?Math.round(15-5*(we-3)):Math.max(-40,Math.round(5-15*(we-5)));
  if(we!=null&&wp>0&&wp<5&&we>=2&&b.waves>0)b.waves=Math.max(0,b.waves-2);
  b.temp=wt==null?4:(wt>=66&&wt<=82)?10:Math.max(0,Math.round(10-(wt<66?66-wt:wt-82))); /* Dec 4 2026: temp 10 (was 20) */
  /* every species in its water temp range: common/peak (2-3) in list, peak first; occasional (1) in maybe; protected ones in rel */
  var sum=0,tgt=0,got=[],prot=PROT_ALL.concat(PROT_ST[st(s)]||[]);(SPM[rk]||[]).forEach((r,ix)=>{var l=lv(r[0],s,MO,rk),sp=SPX[r[0]];if(!l||!sp)return;var ff=OLDF||NOFADE?(wt==null||(wt>=sp.t[0]&&wt<=sp.t[1])?1:0):fadeF(wt,sp.t);if(ff<FADE_MIN)return;if((OLDF?TARGETS_1204:TARGETS).indexOf(r[0])>=0){sum+=(l===3?3:l===2?2:0.5)*prefF(r[0],wt,sp.t)*ff;tgt=Math.max(tgt,ff);}if(ff>=FADE_SHOW||OLDF||NOFADE)got.push({n:sp.n,l:l,ix:ix,p:prot.indexOf(r[0])>=0});});
  got.sort((a,b)=>b.l-a.l||a.ix-b.ix);var list=got.filter(g=>g.l>=2).map(g=>g.n),maybe=got.filter(g=>g.l===1).map(g=>g.n),rel=got.filter(g=>g.p).map(g=>g.n);
  /* bait running (baitByRegion): sharks 25 + bait 10 when bait data exists, else sharks 35 (targets only, full at a sum of 8). Bait is scaled by the temp score, so bait in cold water adds little. */
  var bt=BAIT[rk]||BAIT[st(s)],bsum=0,blist=[];
  if(bt){bt.forEach((r,ix)=>{var l=+r[1].charAt(MO);if(!l)return;bsum+=l===3?3:l===2?2:0.5;if(l>=2)blist.push({n:BAITN[r[0]]||r[0],l:l,ix:ix});});
    blist.sort((a,c)=>c.l-a.l||a.ix-c.ix);
    /* anglers override the bait calendar: two matching reports in 24 h (or one from a tester code).
       v15: reports are weighted by where the phone was (on the beach 1, nearby .85, location off .75, far .25), so it takes
       1.5 points: two reports from the beach or with location off, but not two from far away. */
    var bw=brep&&(brep.w||brep.counts)||{},bf=Math.min(1,bsum/8),y=bw.yes||0,nn=bw.no||0;
    if((y>=1.5&&y>nn)||(brep&&brep.trusted==='yes'))bf=1;else if((nn>=1.5&&nn>y)||(brep&&brep.trusted==='no'))bf=0;
    b.sharks=Math.round(25*Math.min(1,sum/8));b.bait=Math.round(10*bf*b.temp/10);}
  else b.sharks=Math.round(35*Math.min(1,sum/8));
  var d=dp?dp.d10:'';b.deep=dp&&dp.c==='i'?12:!d?7:d.charAt(0)==='+'||+d>800?2:+d<=150?15:Math.round(15-10*Math.min(1,(+d-150)/450));
  b.front=w&&w.front?5:0;
  b.tide=tide&&tide.high?5:0; /* high tide inside the window: fishing the incoming */
  var tot=Math.max(0,b.wind+b.waves+b.temp+b.sharks+(b.bait||0)+b.deep+b.front+b.tide+b.onshore+b.tidewind);
  if(w&&(w.avg>=NOFLY_MPH||(w.gust!=null&&w.gust>=NOFLY_GUST))){b.nofly=1;tot=Math.min(tot,NOFLY_CAP);}
  /* Dec 14 2026 (David): big surf means you can't hold bottom. Surf points go negative past 5 ft (-15 per foot, down to -40),
     and over 6 ft the night is capped at 40, same as too windy to fly */
  /* Dec 23 2026 (David): the hard 6 ft cliff became a slope. A few tenths of buoy noise dropped close beaches ~35 points
     (Vero 6.2 ft = 40, Melbourne 5.9 ft = 75). The cap now eases from 100 at 5.5 ft to 40 at 6.5 ft (the wall). rough=1 only when it bites. */
  if(we!=null&&we>ROUGH_START){var rc=we>=ROUGH_FT?ROUGH_CAP:Math.round(100-(100-ROUGH_CAP)*(we-ROUGH_START)/(ROUGH_FT-ROUGH_START));if(rc<tot){b.rough=1;tot=rc;}}
  if(!tgt)b.notarget=1;if(tgt<1&&tot>NOTARGET_CAP)tot=Math.round(NOTARGET_CAP+(tot-NOTARGET_CAP)*tgt); /* the no-target cap fades with the best target shark's share, so a sliver of one shark can't lift it */
  /* Dec 23 2026 (David): one wave number everywhere. wvb = the height the score actually uses (buoy or model, adjusted for swell direction vs the beach and long period). The app's Waves card and tag show it. */
  return {b:b,tot:tot,we:we,list:list,maybe:maybe,rel:rel,bait:blist.map(x=>[x.n,x.l])};}
/* One-time migration (Dec 4 2026 target-shark gate): re-scores every data/past/<beach>.json night on the new formula.
   Wind, surf, deep water, front and tide points don't change, so each night swaps its old temp + sharks + bait points for the new ones
   (they depend only on water temp, month and region), then the caps apply. Files already done carry formula "2026-12-04". */
/* target-shark calendar rows as they were before Dec 4 (each season then got one 'occasional' month added on each side): old scores were built on these */
const OLD_CAL={"ME":{"st":"000000111000"},"NH":{"st":"000000111000"},"MA":{"sb":"000012332100","st":"000001332100"},"RI":{"sb":"000001332100","st":"000001221000"},"CT":{"sb":"000001221000","st":"000001221000"},"NY":{"sb":"000012333100","st":"000012332100","bt":"000000012100"},"NJ":{"sb":"000012333210","st":"000012333210","bt":"000000012100","sp":"000000012100"},"DE":{"st":"000123333210","sb":"000123333210"},"MD":{"sb":"000013333210","st":"000123332100","bt":"000000112100"},"VA":{"sb":"000123333210","st":"000122221100","bt":"000001221100","sh":"000001221000"},"NC":{"bt":"000123333210","st":"112211000111","sp":"000012222100","bu":"000001222100","ti":"000001111100"},"SC":{"bt":"001233333210","sb":"000122332100","sp":"000122222100","bu":"000012222100","sh":"000012221000","st":"111100000011"},"GA":{"bt":"001233333210","sb":"000112221100","bu":"000012222100","sp":"000122222100","st":"111000000011","sh":"000012221000"},"FL":{"le":"332100000123","sp":"332100000123","sb":"221100000012","gh":"112210000000","sh":"000122221000"},"FL-PAN":{"bt":"001233333210","sp":"000123333210","bu":"001233333210","ti":"000112222210","le":"000011111000","gh":"000111111000","sh":"000011111000","sb":"000011111000","nu":"000001111000"},"FL-SW":{"sh":"000111111000"},"AL":{"bt":"001233333210","sp":"000123333210","bu":"001233333210","ti":"000112222210","le":"000001111000","gh":"000011111000","sh":"000011111000","sb":"000011111000","nu":"000001110000"},"MS":{"bt":"000123333210","sp":"000012222210","bu":"001233333210","ti":"000001111100","gh":"000001110000","sh":"000012221000","sb":"000001110000"},"LA":{"bt":"001233333210","sp":"000123333210","bu":"012333333221","ti":"000012222100","gh":"000011111000","sh":"000122332100","sb":"000011111000"},"TX":{"bt":"001233333210","sp":"001233332100","bu":"011233333221","ti":"000112333210","le":"000011111000","gh":"000112222100","sh":"000122331000","sb":"221110001122"}};
function oldLv(code,s,MO,rk){var o=OLD_CAL[rk];if(o&&o[code])return +o[code].charAt(MO);return lv(code,s,MO,rk);}
function oldParts(s,wt,MO,rk){rk=rk||st(s);var t=wt==null?8:(wt>=66&&wt<=82)?20:Math.max(0,Math.round(20-2*(wt<66?66-wt:wt-82))),sum=0;
  (SPM[rk]||[]).forEach(r=>{var l=oldLv(r[0],s,MO,rk),sp=r[0]==='wh'?null:SPX[r[0]];if(!l||!sp)return;if(wt!=null&&(wt<sp.t[0]||wt>sp.t[1]))return;sum+=l===3?3:l===2?2:0.5;});
  var bt=BAIT[rk]||BAIT[st(s)],bsum=0;if(!bt)return t+Math.round(25*Math.min(1,sum/10));
  bt.forEach(r=>{var l=+r[1].charAt(MO);if(l)bsum+=l===3?3:l===2?2:0.5;});return t+Math.round(15*Math.min(1,sum/10))+Math.round(10*Math.min(1,bsum/8)*t/20);}
function pastConv(v,d,s,rk){if(!v||v[0]==null)return false;var MO=+d.slice(5,7)-1,wt=v[4];
  OLDF=true;var z=score(s,{avg:8},null,wt,null,MO,rk,null,null).b;OLDF=false;var t=v[0]-oldParts(s,wt,MO,rk)+z.temp+z.sharks+(z.bait||0);
  if(v[1]!=null&&v[1]>=NOFLY_MPH)t=Math.min(t,NOFLY_CAP);if(z.notarget)t=Math.min(t,NOTARGET_CAP);v[0]=Math.max(0,t);return true;}
/* Fix (Dec 5): the first run re-scored every night, then refreshed Dec 4 from the history file, which still held that afternoon's old-formula score.
   Re-score that one night once more. History rows saved before Dec 5 are old-formula, so they never overwrite a re-scored night again. */
const FORMULA_FROM='2026-12-05';
function pastFix1204(){if(!fs.existsSync('data/past'))return;var n=0;
  IDS.forEach((id,i)=>{var pf='data/past/'+id+'.json';if(!fs.existsSync(pf))return;var p;try{p=JSON.parse(fs.readFileSync(pf,'utf8'));}catch(e){return;}
    if(p.formula!=='2026-12-04'||p.fix1204)return;pastConv(p.days['2026-12-04'],'2026-12-04',SPOTS[i],REG[i]);p.fix1204=1;fs.writeFileSync(pf,JSON.stringify(p));n++;});
  if(n)console.log('Past files: Dec 4 night re-scored for '+n+' beaches');}
/* Dec 7 2026 (dusky + tiger temp): convert nights scored on the Dec 4 formula. Swaps that night's temp + sharks + bait points for the new ones.
   A night that was capped at 50 (no target running) but now has a target (dusky) is rebuilt from its saved wind, surf, water temp and tide
   plus the beach's deep water (no front or bait reports: those weren't saved). Files done carry f1207 = the day it ran. */
function partsOf(z){return z.temp+z.sharks+(z.bait||0);}
function conv1207(v,d,i){if(!v||v[0]==null)return false;var MO=+d.slice(5,7)-1,wt=v[4],s=SPOTS[i],rk=REG[i];
  OLDF=true;var zo=score(s,{avg:8},null,wt,null,MO,rk,null,null).b;OLDF=false;var zn=score(s,{avg:8},null,wt,null,MO,rk,null,null).b,t;
  if(zo.notarget&&!zn.notarget)t=score(s,v[1]==null?null:{avg:v[1]},v[3],wt,DEEP[i],MO,rk,{high:!!v[5]},null).tot;
  else t=v[0]-partsOf(zo)+partsOf(zn);
  if(v[1]!=null&&v[1]>=NOFLY_MPH)t=Math.min(t,NOFLY_CAP);if(zn.notarget)t=Math.min(t,NOTARGET_CAP);t=Math.max(0,Math.round(t));var ch=t!==v[0];v[0]=t;return ch;}
function pastMigrate1207(today){if(!fs.existsSync('data/past'))return;var files=0,nights=0;
  IDS.forEach((id,i)=>{var pf='data/past/'+id+'.json';if(!fs.existsSync(pf))return;var p;try{p=JSON.parse(fs.readFileSync(pf,'utf8'));}catch(e){return;}if(p.formula!=='2026-12-04'||p.f1207)return;
    Object.keys(p.days).forEach(d=>{if(conv1207(p.days[d],d,i))nights++;});p.f1207=today;fs.writeFileSync(pf,JSON.stringify(p));files++;});
  if(files)console.log('Past files converted to the Dec 7 formula (dusky + tiger temp): '+files+' beaches, '+nights+' nights changed');}
function pastMigrate(){if(!fs.existsSync('data/past'))return;var files=0,nights=0;
  IDS.forEach((id,i)=>{var pf='data/past/'+id+'.json';if(!fs.existsSync(pf))return;var p;try{p=JSON.parse(fs.readFileSync(pf,'utf8'));}catch(e){return;}if(p.formula==='2026-12-04')return;
    var s=SPOTS[i],rk=REG[i];Object.keys(p.days).forEach(d=>{if(pastConv(p.days[d],d,s,rk))nights++;});
    p.formula='2026-12-04';p.fix1204=1;fs.writeFileSync(pf,JSON.stringify(p));files++;});
  if(files)console.log('Past files re-scored on the Dec 4 formula: '+files+' beaches, '+nights+' nights');}
/* Convert saved nights to the temperature fade: swap that night's shark points for the faded ones, then the caps. Files done carry fade = the day it ran.
   A night sitting at a cap hides its raw score, so it is rebuilt from its saved wind, surf, water temp and tide. */
function convFade(v,d,i){if(!v||v[0]==null||v[4]==null)return 0;var MO=+d.slice(5,7)-1,wt=v[4],s=SPOTS[i],rk=REG[i],w=v[1]==null?null:{avg:v[1]};
  var parts=()=>score(s,{avg:8},null,wt,null,MO,rk,null,null),full=()=>score(s,w,v[3],wt,DEEP[i],MO,rk,{high:!!v[5]},null).tot;
  /* water temps are saved as whole degrees, so 67.5 reads 68. Of the temps that round to the saved one, use the one whose hard-edge score comes closest to what was saved. */
  if(wt===Math.round(wt)){var b0=null,w0=wt;NOFADE=true;[0,-0.25,0.25,-0.45,0.45].forEach(x=>{wt=w0+x;var e=Math.abs(full()-v[0]);if(b0===null||e<b0[0]-3)b0=[e,wt];});wt=b0[1];NOFADE=false;}
  NOFADE=true;var zo=parts().b,fo=full();NOFADE=false;var zn=parts().b,fn=full();
  if(zo.sharks===zn.sharks&&fo===fn)return 0;
  var lim=v[1]!=null&&v[1]>=NOFLY_MPH?NOFLY_CAP:v[3]!=null&&v[3]>ROUGH_START?(v[3]>=ROUGH_FT?ROUGH_CAP:Math.round(100-(100-ROUGH_CAP)*(v[3]-ROUGH_START)/(ROUGH_FT-ROUGH_START))):1e3,t;
  if((zo.notarget&&v[0]===NOTARGET_CAP)||v[0]===lim||(!zo.notarget&&zn.notarget))t=v[0]+(fn-fo);
  else{t=v[0]-zo.sharks+zn.sharks;var g=0;(SPM[rk]||[]).forEach(r=>{var sp=SPX[r[0]];if(TARGETS.indexOf(r[0])>=0&&sp&&lv(r[0],s,MO,rk)){var f=fadeF(wt,sp.t);if(f>=FADE_MIN)g=Math.max(g,f);}});if(!zo.notarget&&t>NOTARGET_CAP)t=NOTARGET_CAP+(t-NOTARGET_CAP)*g;}
  t=Math.max(0,Math.round(Math.min(t,Math.max(lim,v[0]))));var ch=t-v[0];v[0]=t;return ch;}
function pastFade(today){if(!fs.existsSync('data/past'))return;var files=0,up=0,down=0;
  IDS.forEach((id,i)=>{var pf='data/past/'+id+'.json';if(!fs.existsSync(pf))return;var p;try{p=JSON.parse(fs.readFileSync(pf,'utf8'));}catch(e){return;}if(p.formula!=='2026-12-04'||p.fade)return;
    Object.keys(p.days).forEach(d=>{var c=convFade(p.days[d],d,i);if(c>0)up++;else if(c<0)down++;});p.fade=today;fs.writeFileSync(pf,JSON.stringify(p));files++;});
  if(files)console.log('Past files converted to the temperature fade: '+files+' beaches, '+up+' nights up, '+down+' down');}
/* Dec 22 2026 (David: "we want integrity"): 75 beaches read tides from a lagoon/sound/creek station; tide-stations.json "beaches" now names the
   ocean-side one (TOV). Re-check every saved night for those beaches: was there a high tide inside that night's evening window at the ocean station?
   A night that gains a high gets the +5 tide points, one that loses it drops 5, then the usual caps (saved nights keep the raw score, the page caps at 100). A night sitting at a cap (40 wind, 50 no-target)
   is rebuilt from its saved wind, surf and water temp instead, so a raw score hidden by the cap isn't guessed. Files done carry tide1222. */
async function pastTide1222(){if(!fs.existsSync('data/past')||!Object.keys(TOV).length)return;var files=0,nights=0,up=0,down=0,PC={};
  async function preds(id,y){var k=id+'_'+y;if(!(k in PC)){PC[k]=getJ('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&interval=hilo&datum=MLLW&time_zone=gmt&units=english&format=json&application=SharkLeash&station='+id+'&begin_date='+y+'0101&end_date='+(y+1)+'0102',{'User-Agent':UA['User-Agent']},3)
      .then(j=>(j.predictions||[]).filter(p=>p.type==='H').map(p=>Date.parse(p.t.replace(' ','T')+'Z'))).catch(()=>null);await sleep(200);}return PC[k];}
  for(var i=0;i<IDS.length;i++){var s=SPOTS[i],o=TOV[s[0]];if(!o)continue;var pf='data/past/'+IDS[i]+'.json';if(!fs.existsSync(pf))continue;var p;try{p=JSON.parse(fs.readFileSync(pf,'utf8'));}catch(e){continue;}if(p.tide1222)continue;
    var ok=true,ch=0;for(var d of Object.keys(p.days)){var v=p.days[d];if(!v||v[0]==null)continue;var y=+d.slice(0,4),m=+d.slice(5,7)-1,dd=+d.slice(8,10);
      var H=await preds(o.id,y);if(!H){ok=false;break;}var ss=sunsetMs(y,m,dd,s[1],s[2]),S=Math.round((ss-EVE_PRE*36e5)/36e5)*36e5,E=S+EVE_HRS*36e5;
      var hi=H.some(t=>t>=S&&t<=E)?1:0,was=v[5]?1:0;if(hi===was)continue;
      var MO=m,wt=v[4],z=score(s,{avg:8},null,wt,null,MO,REG[i],null,null).b,capped=(v[0]===NOFLY_CAP&&v[1]!=null&&v[1]>=NOFLY_MPH)||(v[0]===NOTARGET_CAP&&z.notarget),t;
      if(capped)t=score(s,v[1]==null?null:{avg:v[1]},v[3],wt,DEEP[i],MO,REG[i],{high:!!hi},null).tot;else t=v[0]+(hi?5:-5);
      if(v[1]!=null&&v[1]>=NOFLY_MPH)t=Math.min(t,NOFLY_CAP);if(z.notarget)t=Math.min(t,NOTARGET_CAP);t=Math.max(0,Math.round(t));
      if(t>v[0])up++;else if(t<v[0])down++;v[0]=t;v[5]=hi;ch++;}
    if(!ok){console.log('Past tide fix: NOAA predictions missing for '+o.name+', '+s[0]+' left for the next run');continue;}
    p.tide1222=o.id;fs.writeFileSync(pf,JSON.stringify(p));files++;nights+=ch;}
  if(files)console.log('Past files re-checked on ocean-side tide stations: '+files+' beaches, '+nights+' nights changed ('+up+' up, '+down+' down)');}
/* shadow log rows: one per beach the measured-direction fix would have changed, plus a TOP5 row per window when the top five would differ */
var SHADOW_DONE=false;
function writeShadow(L){SHADOW_DONE=true;try{if(!SHADOW.length)return;var run=new Date().toISOString(),q=v=>v==null?'':/[",\n]/.test(String(v))?'"'+String(v).replace(/"/g,'""')+'"':String(v);
  var rows=SHADOW.map(x=>[run,x.win,x.name,x.live,x.shadow,x.shadow-x.live,x.f.forecast,x.f.measured,x.obs&&x.obs.avg,x.obs&&x.obs.id,x.liveDeg,x.f.dirDeg,x.f.hrs,''].map(q).join(','));
  ['morning','evening'].forEach(k=>{var B=(L[k]||[]).filter(r=>r&&!/shark fishing banned/i.test(r.flag||'')&&!r.redtide),sh={};SHADOW.filter(x=>x.win===k).forEach(x=>sh[x.name]=x.shadow);
    var a=B.slice().sort((p,r)=>(r.raw!=null?r.raw:r.score)-(p.raw!=null?p.raw:p.score)).slice(0,5).map(r=>r.name),b=B.slice().sort((p,r)=>(sh[r.name]!=null?sh[r.name]:(r.raw!=null?r.raw:r.score))-(sh[p.name]!=null?sh[p.name]:(p.raw!=null?p.raw:p.score))).slice(0,5).map(r=>r.name);
    if(a.join('|')!==b.join('|'))rows.push([run,k,'TOP5','','','','','','','','','','','live: '+a.join('; ')+' | with fix: '+b.join('; ')].map(q).join(','));});
  fs.mkdirSync('data/shadow',{recursive:true});var f='data/shadow/dirfix-'+run.slice(0,7)+'.csv';
  if(!fs.existsSync(f))fs.writeFileSync(f,'run_utc,window,beach,score_live,score_with_fix,change,forecast_deg,measured_deg,measured_mph,station,live_dir_deg,fix_dir_deg,hours_replaced,top5\n');
  fs.appendFileSync(f,rows.join('\n')+'\n');console.log('Wind direction fix (shadow): '+SHADOW.length+' beach-windows where the fix applies; logged to '+f);}catch(e){console.log('Shadow log skipped: '+e.message);}}
/* run the live job only when started directly (node score.js); the history backfill require()s this file just for score() */
if(require.main===module)(async function(){
  await loadShared();
  try{pastMigrate();pastFix1204();pastMigrate1207(new Intl.DateTimeFormat('en-CA',{timeZone:TZ}).format(new Date()));}catch(e){console.log('Past migration skipped: '+e.message);}
  var MO=+new Intl.DateTimeFormat('en-US',{month:'numeric',timeZone:TZ}).format(new Date())-1;
  var [B,S,M,BREP,,OBS]=await Promise.all([buoys(),sat(),ww3(),baitReports(),loadTides(),windObs(),loadKp()]);
  try{await pastTide1222();}catch(e){console.log('Past tide fix skipped: '+e.message);}
  try{pastFade(new Intl.DateTimeFormat('en-CA',{timeZone:TZ}).format(new Date()));}catch(e){console.log('Past fade skipped: '+e.message);}
  S=satKeep(S);
  /* Dec 28 2026: sensor trains (trains.js). A missing or suspect ocean sensor is stood in for by its own recent readings before the satellite is used. */
  var TRAINS=trains.load();{var elig=p=>p.wt!=null&&!isNaN(p.wt)&&SPOTS.some((s,i)=>Math.abs(s[1]-p.lat)<0.5&&km(s[1],s[2],p.lat,p.lon)<=40&&seaward(s[1],s[2],CLB[i]&&CLB[i].faces,p));
    var own=B.filter(p=>elig(p)||TRAINS[p.id]),rest=B.filter(p=>own.indexOf(p)<0),RAW=own.filter(p=>p.wt!=null&&!isNaN(p.wt)).map(p=>({id:p.id,lat:p.lat,lon:p.lon,f:Math.round((p.wt*9/5+32)*100)/100})),tr=trains.apply(own,TRAINS);B=rest.concat(tr.stations);
    /* Dec 29 2026: the same raw readings for the Kalman shadow run (kalman.js). Record keeping only, no score uses it */
    try{fs.mkdirSync('data/shadow',{recursive:true});fs.writeFileSync('data/shadow/sensors-now.json',JSON.stringify({t:Date.now(),raw:RAW}));}catch(e){console.log('Kalman readings not saved: '+e.message);}
    console.log('Sensor trains: '+tr.log.used+' readings used, '+tr.log.filled.length+' missing sensors estimated, '+tr.log.held.length+' suspect readings held'+(tr.log.held.length?' ('+tr.log.held.map(x=>x.id+' '+x.read+'F, using '+x.using).join('; ')+')':''));}
  /* if NOAA buoys or satellite are down, reuse the last good surf / water temp (up to 12 hours old) instead of scoring blind */
  var PREV={},PREV_ENV=null,LGALL={},NOW=Date.now(),FRESH=t=>t&&NOW-new Date(t).getTime()<12*36e5;try{var lg=JSON.parse(fs.readFileSync('data/last-good-readings.json','utf8'));PREV_ENV=lg.at;LGALL=lg.beaches||{};
    /* per beach and per reading: a value counts as last good for 12 h from when it was measured (older files have no per-beach times, so they use the file time) */
    for(var k in LGALL){var e=LGALL[k],v={};if(e.wv!=null&&FRESH(e.wvAt||lg.at)){v.wv=e.wv;v.wvAt=e.wvAt||lg.at;}if(e.wt!=null&&FRESH(e.wtAt||lg.at)){v.wt=e.wt;v.wtAt=e.wtAt||lg.at;}PREV[k]=v;}}catch(e){}
  var noWave=!B.some(p=>p.wv!=null&&!isNaN(p.wv)),noTemp=!B.some(p=>p.wt!=null&&!isNaN(p.wt))&&!S.length;
  if(noWave||noTemp)console.log('NOAA data missing (waves: '+(noWave?'no':'ok')+', water temp: '+(noTemp?'no':'ok')+'); reusing last good values for '+Object.keys(PREV).length+' beaches');
  var W=new Array(SPOTS.length),AMW=new Array(SPOTS.length),i=0,fails=0;
  /* the morning window comes from the same forecast call; kept apart so best-beaches.json is unchanged */
  async function worker(){while(i<SPOTS.length){var k=i++;try{W[k]=await wind(SPOTS[k]);if(W[k]&&'am' in W[k]){AMW[k]=W[k].am;delete W[k].am;}}catch(e){W[k]=null;fails++;}await sleep(250);}}
  await Promise.all([worker(),worker(),worker(),worker()]);
  /* measured wind: nearest station within OBS_KM that is out to sea from the beach or right at it */
  {var nObs=0;SPOTS.forEach((s,k)=>{var fc=CLB[k]&&CLB[k].faces,o=near(OBS||[],s[1],s[2],OBS_KM,p=>seaward(s[1],s[2],fc,p));if(!o)return;
    if(W[k]){W[k]=withObs(W[k],o);if(W[k].used)nObs++;}if(AMW[k])AMW[k]=withObs(AMW[k],o);});console.log('Measured wind stronger than the forecast at '+nObs+' beaches');}
  /* Dec 29 2026: a forecast lookup that fails for one run left the beach with no wind (31 beaches on one Dec 24 run). Stand-ins, in order: the wind this beach had for the same
     evening on a run in the last 12 hours, then the nearest beach within 40 km. w.src says which ('saved' or 'neighbor'), so a stand-in is never mistaken for its own forecast. */
  {var PB=null;try{PB=JSON.parse(fs.readFileSync('data/best-beaches.json','utf8'));}catch(e){}
    var own=W.map(w=>!!w),ns=0,nn=0;SPOTS.forEach((s,k)=>{if(own[k])return;var S0=eveStart(s[1],s[2],Date.now()),pv=PB&&PB.beaches&&PB.beaches.find(b=>b.id===IDS[k]),pw=pv&&pv.w,at=pw&&(pw.asOf||PB.updated);
      if(pw&&pw.src!=='neighbor'&&S0!=null&&Math.abs(Date.parse(pw.start)-S0)<=36e5&&Date.now()-Date.parse(at)<12*36e5){W[k]=Object.assign({},pw,{src:'saved',asOf:at});ns++;return;}
      var b=-1,bd=40;SPOTS.forEach((q,j)=>{if(!own[j])return;var d=km(s[1],s[2],q[1],q[2]);if(d<bd){bd=d;b=j;}});if(b>=0){W[k]=Object.assign({},W[b],{src:'neighbor',from:SPOTS[b][0]});nn++;}});
    if(ns+nn)console.log('Wind stand-ins: '+ns+' from the last run, '+nn+' from the nearest beach');}
  /* tides: one prediction call per station per night, shared by nearby beaches */
  var TD=new Array(SPOTS.length),j2=0,tN=0;
  async function tworker(){while(j2<SPOTS.length){var k=j2++,s=SPOTS[k];if(!W[k])continue;
    var had=TNEW;try{TD[k]=await tideFor(s,W[k].start);}catch(e){console.log('Tide error at '+s[0]+': '+e.message);}if(TNEW>had)await sleep(150);}}
  await Promise.all([tworker(),tworker(),tworker(),tworker()]);TD.forEach(t=>{if(t)tN++;});
  try{saveTides();}catch(e){console.log('Tide copy not saved: '+e.message);}
  console.log('Tides: '+tN+' beaches, '+Object.keys(TCACHE).length+' stations ('+TOLD+' from the saved copy); bait reports for '+Object.keys(BREP).length+' beaches');
  var nSkip=0,nSat=0,nTie=0;
  /* the ocean buoys our beaches read, and how far the satellite is off at each one */
  var USED=[];SPOTS.forEach((s,i)=>{var fc=CLB[i]&&CLB[i].faces,p=near(B,s[1],s[2],40,p=>p.wt!=null&&!isNaN(p.wt)&&!p.est&&seaward(s[1],s[2],fc,p));if(p&&USED.indexOf(p)<0)USED.push(p);});
  var OFFS=satAtBuoys(USED,S),KEEP={};
  var R=SPOTS.map((s,i)=>{var fc=CLB[i]&&CLB[i].faces,sw=p=>seaward(s[1],s[2],fc,p);
    var bw=near(B,s[1],s[2],80,p=>p.wv!=null&&!isNaN(p.wv)&&sw(p)),bt=near(B,s[1],s[2],40,p=>p.wt!=null&&!isNaN(p.wt)&&sw(p));
    if(!bt&&near(B,s[1],s[2],40,p=>p.wt!=null&&!isNaN(p.wt)))nSkip++;
    var sx=near(S,s[1],s[2],40,()=>true);if(bt&&sx&&Math.abs(buoyF(bt)-sx.f)>6){if(!(bt.id in KEEP)&&bt.est&&TRAINS[bt.id]&&TRAINS[bt.id].keep!=null)KEEP[bt.id]=TRAINS[bt.id].keep;/* a stand-in keeps the ruling its last real reading got */if(!(bt.id in KEEP)){var xo=near(S,bt.lat,bt.lon,25,()=>true)||sx;KEEP[bt.id]=keepBuoy(bt,xo.f-buoyF(bt),OFFS);}if(KEEP[bt.id])nTie++;else{bt=null;nSat++;}}
    var wm=near(M,s[1],s[2],70,()=>true),wsrc=bw?'buoy':null;if(!bw&&wm)wsrc='model';
    var wp=bw&&bw.wp>0?bw.wp:wm&&wm.wp>0?wm.wp:null,wd=bw&&bw.wd!=null&&!isNaN(bw.wd)?bw.wd:wm&&wm.wd!=null&&!isNaN(wm.wd)?wm.wd:null;var wt=bt?bt.wt*9/5+32:(sx?sx.f:null),wv=bw?bw.wv*3.28084:wm?wm.wv*3.28084:null;var pv=PREV[s[0]]||{},wvOld=false,wtOld=false;if(wv==null&&pv.wv!=null){wv=pv.wv;wvOld=true;}if(wt==null&&pv.wt!=null){wt=pv.wt;wtOld=true;}var sc=score(s,W[i],wv,wt,DEEP[i],MO,REG[i],TD[i],BREP[s[0]],wvOld?null:wp,wvOld?null:wd,fc),stt=st(s);shadow('evening',s,W[i],sc,ww=>score(s,ww,wv,wt,DEEP[i],MO,REG[i],TD[i],BREP[s[0]],wvOld?null:wp,wvOld?null:wd,fc));
    return {name:s[0],id:IDS[i],lat:s[1],lon:s[2],w:W[i],wv:wv==null?null:Math.round(wv*10)/10,wvb:sc.we==null?null:Math.round(sc.we*10)/10,wt:wt==null?null:Math.round(wt*10)/10,d10:DEEP[i].d10,dc:DEEP[i].c,wp:wp,wd:wd==null?undefined:Math.round(wd),wsrc:wsrc,tsrc:bt?'buoy '+(bt.id||''):sx?'satellite':wtOld?'last good reading':null,wvOld:wvOld||undefined,satOld:!bt&&sx&&sx.old||undefined,/* Dec 30 2026 (David): when a stand-in is showing, the app says so and from when */wtAt:wt==null?undefined:bt?(bt.est&&bt.estAge!=null?new Date(Date.now()-bt.estAge*36e5).toISOString():undefined):sx?(sx.old?sx.at:undefined):wtOld?pv.wtAt:undefined,wtHeld:bt&&bt.held||undefined,wtMoved:bt&&bt.estMoved||undefined,wvAt:wvOld?pv.wvAt:undefined,wtKind:wt==null?undefined:bt&&!bt.est?'measured':'estimated',wtFrom:wt==null?undefined:bt?(bt.est?'sensor '+bt.id+', last read '+Math.round(bt.estAge)+' h ago':'sensor '+bt.id):sx?'satellite':'last good reading',score:Math.min(100,sc.tot),raw:sc.tot,parts:sc.b,sharks:sc.list,maybe:sc.maybe,release:sc.rel,bait:sc.bait,tide:TD[i]||undefined,baitRep:BREP[s[0]]?BREP[s[0]].counts:undefined,baitTr:BREP[s[0]]&&BREP[s[0]].trusted||undefined,baitW:BREP[s[0]]&&BREP[s[0]].w||undefined,
      seasonal:SEAS[i]||undefined,flag:LBAN[i]?'shark fishing banned here ('+LBAN[i]+')':BAN[stt]?'drone drops banned in '+stt:PARK[s[0]]&&!PRIV[s[0]]?'no drones ('+PARK[s[0]]+')':'',note:PBAN[i]?'part of this shore is off limits: '+PBAN[i]+'. Fish the open beach.':!LBAN[i]&&!BAN[stt]&&PARK[s[0]]&&PRIV[s[0]]?'launch from private property only ('+PARK[s[0]]+')':''};});
  USED.forEach(p=>{if(TRAINS[p.id]&&S&&S.length)TRAINS[p.id].keep=p.id in KEEP?KEEP[p.id]:true;});
  console.log('Water temp: '+nSkip+' beaches skipped a station behind or beside the beach; '+nSat+' buoy readings dropped for disagreeing with the satellite by more than 6F; '+nTie+' kept because nearby buoys show the satellite is off');
  /* water clarity outlook: rolling murk per beach, kept between runs in data/clarity-state.json */
  var CST={};try{CST=JSON.parse(fs.readFileSync('data/clarity-state.json','utf8'));}catch(e){}
  var nowMs=Date.now(),cN=0;
  R.forEach((r,i)=>{try{var c=updateClarity(CST,r.name,CLB[i],{waveFt:r.wv,periodS:r.wp,waveDir:r.wvOld?null:r.wd,windMph:r.w?r.w.avg:null,windDir:r.w?(r.w.dirDeg!=null?r.w.dirDeg:r.w.dir):null,tideRising:r.tide&&r.tide.fall!=null?1-r.tide.fall:0},nowMs,r.wv!=null&&!r.wvOld&&!noWave);
    r.clarity=c?{rating:c.rating,vis:c.vis,why:c.why}:null;if(c)cN++;}catch(e){r.clarity=null;}});
  console.log('Clarity outlook: '+cN+' of '+R.length+' beaches');
  {var HAB=await redTide();R.forEach(r=>{var t=rtNear(HAB,r.lat,r.lon);if(t)r.redtide=t;});console.log('Red tide warnings: '+R.filter(r=>r.redtide).length+' beaches');}
  if(fails>60){console.error('Too many forecast failures ('+fails+'); keeping the previous file.');process.exit(1);}
  fs.mkdirSync('data',{recursive:true});
  fs.writeFileSync('data/points.json',JSON.stringify(PTS));
  try{trains.save(TRAINS);}catch(e){console.log('Sensor trains not saved: '+e.message);}
  if(!noWave)fs.writeFileSync('data/clarity-state.json',JSON.stringify(CST));
  /* keep each beach's newest real reading; a beach that came back empty (or only had a reused value) keeps its earlier reading and time */
  {var nowIso=new Date().toISOString(),LG={};R.forEach(r=>{var e=LGALL[r.name]||{},o={wv:e.wv,wvAt:e.wvAt||PREV_ENV,wt:e.wt,wtAt:e.wtAt||PREV_ENV};
    if(r.wv!=null&&!r.wvOld){o.wv=r.wv;o.wvAt=nowIso;}if(r.wt!=null&&r.tsrc!=='last good reading'&&!r.satOld&&!(r.wtKind==='estimated'&&/^sensor/.test(r.wtFrom||''))){o.wt=r.wt;o.wtAt=nowIso;}LG[r.name]=o;});
   fs.writeFileSync('data/last-good-readings.json',JSON.stringify({at:nowIso,beaches:LG}));}
  fs.writeFileSync('data/best-beaches.json',JSON.stringify({updated:new Date().toISOString(),envUpdated:(noWave||noTemp)?PREV_ENV:new Date().toISOString(),month:MO,windowStart:(R.find(r=>r.w)||{w:{}}).w.start||null,beaches:R}));
  /* daily history: one row per beach per day in data/history/YYYY-MM.csv, from the last run before 5 PM Eastern (the run nearest tonight's window). A later run that day replaces that day's rows. */
  try{saveHistory(R);}catch(e){console.log('History skipped: '+e.message);}
  /* Dec 14 2026 (David): only a shark fishing ban keeps a beach out of the Top 5. No-drone beaches stay in with a "kayak or cast" note. */
  /* the SharkLeash Drop Score shows out of 100 (Dec 15 2026, David: never show more than 100, it confuses people).
     score = min(100, total); raw = the full total, kept in best-beaches.json and the history CSV and used for ranking, so a front still breaks ties at the top */
  var top=R.filter(r=>!/shark fishing banned/i.test(r.flag||'')&&!r.redtide).sort((a,b)=>b.raw-a.raw).slice(0,5);
  /* "Did you know?" daily post (dyk.js): today's fact from sharkleash-data/did-you-know.json, drawn to data/post/dyk; the Top 5 images below show the same fact */
  try{var dk=await require('./dyk.js')('data/post/dyk');console.log('Did you know drawn: '+dk.day+' '+dk.state);}catch(e){console.log('Did you know skipped: '+e.message);}
  try{require('./images.js')(top,'data/post');console.log('Post images drawn');}catch(e){console.log('Post images skipped: '+e.message);}
  /* Shark Water map: today's satellite water-temp tiles in one file (sst.js), so visitors' phones don't fetch NOAA 23 times */
  try{console.log('Satellite map tiles: '+await require('./sst.js')('data/sst-tiles.json'));}catch(e){console.log('Satellite map tiles skipped: '+e.message);}
  console.log('Top 5:');top.forEach((r,i)=>console.log((i+1)+'. '+r.name+' '+r.score));console.log('Forecast failures: '+fails);
  /* morning runs only: score this morning's 5-11 AM window. Wrapped so a problem here never touches the evening results above. */
  if(AM_RUN){try{await mornings(R,AMW,MO,BREP);}catch(e){console.log('Morning scores skipped: '+e.message);}}
  if(!SHADOW_DONE)writeShadow({evening:R});
})();

/* Morning Drop Score: same formula as the evening, fed the 5-11 AM wind, front and high tide; surf, water temp, sharks, bait and deep water are shared.
   A first guess until morning trip reports show what matters. Writes data/best-mornings.json and the morning post images (data/post/am). */
async function mornings(R,AMW,MO,BREP){
  var TA=new Array(SPOTS.length),j=0;
  async function tw(){while(j<SPOTS.length){var k=j++,s=SPOTS[k];if(!AMW[k])continue;
    var had=TNEW;try{TA[k]=await tideFor(s,AMW[k].start,AMW[k].hrs);}catch(e){}if(TNEW>had)await sleep(150);}}
  await Promise.all([tw(),tw(),tw(),tw()]);
  var A=R.map((r,i)=>{var w=AMW[i];if(!w)return null;var s=SPOTS[i],sc=score(s,w,r.wv,r.wt,DEEP[i],MO,REG[i],TA[i],BREP[s[0]],r.wvOld?null:r.wp,r.wvOld?null:r.wd,CLB[i]&&CLB[i].faces);shadow('morning',s,w,sc,ww=>score(s,ww,r.wv,r.wt,DEEP[i],MO,REG[i],TA[i],BREP[s[0]],r.wvOld?null:r.wp,r.wvOld?null:r.wd,CLB[i]&&CLB[i].faces));
    return {name:r.name,id:r.id,lat:r.lat,lon:r.lon,w:w,wv:r.wv,wt:r.wt,d10:r.d10,dc:r.dc,score:Math.min(100,sc.tot),raw:sc.tot,parts:sc.b,sharks:sc.list,maybe:sc.maybe,release:sc.rel,bait:sc.bait,
      tide:TA[i]||undefined,clarity:r.clarity,redtide:r.redtide,flag:r.flag,note:r.note};}).filter(Boolean);
  if(A.length<R.length/2){console.log('Morning scores skipped: only '+A.length+' beaches had a morning forecast');writeShadow({evening:R});return;}
  var first=A.find(a=>a.w&&a.w.start);
  fs.writeFileSync('data/best-mornings.json',JSON.stringify({updated:new Date().toISOString(),window:'5-11 AM',month:MO,windowStart:first?first.w.start:null,beaches:A}));
  var top=A.filter(r=>!/shark fishing banned/i.test(r.flag||'')&&!r.redtide).sort((a,b)=>b.raw-a.raw).slice(0,5);
  try{require('./images.js')(top,'data/post/am',{am:true});console.log('Morning post images drawn');}catch(e){console.log('Morning post images skipped: '+e.message);}
  console.log('Morning Top 5 (5-11 AM):');top.forEach((r,i)=>console.log((i+1)+'. '+r.name+' '+r.score));
  writeShadow({morning:A,evening:R});}

/* daily history: one row per beach per day in data/history/YYYY-MM.csv.
   Noon-5 PM Eastern: each run saves (a later run that day replaces that day's rows; the last one is nearest tonight's window).
   After 5 PM: only if that day has no rows yet (every afternoon run failed), so a day is never missing. Those rows say saved=late.
   Also keeps data/past/<beach>.json (the site's Past Years panel) growing night by night, filling any gap from this history. */
function etNow(){var p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()),g=k=>(p.find(x=>x.type===k)||{}).value;
  return {day:g('year')+'-'+g('month')+'-'+g('day'),hr:+g('hour')};}
function csvSplit(l){var out=[],cur='',q=false;for(var i=0;i<l.length;i++){var c=l[i];
    if(q){if(c==='"'&&l[i+1]==='"'){cur+='"';i++;}else if(c==='"')q=false;else cur+=c;}
    else if(c==='"')q=true;else if(c===','){out.push(cur);cur='';}else cur+=c;}
  out.push(cur);return out;}
function saveHistory(R){
  var E=etNow(),day=E.day,hr=E.hr;
  if(hr<12){console.log('History: not saved this run (saves start at noon Eastern)');return;}
  var q=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;},rd=(v,n)=>v==null||isNaN(v)?'':(+v).toFixed(n);
  var H=['date','beach','score','raw','wind_mph','wind_dir','front','waves_ft','water_f','clarity','tide_high','pts_wind','pts_waves','pts_temp','pts_sharks','pts_bait','pts_deep','pts_front','pts_tide','sharks_running','bait_running','flagged','run_utc',
    'bait_src','bait_yes','bait_no','saved','beach_id','wind_gust','wind_used','pts_onshore','pts_tidewind','tide_fall',
    'moon_illum','moon_phase','moon_dist_km','kp_24h',
    /* Dec 29 2026: where each reading came from, so a stand-in or a blank is never read as a real measurement later */
    'wind_src','waves_src','water_src','tide_src',
    /* Dec 29 2026 (David: "a data tag on that data each time"): NOAA's El Nino / La Nina index for that month. Blank here; enso.js fills it in once NOAA posts the month */
    'enso_index','enso_type'];
  fs.mkdirSync('data/history',{recursive:true});
  var f='data/history/'+day.slice(0,7)+'.csv',L=fs.existsSync(f)?fs.readFileSync(f,'utf8').split('\n'):[],oldN=L.length?csvSplit(L[0]).length:H.length;
  var have=L.slice(1).some(l=>l.slice(0,10)===day),late=hr>=17;
  /* after 5 PM a beach added that evening (add_beach.py) has no row yet: save just the missing beaches, so its first live night is kept */
  var R0=R,keepDay=false;
  if(late&&have){var got=new Set(L.slice(1).filter(l=>l.slice(0,10)===day).map(l=>csvSplit(l)[1]));R=R.filter(r=>!got.has(r.name));
    if(!R.length){console.log('History: '+day+' already saved this afternoon; nothing to add');try{pastAppend(day,R0);}catch(e){console.log('Past files skipped: '+e.message);}return;}
    keepDay=true;console.log('History: adding '+R.length+' new beach(es) for '+day+': '+R.map(r=>r.name).join(', '));}
  /* bait source, same rule as the score: two matching angler reports (or a trusted tester) override the calendar */
  var bsrc=r=>{var c=r.baitW||r.baitRep||{},y=c.yes||0,n=c.no||0;return (y>=1.5&&y>n)||r.baitTr==='yes'?'reports_yes':(n>=1.5&&n>y)||r.baitTr==='no'?'reports_no':'calendar';};
  var now=new Date().toISOString(),rows=R.map(r=>{var b=r.parts||{},c=r.baitRep||{};return [day,r.name,r.score,r.raw,r.w?r.w.avg:'',r.w?r.w.dir:'',r.w&&r.w.front?1:0,rd(r.wv,1),rd(r.wt,0),r.clarity?r.clarity.rating:'',r.tide&&r.tide.high?r.tide.high:'',
    b.wind,b.waves,b.temp,b.sharks,b.bait,b.deep,b.front,b.tide,(r.sharks||[]).join('; '),(r.bait||[]).map(x=>Array.isArray(x)?x[0]:x).join('; '),r.flag?1:0,now,
    bsrc(r),c.yes||0,c.no||0,late?'late':'window',r.id||'',r.w&&r.w.gust!=null?r.w.gust:'',r.w&&r.w.used?r.w.used:'forecast',b.onshore||0,b.tidewind||0,r.tide&&r.tide.fall!=null?r.tide.fall:'',
    ...(mn=>[mn.illum,mn.phase,mn.distKm])(moonAt((r.w&&Date.parse(r.w.start)||Date.now())+3*36e5)),KP24==null?'':KP24,
    !r.w?'none':r.w.src||'forecast',r.wv==null?'none':r.wvOld?'saved':r.wsrc||'',r.wt==null?'none':r.wtKind+(r.wtFrom?': '+r.wtFrom:''),!r.tide||r.tide.fall==null?'none':r.tide.near?'neighbor':'station','',''].map(q).join(',');});
  /* rows saved before these columns existed get blank cells for them, so every row lines up with the header */
  var pad=H.length>oldN?','.repeat(H.length-oldN):'';
  var keep=L.slice(1).filter(l=>l&&(keepDay||l.slice(0,10)!==day)).map(l=>l+pad);
  fs.writeFileSync(f,[H.join(',')].concat(keep,rows).join('\n')+'\n');
  console.log('History: saved '+rows.length+' beaches for '+day+' to '+f+(late?' (late: no afternoon run saved today)':''));
  try{pastAppend(day,R0);}catch(e){console.log('Past files skipped: '+e.message);}
}
/* data/past/<beach>.json: [score, wind_mph, wind_dir, waves_ft, water_f, high_tide_in_window] per night.
   Adds every saved night after the file's last day (today included), read from the history CSVs, so a missed run never leaves a hole. */
function pastAppend(day,R){
  if(!fs.existsSync('data/past'))return;
  var slug=n=>String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),next=d=>new Date(Date.parse(d+'T12:00:00Z')+864e5).toISOString().slice(0,10);
  var num=v=>v===''||v==null||isNaN(+v)?null:+v,M={};
  var month=ym=>{if(M[ym])return M[ym];var f='data/history/'+ym+'.csv',o={};if(fs.existsSync(f)){var L=fs.readFileSync(f,'utf8').split('\n'),H=csvSplit(L[0]),I=n=>H.indexOf(n);
      L.slice(1).forEach(l=>{if(!l)return;var r=csvSplit(l);(o[r[I('date')]]=o[r[I('date')]]||{})[r[I('beach')]]=r;});o._I=I;}return M[ym]=o;};
  var files=0,nights=0;
  R.forEach(r=>{var pf='data/past/'+(r.id||slug(r.name))+'.json';if(!fs.existsSync(pf))return;
    var p=JSON.parse(fs.readFileSync(pf,'utf8')),add=0;
    for(var d=next(p.to);d<=day;d=next(d)){var m=month(d.slice(0,7)),row=m[d]&&m[d][r.name];if(!row)continue;var I=m._I;
      p.days[d]=[num(row[I('score')]),num(row[I('wind_mph')]),row[I('wind_dir')]||null,num(row[I('waves_ft')]),num(row[I('water_f')]),row[I('tide_high')]?1:0];
      /* history rows saved before the Dec 4 formula switch hold old-formula scores: convert them like the migration did */
      var ix=IDS.indexOf(p.id||r.id);if(ix<0)ix=IDS.indexOf(r.id);
      if(p.formula&&d<FORMULA_FROM&&ix>=0)pastConv(p.days[d],d,SPOTS[ix],REG[ix]);
      /* rows saved before the Dec 7 switch (the day it ran included) are on the Dec 4 formula */
      if(p.f1207&&d<=p.f1207&&ix>=0)conv1207(p.days[d],d,ix);
      /* rows saved before the fade went in are on the hard-edge formula. Put the fade live in the morning: that day's row is saved after noon */
      if(p.fade&&d<p.fade&&ix>=0)convFade(p.days[d],d,ix);
      if(!p.liveFrom)p.liveFrom=d;p.to=d;add++;}
    /* today's row can change until 5 PM (a later afternoon run replaces it): keep the file in step */
    var m=month(day.slice(0,7)),row=m[day]&&m[day][r.name];
    if(!add&&row&&p.days[day]&&!(p.formula&&day<FORMULA_FROM)&&!(p.f1207&&day<=p.f1207)){var I=m._I,v=[num(row[I('score')]),num(row[I('wind_mph')]),row[I('wind_dir')]||null,num(row[I('waves_ft')]),num(row[I('water_f')]),row[I('tide_high')]?1:0];
      if(JSON.stringify(v)!==JSON.stringify(p.days[day])){p.days[day]=v;add=1;}}
    if(add){fs.writeFileSync(pf,JSON.stringify(p));files++;nights+=add;}});
  console.log('Past files: '+files+' beaches updated, '+nights+' nights added or refreshed');
}
/* for the history backfill: same scorer, same tables */
module.exports={score,applyShared,sunsetMs,seaward,near,km,st,waveEff,EVE_PRE,EVE_HRS,convFade,setNoFade:x=>{NOFADE=x;},G:()=>({SPOTS,IDS,DEEP,REG,CLB,LBAN,PARK,PRIV,BAN})};
