/* Only bounded HTTPS requests for public snapshots, never sending user text. */
const ConnyCatalog=(()=>{
 'use strict';
 const SITE='https://www.contauto.it', ROOT=SITE+'/auto/nuove-pronta-consegna%2Busate%2Bkm0/caserta/';
 const RAW='https://raw.githubusercontent.com/leleconte/conny-preview/main/inventory.json';
 const norm=ConnyNLU.norm,dash=ConnyNLU.slug,has=(s,x)=>ConnyNLU.has(norm(s),norm(x));
 const money=v=>v.toLocaleString('it-IT')+' euro';
 const PUBLIC_MAX_AGE=30*60*1000, FEED_MAX_AGE=5*60*1000;
 const source2008='https://www.peugeot.it/content/dam/peugeot/italy/b2c/our-range/info-and-price-pdf/2008.pdf#page=4';
 const list2008=[['Style','Benzina 100 CV','benzina','100',28600],['Style','Hybrid 110 CV','hybrid','110',31420],['Style','Elettrica 156 CV','bev','156',39600],['Allure Plus','Benzina 100 CV','benzina','100',30700],['Allure Plus','Hybrid 110 CV','hybrid','110',33520],['Allure Plus','Hybrid 145 CV','hybrid','145',34720],['Allure Plus','Elettrica 156 CV','bev','156',41450],['Lumiere','Benzina 100 CV','benzina','100',31050],['Lumiere','Hybrid 110 CV','hybrid','110',33870],['Lumiere','Hybrid 145 CV','hybrid','145',35070],['Lumiere','Elettrica 156 CV','bev','156',41800],['GT Plus','Hybrid 145 CV','hybrid','145',36820],['GT Plus','Elettrica 156 CV','bev','156',42550]];
 function listPrice(ctx,q){
   if(ctx.group?.brand!=='Peugeot'||ctx.group.model!=='2008'||ctx.year&&ctx.year!=='2026'&&ctx.year!=='2027')return null;
   // Official current range uses Plus trims; never silently equate an old trim to a new one.
   const target=ctx.trim==='allure'?'allure plus':ctx.trim==='gt'?'gt plus':ctx.trim;
   const entries=list2008.filter(r=>(!target||norm(r[0])===target)&&(!ctx.fuel||r[2]===ctx.fuel)&&(!ctx.motor||r[3]===ctx.motor));
   if(!entries.length)return null;
   const intro='Peugeot 2008 nuova: ultimo riferimento di listino del 1 dicembre 2026 (da riconfermare)'+(['allure','gt'].includes(ctx.trim)?' (la gamma nuova prevede '+(ctx.trim==='gt'?'GT Plus':'Allure Plus')+')':'')+':';
   const groups=new Map();for(const [trim,motor,, ,price] of entries){if(!groups.has(trim))groups.set(trim,[]);groups.get(trim).push([motor,price]);}
   const lines=[...groups].map(([t,vals])=>{if(!ctx.trim&&!ctx.fuel&&!ctx.motor){const v=vals.reduce((a,b)=>a[1]<=b[1]?a:b);return t+': da '+money(v[1])+' ('+v[0]+')';}return t+': '+vals.map(([m,p])=>m+' '+money(p)).join('; ');});
   return {text:intro+'\n'+lines.join('\n')+'\nDati di listino storici, IVA inclusa, IPT e bollo esclusi; non sono prezzi attuali verificati né offerte di stock.',links:[{label:'Listino ufficiale Peugeot',url:source2008}]};
 }

 let snapshot=null,lastAttempt=0,inflight=null;
 const detail=/^https:\/\/www\.contauto\.it\/auto\/(?:nuove-pronta-consegna|usate|km0|km-zero|km-0)\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[0-9]+\/$/i;
 function safePhoto(raw){
   // Only first-party mirrored photos are embedded; external images are click-to-open.
   if(typeof raw!=='string'||raw.length>1500)return '';
   if(/^images\/[0-9]+\.(?:jpg|jpeg|webp|png)$/i.test(raw))return raw;
   try{const u=new URL(raw);return u.protocol==='https:'&&['www.contauto.it','contauto.it','cdn.dealerk.it','cdnwp.dealerk.com','webspark-assets.dealerk.com'].includes(u.hostname)&&!u.username&&!u.password&&(!u.port||u.port==='443')?u.href:''}catch{return ''}
 }
 function validate(s){
   if(!s||typeof s.checkedAt!=='string'||!Number.isFinite(Date.parse(s.checkedAt))||Date.parse(s.checkedAt)>Date.now()+60000||!Array.isArray(s.vehicles)||s.vehicles.length>3000||s.source!==ROOT||typeof s.complete!=='boolean')return null;
   // This static deployment has no authenticated inventory feed. All entries are public listings.
   const authoritative=false;
   const seen=new Set(),rows=[];
   for(const r of s.vehicles){
     if(!r||!detail.test(r.url)||!/^\d+$/.test(r.id)||!r.url.endsWith('/'+r.id+'/')||seen.has(r.id)||!['nuovo','usato','km0'].includes(r.condition)||!['listed','incoming','reserved','sold','available','unknown'].includes(r.status)||!['brand','model','title','version','fuel','km','year'].every(k=>typeof r[k]==='string'&&r[k].length<=200)||!(r.price===null||Number.isInteger(r.price)&&r.price>=1000&&r.price<=5000000))return null;
     if(!/^[a-z0-9-]+$/.test(r.brand)||!/^[a-z0-9-]+$/.test(r.model))return null;
     const path=r.url.split('/');if(path[6]!==r.brand||path[7]!==r.model)return null;
     const status=r.status==='available'&&!authoritative?'listed':r.status;
     const verifiedAt=Date.parse(r.verifiedAt||'');
     if(status==='available'&&(!Number.isFinite(verifiedAt)||Math.abs(Date.parse(s.checkedAt)-verifiedAt)>FEED_MAX_AGE))return null;
     seen.add(r.id);rows.push({...r,status,body:typeof r.body==='string'?r.body.slice(0,100):'',gearbox:typeof r.gearbox==='string'?r.gearbox.slice(0,100):'',seats:Number.isInteger(r.seats)&&r.seats>=1&&r.seats<=20?r.seats:null,image:safePhoto(r.image),neopatentati:r.neopatentati===true});
   }
   return {checkedAt:s.checkedAt,source:ROOT,complete:s.complete,coverage:Array.isArray(s.coverage)?s.coverage.filter(x=>typeof x==='string'&&/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(x)).slice(0,1000):[],conditionCoverage:Array.isArray(s.conditionCoverage)?s.conditionCoverage.filter(x=>['usato','km0','nuovo'].includes(x)):[],authoritative,vehicles:rows};
 }
 function setSnapshot(s){const v=validate(s);if(v&&(!snapshot||Date.parse(v.checkedAt)>=Date.parse(snapshot.checkedAt)))snapshot=v;return Boolean(v)}
 function clearSnapshot(){snapshot=null;lastAttempt=0;}
 async function refresh(){
   if(typeof fetch!=='function')return;
   if(inflight)return inflight;
   // Same public resource for every user; single-flight and a bounded refresh interval.
   if(Date.now()-lastAttempt<30000)return;lastAttempt=Date.now();
   const get=async (u,accept=setSnapshot)=>{let timer;try{const controller=new AbortController();timer=setTimeout(()=>controller.abort(),3500);const r=await fetch(u,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,redirect:'error'});if(r.ok){const t=await r.text();if(t.length<2500000)accept(JSON.parse(t))}}catch{}finally{clearTimeout(timer)}};
   inflight=Promise.all([get('./inventory.json'),get(RAW+'?v='+Math.floor(Date.now()/30000)),get('./range.json',setRangeSnapshot),get(RANGE_RAW+'?v='+Math.floor(Date.now()/30000),setRangeSnapshot)]);try{await inflight}finally{inflight=null}
 }
 // Public dealer list price snapshot. Never treat a list price as a stock offer.
 const RANGE_RAW='https://raw.githubusercontent.com/leleconte/conny-preview/main/range.json';
 const RANGE_MAX_AGE=72*60*60*1000;
 let rangeSnapshot=[];
 const rangeURL=/^https:\/\/www\.contauto\.it\/auto\/nuove\/(?:peugeot|citroen|skoda|byd|changan|leapmotor|omoda|jaecoo)\/[a-z0-9-]+\/[a-z0-9-]+\/20\d\d\/$/;
 function setRangeSnapshot(data){
   if(data?.schema!==1||!Array.isArray(data.records)||data.records.length>600)return false;
   const records=[],seen=new Set();
   for(const r of data.records){
     const m=ConnyNLU.rows.find(x=>x.key===r?.key);
     if(!m||typeof r.version!=='string'||!r.version.length||r.version.length>160||!rangeURL.test(r.url)||!r.url.includes('/nuove/'+dash(m.brand)+'/')||!Number.isInteger(r.price)||r.price<1000||r.price>5000000||!Object.hasOwn(ConnyNLU.fuelName,r.fuel)||!['','manuale','automatico'].includes(r.gear)||r.rangeKm!==null&&(!Number.isInteger(r.rangeKm)||r.rangeKm<10||r.rangeKm>1500)||r.seats!==null&&(!Number.isInteger(r.seats)||r.seats<2||r.seats>9)||!Number.isFinite(Date.parse(r.checkedAt))||Date.parse(r.checkedAt)>Date.now()+60000)return false;
     const id=r.url+'|'+r.key+'|'+r.fuel+'|'+r.version;if(seen.has(id))return false;
     seen.add(id);records.push({...r});
   }
   const merged=new Map(rangeSnapshot.map(r=>[r.url+'|'+r.key+'|'+r.fuel+'|'+r.version,r]));
   // Prefer newer complete snapshots, never overwrite a new brand observation with an older one.
   const latestByBrand=new Map();
   for(const r of records){const b=r.url.split('/')[5];latestByBrand.set(b,Math.max(latestByBrand.get(b)||0,Date.parse(r.checkedAt)));}
   for(const [b,t] of latestByBrand){
     const existing=rangeSnapshot.filter(r=>r.url.split('/')[5]===b);
     if(existing.some(r=>Date.parse(r.checkedAt)>t))continue;
     for(const [id,r] of merged)if(r.url.split('/')[5]===b)merged.delete(id);
     for(const r of records.filter(r=>r.url.split('/')[5]===b))merged.set(r.url+'|'+r.key+'|'+r.fuel+'|'+r.version,r);
   }
   rangeSnapshot=[...merged.values()];return true;
 }
 function clearRangeSnapshot(){rangeSnapshot=[];}
 // Economic calculations may keep a technical record but never reuse an expired list price.
 function costRows(){return rangeSnapshot.map(r=>({...r,price:rangeFresh(r)?r.price:null,kind:'listino',condition:'nuovo'}));}

 function rangeFresh(r){const age=Date.now()-Date.parse(r.checkedAt);return age>=-60000&&age<=RANGE_MAX_AGE;}
 function shortlist(p,profile){
   const choices=ConnyNLU.recommend(p),models=new Map(choices.map(m=>[m.key,m]));
   const selectedConditions=p.conditions?.length?p.conditions:['nuovo','usato','km0'];
   const daily=profile.dailyKm,charge=profile.charge,road=profile.use==='strada',city=profile.use==='citta';
   const people=profile.people||1;
   const needsCharge=f=>f==='bev'||f==='plug-in'||f==='reev';
   const batteryNeed=daily===null||daily===undefined?null:daily/(road?0.60:city?0.80:0.70);
   const fit=(r,m)=>{
     if(!m||!Number.isInteger(r.price)||p.budget!==null&&p.budget!==undefined&&r.price>p.budget)return false;
     if(p.fuel&&!ConnyNLU.fuelCompatible(p.fuel,[r.fuel])||p.excludedFuel&&ConnyNLU.fuelCompatible(p.excludedFuel,[r.fuel]))return false;
     if(p.gear&&r.gear!==p.gear||p.trim&&!has(r.version,p.trim)||p.year&&!r.version.includes(p.year)||p.motor&&!has(r.version,p.motor))return false;
     if(r.seats!==null&&r.seats<people||people>=5&&(!r.seats||r.seats<people))return false;
     if(p.categories.includes('neopatentati')&&!r.neopatentati)return false;
     if(p.categories.includes('efficiente')&&!p.fuel&&!['full-hybrid','hybrid','bev','plug-in','reev'].includes(r.fuel))return false;
     if(r.condition==='nuovo'&&p.maxKm!==null&&p.maxKm!==undefined&&r.kind==='listing'&&(r.km===null||r.km>p.maxKm))return false;
     if(r.fuel==='bev'){
       if(charge==='no'&&!p.fuel)return false;
       if(batteryNeed!==null&&(!r.rangeKm||r.rangeKm<batteryNeed))return false;
     }
     return true;
   };
   const rows=[];
   if(selectedConditions.includes('nuovo')&&p.maxKm===null&&!p.year&&!p.categories.includes('neopatentati'))for(const r of rangeSnapshot){
     const m=models.get(r.key);if(!rangeFresh(r)||!m)continue;
     const offer={...r,condition:'nuovo',kind:'listino',neopatentati:false};if(fit(offer,m))rows.push({...offer,model:m});
   }
   // The public listings must be freshly observed, priced, and not reserved/sold.
   if(freshState().fresh)for(const r of snapshot.vehicles){
     if(!selectedConditions.includes(r.condition)||!['listed','available'].includes(r.status)||r.price===null)continue;
     const m=choices.find(v=>sameModel(r,v));if(!m)continue;
     if(p.maxKm!==null&&p.maxKm!==undefined&&(kmOf(r)===null||kmOf(r)>p.maxKm))continue;
     if(p.year&&!r.year.includes(p.year))continue;
     // Used vehicles may be older than the new range: never apply new WLTP figures to them.
     // A quoted BEV range is required when the user gave a daily distance.
     const rFuel=fuelOf(r),seats=r.seats||null;
     const offer={key:m.key,price:r.price,version:r.version,url:r.url,fuel:rFuel,rangeKm:null,gear:gearboxOf(r),seats,kind:'listing',condition:r.condition,km:kmOf(r),checkedAt:snapshot.checkedAt,neopatentati:r.neopatentati};
     if(fit(offer,m))rows.push({...offer,model:m});
   }
   function score(r){
     const f=r.fuel;let n=0;
     if(charge==='yes'&&f==='bev')n+=city?52:road?36:48;
     else if(f==='bev'&&charge==='public')n+=city?33:18;
     if(f==='plug-in')n+=charge==='yes'&&r.rangeKm&&daily!=null&&daily<=r.rangeKm*0.70?51:charge==='yes'?20:-12;
     if(f==='reev')n+=charge==='yes'?20:5;
     if(f==='full-hybrid')n+=city||!road?40:23;
     if(f==='hybrid')n+=city||!road?30:20;
     if(f==='diesel')n+=road&&daily>=70?55:road?31:daily>=70?20:-15;
     if(f==='benzina')n+=daily!==null&&daily<=40?22:road&&daily>=90?0:12;
     if(f==='bev'&&r.rangeKm&&daily!=null)n+=Math.min(16,(r.rangeKm-batteryNeed)/20);
     if(p.categories.includes('berlina')&&r.model.categories.includes('berlina3'))n+=30;
     if(people>=3&&r.model.categories.includes('famiglia'))n+=14;
     if(people>=5&&r.seats>=people)n+=8;
     if(city&&r.model.categories.includes('city'))n+=12;
     if(road&&r.model.categories.includes('station wagon'))n+=10;
     if(r.kind==='listing')n+=5;
     // Favor value rather than spending the client's entire budget.
     if(p.budget)n+=Math.max(0,20*(1-r.price/p.budget));
     return n;
   }
   rows.sort((a,b)=>score(b)-score(a)||a.price-b.price||a.key.localeCompare(b.key));
   const best=[],seen=new Set();
   for(const r of rows){if(seen.has(r.key))continue;best.push(r);seen.add(r.key);if(best.length===2)break;}
   return best;
 }

 function detect(q,technical=false){const a=ConnyNLU.analyze(q);return a.route==='price'?'price':a.route==='stock'?'stock':'';}
 function condition(q){return ConnyNLU.find(ConnyNLU.normalize(q),ConnyNLU.conds)[0]||'';}
 function fuelOf(r){const x=norm(r.fuel+' '+r.version);if(/\b(reev|range extender)\b/.test(x))return 'reev';if(/\b(phev|plug in|dm i|shs p)\b/.test(x))return 'plug-in';if(/\b(full hybrid|shs h|hev)\b/.test(x))return 'full-hybrid';if(/\b(ibrid[ao]|hybrid|mhev)\b/.test(x))return 'hybrid';if(/\b(elettrica|elettrico|bev|electric)\b/.test(x))return 'bev';if(/\b(diesel|gasolio|bluehdi|tdi)\b/.test(x))return 'diesel';if(/\b(gpl)\b/.test(x))return 'gpl';if(/\b(benzina|puretech|tsi|tgdi)\b/.test(x))return 'benzina';return ''}
 const gearboxOf=r=>{const x=norm(r.gearbox+' '+r.version);if(/\b(manuale|manual|manuali|5 marce|6 marce)\b/.test(x))return 'manuale';if(/\b(automatic[ao]|auto|aut|eat6|eat8|at6|at8|dsg|dct|edcs6|e dcs6|edcs7|cvt|7dct|6dct)\b/.test(x)||fuelOf(r)==='bev')return 'automatico';return ''};
 const kmOf=r=>{const x=String(r.km).match(/^\s*([\d., ]+)\s*(?:km)?\s*$/i);return x?Number(x[1].replace(/[^\d]/g,'')):null};
 function bodyOf(r){
   let q=norm(r.body+' '+r.title+' '+r.version);
   if(/\b(station wagon|wagon|touring|sw|combi)\b/.test(q))return 'station wagon';
   if(/\b(suv|crossover|fuoristrada)\b/.test(q))return 'suv';
   if(/\b(monovolume|multispazio|mpv)\b/.test(q))return 'monovolume';
   if(/\b(furgone|van|commerciale|cassone)\b/.test(q))return 'commerciale';
   if(/\b(berlina tre volumi|sedan)\b/.test(q))return 'berlina';
   if(/\b(berlina due volumi|utilitaria)\b/.test(q))return 'utilitaria';
   return '';
 }
 function sameModel(r,m){
   if(!m)return true;if(dash(m.brand)!==r.brand)return false;
   const key=dash(r.model), base=m.slug||dash(m.model);
   if(key!==base&&!key.startsWith(base+'-')&&!m.aliases?.some(a=>dash(a)===key))return false;
   // Suppress sibling models, e.g. 208 versus 2008, Seal versus Seal U/Seal 6, 308 versus 308 SW.
   if(m.body&&bodyOf(r)!==m.body)return false;
   const variants=ConnyNLU.rows.filter(x=>x.brand===m.brand&&x.key!==m.key&&x.slug!==base&&x.slug.startsWith(base+'-'));
   if(variants.some(x=>key===x.slug||key.startsWith(x.slug+'-')))return false;
   if(!m.body&&['308','octavia','seal-6-dm-i'].includes(base)&&bodyOf(r)==='station wagon')return false;
   return true;
 }
 function rowCategories(r){
   const b=bodyOf(r),candidates=ConnyNLU.rows.filter(m=>sameModel(r,m));
   const cats=new Set(candidates.flatMap(m=>m.categories));
   if(b){if(b!=='station wagon')cats.delete('station wagon');cats.add(b)}
   if(b==='station wagon'||b==='suv'||b==='monovolume')cats.add('famiglia');
   if(b==='berlina')cats.add('berlina3');if(b==='utilitaria'){cats.add('berlina2');cats.add('berlina');}
   if(r.neopatentati)cats.add('neopatentati');else cats.delete('neopatentati');
   return cats;
 }
 function matches(r,p,{relax=''}={}){
   if(!['listed','available'].includes(r.status)||r.status==='available'&&Date.now()-Date.parse(r.verifiedAt)>FEED_MAX_AGE)return false;
   const conditions=p.conditions?.length?p.conditions.filter(x=>x!=='nuovo'):['usato','km0'];
   if(!conditions.includes(r.condition)||p.brand&&dash(p.brand)!==r.brand||p.model&&!sameModel(r,p.model))return false;
   const cats=rowCategories(r);
   const wanted=(p.categories||[]).filter(c=>c!=='efficiente');
   if(wanted.length&&!wanted.some(c=>cats.has(c)))return false;
   if(p.categories?.includes('neopatentati')&&!r.neopatentati)return false;
   if(p.categories?.includes('efficiente')&&!p.fuel&&!['hybrid','full-hybrid','plug-in','reev','bev'].includes(fuelOf(r)))return false;
   if(p.fuel&&relax!=='fuel'&&!ConnyNLU.fuelCompatible(p.fuel,[fuelOf(r)]))return false;
   if(p.excludedFuel&&(!fuelOf(r)||ConnyNLU.fuelCompatible(p.excludedFuel,[fuelOf(r)])))return false;
   if(p.gear&&relax!=='gear'&&gearboxOf(r)!==p.gear)return false;
   if(p.budget!=null&&relax!=='budget'&&(r.price===null||r.price>p.budget))return false;
   if(p.maxKm!=null&&relax!=='maxKm'&&(kmOf(r)===null||kmOf(r)>p.maxKm))return false;
   if(p.minSeats&&(!r.seats||r.seats<p.minSeats))return false;
   if(p.trim&&!has(r.version,p.trim))return false;
   if(p.year&&!r.year.includes(p.year))return false;
   if(p.motor&&!has(r.version,p.motor)&&!has(r.version,p.motor+'cv'))return false;
   return true;
 }
 function linksFor(p){
   const model=p.model,brand=p.brand||model?.brand;
   const b=brand?dash(brand):'tutte-marche';
   const m=model?.brand==='BYD'&&['Atto 2','Seal U'].includes(model.model)&&p.fuel==='plug-in'?model.slug+'-dm-i':model?.slug||'tutti-modelli';
   // Dealer's verified SEO paths: exact brand + model, separately for USED and KM0.
   const selection=p.conditions?.length?p.conditions:['usato','km0'];
   const labels=selection.map(c=>{
     const root=c==='usato'?'usate':c==='km0'?'km0':'nuove-pronta-consegna';
     const label=(model?.key||brand||'Vetture')+' '+(c==='usato'?'usate':c==='km0'?'KM0':'nuove in pronta consegna');
     return {label,url:SITE+'/auto/'+root+'/'+(model?'tutte-citta/'+b+'/'+m+'/':brand?'tutte-citta/'+b+'/':c==='usato'?'tutte-citta/tutte-marche/tutti-modelli/':'')};
   });
   // With a narrow category, offer targeted model searches as well as the overall inventory.
   if(!model&&p.categories?.length){const options=ConnyNLU.recommend(p), suggested=options.filter(r=>p.suggestedModels?.includes(r.key)), targeted=suggested.length?suggested:options.length<=4?options:[];for(const r of targeted)labels.push(...linksFor({...p,model:r,brand:r.brand,categories:[]}));}
   return labels;
 }
 function freshState(){if(!snapshot)return {fresh:false,authoritative:false};const age=Date.now()-Date.parse(snapshot.checkedAt);return {fresh:age>=-60000&&age<=(snapshot.authoritative?FEED_MAX_AGE:PUBLIC_MAX_AGE),authoritative:snapshot.authoritative}}
 function card(r){
   const fuel=ConnyNLU.fuelName[fuelOf(r)]||r.fuel,gear=gearboxOf(r);
   return {title:r.title,version:r.version,details:[r.condition==='km0'?'KM0':'Usata',fuel,gear&&'Cambio '+gear,r.km,r.year,r.price===null?'Prezzo su richiesta':money(r.price),r.status==='available'?'Disponibilità verificata dal feed':'Annuncio pubblicato, da confermare'].filter(Boolean).join(' - '),url:r.url,image:r.image,condition:r.condition,price:r.price,km:kmOf(r),fuel:fuelOf(r),gear,year:r.year,id:r.id};
 }
 function query(p,q,type){
   p={...p,model:p.model||p.group||null,conditions:p.conditions||[p.condition].filter(Boolean)};
   const title=p.model?.key||p.brand||'la tua ricerca',links=linksFor(p),info=ConnyNLU.summary(p),fresh=freshState();
   const filtered=fresh.fresh?snapshot.vehicles.filter(r=>matches(r,p)).sort((a,b)=>(a.price??1e9)-(b.price??1e9)):[];
   const shownAt=fresh.fresh?new Date(snapshot.checkedAt).toLocaleString('it-IT',{timeZone:'Europe/Rome',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
   const listCond=p.conditions?.length?p.conditions:['usato','km0'];
   const covered=fresh.fresh&&(snapshot.complete&&(!snapshot.conditionCoverage.length||listCond.every(c=>snapshot.conditionCoverage.includes(c)))||!!p.brand&&snapshot.coverage.includes(dash(p.brand))||!!p.model&&snapshot.coverage.includes(dash(p.brand)+'/'+p.model.slug));
   const selected=p.model?.key||p.brand||'queste vetture';
   if(type==='price'&&p.conditions?.includes('nuovo')&&!p.conditions?.some(c=>c!=='nuovo')&&p.model&&(!filtered.length||p.conditions.includes('nuovo'))){
     const result=listPrice({...p,group:p.model},q);if(result){result.links.push(...links);return result;}
   }
   if(filtered.length){
     const confirmed=filtered.filter(r=>r.status==='available').length;
     const limit=30,shown=filtered.slice(0,limit);
     const intro=type==='price'?'Prezzi pubblicati per '+selected:'Per '+title+' ho trovato '+filtered.length+' '+(filtered.length===1?'annuncio':'annunci');
     return {text:intro+' (rilevazione '+shownAt+').'+(info?' Filtri: '+info+'.':'')+(covered?'':' La rilevazione non copre tutto il catalogo.')+(confirmed===filtered.length?' Disponibilità verificata dal feed alla data indicata.':' Gli annunci pubblicati non certificano la disponibilità effettiva.')+(filtered.length>limit?' Mostro i primi '+limit+' risultati.':''),cards:shown.map(card),links:confirmed===filtered.length&&filtered.length<=limit?[]:links};
   }
   const target=p.model?.key||p.brand||'Vetture';
   const category=listCond.length===1?(listCond[0]==='usato'?' usate':listCond[0]==='km0'?' KM0':' nuove'):listCond.includes('usato')&&listCond.includes('km0')?' usate e KM0':'';
   const search=target+category;
   // A professional call to action, without implying a live availability check.
   const intro=fresh.fresh&&covered?'Nell’ultima rilevazione non risultano annunci che rispettino tutti i criteri. ':'';
   let text=intro+(type==='price'?'Per conoscere il prezzo delle vetture, consulta il catalogo Contauto Due: '+search+'.':'Consulta il catalogo Contauto Due: '+search+'.')+' Verifica di persona la disponibilità delle vetture.'+(info?' Criteri della ricerca: '+info+'. Se necessario, seleziona gli altri filtri nella pagina.':'');
   // Evidence-based alternatives: relax exactly one explicit criterion, clearly label it.
   if(fresh.fresh&&covered){for(const [k,label] of [['budget','oltre il budget'],['maxKm','con più chilometri'],['gear','con cambio diverso o non indicato'],['fuel','con alimentazione diversa']]){
      if(p[k]==null||p[k]==='')continue;
      const alts=snapshot.vehicles.filter(r=>matches(r,p,{relax:k})).sort((a,b)=>(a.price??1e9)-(b.price??1e9)).slice(0,3);
      if(alts.length){return {text:text+' Possibili alternative '+label+' (non corrispondenze esatte):',cards:alts.map(card),links}}
   }}
   return {text,links};
 }
 function resolveBrand(q){return ConnyNLU.brandOf(ConnyNLU.normalize(q))}
 function resolveModel(q,brand){const m=ConnyNLU.modelsOf(ConnyNLU.normalize(q),brand?[brand]:[])[0];return m?{...m,rows:[]}:null;}
 return {setSnapshot,clearSnapshot,refresh,detect,condition,query,listPrice,resolveModel,resolveBrand,linksFor,matches,freshState,setRangeSnapshot,clearRangeSnapshot,shortlist,costRows};
})();
