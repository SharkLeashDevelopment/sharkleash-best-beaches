/* SharkLeash "does the app sell rigs?" tracking, version 1.3 (Dec 21, 2026). Loaded site-wide.
   1.3: tells the store app from a web browser. Inside the iPhone / Android app (Capacitor), GA events get
        surface=ios_app | android_app (web browsers: surface=web), and Shopify links get
        utm_source=sharkleash-ios-app | sharkleash-android-app instead of sharkleashfishing.com, so Shopify's
        reports split orders into iPhone app, Android app and website. (Store links open in the phone's browser,
        so the tag on the link is what carries it.) Amazon can't split this without an ad group per app.
   1.1: Amazon links to a product that has an Amazon Attribution tag (AMZ_TAGS below) are swapped for the tagged link,
        so Amazon's Attribution console can show clicks, add-to-carts and sales that came from this site.
        Campaign "SharkLeash website", ad group "Conditions app". Add a product by pasting its tag link below.
   1.2: bite section tag added (its own ad group).
   1. On any page, a tap on a buy link that goes to the home page's buy section (/#buy-anchor) sends the GA event
      buy_tap {spot, page} and remembers the spot for this visit (sessionStorage sl_buyfrom, 2 hours).
      spot = where on the page it was tapped: menu, top_bar, beach_card, laws_panel, trip_box, drop_assist, ...
   2. A tap on a link to the Shopify shop or Amazon sends shop_click {dest: shop|amazon, product, spot, via, page},
      where via = the spot on the conditions app that sent them to the buy section this visit ('' if none).
   3. Shop links get UTM tags (only ones that aren't already there), so Shopify's own reports can show which orders
      came from the app and from where:
        utm_source=sharkleashfishing.com, utm_medium=app (sent from the conditions app this visit) or site,
        utm_campaign=<app spot, or the home section>, utm_content=<home section the link sits in>.
      Amazon links are left alone (Amazon ignores UTM tags; it only counts clicks here).
   Nothing personal is sent. Owner devices (sl_me) already have GA turned off. */
(function(){
  if(window.__slShopTrack)return;window.__slShopTrack=1;
  var KEY='sl_buyfrom',TTL=2*3600e3;
  var IDS={slrf:'top_bar',slmc:'beach_card',slm:'laws_panel',slhold:'trip_box',sldrop:'drop_assist',slbt:'beach_summary',
    'slm-panel':'laws_panel',sllay_top5:'top5','sllay-top5':'top5',rig:'rig_section',fight:'videos',reviews:'reviews',
    'coastal-drop':'coastal_drop','shop-shirt':'shirt','buy-anchor':'buy_box','rig-specs':'specs','why-designed':'why',overkill:'overkill'};
  var AMZ_TAGS={
    B0H2MZMVS7:'https://www.amazon.com/dp/B0H2MZMVS7?maas=maas_adg_547F23C33623F6653EE7D5A5BED7EA54_afap_abs&ref_=aa_maas&tag=maas', /* Gen 2 rig (ad group "Conditions app") */
    B0H2SJ944Q:'https://www.amazon.com/dp/B0H2SJ944Q?maas=maas_adg_2F37C5395E8067E4F38EAAF6C29C9150_afap_abs&ref_=aa_maas&tag=maas'  /* bite section (ad group "Conditions app bite section") */
  };
  function amzTag(){[].forEach.call(document.querySelectorAll('a[href*="amazon."]'),function(a){
    if(/[?&]maas=/.test(a.href))return;var m=a.href.match(/\/dp\/([A-Z0-9]{10})/);if(m&&AMZ_TAGS[m[1]])a.href=AMZ_TAGS[m[1]];});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',amzTag);else amzTag();
  setTimeout(amzTag,2500);
  /* 1.3: where this page is running: the iPhone app, the Android app, or a web browser */
  function surface(){try{var C=window.Capacitor;if(C&&C.isNativePlatform&&C.isNativePlatform()){var pf=C.getPlatform&&C.getPlatform();return pf==='ios'?'ios_app':pf==='android'?'android_app':'native_app';}}catch(e){}return 'web';}
  function ev(n,p){try{p=p||{};p.surface=surface();if(window.gtag)gtag('event',n,p);}catch(e){}}
  function page(){var p=location.pathname.replace(/\/+$/,'');return p===''?'home':p.slice(1).slice(0,40);}
  function spot(a){
    if(a.closest('nav,.w-nav,.sl-nav-buy,[role=navigation]'))return 'menu';
    if(a.closest('footer,.footer'))return 'footer';
    if(a.closest('.sl-buy-card'))return 'buy_box';
    for(var p=a;p&&p!==document.body;p=p.parentElement){if(p.id&&IDS[p.id])return IDS[p.id];}
    for(p=a;p&&p!==document.body;p=p.parentElement){if(p.id)return p.id.slice(0,30);}
    return 'page';}
  function getFrom(){try{var o=JSON.parse(sessionStorage.getItem(KEY)||'null');if(o&&Date.now()-o.t<TTL)return o;}catch(e){}return null;}
  function setFrom(s){try{sessionStorage.setItem(KEY,JSON.stringify({s:s,p:page(),t:Date.now()}));}catch(e){}}
  function tag(a,sp){
    try{var u=new URL(a.href),from=getFrom(),q=u.searchParams;
      if(q.has('utm_source'))return;
      var sf=surface();q.set('utm_source',sf==='ios_app'?'sharkleash-ios-app':sf==='android_app'?'sharkleash-android-app':sf==='native_app'?'sharkleash-app':'sharkleashfishing.com');
      q.set('utm_medium',from?'app':'site');
      q.set('utm_campaign',from?from.s:sp);
      q.set('utm_content',sp);
      a.href=u.toString();}catch(e){}}
  function onTap(e){
    var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a)return;
    var h=a.getAttribute('href')||'',sp=spot(a);
    /* to the home page's buy section */
    if(/#buy-anchor\b/.test(h)){setFrom(sp);ev('buy_tap',{spot:sp,page:page()});return;}
    var host='';try{host=new URL(a.href).hostname;}catch(x){return;}
    var dest=/(^|\.)shop\.sharkleashfishing\.com$/.test(host)?'shop':/(^|\.)(amazon\.[a-z.]+|amzn\.to)$/.test(host)?'amazon':'';
    if(!dest)return;
    var from=getFrom(),prod='';try{prod=new URL(a.href).pathname.split('/').filter(Boolean).pop()||'';}catch(x){}
    ev('shop_click',{dest:dest,product:prod.slice(0,60),spot:sp,via:from?from.s:'',page:page()});
    if(dest==='shop')tag(a,sp);}
  /* capture phase: runs before the page navigates, and the UTM tags go on before the browser reads the link.
     GA4 sends events with sendBeacon, so they survive leaving the page. (Not pointerdown: on phones that fires on scrolls too.) */
  document.addEventListener('click',onTap,true);
  /* middle-click / long-press "open in new tab" still gets the UTM tags */
  document.addEventListener('contextmenu',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a&&/shop\.sharkleashfishing\.com/.test(a.href))tag(a,spot(a));},true);
})();
