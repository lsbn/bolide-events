{
'use strict';
/* ===================================================================== constants */
const BUILTIN=__DATA__;
const BUILT_PULLED='28 Nov 2026';
const STORE_KEY='bolide-data-v1';
const API='https://ssd-api.jpl.nasa.gov/fireball.api?req-loc=true&vel-comp=true';

const W=1000;                         /* map viewBox width; height follows the projection */
const SLIDER_MAX=1000, MIN_GAP=8;     /* slider resolution and minimum gap between its two handles */
const ENERGY={min:0.04,maxAtLeast:500,headroom:1.15,bins:44};          /* kilotons */
const YEARS={startAtMost:1988,endAtLeast:2027,tickEvery:5,labelEvery:10};
const DISC={logBase:1.6,logPerDecade:2.6,linPerSqrtKt:2.62,linMin:1,tgDot:2.2};
const ZOOM={flatMax:24,globeMax:12,button:1.6,dblclick:2,wheel:0.0022,wheelPinch:0.01};
const CLICK_SLOP=4;                   /* px a press may move and still count as a click */
const SPIN_DEG_PER_MS=0.008, MOVE_MS=160, ANNOUNCE_MS=700;
const GLOBE_DETAIL=[{belowZoom:2.5,tol:1.5},{belowZoom:6,tol:0.5}];     /* simplification while the globe moves */
const PLAY={yearsPerSec:0.5,trail:1,keepDim:0.45,slowTo:0.25,slowMs:2500};
const FX={ringBase:12,ringPerDecade:7,ringStaggerMs:300,ringMs:1500,popMs:420,labelMs:3800,rings:kt=>kt>=100?3:kt>=10?2:1};
const TUNGUSKA={ds:'1908-06-30 00:14:00',lat:60.903,lon:101.910,kt:12000};
const HINT={map:'Scroll or pinch to zoom; drag to pan',globe:'Scroll or pinch to zoom; drag to turn the globe; spinning pauses while your pointer is over it'};

/* events with their own Wikipedia article (English unless a language code is given), keyed by UTC date and minute */
const NOTABLE={
'1994-06-15 00:02':{wiki:'St-Robert_meteorite',label:'St-Robert meteorite, 1994'},
'2000-01-18 16:43':{wiki:'Tagish_Lake_(meteorite)',label:'Tagish Lake meteorite, 2000'},
'2000-05-06 11:51':{wiki:'Morávka_meteorite',label:'Morávka meteorite, 2000'},
'2002-06-06 04:28':{wiki:'Eastern_Mediterranean_event',label:'Eastern Mediterranean event, 2002'},
'2002-09-24 16:48':{wiki:'Bodaybo#Vitim_event',label:'Vitim event, 2002'},
'2003-03-27 05:50':{wiki:'Park_Forest_(meteorite)',label:'Park Forest meteorite, 2003'},
'2006-06-07 00:06':{wiki:['no','Meteorittnedslag_i_Troms_7._juni_2006'],label:'Troms bolide, 2006'},
'2008-10-07 02:45':{wiki:'2008_TC3',label:'2008 TC3'},
'2008-11-21 00:26':{wiki:'Buzzard_Coulee_meteorite',label:'Buzzard Coulee meteorite, 2008'},
'2009-10-08 02:57':{wiki:'2009_Sulawesi_superbolide',label:'Sulawesi superbolide, 2009'},
'2013-02-15 03:20':{wiki:'Chelyabinsk_meteor',label:'Chelyabinsk meteor, 2013'},
'2015-09-07 01:41':{wiki:'2015_Thailand_bolide',label:'Thailand bolide, 2015'},
'2018-06-02 16:44':{wiki:'2018_LA',label:'2018 LA'},
'2018-12-18 23:48':{wiki:'Kamchatka_meteor',label:'Kamchatka (Bering Sea) meteor, 2018'},
'2019-02-01 18:17':{wiki:'Viñales_meteorite',label:'Viñales meteorite, 2019'},
'2019-06-22 21:25':{wiki:'2019_MO',label:'2019 MO'},
'2019-09-12 12:49':{wiki:['de','Flensburg_(Meteorit)'],label:'Flensburg meteorite, 2019'},
'2020-02-28 09:30':{wiki:['hr','Superbolid_nad_Hrvatskom_2020.'],label:'Croatia–Slovenia superbolide, 2020'},
'2020-12-22 23:23':{wiki:'2020_China_bolide',label:'China bolide, 2020'},
'2022-03-11 21:22':{wiki:'2022_EB5',label:'2022 EB5'},
'2024-09-04 16:39':{wiki:'2024_RW1',label:'2024 RW1'},
'2024-10-22 10:54':{wiki:'2024_UQ',label:'2024 UQ'}};
const notableOf=ds=>NOTABLE[ds.slice(0,16)];

/* ===================================================================== small helpers */
const $=id=>document.getElementById(id);
const rad=Math.PI/180, n1=n=>n.toFixed(1);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* memoising DOM setters: skip writes when the value hasn't changed */
const setT=(el,v)=>{if(el._t!==v){el._t=v;el.textContent=v}};
const setH=(el,v)=>{if(el._h!==v){el._h=v;el.innerHTML=v}};
const setA=(el,k,v)=>{const m=el._a||(el._a={});if(m[k]!==v){m[k]=v;el.setAttribute(k,v)}};
const setS=(el,k,v)=>{const m=el._s||(el._s={});if(m[k]!==v){m[k]=v;el.style[k]=v}};
const setDisabled=(el,v)=>{if(el.disabled!==v)el.disabled=v};
const setVar=(el,k,v)=>{const m=el._v||(el._v={});if(m[k]!==v){m[k]=v;el.style.setProperty(k,v)}};

const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtKt=k=>k>=10?Math.round(k).toLocaleString('en'):k>=1?k.toFixed(1).replace(/\.0$/,''):k>=0.1?k.toFixed(2).replace(/0$/,''):k.toFixed(3).replace(/0$/,'');
const fmtDate=ds=>{const [d,t]=ds.split(' ');const [y,m,dd]=d.split('-');return `${+dd} ${months[m-1]} ${y}, ${t.slice(0,5)} UTC`};
const fmtDay=ds=>{const [y,m,dd]=ds.slice(0,10).split('-');return `${+dd} ${months[m-1]} ${y}`};
const fmtYM=y=>{const yy=Math.floor(y),m=Math.min(11,Math.floor((y-yy)*12));return `${months[m]} ${yy}`};
const fmtLL=(la,lo)=>`${Math.abs(la).toFixed(1)}°${la>=0?'N':'S'}, ${Math.abs(lo).toFixed(1)}°${lo>=0?'E':'W'}`;
const today=()=>{const d=new Date();return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`};
const wLink=w=>{const [l,p]=Array.isArray(w)?w:['en',w];return `<a href="https://${l}.wikipedia.org/wiki/${p.split('#').map(encodeURIComponent).join('#')}" target="_blank" rel="noopener"${l==='en'?'':` hreflang="${l}"`}>Wikipedia${l==='en'?'':` [${l}]`}: ${(p.split('#')[1]||p).replace(/_/g,' ')} ↗</a>`};

/* one parse per timestamp, shared by the solar position and the decimal year */
const parseUTC=ds=>Date.parse(ds.replace(' ','T')+'Z');
function decYear(t){const y=new Date(t).getUTCFullYear(),a=Date.UTC(y,0,1),b=Date.UTC(y+1,0,1);return y+(t-a)/(b-a)}
function sunUp(t,lat,lon){
  const d=t/864e5+2440587.5-2451545;
  const g=(357.529+0.98560028*d)*rad,q=280.459+0.98564736*d;
  const L=(q+1.915*Math.sin(g)+0.02*Math.sin(2*g))*rad,e=(23.439-3.6e-7*d)*rad;
  const dec=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L))/rad;
  const gmst=((18.697374558+24.06570982441908*d)%24+24)%24;
  const H=(gmst*15+lon-ra)*rad;
  return Math.sin(lat*rad)*Math.sin(dec)+Math.cos(lat*rad)*Math.cos(dec)*Math.cos(H)>-0.01454; /* Sun above -0.833°: standard sunrise */
}
const unitVec=(lon,lat)=>{const l=lon*rad,p=lat*rad,c=Math.cos(p);return[c*Math.cos(l),c*Math.sin(l),Math.sin(p)]};

/* ===================================================================== flat map geometry */
/* Natural Earth I projection (planar, after d3-geo) */
function ne(lon,lat){
  const l=lon*rad,p=lat*rad,p2=p*p,p4=p2*p2;
  return [l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))),
          p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))];
}
const XM=ne(180,0)[0],YM=ne(0,90)[1],SC=W/(2*XM),H=Math.ceil(2*YM*SC)+2;
const planar=(lon,lat)=>{const [x,y]=ne(lon,lat);return [(x+XM)*SC,(YM-y)*SC+1]};
const ringPath=pts=>'M'+pts.map(p=>{const q=planar(p[0],p[1]);return n1(q[0])+','+n1(q[1])}).join('L')+'Z';
const linePath=pts=>'M'+pts.map(p=>n1(p[0])+','+n1(p[1])).join('L');
const SPHERE_FLAT=(()=>{const a=[];for(let t=-90;t<=90;t+=2)a.push([180,t]);for(let t=90;t>=-90;t-=2)a.push([-180,t]);return ringPath(a)})();
const GRAT_FLAT=(()=>{let s='';
  for(let lo=-180;lo<=180;lo+=30){const a=[];for(let t=-90;t<=90;t+=3)a.push(planar(lo,t));s+=linePath(a)}
  for(let la=-60;la<=60;la+=30){const a=[];for(let t=-180;t<=180;t+=3)a.push(planar(t,la));s+=linePath(a)}
  return s})();

/* country outlines come from the ECharts world map script (loaded in <head> through a registerMap shim) */
function decodeRing(s,off,sc){const out=[];let px=off[0],py=off[1];
  for(let i=0;i<s.length;i+=2){let x=s.charCodeAt(i)-64,y=s.charCodeAt(i+1)-64;
    x=(x>>1)^(-(x&1));y=(y>>1)^(-(y&1));x+=px;y+=py;px=x;py=y;out.push([x/sc,y/sc])}
  return out}
const landRings=[];
try{
  const g=window.__world,sc=g.UTF8Scale||1024;
  for(const ft of g.features){const gm=ft.geometry;if(!gm)continue;
    const enc=g.UTF8Encoding||gm.encodeOffsets;
    const polys=gm.type==='Polygon'?[gm.coordinates]:gm.coordinates;
    const offs=gm.type==='Polygon'?[gm.encodeOffsets]:gm.encodeOffsets;
    polys.forEach((poly,i)=>poly.forEach((r,j)=>landRings.push(enc&&typeof r==='string'?decodeRing(r,offs[i][j],sc):r)))}
}catch(err){$('note').style.display='block'}
const LAND_FLAT=landRings.map(ringPath).join('');
/* Antarctica: the ECharts outline omits it, so a simplified coastline (ice-shelf fronts) is drawn until the detailed one loads */
const ANT_SKETCH=__ANT__;
const ant={rings:[ANT_SKETCH],flat:ringPath(ANT_SKETCH),capFlat:''};

/* ===================================================================== globe geometry (d3-geo) */
const hasD3=!!(window.d3&&d3.geoOrthographic&&d3.geoPath);
const RG=H/2-3;                       /* globe radius at zoom 1, in viewBox units */
const proj=hasD3?d3.geoOrthographic().scale(RG).translate([W/2,H/2]).clipAngle(90).precision(0.6):null;
const gpath=hasD3?d3.geoPath(proj):null;
const SPHERE={type:'Sphere'},GRAT=hasD3?d3.geoGraticule10():null;
const closeRing=r=>{const a=r[0],b=r[r.length-1];return a[0]===b[0]&&a[1]===b[1]?r:r.concat([a])};
/* d3 treats ring winding as meaningful on the sphere: flip any ring that would enclose more than half the globe */
const fixRing=r=>{r=closeRing(r);return d3.geoArea({type:'Polygon',coordinates:[r]})>2*Math.PI?r.slice().reverse():r};
const toGeo=rings=>({type:'MultiPolygon',coordinates:rings.filter(r=>r.length>3).map(r=>[fixRing(r)])});
/* drop points closer than tol degrees (used only while the globe moves) */
const simplify=(rings,tol)=>rings.map(r=>{const o=[r[0]];for(let i=1;i<r.length-1;i++){const q=o[o.length-1];if(Math.abs(r[i][0]-q[0])+Math.abs(r[i][1]-q[1])>=tol)o.push(r[i])}o.push(r[r.length-1]);return o}).filter(r=>r.length>3);
const globeGeo={full:null,levels:GLOBE_DETAIL.map(()=>null),ant:null};
function landGeoFor(moving,zoom){
  if(moving)for(let i=0;i<GLOBE_DETAIL.length;i++)if(zoom<GLOBE_DETAIL[i].belowZoom)
    return globeGeo.levels[i]||(globeGeo.levels[i]=toGeo(simplify(landRings,GLOBE_DETAIL[i].tol)));
  return globeGeo.full||(globeGeo.full=toGeo(landRings));
}

/* ===================================================================== state */
const S={
  view:'map',rot:[-40,-20,0],flat:{k:1,tx:0,ty:0},globeZoom:1,
  discScale:'log',tunguska:false,wikiOnly:false,spin:!reduceMotion,hovering:false,
  pinned:false,cur:null,drag:null,
  pb:{on:false,playing:false,A:0,B:0,p:0,lo:0,ci:0,speed:1,mode:'keep',slowAt:-1e9,saved:null},
  tab:'map',reliableOnly:true,
  data:null,meta:null,shown:[],shownDesc:''
};
/* the current dataset and everything derived from it (rebuilt by setData) */
let M={ev:[],dotByI:[],byYr:[],onPrev:null,opPrev:null,first:null,last:null,big:null,orbIdx:[],orbOn:null,orbOp:null,orbPaths:[],impDots:[],skyDots:[]};
const discR=kt=>S.discScale==='log'?DISC.logBase+DISC.logPerDecade*Math.log10(Math.max(kt,ENERGY.min)/ENERGY.min):Math.max(DISC.linMin,DISC.linPerSqrtKt*Math.sqrt(kt));
const TG=Object.assign({},TUNGUSKA,{t:parseUTC(TUNGUSKA.ds)});
[TG.px,TG.py]=planar(TG.lon,TG.lat);TG.day=sunUp(TG.t,TG.lat,TG.lon);TG.u=unitVec(TG.lon,TG.lat);TG.vis=true;TG.gx=TG.px;TG.gy=TG.py;

/* ===================================================================== control helpers */
/* a group of buttons where exactly one is pressed; state lives in JS and is reflected into aria-pressed */
function seg(el,attr,onChange){
  const btns=[...el.querySelectorAll('button')];
  const api={value:(btns.find(b=>b.getAttribute('aria-pressed')==='true')||btns[0]).dataset[attr],
    set(v){api.value=v;btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===v)))}};
  btns.forEach(b=>b.addEventListener('click',()=>{if(b.disabled)return;api.set(b.dataset[attr]);onChange(api.value)}));
  return api;
}
/* an on/off switch button */
function toggle(el,initial,onChange){
  const api={on:initial,set(v){api.on=v;el.setAttribute('aria-pressed',String(v))}};
  api.set(initial);el.addEventListener('click',()=>{api.set(!api.on);onChange(api.on)});
  return api;
}
/* a dual-handle slider with a histogram, ticks and preset buttons; its domain is set per dataset */
function makeRange(id,onInput){
  const R={lo:$(id+'Lo'),hi:$(id+'Hi'),fill:$(id+'Fill'),hist:$(id+'Hist'),ticks:$(id+'Ticks'),pre:$(id+'Pre'),read:$(id+'Read'),
    dom:null,bars:[],max:1,override:null,exact:null,
    get a(){return +R.lo.value},get b(){return +R.hi.value},
    get openLo(){return R.a<=0},get openHi(){return R.b>=SLIDER_MAX},
    set(a,b){R.lo.value=a;R.hi.value=b},
    /* bounds in domain units; an open end means "no limit" */
    bounds(){if(R.override)return R.override;const d=R.dom,x=R.exactNow();
      return[R.openLo?d.openMin:x?x.lo:d.fromVal(R.a),R.openHi?Infinity:x?x.hi:d.fromVal(R.b)]},
    /* a preset keeps its exact values (slider steps would round them) until a handle moves */
    exactNow(){const x=R.exact;return !R.override&&x&&x.a===R.a&&x.b===R.b?x:null},
    get strictHi(){const x=R.exactNow();return !!(x&&x.strict&&!R.openHi)},
    has(v){const [lo,hi]=R.bounds();return v>=lo&&(R.strictHi?v<hi:v<=hi)},
    applyPreset(btn){R.set(btn._lo,btn._hi);R.exact={a:R.a,b:R.b,lo:btn._x,hi:btn._y,strict:btn._y!=null}},
    keepGap(handle){let a=R.a,b=R.b;if(a>b-MIN_GAP){if(handle==='lo')R.lo.value=b-MIN_GAP;else R.hi.value=a+MIN_GAP}},
    setDomain(d,events){
      R.dom=d;R.set(0,SLIDER_MAX);R.override=null;
      const all=new Array(d.bins).fill(0);events.forEach(e=>all[clamp(d.binOf(e),0,d.bins-1)]++);
      R.max=Math.max(1,...all);R.hist.innerHTML=all.map(()=>'<i></i>').join('');R.bars=[...R.hist.children];
      R.ticks.innerHTML=d.ticks.map(t=>`<span style="left:${t.at*100}%" class="${t.minor?'mn':''}">${t.label}</span>`).join('');
      R.pre.querySelectorAll('button').forEach(btn=>{const [x,y]=btn.dataset.r.split(',');
        btn._x=x==='min'?null:x==='last10'?d.lastYear-10:+x;btn._y=y==='max'?null:+y;
        btn._lo=btn._x==null?0:d.toVal(btn._x);btn._hi=btn._y==null?SLIDER_MAX:d.toVal(btn._y)});
      R.exact=null;
    },
    paint(counts,lo,hi,live){
      const d=R.dom;
      R.bars.forEach((el,i)=>{setS(el,'height',counts[i]?Math.max(5,Math.sqrt(counts[i]/R.max)*100).toFixed(1)+'%':'0');
        const m=d.binCenter(i),on=m>=lo&&m<=hi;if(el._on!==on){el._on=on;el.classList.toggle('on',on)}});
      setVar(R.fill,'--a',String(R.a/SLIDER_MAX));setVar(R.fill,'--b',String(R.b/SLIDER_MAX));
      if(!live)R.pre.querySelectorAll('button').forEach(btn=>setA(btn,'aria-pressed',String(btn._lo===R.a&&btn._hi===R.b)));
    }};
  R.lo.addEventListener('input',()=>onInput(R,'lo'));R.hi.addEventListener('input',()=>onInput(R,'hi'));
  /* the handle last touched stays on top, so overlapping handles can both be reached */
  R.lo.addEventListener('pointerdown',()=>{R.lo.style.zIndex=2;R.hi.style.zIndex=1});
  R.hi.addEventListener('pointerdown',()=>{R.hi.style.zIndex=2;R.lo.style.zIndex=1});
  return R;
}
const thinTicks=mq=>document.querySelectorAll('.ticks .mn').forEach(s=>s.style.display=mq.matches?'none':'');
const narrow=matchMedia('(max-width:600px)');narrow.addEventListener&&narrow.addEventListener('change',()=>thinTicks(narrow));

/* ===================================================================== SVG skeleton (built once) */
const svg=$('svg'),mapEl=$('map'),tip=$('tip'),tipBody=$('tipBody');
const NS='http://www.w3.org/2000/svg';
/* #zg holds everything that moves with zoom/pan: on the flat map it carries the zoom transform (discs counter-scale
   their radius so they keep their size); on the globe it is untransformed and discs are positioned by the projection */
svg.innerHTML=`<defs><clipPath id="clip"><path id="clipP" d=""/></clipPath></defs>
<g id="zg"><g id="base" clip-path="url(#clip)"><path class="sea" id="seaP" d=""/><path class="grat" id="gratP" d=""/>
<path class="land" id="landP" d=""/><path class="ant" id="ant" d=""/><path class="ant" id="antcap" d=""/></g>
<g id="tg" style="display:none"><circle class="tg" data-i="t" r="10" clip-path="url(#clip)"/><circle class="tgc" r="${DISC.tgDot}"/></g>
<g id="dots"></g><g id="fx"></g><g id="hiG" aria-hidden="true"></g></g>
<g id="labs"><text class="lab" id="tgLab" text-anchor="middle" style="display:none">Tunguska, 1908</text>
<text class="lab" id="chel" text-anchor="end" x="0" y="0"></text><g id="fxLab"></g></g>`;
const el={zg:$('zg'),dots:$('dots'),fx:$('fx'),fxLab:$('fxLab'),hiG:$('hiG'),tgG:$('tg'),tgC:svg.querySelector('.tg'),tgDot:svg.querySelector('.tgc'),
  tgLab:$('tgLab'),bigLab:$('chel'),clipP:$('clipP'),seaP:$('seaP'),gratP:$('gratP'),landP:$('landP'),antP:$('ant'),capP:$('antcap')};

/* ===================================================================== drawing */
let pxS=0;                            /* screen px per viewBox unit, cached; reset on resize or view change */
const pxScale=()=>pxS||(pxS=(()=>{const m=svg.getScreenCTM();return m&&m.a?m.a:(svg.clientWidth||W)/W})());
const setViewBox=()=>{svg.setAttribute('viewBox',S.view==='globe'?`${n1(W/2-RG-6)} 0 ${n1(2*RG+12)} ${H}`:`0 0 ${W} ${H}`);pxS=0};
const zoomOf=()=>S.view==='globe'?S.globeZoom:S.flat.k;
const discDiv=()=>S.view==='globe'?1:S.flat.k;  /* discs inside #zg divide their radius by this to keep their size */
const screenOf=e=>S.view==='globe'?[e.gx,e.gy]:[e.px*S.flat.k+S.flat.tx,e.py*S.flat.k+S.flat.ty];
const draw={base:'',sphereZoom:0,placedView:'',placedDiv:0,coarse:false,dirty:false,lastMove:-1e9};

function drawBase(moving){
  const g=S.view==='globe',z=S.flat,set=(p,d)=>p.setAttribute('d',d);
  setA(el.zg,'transform',g?'':`translate(${z.tx.toFixed(2)},${z.ty.toFixed(2)}) scale(${z.k.toFixed(4)})`);
  svg.classList.toggle('zoomed',zoomOf()>1);
  if(!g){
    if(draw.base!=='map'){set(el.clipP,SPHERE_FLAT);set(el.seaP,SPHERE_FLAT);set(el.gratP,GRAT_FLAT);
      el.landP.setAttribute('fill-rule','evenodd');set(el.landP,LAND_FLAT);set(el.antP,ant.flat);set(el.capP,ant.capFlat);
      draw.base='map';draw.sphereZoom=0}
    draw.coarse=false;return}
  if(draw.base!=='globe'){el.landP.setAttribute('fill-rule','nonzero');set(el.capP,'');draw.base='globe'}
  if(draw.sphereZoom!==S.globeZoom){const sp=gpath(SPHERE);set(el.clipP,sp);set(el.seaP,sp);draw.sphereZoom=S.globeZoom}
  /* while moving: no curve resampling, and coarser outlines unless zoomed in; full detail once it stops */
  proj.precision(moving?0:0.6);
  if(!globeGeo.ant)globeGeo.ant=toGeo(ant.rings);
  set(el.gratP,gpath(GRAT));set(el.landP,gpath(landGeoFor(moving,S.globeZoom))||'');set(el.antP,gpath(globeGeo.ant)||'');
  draw.coarse=!!moving;
}
/* positions discs and labels; on the flat map discs only move when the view changes (the group transform pans them) */
function placeAll(){
  const g=S.view==='globe',div=discDiv(),{ev,dotByI}=M;
  if(g){const l=-S.rot[0]*rad,p=-S.rot[1]*rad,cp=Math.cos(p),c0=cp*Math.cos(l),c1=cp*Math.sin(l),c2=Math.sin(p),LIM=0.005;
    const front=u=>u[0]*c0+u[1]*c1+u[2]*c2>LIM;
    ev.forEach((e,i)=>{const v=front(e.u),c=dotByI[i];
      if(v!==e.vis){e.vis=v;c.classList.toggle('bk',!v)}
      if(v){const q=proj([e.lon,e.lat]);e.gx=q[0];e.gy=q[1];c.setAttribute('cx',n1(q[0]));c.setAttribute('cy',n1(q[1]))}});
    TG.vis=front(TG.u);if(TG.vis)[TG.gx,TG.gy]=proj([TG.lon,TG.lat]);
  }else if(draw.placedView!=='map'){
    ev.forEach((e,i)=>{const c=dotByI[i];e.gx=e.px;e.gy=e.py;if(!e.vis){e.vis=true;c.classList.remove('bk')}c.setAttribute('cx',n1(e.px));c.setAttribute('cy',n1(e.py))});
    TG.vis=true;TG.gx=TG.px;TG.gy=TG.py}
  draw.placedView=S.view;
  if(draw.placedDiv!==div){ev.forEach((e,i)=>dotByI[i].setAttribute('r',(e.r/div).toFixed(3)));draw.placedDiv=div}
  el.tgG.classList.toggle('bk',!TG.vis);el.tgLab.classList.toggle('bk',!TG.vis);
  if(TG.vis){setA(el.tgC,'cx',n1(TG.gx));setA(el.tgC,'cy',n1(TG.gy));setA(el.tgC,'r',(discR(TG.kt)/div).toFixed(2));
    setA(el.tgDot,'cx',n1(TG.gx));setA(el.tgDot,'cy',n1(TG.gy));setA(el.tgDot,'r',(DISC.tgDot/div).toFixed(3));
    const q=screenOf(TG);setA(el.tgLab,'x',n1(q[0]));setA(el.tgLab,'y',n1(q[1]+16))}
  const big=M.big;if(big){el.bigLab.classList.toggle('bk',!big.vis);
    if(big.vis){const q=screenOf(big);setA(el.bigLab,'x',n1(q[0]-big.r-5));setA(el.bigLab,'y',n1(q[1]-big.r+4))}}
}
function zoomButtons(){const k=zoomOf(),mx=S.view==='globe'?ZOOM.globeMax:ZOOM.flatMax;
  setDisabled($('zIn'),k>=mx-1e-6);setDisabled($('zOut'),k<=1+1e-6);setDisabled($('zReset'),k<=1+1e-6)}
function render(moving){if(S.view==='globe')proj.rotate(S.rot).scale(RG*S.globeZoom);drawBase(moving);placeAll();zoomButtons()}
/* continuous input only marks the view dirty; the animation loop renders at most once per frame */
function requestRender(moving){if(moving)draw.lastMove=performance.now();draw.dirty=true;if(S.tab==='map')wake()}
function flushRender(t){const moving=t-draw.lastMove<MOVE_MS;if(draw.dirty||(draw.coarse&&!moving)){draw.dirty=false;render(moving)}return draw.coarse}

function sizeLegend(){const sc=pxScale(),ks=S.discScale==='log'?[0.1,1,10,100]:[1,10,100];
  setH($('sizeLeg'),ks.map(k=>{const d=Math.max(3,Math.round(discR(k)*2*sc));return `<span style="white-space:nowrap"><i style="width:${d}px;height:${d}px;border:1.5px solid var(--mute)"></i>${fmtKt(k)} kt</span>`}).join(' '))}
function applySizes(){M.ev.forEach(e=>{e.r=discR(e.kt)});draw.placedDiv=0;placeAll();sizeLegend()}
new ResizeObserver(()=>{pxS=0;sizeLegend()}).observe(svg);

/* ===================================================================== zoom and pan */
const vbPoint=(cx,cy)=>{const m=svg.getScreenCTM();if(!m)return{x:W/2,y:H/2};const q=new DOMPoint(cx,cy).matrixTransform(m.inverse());return{x:q.x,y:q.y}};
function clampPan(){const z=S.flat;z.tx=clamp(z.tx,W-W*z.k,0);z.ty=clamp(z.ty,H-H*z.k,0)}
function zoomAt(fac,cx,cy){
  if(S.view==='globe')S.globeZoom=clamp(S.globeZoom*fac,1,ZOOM.globeMax);
  else{const z=S.flat,p=cx==null?{x:W/2,y:H/2}:vbPoint(cx,cy),k2=clamp(z.k*fac,1,ZOOM.flatMax),a=k2/z.k;
    z.tx=p.x-(p.x-z.tx)*a;z.ty=p.y-(p.y-z.ty)*a;z.k=k2;clampPan()}
  requestRender(true)}
function panBy(dx,dy){
  if(S.view==='globe'){const dpp=180/Math.PI/(RG*S.globeZoom*pxScale());S.rot=[S.rot[0]+dx*dpp,clamp(S.rot[1]-dy*dpp,-89,89),0]}
  else{const s=1/pxScale();S.flat.tx+=dx*s;S.flat.ty+=dy*s;clampPan()}
  requestRender(true)}
function resetZoom(){if(S.view==='globe')S.globeZoom=1;else Object.assign(S.flat,{k:1,tx:0,ty:0});requestRender(true)}
function setView(v){S.view=v;hideTip();svg.classList.toggle('globe',v==='globe');setViewBox();draw.base='';
  $('spin').hidden=v!=='globe';$('mapHint').textContent=HINT[v];render(false);sizeLegend();wake()}

/* ===================================================================== origin view: heliocentric orbits from the entry velocity */
/* CNEOS gives the entry velocity in an Earth-fixed frame (z along the spin axis, x toward the prime meridian).
   It is turned into an inertial velocity, traced back out of Earth's gravity to its incoming asymptote, rotated to the
   ecliptic and added to Earth's own orbital velocity; the result gives the object's orbit around the Sun. */
const ORB={auUnits:80,minZoom:0.55,maxZoom:20,approachYears:0.35,tailDays:36,tailSteps:12,ptsPerOrbit:96,
  reliableFrom:'2017-10-01',reliableKt:0.45,hitPx:7};
const ORB_CLASS={
  apollo:{label:'Apollo: crosses Earth’s orbit from outside'},
  aten:{label:'Aten: orbit mostly inside Earth’s'},
  jfc:{label:'Jupiter-family-like (Tisserand < 3)'},
  hyp:{label:'Unbound: likely a measurement error'}};
const MU_E=398600.4418,MU_S=0.01720209895**2,AU_KM=1.495978707e8,DAY_S=86400,EARTH_SPIN=7.2921159e-5,OBLIQ=23.4392911*rad,A_JUP=5.2026;
const v3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2])};
const jdOf=t=>t/864e5+2440587.5;
function solveKepler(M,e){let E=e<0.8?M:Math.PI;for(let k=0;k<30;k++){const d=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));E-=d;if(Math.abs(d)<1e-12)break}return E}
/* mean J2000 elements (Standish); L and the perihelion longitude advance per Julian century */
const PLANETS=[
  {name:'Mercury',a:0.38709927,e:0.20563593,i:7.00497902,O:48.33076593,P:77.45779628,L:252.25032350,dL:149472.67411175},
  {name:'Venus',a:0.72333566,e:0.00677672,i:3.39467605,O:76.67984255,P:131.60246718,L:181.97909950,dL:58517.81538729},
  {name:'Earth',a:1.00000261,e:0.01671123,i:0,O:0,P:102.93768193,L:100.46457166,dL:35999.37244981,earth:true},
  {name:'Mars',a:1.52371034,e:0.09339410,i:1.84969142,O:49.55953891,P:-23.94362959,L:-4.55343205,dL:19140.30268499},
  {name:'Jupiter',a:5.20288700,e:0.04838624,i:1.30439695,O:100.47390909,P:14.72847983,L:34.39644051,dL:3034.74612775}];
/* position (and velocity) on an elliptic orbit, ecliptic J2000, AU and AU/day */
function ellipseState(a,e,i,O,w,M){
  const E=solveKepler(M,e),cE=Math.cos(E),sE=Math.sin(E),b=Math.sqrt(1-e*e),n=Math.sqrt(MU_S/(a*a*a)),r=1-e*cE;
  const x=a*(cE-e),y=a*b*sE,vx=-a*n*sE/r,vy=a*n*b*cE/r;
  const cO=Math.cos(O),sO=Math.sin(O),cw=Math.cos(w),sw=Math.sin(w),ci=Math.cos(i),si=Math.sin(i);
  const X=[cO*cw-sO*sw*ci,sO*cw+cO*sw*ci,sw*si],Y=[-cO*sw-sO*cw*ci,-sO*sw+cO*cw*ci,cw*si];
  return{r:[X[0]*x+Y[0]*y,X[1]*x+Y[1]*y,X[2]*x+Y[2]*y],v:[X[0]*vx+Y[0]*vy,X[1]*vx+Y[1]*vy,X[2]*vx+Y[2]*vy]};
}
function planetState(pl,jd){const T=(jd-2451545)/36525,L=(pl.L+pl.dL*T)*rad,P=pl.P*rad,O=pl.O*rad;
  return ellipseState(pl.a,pl.e,pl.i*rad,O,P-O,((L-P)%(2*Math.PI)+2*Math.PI)%(2*Math.PI))}
const EARTH=PLANETS[2];
function geodeticToEcef(lat,lon,alt){const A=6378.137,f=1/298.257223563,e2=f*(2-f),s=Math.sin(lat*rad),N=A/Math.sqrt(1-e2*s*s);
  return[(N+alt)*Math.cos(lat*rad)*Math.cos(lon*rad),(N+alt)*Math.cos(lat*rad)*Math.sin(lon*rad),(N*(1-e2)+alt)*s]}
/* heliocentric orbit for one event; null when it has no velocity */
function orbitOf(e,t){
  if(e.vx==null||e.vy==null||e.vz==null)return null;
  const jd=jdOf(t),th=((280.46061837+360.98564736629*(jd-2451545))%360)*rad,c=Math.cos(th),s=Math.sin(th);
  const rot=u=>[c*u[0]-s*u[1],s*u[0]+c*u[1],u[2]];
  const r=rot(geodeticToEcef(e.lat,e.lon,e.alt==null?30:e.alt));
  const v=v3.add(rot([e.vx,e.vy,e.vz]),v3.cross([0,0,EARTH_SPIN],r));
  /* incoming asymptote of the geocentric hyperbola */
  const R=v3.len(r),V=v3.len(v),en=V*V/2-MU_E/R;if(en<=0)return null;
  const vinf=Math.sqrt(2*en),h=v3.cross(r,v),Hl=v3.len(h);
  const ev=v3.mul(v3.sub(v3.mul(r,V*V-MU_E/R),v3.mul(v,v3.dot(r,v))),1/MU_E),ec=v3.len(ev);
  const Pv=v3.mul(ev,1/ec),Qv=v3.mul(v3.cross(h,Pv),1/Hl);
  let d=v3.add(v3.mul(Pv,Math.sqrt(1-1/(ec*ec))),v3.mul(Qv,ec-1/ec));d=v3.mul(d,vinf/v3.len(d));
  const ecl=u=>[u[0],Math.cos(OBLIQ)*u[1]+Math.sin(OBLIQ)*u[2],-Math.sin(OBLIQ)*u[1]+Math.cos(OBLIQ)*u[2]];
  const vi=ecl(d),ES=planetState(EARTH,jd),rh=ES.r,vh=v3.add(ES.v,v3.mul(vi,DAY_S/AU_KM));
  /* orbital elements */
  const Rh=v3.len(rh),Vh=v3.len(vh),a=1/(2/Rh-Vh*Vh/MU_S),hh=v3.cross(rh,vh),Hh=v3.len(hh);
  const evh=v3.mul(v3.sub(v3.mul(rh,Vh*Vh-MU_S/Rh),v3.mul(vh,v3.dot(rh,vh))),1/MU_S),eh=v3.len(evh);
  const inc=Math.acos(clamp(hh[2]/Hh,-1,1)),node=[-hh[1],hh[0],0],Nn=Math.hypot(node[0],node[1])||1e-12;
  const O=Math.atan2(node[1],node[0]);let w=Math.acos(clamp(v3.dot(node,evh)/(Nn*eh),-1,1));if(evh[2]<0)w=2*Math.PI-w;
  const q=a*(1-eh),Q=a*(1+eh),TJ=A_JUP/a+2*Math.cos(inc)*Math.sqrt(Math.max(0,a/A_JUP*(1-eh*eh)));
  const cls=eh>=1||a<=0?'hyp':a<1?'aten':TJ<3?'jfc':'apollo';
  let M0=0,pts=null;
  if(cls!=='hyp'){const cosE=(1-Rh/a)/eh,E0=Math.acos(clamp(cosE,-1,1))*(v3.dot(rh,vh)<0?-1:1);M0=E0-eh*Math.sin(E0);
    pts=new Float32Array(ORB.ptsPerOrbit*2);
    for(let k=0;k<ORB.ptsPerOrbit;k++){const st=ellipseState(a,eh,inc,O,w,(k/ORB.ptsPerOrbit)*2*Math.PI);pts[2*k]=st.r[0];pts[2*k+1]=st.r[1]}}
  else{/* unbound: draw the incoming branch as a straight line along the velocity, 3 AU long */
    pts=new Float32Array(4);pts[0]=rh[0];pts[1]=rh[1];const u=v3.mul(vh,-3/Vh);pts[2]=rh[0]+u[0];pts[3]=rh[1]+u[1]}
  /* where it came from, as seen from Earth: ecliptic direction of -v∞ relative to the Sun's direction */
  const rd=v3.mul(vi,-1/v3.len(vi)),lam=Math.atan2(rd[1],rd[0])/rad,beta=Math.asin(clamp(rd[2],-1,1))/rad;
  const lamSun=Math.atan2(-rh[1],-rh[0])/rad,elong=((lam-lamSun)%360+360)%360;
  return{a,e:eh,i:inc,O,w,M0,jd,q,Q,TJ,cls,vinf,vh:Vh*AU_KM/DAY_S,rE:rh,pts,elong,beta,period:a>0?Math.pow(a,1.5):null};
}
/* where the object was dt days before impact */
function orbitPosAt(o,days){const n=Math.sqrt(MU_S/(o.a*o.a*o.a));return ellipseState(o.a,o.e,o.i,o.O,o.w,o.M0+n*days).r}
const reliableOrbit=e=>e.ds>=ORB.reliableFrom||e.kt>=ORB.reliableKt;

/* ===================================================================== origin view: drawing */
const osvg=$('osvg'),orbEl=$('orbit'),sky=$('sky');
const OCX=W/2,OCY=H/2;
osvg.setAttribute('viewBox',`0 0 ${W} ${H}`);
/* #ozg is in AU (Sun at the origin, y up); everything inside keeps a constant stroke and counter-scales its markers */
osvg.innerHTML=`<rect class="space" x="0" y="0" width="${W}" height="${H}"/>
<g id="ozg"><g id="ogrid"></g><g id="oplOrb"></g><g id="orbs"></g><g id="oImp"></g><g id="oHi"></g><g id="oFx"></g>
<circle class="sun" r="0.035"/><g id="oPl"></g></g><g id="oLabs"></g>`;
const oel={zg:$('ozg'),grid:$('ogrid'),plOrb:$('oplOrb'),orbs:$('orbs'),imp:$('oImp'),hi:$('oHi'),fx:$('oFx'),pl:$('oPl'),labs:$('oLabs'),sun:osvg.querySelector('.sun')};
const OZ={k:1,tx:0,ty:0};                /* zoom and pan, in viewBox units */
const auPx=()=>ORB.auUnits*OZ.k;         /* viewBox units per AU */
const oScreen=(x,y)=>[OCX+OZ.tx+x*auPx(),OCY+OZ.ty-y*auPx()];
const ptsPath=(p,closed)=>{let s='';for(let k=0;k<p.length;k+=2)s+=(k?'L':'M')+(p[k]*1000).toFixed(0)+','+(-p[k+1]*1000).toFixed(0);return s+(closed?'Z':'')};
/* static layers: 1-AU grid and planet orbits (drawn in thousandths of an AU) */
oel.grid.innerHTML=[1,2,3,4,5].map(r=>`<circle class="ogrid" r="${r*1000}"/>`).join('');
oel.plOrb.innerHTML=PLANETS.map(pl=>{const p=new Float32Array(240);for(let k=0;k<120;k++){const st=ellipseState(pl.a,pl.e,pl.i*rad,pl.O*rad,(pl.P-pl.O)*rad,k/120*2*Math.PI);p[2*k]=st.r[0];p[2*k+1]=st.r[1]}
  return `<path class="plorb${pl.earth?' earth':''}${pl.name==='Jupiter'?' jup':''}" d="${ptsPath(p,true)}"/>`}).join('');
oel.pl.innerHTML=PLANETS.map(pl=>`<circle class="planet${pl.earth?' earth':''}" r="1"/>`).join('');
oel.labs.innerHTML=PLANETS.map(pl=>`<text class="plab${pl.earth?' earth':''}">${pl.name}</text>`).join('')+`<text class="plab" id="sunLab">Sun</text>`;
const plDots=[...oel.pl.children],plLabs=[...oel.labs.querySelectorAll('.plab')].slice(0,PLANETS.length);
let oDirty=true;
function orbPlace(){
  const k=auPx()/1000;
  setA(oel.zg,'transform',`translate(${(OCX+OZ.tx).toFixed(2)},${(OCY+OZ.ty).toFixed(2)}) scale(${k.toFixed(5)})`);
  const dotR=v=>(v/k).toFixed(1);
  setA(oel.sun,'r',dotR(6));
  /* planets at the shown date */
  const jd=orbShownJd();
  PLANETS.forEach((pl,j)=>{const r=planetState(pl,jd).r;setA(plDots[j],'cx',(r[0]*1000).toFixed(0));setA(plDots[j],'cy',(-r[1]*1000).toFixed(0));setA(plDots[j],'r',dotR(pl.earth?5:pl.name==='Jupiter'?5:3.5));
    const q=oScreen(r[0],r[1]);setA(plLabs[j],'x',n1(q[0]+8));setA(plLabs[j],'y',n1(q[1]-6))});
  const sq=oScreen(0,0);setA($('sunLab'),'x',n1(sq[0]+9));setA($('sunLab'),'y',n1(sq[1]+4));
  if(oDirty){M.orbIdx.forEach(i=>{const m=M.impDots[i];if(m)m.setAttribute('r',dotR(2.6))});oDirty=false}
  setDisabled($('oIn'),OZ.k>=ORB.maxZoom-1e-6);setDisabled($('oOut'),OZ.k<=ORB.minZoom+1e-6);setDisabled($('oReset'),OZ.k===1&&!OZ.tx&&!OZ.ty);
}
/* the date the planets are drawn at: the playhead, or the end of the time window */
function orbShownJd(){if(S.pb.on)return jdOf(yearToMs(S.pb.p));const hi=TR.bounds()[1];return jdOf(yearToMs(Math.min(isFinite(hi)?hi:M.last.yr,M.last.yr)))}
const yearToMs=y=>{const yy=Math.floor(y),a=Date.UTC(yy,0,1),b=Date.UTC(yy+1,0,1);return a+(y-yy)*(b-a)};
function orbZoomAt(fac,cx,cy){
  const k2=clamp(OZ.k*fac,ORB.minZoom,ORB.maxZoom),a=k2/OZ.k,p=cx==null?{x:OCX,y:OCY}:oVbPoint(cx,cy);
  OZ.tx=p.x-OCX-(p.x-OCX-OZ.tx)*a;OZ.ty=p.y-OCY-(p.y-OCY-OZ.ty)*a;OZ.k=k2;oDirty=true;orbPlace()}
function orbPanBy(dx,dy){const m=osvg.getScreenCTM(),s=m&&m.a?1/m.a:1;OZ.tx+=dx*s;OZ.ty+=dy*s;orbPlace()}
const oVbPoint=(cx,cy)=>{const m=osvg.getScreenCTM();if(!m)return{x:OCX,y:OCY};const q=new DOMPoint(cx,cy).matrixTransform(m.inverse());return{x:q.x,y:q.y}};
/* nearest visible orbit to a screen point, within ORB.hitPx; checked in JS instead of adding thousands of hit paths */
function orbHit(cx,cy){
  const m=osvg.getScreenCTM();if(!m)return-1;const p=oVbPoint(cx,cy),ax=(p.x-OCX-OZ.tx)/auPx(),ay=-(p.y-OCY-OZ.ty)/auPx();
  const lim=ORB.hitPx/(m.a*auPx());let best=-1,bd=lim*lim;
  for(const i of M.orbIdx){if(M.orbOn[i]!==1)continue;const pts=M.ev[i].orb.pts,n=pts.length,closed=n>4;
    for(let k=0;k<n;k+=2){const k2=(k+2)%n;if(!closed&&k2===0)break;
      const x1=pts[k],y1=pts[k+1],x2=pts[k2],y2=pts[k2+1],dx=x2-x1,dy=y2-y1,L=dx*dx+dy*dy;
      const t=L?clamp(((ax-x1)*dx+(ay-y1)*dy)/L,0,1):0,ex=x1+t*dx-ax,ey=y1+t*dy-ay,d=ex*ex+ey*ey;
      if(d<bd){bd=d;best=i}}}
  return best}
function orbTipHtml(e){const o=e.orb,c=ORB_CLASS[o.cls].label,deg=x=>(x/rad).toFixed(1)+'°';
  const orbitTxt=o.cls==='hyp'?'Unbound orbit (eccentricity ≥ 1)':`a ${o.a.toFixed(2)} AU · e ${o.e.toFixed(2)} · i ${deg(o.i)}<br>perihelion ${o.q.toFixed(2)} AU · aphelion ${o.Q.toFixed(2)} AU · period ${o.period.toFixed(1)} yr`;
  return `<b>${fmtKt(e.kt)} kt</b> · ${fmtDate(e.ds)}<br>${c}<br><span class="m">${orbitTxt}</span><br><span class="m">Arrival speed ${o.vinf.toFixed(1)} km/s relative to Earth</span>${reliableOrbit(e)?'':'<br><span class="m">Measured before late 2017: orbit uncertain</span>'}${e.notable?'<br>'+wLink(e.notable.wiki):''}`}
let oCur=-1;
function orbHighlight(i){if(i===oCur)return;oCur=i;oel.hi.innerHTML=i<0?'':`<use href="#orb${i}"/>`;oel.orbs.classList.toggle('dim',i>=0)}

/* ----- direction of arrival: Sun-centred ecliptic chart (apex in the middle) ----- */
const SKY={w:1000,h:380};
sky.setAttribute('viewBox',`0 0 ${SKY.w} ${SKY.h}`);
const skyX=elong=>{let d=((elong-270)%360+540)%360-180;return SKY.w/2+d/180*(SKY.w/2-10)};   /* apex (270°) at the centre */
const skyY=b=>SKY.h/2-b/90*(SKY.h/2-10);
sky.innerHTML=(()=>{let s=`<rect class="space" x="0" y="0" width="${SKY.w}" height="${SKY.h}" rx="6"/>`;
  for(let L=-180;L<=180;L+=30)s+=`<line class="ogrid" x1="${n1(SKY.w/2+L/180*(SKY.w/2-10))}" x2="${n1(SKY.w/2+L/180*(SKY.w/2-10))}" y1="10" y2="${SKY.h-10}"/>`;
  for(let B=-60;B<=60;B+=30)s+=`<line class="ogrid${B?'':' ecl'}" x1="10" x2="${SKY.w-10}" y1="${n1(skyY(B))}" y2="${n1(skyY(B))}"/>`;
  const lab=(el,t,anchor)=>`<text class="slab" x="${n1(skyX(el))}" y="${SKY.h-16}" text-anchor="${anchor||'middle'}">${t}</text>`;
  return s+lab(0,'Toward the Sun','end')+lab(180,'Away from the Sun')+lab(270,'Earth’s direction of travel')+lab(90.01,'Behind Earth','start')+'<g id="skyDots"></g>'})();
const skyG=$('skyDots');

/* ===================================================================== filtering and readouts */
const ER=makeRange('e',onRangeInput),TR=makeRange('t',onRangeInput);
function onRangeInput(R,handle){
  /* during playback the right time handle scrubs the playhead; the left one ends playback */
  if(R===TR&&S.pb.on){if(handle==='hi'){const pb=S.pb;pb.p=clamp(TR.dom.fromVal(TR.b),pb.A,pb.B);pb.playing=false;clearFx();seek(pb.p);pbSync();return}pbExit(false)}
  R.keepGap(handle);update();
}
let annTimer=0;
function update(){
  const {ev,dotByI,onPrev,opPrev}=M,pb=S.pb;
  const [kmin,kmax]=ER.bounds(),[tmin,tmax]=TR.bounds();
  const inE=e=>ER.has(e.kt),inT=e=>TR.has(e.yr),inW=e=>!S.wikiOnly||!!e.notable;
  let n=0,big=null;const shown=[];
  const cE=new Array(ER.dom.bins).fill(0),cT=new Array(TR.dom.bins).fill(0);
  for(let i=0;i<ev.length;i++){const e=ev[i],w=inW(e),a=inE(e)&&w,b=inT(e)&&w,on=a&&b?1:0,c=dotByI[i];
    if(onPrev[i]!==on){onPrev[i]=on;c.classList.toggle('off',!on)}
    /* playback opacity by age, rounded so most frames change nothing */
    let op=-1;if(pb.on&&on){const age=pb.p-e.yr;op=Math.round((pb.mode==='fade'?Math.max(0,1-age/PLAY.trail):age<PLAY.trail?1-PLAY.keepDim*age/PLAY.trail:1-PLAY.keepDim)*20)/20}
    if(opPrev[i]!==op){opPrev[i]=op;c.style.opacity=op<0?'':String(op)}
    /* each histogram counts events passing the other filters */
    if(b)cE[clamp(ER.dom.binOf(e),0,ER.dom.bins-1)]++;
    if(a)cT[clamp(TR.dom.binOf(e),0,TR.dom.bins-1)]++;
    if(on){n++;shown.push(e);if(!big||e.kt>big.kt)big=e}}
  ER.paint(cE,kmin,kmax,pb.playing);TR.paint(cT,tmin,tmax,pb.playing);
  /* orbits: same filters, plus the well-measured toggle; during playback they share the discs' age opacity */
  let nOrb=0,nOrbAll=0;
  for(const i of M.orbIdx){const e=ev[i],base=onPrev[i]===1;if(base)nOrbAll++;
    const on=base&&(!S.reliableOnly||e.rel)?1:0;if(on)nOrb++;
    if(M.orbOn[i]!==on){M.orbOn[i]=on;M.orbPaths[i].classList.toggle('off',!on);M.impDots[i].classList.toggle('off',!on);M.skyDots[i].classList.toggle('off',!on)}
    const op=on?opPrev[i]:-1;if(M.orbOp[i]!==op){M.orbOp[i]=op;const v=op<0?'':String(op);M.orbPaths[i].style.opacity=v;M.impDots[i].style.opacity=v;M.skyDots[i].style.opacity=v}}
  tipStillShown();
  setT($('orbCount'),`${nOrb.toLocaleString('en')} orbit${nOrb===1?'':'s'} shown`);
  setT($('orbOf'),S.reliableOnly?`of ${nOrbAll.toLocaleString('en')} shown events with a measured direction; ${(nOrbAll-nOrb).toLocaleString('en')} measured before late 2017 and under 0.45 kt are hidden as unreliable`:`of ${nOrbAll.toLocaleString('en')} shown events with a measured direction, including less reliable ones measured before late 2017`);
  if(S.tab==='orb')orbPlace();
  S.shown=shown;
  if(S.tab==='freq')freqDraw();
  const dl=$('dlBtn');setT(dl,`Download ${n.toLocaleString('en')} shown event${n===1?'':'s'} as JSON`);setDisabled(dl,!n);
  setS(el.bigLab,'display',!pb.on&&M.big&&inE(M.big)&&inT(M.big)&&inW(M.big)?'':'none');
  setT($('fCount'),n.toLocaleString('en'));
  setT($('fShare'),Math.round(n/ev.length*100)+'%');
  setT($('fBig'),big?fmtKt(big.kt)+' kt':'none');
  setT($('fBigL'),big?'largest in range, '+big.ds.slice(0,4):'largest in range');
  setH(ER.read,ER.dom.readout(kmin,kmax,ER.openLo,ER.openHi,ER.strictHi));
  setH(TR.read,pb.on?`<b>${fmtYM(Math.max(M.first.yr,tmin))}</b> to <b>${fmtYM(Math.min(M.last.yr,tmax))}</b> · playing`:TR.dom.readout(tmin,tmax,TR.openLo,TR.openHi));
  if(!pb.playing)for(const R of [ER,TR]){const [lo,hi]=R.bounds();
    setA(R.lo,'aria-valuetext',R.openLo?R.dom.openText[0]:R.dom.valueText(lo,false));setA(R.hi,'aria-valuetext',R.openHi?R.dom.openText[1]:R.dom.valueText(hi,true))}
  S.shownDesc=[ER.read.textContent,TR.read.textContent,S.wikiOnly?'only events with a Wikipedia article':''].filter(Boolean).join('; ');
  clearTimeout(annTimer);
  if(!pb.playing){const msg=`${n.toLocaleString('en')} event${n===1?'':'s'} shown${big?', largest '+fmtKt(big.kt)+' kilotons':''}.`;
    annTimer=setTimeout(()=>{$('announce').textContent=msg},ANNOUNCE_MS)}
}
for(const R of [ER,TR])R.pre.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>{if(R===TR)pbExit(false);R.applyPreset(btn);update()}));

/* ===================================================================== tooltip (one element, moved into whichever view is showing) */
let tipW=0,tipH=0,tipKey=null,tipClear=null;
function placeTip(cx,cy){const box=tip.parentElement.getBoundingClientRect();let x=cx-box.left+14,y=cy-box.top+14;
  if(x+tipW>box.width)x=cx-box.left-tipW-14;if(x<0)x=4;if(y+tipH>box.height)y=cy-box.top-tipH-14;if(y<0)y=4;
  tip.style.left=x+'px';tip.style.top=y+'px'}
/* shows html at a pointer position; key identifies the item so moving over the same one only repositions */
function showTipFor(key,html,cx,cy,clear){
  if(key===tipKey&&tip.style.opacity==='1'){placeTip(cx,cy);return}
  if(tipClear)tipClear();tipKey=key;tipClear=clear||null;
  tipBody.innerHTML=html;tip.inert=false;tip.removeAttribute('aria-hidden');tip.style.opacity='1';tipW=tip.offsetWidth;tipH=tip.offsetHeight;placeTip(cx,cy)}
function hideTip(){const was=S.pinned;tip.style.opacity='0';tip.inert=true;tip.setAttribute('aria-hidden','true');S.pinned=false;tip.classList.remove('pin');
  if(tipClear)tipClear();tipClear=null;tipKey=null;S.cur=null;if(was)wake()}
function pinTip(){S.pinned=true;tip.classList.add('pin')}
tip.querySelector('.x').addEventListener('click',hideTip);
document.addEventListener('keydown',k=>{if(k.key==='Escape')hideTip()});
const evHtml=e=>`<b>${fmtKt(e.kt)} kt</b> impact energy<br><span class="m">${fmtDate(e.ds)}</span><br>${fmtLL(e.lat,e.lon)} · ${e.day?'daytime':'night-time'}<br><span class="m">Radiated ${(e.rE*10).toLocaleString('en',{maximumFractionDigits:1})} GJ</span>${e.notable?'<br>'+wLink(e.notable.wiki):''}`;
/* map discs: highlight as an overlay copy so the disc order (and what can be hovered) never changes */
function showMapTip(c,cx,cy){
  const html=c===el.tgC?`<b>Tunguska, 1908</b><br><span class="m">30 Jun 1908, about 00:14 UTC</span><br>60.9°N, 101.9°E · ${TG.day?'daytime':'night-time'}<br>Estimated 3–30 Mt, most often 10–15 Mt; drawn at 12 Mt (12,000 kt)<br><span class="m">Before the sensor record</span><br>${wLink('Tunguska_event')}`
    :evHtml(M.ev[+c.dataset.i]);
  const fresh=tipKey!==c.id;
  showTipFor(c.id,html,cx,cy,()=>{c.classList.remove('hi');el.hiG.innerHTML=''});
  if(fresh){S.cur=c;c.classList.add('hi');el.hiG.innerHTML=c===el.tgC?'':`<use href="#${c.id}"/>`}}
function showOrbTip(i,cx,cy){showTipFor('orb'+i,orbTipHtml(M.ev[i]),cx,cy,()=>orbHighlight(-1));orbHighlight(i);S.cur={orb:i}}
/* hides the tooltip if what it describes has been filtered out */
function tipStillShown(){const c=S.cur;if(!c)return;
  if(c.orb!=null?M.orbOn[c.orb]!==1:c.classList&&c.classList.contains('off'))hideTip()}

/* ===================================================================== pointer input, shared by both views */
/* one pointer drags (pan, or turn the globe); two pointers pinch-zoom; a press that barely moves stays a click */
function gestures(target,h){
  const ptrs=new Map(),g={drag:null,justDragged:false};
  const pair=()=>{const [a,b]=[...ptrs.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
  function regroup(){const n=ptrs.size,was=g.drag&&g.drag.moved;
    if(n===0){g.drag=null;return}
    if(n===1){const a=[...ptrs.values()][0];g.drag={x:a.x,y:a.y,moved:!!was}}
    else{const q=pair();g.drag={pinch:true,d:q.d,x:q.x,y:q.y,moved:true}}}
  target.addEventListener('pointerdown',p=>{if(p.pointerType==='mouse'&&p.button!==0)return;
    ptrs.set(p.pointerId,{x:p.clientX,y:p.clientY});regroup();
    if(ptrs.size>1){ptrs.forEach((v,id)=>{try{target.setPointerCapture(id)}catch(e){}});if(!S.pinned)hideTip();target.classList.add('dragging')}});
  target.addEventListener('pointermove',p=>{
    const d=g.drag;
    if(ptrs.has(p.pointerId)&&d){
      ptrs.set(p.pointerId,{x:p.clientX,y:p.clientY});
      if(d.pinch){if(ptrs.size<2)return;const q=pair();h.zoom(q.d/d.d,q.x,q.y);h.pan(q.x-d.x,q.y-d.y);d.d=q.d;d.x=q.x;d.y=q.y;return}
      const dx=p.clientX-d.x,dy=p.clientY-d.y;
      if(!d.moved&&Math.abs(dx)+Math.abs(dy)>CLICK_SLOP){
        if(!h.canPan())g.drag=null;
        else{d.moved=true;if(!S.pinned)hideTip();target.classList.add('dragging');try{target.setPointerCapture(p.pointerId)}catch(e){}}}
      if(g.drag&&g.drag.moved){h.pan(dx,dy);d.x=p.clientX;d.y=p.clientY;return}
    }
    if(!S.pinned)h.hover(p)});
  const end=p=>{if(!ptrs.has(p.pointerId))return;const moved=g.drag&&g.drag.moved;ptrs.delete(p.pointerId);
    if(moved){g.justDragged=true;setTimeout(()=>g.justDragged=false,0)}
    regroup();if(!ptrs.size){target.classList.remove('dragging');wake()}};
  target.addEventListener('pointerup',end);target.addEventListener('pointercancel',end);
  target.addEventListener('pointerleave',p=>{if(!S.pinned&&p.pointerType==='mouse')hideTip()});
  target.addEventListener('click',p=>{if(!g.justDragged)h.click(p)});
  /* the wheel zooms, but lets the page scroll when zooming would change nothing */
  target.addEventListener('wheel',w=>{const dy=w.deltaMode===1?w.deltaY*16:w.deltaMode===2?w.deltaY*400:w.deltaY;
    const fac=Math.exp(-dy*(w.ctrlKey?ZOOM.wheelPinch:ZOOM.wheel)),[lo,hi,k]=h.zoomRange();
    if(!dy||(fac<1&&k<=lo+1e-6)||(fac>1&&k>=hi-1e-6))return;
    w.preventDefault();h.zoom(fac,w.clientX,w.clientY);if(!S.pinned)hideTip()},{passive:false});
  target.addEventListener('dblclick',d=>{d.preventDefault();if(h.onItem(d))return;h.zoom(ZOOM.dblclick,d.clientX,d.clientY)});
  return g;
}
const tipTo=host=>{if(tip.parentElement!==host){hideTip();host.appendChild(tip)}};
const mapG=gestures(svg,{
  canPan:()=>S.view==='globe'||S.flat.k>1,   /* nothing to pan on an unzoomed flat map */
  pan:panBy,zoom:zoomAt,
  zoomRange:()=>[1,S.view==='globe'?ZOOM.globeMax:ZOOM.flatMax,zoomOf()],
  onItem:d=>!!d.target.closest('.ev,.tg'),
  hover:p=>{const c=p.target.closest('.ev,.tg');if(c)showMapTip(c,p.clientX,p.clientY);else if(p.pointerType==='mouse')hideTip()},
  click:p=>{const c=p.target.closest('.ev,.tg');if(c){showMapTip(c,p.clientX,p.clientY);pinTip()}else hideTip()}});
const orbG=gestures(osvg,{
  canPan:()=>true,
  pan:(dx,dy)=>{orbPanBy(dx,dy)},zoom:(f,x,y)=>orbZoomAt(f,x,y),
  zoomRange:()=>[ORB.minZoom,ORB.maxZoom,OZ.k],
  onItem:d=>orbHit(d.clientX,d.clientY)>=0,
  hover:p=>{const i=orbHit(p.clientX,p.clientY);if(i>=0){tipTo(orbEl);showOrbTip(i,p.clientX,p.clientY)}else if(p.pointerType==='mouse')hideTip()},
  click:p=>{const i=orbHit(p.clientX,p.clientY);if(i>=0){tipTo(orbEl);showOrbTip(i,p.clientX,p.clientY);pinTip()}else hideTip()}});
/* the arrival-direction chart: hover and click its dots */
sky.addEventListener('pointermove',p=>{if(S.pinned)return;const c=p.target.closest('.sk');if(c){tipTo($('skywrap'));showOrbTip(+c.dataset.i,p.clientX,p.clientY)}else if(p.pointerType==='mouse')hideTip()});
sky.addEventListener('pointerleave',p=>{if(!S.pinned&&p.pointerType==='mouse')hideTip()});
sky.addEventListener('click',p=>{const c=p.target.closest('.sk');if(c){tipTo($('skywrap'));showOrbTip(+c.dataset.i,p.clientX,p.clientY);pinTip()}else hideTip()});
mapEl.addEventListener('pointerenter',p=>{if(p.pointerType==='mouse')S.hovering=true});
mapEl.addEventListener('pointerleave',()=>{S.hovering=false;wake()});
$('zIn').addEventListener('click',()=>zoomAt(ZOOM.button));
$('zOut').addEventListener('click',()=>zoomAt(1/ZOOM.button));
$('zReset').addEventListener('click',resetZoom);
$('oIn').addEventListener('click',()=>orbZoomAt(ZOOM.button));
$('oOut').addEventListener('click',()=>orbZoomAt(1/ZOOM.button));
$('oReset').addEventListener('click',()=>{Object.assign(OZ,{k:1,tx:0,ty:0});oDirty=true;orbPlace()});

/* ===================================================================== how often: cumulative frequency of impact energies, log-log */
const fsvg=$('fsvg'),freqEl=$('freq');
const FREQ={xMin:0.03,xMax:3e4,yMin:1e-4,yMax:100,fitMin:0.5,fitN:10,minSpan:1/52,dotHitPx:14,keyStep:0.05,
  brownA:3.7,brownB:0.9,                       /* Brown et al. 2002: N(≥E) = 3.7 E^-0.9 impacts a year, E in kt */
  marks:[{kt:15,label:'Hiroshima'},{kt:440,label:'Chelyabinsk'},{kt:12000,label:'Tunguska'}],
  xTicks:[0.1,1,10,100,1000,10000],yTicks:[100,10,1,0.1,0.01,0.001,0.0001],
  table:[0.1,0.3,1,3,10,30,100,440,1000,12000]};
const brownRate=E=>FREQ.brownA*Math.pow(E,-FREQ.brownB);
const fxLab=k=>k>=1000?(k/1000).toLocaleString('en')+' Mt':k+' kt';
const fyLab=(r,short)=>{if(r>=1)return short?`${r}/yr`:`${r} a year`;const n=Math.round(1/r);
  return short?`1/${n>=1000?n/1000+'k':n} yr`:`1 per ${n.toLocaleString('en')} yr`};
const sig2=y=>y<10?Math.round(y*10)/10:y<100?Math.round(y):+y.toPrecision(2);
const every=(n,w)=>n===1?`every ${w}`:`every ${n.toLocaleString('en')} ${w}s`;
/* "every 3 weeks", "every 1,300 years": a rate per year said as a waiting time */
function fmtEvery(r){if(!(r>0)||!isFinite(r))return 'none';
  const yrs=1/r,days=yrs*365.25;
  if(days<1){const n=r/365.25;return `${n<10?(Math.round(n*10)/10):Math.round(n)} a day`}
  if(days<14)return every(Math.round(days),'day');
  if(days<7*17)return every(Math.round(days/7),'week');
  if(yrs<2){const mo=Math.round(yrs*12);return mo===12?'every year':every(mo,'month')}
  return every(sig2(yrs),'year')}
fsvg.innerHTML=`<defs><clipPath id="fClip"><rect id="fClipR"/></clipPath></defs><g id="fStatic"></g>
<g clip-path="url(#fClip)"><path class="fref" id="fRef"/><path class="ffit ext" id="fFitX"/><path class="ffit" id="fFit"/><path class="fobs" id="fObs"/><circle class="fend" id="fEnd" r="3.5"/><g id="fDots"></g></g>
<g id="fLabs"><text class="fdl" id="fLObs">Observed</text><text class="fdl" id="fLFit">Fitted line</text><text class="fdl" id="fLRef">Brown et al. 2002</text></g>
<g id="fCross" style="display:none"><line class="fcross" id="fCrossL"/><circle class="fpt" id="fPRef" r="4" style="--c:var(--mute)"/><circle class="fpt" id="fPFit" r="4" style="--c:var(--day)"/><circle class="fpt" id="fPObs" r="4.5" style="--c:var(--night)"/></g>`;
const fe={st:$('fStatic'),clip:$('fClipR'),ref:$('fRef'),fit:$('fFit'),fitX:$('fFitX'),obs:$('fObs'),end:$('fEnd'),dots:$('fDots'),
  lObs:$('fLObs'),lFit:$('fLFit'),lRef:$('fLRef'),cross:$('fCross'),crossL:$('fCrossL'),pObs:$('fPObs'),pFit:$('fPFit'),pRef:$('fPRef')};
let FL=null,fKey='',FD={kts:[],span:1,a:0,b:0,fit:null,dots:[]},fCrossE=1;
/* layout in screen pixels, so text stays a readable size at any width */
function freqLayout(){
  const W=Math.max(300,Math.round(fsvg.clientWidth||freqEl.clientWidth||900)),narrow=W<560,H=Math.round(clamp(W*0.56,360,560));
  const m={l:narrow?64:108,r:narrow?16:30,t:narrow?44:46,b:54},lx0=Math.log10(FREQ.xMin),lx1=Math.log10(FREQ.xMax),ly0=Math.log10(FREQ.yMin),ly1=Math.log10(FREQ.yMax);
  const pw=W-m.l-m.r,ph=H-m.t-m.b;
  const L={W,H,m,narrow,x:E=>m.l+(Math.log10(E)-lx0)/(lx1-lx0)*pw,y:r=>m.t+(ly1-Math.log10(r))/(ly1-ly0)*ph,
    xInv:px=>Math.pow(10,lx0+(px-m.l)/pw*(lx1-lx0)),inPlot:(px,py)=>px>=m.l&&px<=W-m.r&&py>=m.t-10&&py<=H-m.b+10};
  fsvg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  setA(fe.clip,'x',m.l);setA(fe.clip,'y',m.t);setA(fe.clip,'width',pw);setA(fe.clip,'height',ph);
  let s='';const X0=m.l,X1=W-m.r,Y0=m.t,Y1=H-m.b;
  for(let d=Math.ceil(lx0);d<=Math.floor(lx1);d++)for(let j=2;j<10;j++){const E=j*10**d;if(E>FREQ.xMin&&E<FREQ.xMax){const x=n1(L.x(E));s+=`<line class="fgrid minor" x1="${x}" x2="${x}" y1="${Y0}" y2="${Y1}"/>`}}
  for(const E of FREQ.xTicks){const x=n1(L.x(E));s+=`<line class="fgrid" x1="${x}" x2="${x}" y1="${Y0}" y2="${Y1}"/><text class="ftick" x="${x}" y="${Y1+20}" text-anchor="middle">${fxLab(E)}</text>`}
  for(const r of FREQ.yTicks){const y=n1(L.y(r));s+=`<line class="fgrid${r===1?' one':''}" x1="${X0}" x2="${X1}" y1="${y}" y2="${y}"/><text class="ftick" x="${X0-8}" y="${n1(L.y(r)+4.5)}" text-anchor="end">${fyLab(r,narrow)}</text>`}
  for(const k of FREQ.marks){const x=n1(L.x(k.kt));s+=`<line class="fmark" x1="${x}" x2="${x}" y1="${Y0-4}" y2="${Y1}"/><text class="fmlab" x="${x}" y="${Y0-9}" text-anchor="middle">${k.label}</text>`}
  s+=`<line class="fax" x1="${X0}" x2="${X1}" y1="${Y1}" y2="${Y1}"/><line class="fax" x1="${X0}" x2="${X0}" y1="${Y0}" y2="${Y1}"/>`;
  s+=`<text class="fttl" x="${X0}" y="16">${narrow?'How often, at least this large':'How often an event at least this large happens'}</text>`;
  s+=`<text class="fttl" x="${n1((X0+X1)/2)}" y="${H-6}" text-anchor="middle">Impact energy, kilotons of TNT${narrow?'':' (both axes logarithmic)'}</text>`;
  fe.st.innerHTML=s;
  fe.ref.setAttribute('d',`M${n1(L.x(FREQ.xMin))},${n1(L.y(brownRate(FREQ.xMin)))}L${n1(L.x(FREQ.xMax))},${n1(L.y(brownRate(FREQ.xMax)))}`);
  setA(fe.crossL,'y1',Y0);setA(fe.crossL,'y2',Y1);
  return L}
/* the time the window covers, in years: open ends stop at the first and last events of the record */
function freqSpan(){const [lo,hi]=TR.bounds(),a=Math.max(isFinite(lo)?lo:M.first.yr,M.first.yr),b=Math.min(isFinite(hi)?hi:M.last.yr,M.last.yr);return{a,b,span:Math.max(FREQ.minSpan,b-a)}}
/* number of shown events with energy ≥ E (kts sorted ascending) */
const countGE=(kts,E)=>{let lo=0,hi=kts.length;while(lo<hi){const md=(lo+hi)>>1;if(kts[md]<E)lo=md+1;else hi=md}return kts.length-lo};
const fitRate=E=>{const f=FD.fit;return f?f.n/FD.span*Math.pow(E/f.Emin,-f.b):NaN};
function freqDraw(force){
  if(!FL||force)FL=freqLayout();
  const L=FL,{x,y}=L,kts=S.shown.map(e=>e.kt).sort((p,q)=>p-q),n=kts.length,{a,b,span}=freqSpan(),[kmin]=ER.bounds();
  let sum=0;for(const k of kts)sum+=k;
  const key=`${L.W}|${n}|${sum.toFixed(3)}|${span.toFixed(4)}|${S.pb.playing}`;if(key===fKey&&!force)return;fKey=key;
  /* maximum-likelihood power law above the completeness cut (Hill estimator) */
  const Emin=Math.max(FREQ.fitMin,isFinite(kmin)?kmin:0),above=kts.filter(k=>k>=Emin);let fit=null;
  if(above.length>=FREQ.fitN){let s=0;for(const k of above)s+=Math.log(k/Emin);if(s>0)fit={Emin,n:above.length,b:(above.length-1)/s}}
  Object.assign(FD,{kts,span,a,b,fit});
  /* observed step curve: N(≥E) is flat between events and drops by one at each */
  const yc=r=>n1(clamp(y(r),L.m.t-40,L.H+40));
  let d='';if(n){const r=c=>c/span;d=`M${n1(x(kts[0]))},${yc(r(n))}`;
    for(let j=1;j<n;j++){if(kts[j]===kts[j-1])continue;const xx=n1(x(kts[j]));d+=`H${xx}V${yc(r(n-j))}`}}
  fe.obs.setAttribute('d',d);
  const nTop=n?countGE(kts,kts[n-1]):0;
  setS(fe.end,'display',n?'':'none');if(n){setA(fe.end,'cx',n1(x(kts[n-1])));setA(fe.end,'cy',yc(nTop/span))}
  if(fit){const E1=Math.max(fit.Emin,FREQ.xMin),E2=kts[n-1];
    fe.fit.setAttribute('d',`M${n1(x(E1))},${yc(fitRate(E1))}L${n1(x(E2))},${yc(fitRate(E2))}`);
    fe.fitX.setAttribute('d',`M${n1(x(E2))},${yc(fitRate(E2))}L${n1(x(FREQ.xMax))},${yc(fitRate(FREQ.xMax))}`)}
  else{fe.fit.setAttribute('d','');fe.fitX.setAttribute('d','')}
  /* events with a Wikipedia article, as rings on the curve */
  FD.dots=[];let ds='';
  S.shown.forEach(e=>{if(!e.notable)return;const px=x(e.kt),py=y(countGE(kts,e.kt)/span);if(py<L.m.t-6||py>L.H-L.m.b+6)return;
    FD.dots.push({e,px,py});ds+=`<circle class="fdot" cx="${n1(px)}" cy="${n1(py)}" r="4.5"/>`});
  fe.dots.innerHTML=ds;
  /* direct labels: observed after its last step; of the two lines, the higher one is labelled above it, the lower below */
  const lab=(t,px,py,anchor,show)=>{setS(t,'display',show?'':'none');if(show){setA(t,'x',n1(px));setA(t,'y',n1(clamp(py,L.m.t+12,L.H-L.m.b-6)));setA(t,'text-anchor',anchor)}};
  const yTop=y((nTop||1)/span);lab(fe.lObs,x(kts[n-1]||1)+9,yTop+4.5,'start',n>0&&yTop>L.m.t&&yTop<L.H-L.m.b);
  const Eref=FREQ.xMax/4,fy=fit?y(fitRate(Eref)):NaN,ry=y(brownRate(Eref)),fitHigher=fit&&fy<ry,xr=L.W-L.m.r-4;
  lab(fe.lRef,xr,fitHigher?ry+18:ry-9,'end',true);
  lab(fe.lFit,xr,fitHigher?fy-9:fy+18,'end',!!fit);
  freqText();
  if(fe.cross.style.display!=='none'&&tipKey&&String(tipKey).startsWith('fx'))freqCross(fCrossE,null,null,true)}
/* the recurrence figures, the method line and the table */
function freqText(){
  const {kts,span,a,b,fit}=FD,obs=E=>countGE(kts,E)/span,nObs=E=>countGE(kts,E);
  const fig=(id,E,useFit)=>{const r=useFit?fitRate(E):obs(E);setT($(id),!kts.length?'–':useFit&&!fit?'no fit':r>0?'about '+fmtEvery(r):'none shown')};
  fig('fq1',1,false);fig('fq10',10,false);fig('fqC',440,true);fig('fqT',12000,true);
  setH($('fNote'),`Rates are the shown events divided by the length of the time window: <b>${sig2(span).toLocaleString('en')} years</b> (${fmtYM(a)} to ${fmtYM(Math.min(b,M.last.yr))}). `+
    (fit?`The fitted line is a power law matched to the <b>${fit.n.toLocaleString('en')}</b> shown events of ${fmtKt(fit.Emin)} kt or more: about <b>${(fit.n/span*Math.pow(fit.Emin,fit.b)).toFixed(1)} E<sup>−${fit.b.toFixed(2)}</sup></b> a year, against Brown et al.’s 3.7 E<sup>−0.90</sup>.`
      :`Fewer than ${FREQ.fitN} shown events reach ${fmtKt(Math.max(FREQ.fitMin,0))} kt, too few to fit a line.`));
  if($('fTabWrap').open&&!S.pb.playing)freqTable()}
function freqTable(){const {kts,span,fit}=FD;
  $('fTab').innerHTML=`<thead><tr><th scope="col">At least</th><th scope="col">Events shown</th><th scope="col">Observed</th><th scope="col">Fitted line</th><th scope="col">Brown et al. 2002</th></tr></thead><tbody>`+
    FREQ.table.map(E=>{const c=countGE(kts,E);return `<tr><th scope="row">${fmtKt(E)} kt</th><td>${c.toLocaleString('en')}</td><td>${c?fmtEvery(c/span):'–'}</td><td>${fit&&E>=fit.Emin?fmtEvery(fitRate(E)):'–'}</td><td>${fmtEvery(brownRate(E))}</td></tr>`}).join('')+'</tbody>'}
$('fTabWrap').addEventListener('toggle',()=>{if($('fTabWrap').open)freqTable()});
/* crosshair at energy E: a hairline, a point on each curve, and one tooltip listing all three */
function freqCross(E,cx,cy,keep){
  const L=FL;if(!L)return;E=clamp(E,FREQ.xMin,FREQ.xMax);fCrossE=E;
  const {kts,span,fit}=FD,c=countGE(kts,E),ro=c/span,rf=fit&&E>=fit.Emin?fitRate(E):NaN,rb=brownRate(E),px=L.x(E);
  setS(fe.cross,'display','');setA(fe.crossL,'x1',n1(px));setA(fe.crossL,'x2',n1(px));
  const pt=(el,r)=>{const ok=r>0&&isFinite(r)&&r>=FREQ.yMin&&r<=FREQ.yMax;setS(el,'display',ok?'':'none');if(ok){setA(el,'cx',n1(px));setA(el,'cy',n1(L.y(r)))}};
  pt(fe.pObs,ro);pt(fe.pFit,rf);pt(fe.pRef,rb);
  if(keep)return;
  const row=(cls,r,label)=>`<span class="tk ${cls}"></span><b>${r>0&&isFinite(r)?fmtEvery(r):'–'}</b> <span class="m">${label}</span>`;
  const html=`<b>${fmtKt(E)} kt or more</b><br>`+row('obs',ro,`observed (${c.toLocaleString('en')} event${c===1?'':'s'})`)+'<br>'+
    (fit?row('fit',rf,E>=fit.Emin?'fitted line':'fitted line (starts at '+fmtKt(fit.Emin)+' kt)')+'<br>':'')+row('ref',rb,'Brown et al. 2002');
  if(cx==null){const r=fsvg.getBoundingClientRect(),s=r.width/L.W;cx=r.left+px*s;cy=r.top+L.y(clamp(isFinite(rf)?rf:rb,FREQ.yMin,FREQ.yMax))*s}
  tipTo(freqEl);showTipFor('fx'+Math.round(Math.log10(E)*200),html,cx,cy,()=>setS(fe.cross,'display','none'))}
const fLocal=p=>{const r=fsvg.getBoundingClientRect(),s=FL?FL.W/r.width:1;return{x:(p.clientX-r.left)*s,y:(p.clientY-r.top)*s}};
const fDotAt=q=>{let best=null,bd=FREQ.dotHitPx**2;for(const d of FD.dots){const dd=(d.px-q.x)**2+(d.py-q.y)**2;if(dd<bd){bd=dd;best=d}}return best};
function freqPoint(p,pin){if(!FL)return;const q=fLocal(p),dot=fDotAt(q);
  if(dot){tipTo(freqEl);setS(fe.cross,'display','none');showTipFor('fd'+dot.e.ds,evHtml(dot.e)+`<br><span class="m">${countGE(FD.kts,dot.e.kt).toLocaleString('en')}${countGE(FD.kts,dot.e.kt)===1?' (the largest shown)':' shown events this large or larger'}</span>`,p.clientX,p.clientY);if(pin)pinTip();return}
  if(!FL.inPlot(q.x,q.y)){if(!S.pinned)hideTip();return}
  if(pin&&S.pinned){hideTip();return}
  freqCross(FL.xInv(q.x),p.clientX,p.clientY)}
fsvg.addEventListener('pointermove',p=>{if(!S.pinned)freqPoint(p,false)});
fsvg.addEventListener('pointerdown',p=>{if(p.pointerType!=='mouse'&&!S.pinned)freqPoint(p,false)});
fsvg.addEventListener('pointerleave',p=>{if(!S.pinned&&p.pointerType==='mouse')hideTip()});
fsvg.addEventListener('click',p=>freqPoint(p,true));
fsvg.addEventListener('focus',()=>freqCross(fCrossE));
fsvg.addEventListener('blur',()=>{if(!S.pinned)hideTip()});
fsvg.addEventListener('keydown',k=>{const st={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[k.key];if(!st)return;k.preventDefault();
  freqCross(fCrossE*Math.pow(10,st*FREQ.keyStep*(k.shiftKey?5:1)))});
new ResizeObserver(()=>{if(S.tab==='freq'&&fsvg.clientWidth&&(!FL||Math.abs(FL.W-fsvg.clientWidth)>1)){hideTip();freqDraw(true)}}).observe(freqEl);

/* ===================================================================== tabs */
const TABS=[['map','tabMap'],['orb','tabOrb'],['freq','tabFreq']];
function setTab(t){S.tab=t;hideTip();
  document.querySelectorAll('[data-tab]').forEach(x=>x.hidden=x.dataset.tab!==t);
  TABS.forEach(([k,id])=>{const b=$(id),on=k===t;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1});
  /* the tooltip and the playback date travel with the view that is showing */
  const host=t==='orb'?orbEl:t==='freq'?freqEl:mapEl;host.appendChild(tip);host.appendChild($('pbDate'));
  if(t==='map'){pxS=0;render(false);sizeLegend()}
  else if(t==='orb'){oDirty=true;orbPlace();update()}
  else{FL=null;fKey='';update()}
  wake()}
TABS.forEach(([k,id])=>$(id).addEventListener('click',()=>setTab(k)));
$('tabs').addEventListener('keydown',k=>{const st={ArrowLeft:-1,ArrowRight:1}[k.key];if(!st)return;
  const i=(TABS.findIndex(([t])=>t===S.tab)+st+TABS.length)%TABS.length;setTab(TABS[i][0]);$(TABS[i][1]).focus()});

/* ===================================================================== view options */
seg($('viewSeg'),'v',setView);
if(!hasD3){$('viewSeg').querySelector('[data-v=globe]').disabled=true;$('viewSeg').title='Globe view unavailable: its map library did not load'}
toggle($('spin'),S.spin,v=>{S.spin=v;wake()});
seg($('scale'),'s',v=>{S.discScale=v;applySizes()});
toggle($('tung'),S.tunguska,v=>{S.tunguska=v;el.tgG.style.display=el.tgLab.style.display=v?'':'none';if(!v&&S.cur===el.tgC)hideTip()});
toggle($('wonly'),S.wikiOnly,v=>{S.wikiOnly=v;update()});
toggle($('reliable'),S.reliableOnly,v=>{S.reliableOnly=v;update()});

/* ===================================================================== playback */
/* a continuous playhead in data years; past events remain (dimming) or fade out */
function setPlayUI(){const pb=S.pb,b=$('pbPlay'),ended=pb.on&&!pb.playing&&pb.p>=pb.B;
  b.textContent=pb.playing?'❚❚ Pause':ended?'↻ Replay':pb.on?'▶ Resume':'▶ Play';
  b.setAttribute('aria-label',pb.playing?'Pause playback':ended?'Replay from the start':'Play through time');
  $('pbStop').hidden=!pb.on;$('pbDate').hidden=!pb.on}
let fxItems=[];
function clearFx(){clearApproach();const div=discDiv();fxItems.forEach(it=>{if(it.el)it.el.remove();if(it.type==='pop')M.dotByI[it.i].setAttribute('r',(M.ev[it.i].r/div).toFixed(3))});fxItems=[]}
/* cursor into byYr: index of the first event later than year y */
function seek(y){const {ev,byYr}=M;let lo=0,hi=byYr.length;while(lo<hi){const m=(lo+hi)>>1;if(ev[byYr[m]].yr<=y)lo=m+1;else hi=m}S.pb.ci=lo}
function pbSync(){const pb=S.pb,d=TR.dom;
  pb.lo=pb.mode==='fade'?Math.max(pb.A,pb.p-PLAY.trail):pb.A;
  TR.override=[pb.lo,pb.p];TR.set(Math.max(0,d.toVal(pb.lo)),Math.min(SLIDER_MAX,Math.max(Math.max(0,d.toVal(pb.lo)),d.toVal(pb.p))));
  update();$('pbDate').textContent=fmtYM(Math.min(pb.p,M.last.yr));setPlayUI()}
function pbStart(){const pb=S.pb;
  if(!pb.on){pb.saved=[TR.a,TR.b];pb.A=TR.openLo?M.first.yr:TR.dom.fromVal(TR.a);pb.B=TR.openHi?M.last.yr+0.001:TR.dom.fromVal(TR.b);
    pb.p=pb.A;pb.on=true;svg.classList.add('playing');hideTip();seek(pb.A)}
  else if(pb.p>=pb.B){pb.p=pb.A;clearFx();seek(pb.A)}
  pb.playing=true;pbSync();wake()}
function pbPause(){S.pb.playing=false;setPlayUI();update()}
function pbExit(restore){const pb=S.pb;if(!pb.on)return;pb.on=false;pb.playing=false;clearFx();orbFrame();svg.classList.remove('playing');
  TR.override=null;if(restore&&pb.saved)TR.set(pb.saved[0],pb.saved[1]);pb.saved=null;update();setPlayUI()}
const approach=new Map();   /* event index -> {g,dot,tail} while the object is on its way */
function clearApproach(){approach.forEach(a=>a.g.remove());approach.clear()}
function orbFrame(){
  const pb=S.pb,{ev}=M,k=auPx()/1000,[kmin,kmax]=ER.bounds(),seen=new Set();
  if(pb.on){
    /* objects due to arrive within the approach window, drawn along their orbits */
    for(const i of M.orbIdx){const e=ev[i],o=e.orb;if(o.cls==='hyp')continue;
      const dtY=e.yr-pb.p;if(dtY<=0||dtY>ORB.approachYears)continue;
      if(!ER.has(e.kt)||(S.wikiOnly&&!e.notable)||(S.reliableOnly&&!e.rel))continue;
      seen.add(i);let a=approach.get(i);
      if(!a){const g=document.createElementNS(NS,'g');g.setAttribute('class','appr '+o.cls);
        g.innerHTML='<polyline class="tail"/><circle class="obj"/>';oel.fx.appendChild(g);a={g,tail:g.firstChild,dot:g.lastChild};approach.set(i,a)}
      const days=-dtY*365.25,pts=[];
      for(let s=0;s<=ORB.tailSteps;s++){const r=orbitPosAt(o,days-s*ORB.tailDays/ORB.tailSteps);pts.push((r[0]*1000).toFixed(0)+','+(-r[1]*1000).toFixed(0))}
      a.tail.setAttribute('points',pts.join(' '));const p0=pts[0].split(',');
      a.dot.setAttribute('cx',p0[0]);a.dot.setAttribute('cy',p0[1]);a.dot.setAttribute('r',(3.2/k).toFixed(1))}
  }
  approach.forEach((a,i)=>{if(!seen.has(i)){a.g.remove();approach.delete(i)}});
  orbPlace();
}
function spawn(e,i,now){
  if(!reduceMotion){const rmax=FX.ringBase+FX.ringPerDecade*Math.log10(Math.max(e.kt,ENERGY.min)/ENERGY.min);
    for(let j=0;j<FX.rings(e.kt);j++){const r=document.createElementNS(NS,'circle');r.setAttribute('class','ring '+(e.day?'d':'n'));r.style.display='none';el.fx.appendChild(r);
      fxItems.push({type:'ring',el:r,i,t0:now+j*FX.ringStaggerMs,dur:FX.ringMs,rmax})}
    fxItems.push({type:'pop',i,t0:now,dur:FX.popMs})}
  if(e.orb&&e.orb.cls!=='hyp'&&!reduceMotion&&(!S.reliableOnly||e.rel)){const r=document.createElementNS(NS,'circle');r.setAttribute('class','ring oring '+e.orb.cls);r.style.display='none';oel.fx.appendChild(r);
    fxItems.push({type:'oring',el:r,i,t0:now,dur:FX.ringMs})}
  if(e.notable){const t=document.createElementNS(NS,'text');t.setAttribute('class','flab');t.textContent=e.notable.label;el.fxLab.appendChild(t);
    fxItems.push({type:'lab',el:t,i,t0:now,dur:FX.labelMs});S.pb.slowAt=now}
}
/* advances the playhead and animates effects; returns whether it needs another frame */
function playFrame(now,dt){
  const pb=S.pb,{ev,byYr,dotByI,onPrev}=M;
  if(pb.on&&pb.playing){
    const mul=PLAY.slowTo+(1-PLAY.slowTo)*Math.min(1,(now-pb.slowAt)/PLAY.slowMs),prev=pb.p;
    pb.p=Math.min(pb.B,pb.p+dt/1000*PLAY.yearsPerSec*pb.speed*mul);
    const [kmin,kmax]=ER.bounds();
    let ci=pb.ci;while(ci<byYr.length&&ev[byYr[ci]].yr<=pb.p){const i=byYr[ci],e=ev[i];
      if(e.yr>prev&&ER.has(e.kt)&&(!S.wikiOnly||e.notable))spawn(e,i,now);ci++}
    pb.ci=ci;
    pbSync();if(pb.p>=pb.B){pb.playing=false;setPlayUI();update()}
  }
  if(S.tab==='orb'&&(pb.on||approach.size))orbFrame();
  if(!fxItems.length)return pb.playing||approach.size>0;
  const div=discDiv();
  fxItems=fxItems.filter(it=>{const k=(now-it.t0)/it.dur,c=dotByI[it.i],e=ev[it.i],vis=e.vis&&onPrev[it.i]===1;
    if(it.type==='pop'){if(k>=1){c.setAttribute('r',(e.r/div).toFixed(3));return false}
      const q=Math.max(0,k);c.setAttribute('r',(e.r/div*(0.15+0.85*(1-(1-q)**3))*(1+0.45*Math.sin(Math.PI*q))).toFixed(3));return true}
    if(k>=1){it.el.remove();return false}
    if(it.type==='oring'){const kk=auPx()/1000,rE=e.orb.rE;setS(it.el,'display',S.tab==='orb'&&M.orbOn[it.i]===1?'':'none');
      it.el.setAttribute('cx',(rE[0]*1000).toFixed(0));it.el.setAttribute('cy',(-rE[1]*1000).toFixed(0));
      it.el.setAttribute('r',((4+(1-(1-k)**2)*22)/kk).toFixed(1));it.el.style.opacity=((1-k)*0.9).toFixed(3);return true}
    if(it.type==='ring'){if(k<0||!vis){setS(it.el,'display','none');return true}
      setS(it.el,'display','');it.el.setAttribute('cx',n1(e.gx));it.el.setAttribute('cy',n1(e.gy));
      it.el.setAttribute('r',((e.r+(1-(1-k)**2)*it.rmax)/div).toFixed(3));it.el.setAttribute('stroke-width',((1-k)*2.2+0.3).toFixed(2));it.el.style.opacity=((1-k)*0.9).toFixed(3);return true}
    /* label, in screen space */
    setS(it.el,'display',vis?'':'none');const q=screenOf(e);it.el.setAttribute('x',n1(q[0]+e.r+5));it.el.setAttribute('y',n1(q[1]-e.r-3));
    it.el.style.opacity=(k<0.08?k/0.08:k>0.8?(1-k)/0.2:1).toFixed(3);return true});
  return true;
}
$('pbPlay').addEventListener('click',()=>S.pb.playing?pbPause():pbStart());
$('pbStop').addEventListener('click',()=>pbExit(true));
seg($('pbSpeed'),'x',v=>{S.pb.speed=+v});
seg($('pbMode'),'m',v=>{S.pb.mode=v;if(S.pb.on)pbSync()});

/* ===================================================================== animation loop: runs only while something moves */
let rafOn=false,lastT=0;
function wake(){if(!rafOn){rafOn=true;lastT=0;requestAnimationFrame(tick)}}
function tick(t){
  const dt=lastT?Math.min(80,t-lastT):16;lastT=t;
  const spinning=hasD3&&S.tab==='map'&&S.view==='globe'&&S.spin&&!S.hovering&&!mapG.drag&&!S.pinned;
  if(spinning){S.rot=[S.rot[0]+dt*SPIN_DEG_PER_MS,S.rot[1],0];draw.lastMove=t;draw.dirty=true}
  const busy=M.ev.length?playFrame(t,dt):false,pending=S.tab==='map'?flushRender(t):false;
  if(spinning||busy||pending)requestAnimationFrame(tick);else rafOn=false}

/* ===================================================================== dataset */
function energyDomain(maxKt){
  const top=Math.max(ENERGY.maxAtLeast,maxKt*ENERGY.headroom),L0=Math.log10(ENERGY.min),L1=Math.log10(top),at=k=>(Math.log10(k)-L0)/(L1-L0);
  const topK=Math.round(maxKt);
  return{bins:ENERGY.bins,openMin:0,
    toVal:k=>Math.round(at(k)*SLIDER_MAX),fromVal:v=>10**(L0+(L1-L0)*v/SLIDER_MAX),
    binOf:e=>Math.floor(at(e.kt)*ENERGY.bins),binCenter:i=>10**(L0+(L1-L0)*(i+.5)/ENERGY.bins),
    ticks:[0.05,0.1,0.5,1,5,10,50,100,topK].filter((k,i,a)=>k<=top&&(i===a.length-1||k<topK*0.7))
      .map(k=>({at:at(k),minor:[0.05,0.5,5,50].includes(k),label:k===topK?topK.toLocaleString('en')+' kt':fmtKt(k)})),
    readout:(lo,hi,oL,oH,strict)=>oL&&oH?'<b>All energies</b>':oL?`${strict?'Under':'Up to'} <b>${fmtKt(hi)} kt</b>`:oH?`<b>${fmtKt(lo)} kt</b> and up`:`<b>${fmtKt(lo)}</b> to ${strict?'under ':''}<b>${fmtKt(hi)} kt</b>`,
    valueText:k=>fmtKt(k)+' kilotons',openText:['no minimum','no maximum']};
}
function timeDomain(first,last){
  const T0=Math.min(YEARS.startAtMost,Math.floor(first.yr)),T1=Math.max(YEARS.endAtLeast,Math.floor(last.yr)+1),at=y=>(y-T0)/(T1-T0);
  const ticks=[];for(let y=Math.ceil(T0/YEARS.tickEvery)*YEARS.tickEvery;y<T1;y+=YEARS.tickEvery)if(y>T0)ticks.push({at:at(y),minor:y%YEARS.labelEvery!==0,label:String(y)});
  const startL=fmtYM(first.yr),endL=fmtYM(last.yr);
  return{bins:T1-T0,openMin:-Infinity,lastYear:last.yr,
    toVal:y=>Math.round(at(y)*SLIDER_MAX),fromVal:v=>T0+(T1-T0)*v/SLIDER_MAX,
    binOf:e=>Math.floor(e.yr-T0),binCenter:i=>T0+i+.5,ticks,
    readout:(lo,hi,oL,oH)=>`<b>${oL?startL:fmtYM(lo)}</b> to <b>${oH?endL:fmtYM(hi-0.02)}</b>`,
    valueText:(y,isEnd)=>fmtYM(isEnd?y-0.02:y),openText:['from the start','to the latest']};
}
/* rebuilds only what depends on the data; controls, listeners and view state stay as they are */
function setData(rows,meta){
  pbExit(false);hideTip();clearFx();
  S.data=rows;S.meta=meta;
  const ev=rows.map(([ds,lat,lon,rE,kt,alt,vx,vy,vz])=>{const t=parseUTC(ds),[px,py]=planar(lon,lat);
    const e={ds,lat,lon,rE,kt,alt,vx,vy,vz,px,py,gx:px,gy:py,yr:decYear(t),day:sunUp(t,lat,lon),u:unitVec(lon,lat),vis:true,r:discR(kt),notable:notableOf(ds)};
    e.orb=orbitOf(e,t);e.rel=reliableOrbit(e);return e});
  const first=ev.reduce((a,b)=>b.ds<a.ds?b:a),last=ev.reduce((a,b)=>b.ds>a.ds?b:a),big=ev.reduce((a,b)=>b.kt>a.kt?b:a);
  /* largest first, so smaller discs sit on top and stay hoverable */
  const order=ev.map((e,i)=>i).sort((a,b)=>ev[b].kt-ev[a].kt);
  el.dots.innerHTML=order.map(i=>{const e=ev[i];return `<circle class="ev ${e.day?'d':'n'}${e.notable?' w':''}" id="ev${i}" data-i="${i}"/>`}).join('');
  const dotByI=[];el.dots.querySelectorAll('.ev').forEach(c=>dotByI[+c.dataset.i]=c);
  /* origin view: one path per orbit (largest first), an arrival marker on Earth's orbit, and a dot on the direction chart */
  const orbIdx=order.filter(i=>ev[i].orb);
  oel.orbs.innerHTML=orbIdx.map(i=>{const o=ev[i].orb;return `<path class="orb ${o.cls}" id="orb${i}" d="${ptsPath(o.pts,o.cls!=='hyp')}"/>`}).join('');
  oel.imp.innerHTML=orbIdx.map(i=>{const o=ev[i].orb;return `<circle class="imp ${o.cls}" cx="${(o.rE[0]*1000).toFixed(0)}" cy="${(-o.rE[1]*1000).toFixed(0)}" r="1"/>`}).join('');
  skyG.innerHTML=orbIdx.map(i=>{const e=ev[i],o=e.orb;return `<circle class="sk ${o.cls}" data-i="${i}" cx="${n1(skyX(o.elong))}" cy="${n1(skyY(o.beta))}" r="${(2+1.4*Math.log10(Math.max(e.kt,ENERGY.min)/ENERGY.min)).toFixed(1)}"/>`}).join('');
  const orbPaths=[],impDots=[],skyDots=[];
  [...oel.orbs.children].forEach((p,k)=>orbPaths[orbIdx[k]]=p);[...oel.imp.children].forEach((p,k)=>impDots[orbIdx[k]]=p);[...skyG.children].forEach((p,k)=>skyDots[orbIdx[k]]=p);
  clearApproach();oDirty=true;
  M={ev,dotByI,first,last,big,byYr:ev.map((e,i)=>i).sort((a,b)=>ev[a].yr-ev[b].yr),
    onPrev:new Uint8Array(ev.length).fill(2),opPrev:new Float32Array(ev.length).fill(-1),
    orbIdx,orbOn:new Uint8Array(ev.length).fill(2),orbOp:new Float32Array(ev.length).fill(-2),orbPaths,impDots,skyDots};
  el.bigLab.textContent=big.ds.startsWith('2013-02-15')?'Chelyabinsk, 2013':'Largest, '+big.ds.slice(0,4);
  ER.setDomain(energyDomain(big.kt),ev);TR.setDomain(timeDomain(first,last),ev);thinTicks(narrow);
  const count=ev.length.toLocaleString('en');
  $('fAllL').textContent=`of all ${count} recorded with a location`;
  $('dataNote').textContent=`${count} events with a reported location, ${fmtDay(first.ds)} to ${fmtDay(last.ds)}; ${meta.label}`;
  $('dataRead').textContent=`${count} events · latest ${fmtDay(last.ds)}`;
  $('dataSrc').textContent=meta.label;
  $('resetData').hidden=!meta.custom;
  draw.placedView='';draw.placedDiv=0;
  render(false);sizeLegend();update();setPlayUI();wake();
}

/* ===================================================================== data refresh: the viewer opens NASA's API and hands the JSON back */
const DATE_RE=/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;
const BUILTIN_META={custom:false,label:`built-in snapshot, NASA API pulled ${BUILT_PULLED}`};
function parseApi(txt){
  let j;try{j=JSON.parse(txt.trim())}catch(e){throw new Error('That is not valid JSON. Make sure you saved or copied the raw response from the NASA tab.')}
  const F=j&&j.fields,R=j&&j.data;
  if(!Array.isArray(F)||!Array.isArray(R))throw new Error('This JSON does not look like a response from NASA’s fireball API.');
  const need=['date','lat','lat-dir','lon','lon-dir','energy','impact-e'],miss=need.filter(n=>F.indexOf(n)<0);
  if(miss.length)throw new Error('Missing fields: '+miss.join(', ')+'. Use the link above, which asks for locations.');
  const [iD,iLa,iLd,iLo,iLod,iE,iK]=need.map(n=>F.indexOf(n));
  /* optional: altitude and entry velocity, used for the origin view */
  const [iA,iX,iY,iZ]=['alt','vx','vy','vz'].map(n=>F.indexOf(n));
  const opt=(r,ix)=>{if(ix<0||r[ix]==null)return null;const v=parseFloat(r[ix]);return Number.isFinite(v)?v:null};
  const rows=[];
  for(const r of R){
    const ds=String(r[iD]),la=parseFloat(r[iLa]),lo=parseFloat(r[iLo]),rE=parseFloat(r[iE]),kt=parseFloat(r[iK]);
    if(!DATE_RE.test(ds)||![la,lo,rE,kt].every(Number.isFinite)||la>90||lo>180||kt<=0)continue;
    const vel=[opt(r,iX),opt(r,iY),opt(r,iZ)],hasV=vel.every(v=>v!=null);
    rows.push([ds,Math.round(la*(r[iLd]==='S'?-1:1)*10)/10,Math.round(lo*(r[iLod]==='W'?-1:1)*10)/10,rE,kt,opt(r,iA),...(hasV?vel:[null,null,null])]);
  }
  if(!rows.length)throw new Error('No usable events were found in this file.');
  return rows.sort((a,b)=>a[0]<b[0]?-1:1);
}
const latestOf=rows=>rows.reduce((m,r)=>r[0]>m?r[0]:m,'');
function dataMsg(cls,text){const m=$('dataMsg');m.className=cls;m.textContent=text}
function loadText(txt){
  try{
    const rows=parseApi(txt),prev=S.data,prevLatest=latestOf(prev);
    const added=rows.filter(r=>r[0]>prevLatest).length,diff=rows.length-prev.length,when=today();
    let saved=false;try{localStorage.setItem(STORE_KEY,JSON.stringify({rows,loaded:when}));saved=true}catch(e){}
    setData(rows,{custom:true,label:`refreshed by you from the NASA API on ${when}`+(saved?' (kept in this browser)':'')});
    dataMsg('ok',`Loaded ${rows.length.toLocaleString('en')} events, latest ${fmtDay(latestOf(rows))}. ${added?`${added} newer than the previous data`:'No events newer than the previous data'}${diff!==added?`; total changed by ${diff>=0?'+':''}${diff} (NASA also revises older entries)`:''}.${saved?'':' This browser would not store it, so it lasts until you reload.'}`);
    $('paste').value='';
  }catch(err){dataMsg('bad',err.message)}
}
const readFile=fl=>fl.text().then(loadText,()=>dataMsg('bad','That file could not be read.'));
$('apiLink').href=API;
$('fileIn').addEventListener('change',e=>{const fl=e.target.files&&e.target.files[0];if(fl)readFile(fl);e.target.value=''});
const drop=$('drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>{const fl=e.dataTransfer.files&&e.dataTransfer.files[0];if(fl)readFile(fl);else{const t=e.dataTransfer.getData('text');if(t)loadText(t)}});
$('pasteGo').addEventListener('click',()=>{const t=$('paste').value;if(t.trim())loadText(t);else dataMsg('bad','Paste the JSON first.')});
$('resetData').addEventListener('click',()=>{try{localStorage.removeItem(STORE_KEY)}catch(e){}setData(BUILTIN,BUILTIN_META);dataMsg('ok','Back to the built-in data.')});

/* ===================================================================== download the events currently shown, in NASA's layout so the file can be loaded back */
(async()=>{let dl=null;try{dl=await window.claude?.use?.('downloads')}catch(e){}
  const btn=$('dlBtn'),msg=$('dlMsg');
  if(!dl)return;
  btn.hidden=false;
  btn.addEventListener('click',async()=>{
    const F=['date','energy','impact-e','lat','lat-dir','lon','lon-dir','alt','vx','vy','vz'],str=v=>v==null?null:String(v);
    const rows=S.shown.slice().sort((a,b)=>a.ds<b.ds?1:-1).map(e=>[e.ds,String(e.rE),String(e.kt),Math.abs(e.lat).toFixed(1),e.lat>=0?'N':'S',Math.abs(e.lon).toFixed(1),e.lon>=0?'E':'W',str(e.alt),str(e.vx),str(e.vy),str(e.vz)]);
    const body={note:`Bolide events exported ${today()} from the Bolide events page. Source: NASA JPL CNEOS fireball data (${S.meta.label}). Filters: ${S.shownDesc}.`,count:String(rows.length),fields:F,data:rows};
    const d=new Date(),stamp=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    msg.textContent='';
    try{await dl.save({filename:`bolide-events-${stamp}-${rows.length}.json`,data:JSON.stringify(body,null,1)});msg.textContent='Saved.'}
    catch(err){const c=err&&err.code;
      msg.textContent=c==='declined'?'Download cancelled.':c==='rate_limited'?'A download prompt is already open; try again in a moment.':c==='host_unavailable'?'This app can’t save files; open the page in a browser to download.':'Downloads aren’t available here.';
      if(['unavailable','not_granted','capability_disabled','capability_removed'].includes(c))btn.hidden=true}
  });
})();

/* ===================================================================== detailed Antarctica (amCharts geodata, plain lon/lat GeoJSON); the sketch stays if this fails */
import('https://cdn.jsdelivr.net/npm/@amcharts/amcharts5-geodata@5.1.6/worldLow.js').then(m=>{
  const g=m.default||m.map,aq=g&&g.features.find(x=>x.id==='AQ'||(x.properties&&x.properties.id==='AQ'));
  if(!aq)return;
  const polys=aq.geometry.type==='Polygon'?[aq.geometry.coordinates]:aq.geometry.coordinates;
  const rings=[];polys.forEach(p=>p.forEach(r=>rings.push(r)));if(!rings.length)return;
  const minLat=Math.min(...rings.map(r=>Math.min(...r.map(q=>q[1]))));
  ant.flat=rings.map(ringPath).join('');ant.capFlat='';
  /* the source stops short of the pole: close the gap with a polar cap */
  if(minLat>-89.5){const top=minLat+0.4,a=[],c=[];for(let x=-180;x<=180;x+=5)a.push([x,top]);a.push([180,-90],[-180,-90]);ant.capFlat=ringPath(a);
    for(let x=180;x>=-180;x-=5)c.push([x,top]);rings.push(c)}
  ant.rings=rings;globeGeo.ant=null;draw.base='';render(false);
}).catch(()=>{});

/* ===================================================================== start: a refresh saved in this browser wins if it is at least as recent as the built-in data */
let start=BUILTIN,startMeta=BUILTIN_META;
try{const s=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  if(s&&Array.isArray(s.rows)&&s.rows.length>=1&&s.rows.every(r=>Array.isArray(r)&&(r.length===5||r.length===9)&&DATE_RE.test(r[0])&&r.slice(1,5).every(Number.isFinite)&&r.slice(5).every(v=>v==null||Number.isFinite(v)))&&latestOf(s.rows)>=latestOf(BUILTIN)){
    start=s.rows;startMeta={custom:true,label:`refreshed by you from the NASA API on ${String(s.loaded).replace(/[<>&"']/g,'')} (kept in this browser)`}}
}catch(e){}
setViewBox();svg.classList.toggle('globe',S.view==='globe');$('mapHint').textContent=HINT[S.view];
setData(start,startMeta);
setTab('map');
}
