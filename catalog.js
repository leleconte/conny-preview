/* Public inventory lookup. No user text or identifiers ever leave the browser. */
const ConnyCatalog=(()=>{
 'use strict';
 const SITE='https://www.contauto.it', ROOT=SITE+'/auto/nuove-pronta-consegna%2Busate%2Bkm0/caserta/';
 const RAW='https://raw.githubusercontent.com/leleconte/conny-preview/main/inventory.json';
 const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const dash=s=>norm(s).replace(/ /g,'-'); const has=(s,x)=>(' '+norm(s)+' ').includes(' '+norm(x)+' ');
 const money=v=>v.toLocaleString('it-IT')+' euro';
 const source2008='https://www.peugeot.it/content/dam/peugeot/italy/b2c/our-range/info-and-price-pdf/2008.pdf#page=4';
 const list2008=[['Style','Benzina 100 CV','benzina','100',28600],['Style','Hybrid 110 CV','hybrid','110',31420],['Style','Elettrica 156 CV','bev','156',39600],['Allure Plus','Benzina 100 CV','benzina','100',30700],['Allure Plus','Hybrid 110 CV','hybrid','110',33520],['Allure Plus','Hybrid 145 CV','hybrid','145',34720],['Allure Plus','Elettrica 156 CV','bev','156',41450],['Lumiere','Benzina 100 CV','benzina','100',31050],['Lumiere','Hybrid 110 CV','hybrid','110',33870],['Lumiere','Hybrid 145 CV','hybrid','145',35070],['Lumiere','Elettrica 156 CV','bev','156',41800],['GT Plus','Hybrid 145 CV','hybrid','145',36820],['GT Plus','Elettrica 156 CV','bev','156',42550]];
 let snapshot=null,lastAttempt=0,inflight=null;
 function validate(s){
   if(!s||typeof s.checkedAt!=='string'||!Number.isFinite(Date.parse(s.checkedAt))||Date.parse(s.checkedAt)>Date.now()+300000||!Array.isArray(s.vehicles)||s.vehicles.length>3000||s.source!==ROOT)return null;
   const re=/^https:\/\/www\.contauto\.it\/auto\/(?:nuove-pronta-consegna|usate|km0|km-zero|km-0)\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[0-9]+\/?$/i;
   const seen=new Set(),rows=[];for(const r of s.vehicles){if(!r||!re.test(r.url)||!/^\d+$/.test(r.id)||!r.url.endsWith('/'+r.id+'/')||seen.has(r.id)||!['nuovo','usato','km0'].includes(r.condition)||!['listed','incoming','reserved'].includes(r.status)||!['brand','model','title','version','fuel','km','year'].every(k=>typeof r[k]==='string'&&r[k].length<=200)||!(r.price===null||Number.isInteger(r.price)&&r.price>=1000&&r.price<=5000000))return null;seen.add(r.id);rows.push(r);}
   return {...s,vehicles:rows};
 }
 function setSnapshot(s){const v=validate(s);if(v&&(!snapshot||Date.parse(v.checkedAt)>=Date.parse(snapshot.checkedAt)))snapshot=v;return Boolean(v);}
 async function refresh(){
   if(typeof fetch!=='function')return;
   if(inflight)return inflight;
   if(Date.now()-lastAttempt<60000)return;lastAttempt=Date.now();
   inflight=(async()=>{const tryFetch=async u=>{let timer;try{const controller=new AbortController();timer=setTimeout(()=>controller.abort(),4500);const r=await fetch(u,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,redirect:'error'});if(r.ok){const t=await r.text();if(t.length<2500000)setSnapshot(JSON.parse(t));}}catch{}finally{clearTimeout(timer)}};await Promise.all([tryFetch('./inventory.json'),tryFetch(RAW+'?v='+Math.floor(Date.now()/60000))]);})();
   try{await inflight}finally{inflight=null}
 }
 const pricePattern=/\b(prezzo|prezzi|costo|costi|costa|costano|costerebbe|costerebbero|quanto viene|quanto vengono|quanto verrebbe|quanto mi viene|quanto mi verrebbe|quanto mi costerebbe|quanto me la fai|quanto me la fate|quanto dovrei spendere|quanto dovrei sborsare|da che cifra parte|da quanto parte|quanto mi chiedi|che prezzo ha|che costo ha|a che cifra la vendete|quanto ci vuole|quanto devo spendere|quanto si spende|quanto spenderei|quanto pago|quanto pagherei|a quanto|quanto la fate|quanto la fai|quanto lo fate|quanto lo fai|a che cifra|a che prezzo|cifra|quotazione|listino|prezziario|quanto chiedete|quanto chiedi|quanto viene a fare|quanti euro|valore a nuovo)\b/;
 const stockPattern=/\b(disponibile|disponibili|disponibilita|disponibilita di|stock|pronta consegna|subito disponibile|in sede|in concessionaria|ce l avete|ce l hai|c e|ci sono|ne avete|ne hai|ce ne sono|ce ne avete|ne trovate|in pronta|in esposizione|in arrivo|avete|avresti|hai|trovo|trovate|quali vendete|in vendita|posso acquistare|posso comprare|quali avete|quali hai|mostrami|fammi vedere|fai vedere|vetture usate|km0|km 0|chilometri zero)\b/;
 function detect(q,technical=false){q=norm(q);if(pricePattern.test(q)&&!/\b(a quanto arriva|a quanto puo arrivare|quanto costa ricaricare|costo di ricarica|quanto costa mantenere|quanto costa un pieno)\b/.test(q))return 'price';if(stockPattern.test(q)&&(!technical||/\b(disponibile|disponibili|disponibilita|pronta consegna|in vendita|ce l avete|ce l hai|avete in stock|avete una|avete un|hai una|hai un)\b/.test(q)))return 'stock';if(/\b(offerta|offerte|promozione|promozioni|sconti|sconto)\b/.test(q))return 'price';return '';}
 function specialModel(r,ctx){if(!ctx.group)return true;const m=dash(ctx.group.model),name=dash(r.model);return name===m||name.startsWith(m+'-');}
 function fuelMatches(r,v){if(!v)return true;const x=norm(r.fuel+' '+r.version);if(v==='bev')return /\b(elettrica|elettrico|bev)\b/.test(x);if(v==='diesel')return /\b(diesel|bluehdi|gasolio)\b/.test(x);if(v==='benzina')return /\b(benzina|puretech)\b/.test(x)&&!/\b(hybrid|ibrida|phev)\b/.test(x);if(v==='plug-in')return /\b(phev|plug in|dm i|shs p)\b/.test(x);if(v==='reev')return /\b(reev|range extender)\b/.test(x);if(v==='full-hybrid')return /\b(full hybrid|shs h|hev)\b/.test(x);return /\b(ibrida|ibrido|hybrid|phev|dm i)\b/.test(x);}
 function condition(q){if(/\b(km0|km 0|km zero|chilometri zero|chilometro zero)\b/.test(q))return 'km0';if(/\b(usato|usata|usati|usate|seconda mano|aziendale|aziendali)\b/.test(q))return 'usato';if(/\b(nuovo|nuova|nuovi|nuove|pronta consegna)\b/.test(q))return 'nuovo';return '';}
 function trimMatches(v,t){if(!t)return true;return has(v,t);}
 function listPrice(ctx,q){
   if(ctx.group?.brand!=='Peugeot'||ctx.group.model!=='2008'||ctx.year&&ctx.year!=='2026'&&ctx.year!=='2027')return null;
   // Official current range uses Plus trims; never silently equate an old trim to a new one.
   const target=ctx.trim==='allure'?'allure plus':ctx.trim==='gt'?'gt plus':ctx.trim;
   const entries=list2008.filter(r=>(!target||norm(r[0])===target)&&(!ctx.fuel||r[2]===ctx.fuel)&&(!ctx.motor||r[3]===ctx.motor));
   if(!entries.length)return null;
   const intro='Peugeot 2008 nuova, listino ufficiale del 1 dicembre 2026'+(['allure','gt'].includes(ctx.trim)?' (la gamma nuova prevede '+(ctx.trim==='gt'?'GT Plus':'Allure Plus')+')':'')+':';
   const groups=new Map();for(const [trim,motor,, ,price] of entries){if(!groups.has(trim))groups.set(trim,[]);groups.get(trim).push([motor,price]);}
   const lines=[...groups].map(([t,vals])=>{if(!ctx.trim&&!ctx.fuel&&!ctx.motor){const v=vals.reduce((a,b)=>a[1]<=b[1]?a:b);return t+': da '+money(v[1])+' ('+v[0]+')';}return t+': '+vals.map(([m,p])=>m+' '+money(p)).join('; ');});
   return {text:intro+'\n'+lines.join('\n')+'\nPrezzi di listino, IVA inclusa, IPT e bollo esclusi; non sono offerte di stock.',links:[{label:'Listino ufficiale Peugeot',url:source2008}]};
 }
 function query(ctx,q,type){
   const b=dash(ctx.group?.brand||ctx.brand),m=dash(ctx.group?.model||'');
   const filter=ROOT+(b?b+'/':'')+(m?m+'/':'');const links=[{label:'Vedi il catalogo Contauto',url:filter}];
   if(!b&&!m)return {text:type==='price'?'Di quale auto vuoi conoscere il prezzo?':'Quale marca o modello cerchi?',links};
   const title=ctx.group?.key||ctx.brand,cond=condition(q)||ctx.condition||'';
   const fresh=!!snapshot&&Date.now()-Date.parse(snapshot.checkedAt)<=3*3600000;
   const covered=fresh&&(snapshot.complete||snapshot.coverage?.includes(b)||snapshot.coverage?.includes(b+'/'+m));
   let matches=fresh?snapshot.vehicles.filter(r=>(!b||r.brand===b)&&specialModel(r,ctx)&&r.status!=='reserved'&&(!cond||r.condition===cond)&&trimMatches(r.version,ctx.trim)&&fuelMatches(r,ctx.fuel)&&(!ctx.motor||has(r.version,ctx.motor)||has(r.version,ctx.motor+'cv'))&&(!ctx.year||r.year.includes(ctx.year))):[];
   const listed=matches.filter(r=>r.status==='listed');const incoming=matches.filter(r=>r.status==='incoming');
   const newRows=listed.filter(r=>r.condition==='nuovo'&&r.price!==null);
   const shownAt=fresh?new Date(snapshot.checkedAt).toLocaleString('it-IT',{timeZone:'Europe/Rome',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
   if(type==='price'&&(!cond||cond==='nuovo')&&!newRows.length){
     const p=listPrice(ctx,q);if(p){
       if(!cond){const k=listed.filter(r=>r.condition==='km0'&&r.price!==null);if(k.length){let cheapest=k.sort((a,b)=>a.price-b.price)[0];p.text+='\nIn catalogo risultano anche KM0 da '+money(cheapest.price)+' (rilevazione '+shownAt+').';p.links.push({label:'Vedi la KM0 da '+money(cheapest.price),url:cheapest.url});}}
       p.links.push(...links);return p;
     }
   }
   if(type==='price'){
     let candidates=(newRows.length&&!cond?newRows:listed.filter(r=>r.price!==null));
     if(!candidates.length&&incoming.length)candidates=incoming.filter(r=>r.price!==null);
     if(candidates.length){
       const sorted=candidates.sort((a,b)=>a.price-b.price),unique=new Map();
       for(const r of sorted){const k=norm(r.version)+'|'+r.condition+'|'+r.price+'|'+r.status;if(!unique.has(k))unique.set(k,r);}
       const vals=[...unique.values()];const lines=vals.slice(0,12).map(r=>r.version+' ('+(r.status==='incoming'?'in anteprima':r.condition.toUpperCase()==='KM0'?'KM0':r.condition)+'): '+money(r.price));
       return {text:'Prezzi pubblicati per '+title+' (rilevazione '+shownAt+'):\n'+lines.join('\n')+(vals.length>12?'\nAltre versioni nel catalogo.':'')+'\nPrezzi e disponibilità da confermare.',links:[...vals.slice(0,12).map(r=>({label:r.version+' - '+money(r.price),url:r.url})),...links]};
     }
   }
   if(type==='stock'&&matches.length){
     // Each listing is a separate card with its own link; reserved items excluded, upcoming labeled.
     const ordered=[...listed,...incoming].sort((a,b)=>(a.status==='incoming')-(b.status==='incoming')||(a.price??1e9)-(b.price??1e9));
     const max=30;return {text:'Per '+title+' risultano '+ordered.length+' annunci'+(covered?'':' nella rilevazione parziale')+' sul sito Contauto ('+shownAt+').'+(incoming.length?' '+incoming.length+' in anteprima o in arrivo.':'')+'\nLa disponibilità effettiva va confermata.',cards:ordered.slice(0,max).map(r=>({title:r.title,version:r.version,details:[r.condition==='km0'?'KM0':r.condition,r.status==='incoming'?'Anteprima o in arrivo':'',r.km,r.year,r.price===null?'Prezzo su richiesta':money(r.price)].filter(Boolean).join(' - '),url:r.url})),links:ordered.length>max?links:[]};
   }
   return {text:(!fresh?'Non ho una rilevazione recente del catalogo. ':covered?'Non risultano annunci corrispondenti ai filtri nell’ultima rilevazione. ':'Non ho ancora dati verificati per questo modello. ')+(type==='price'?'Puoi verificare il prezzo attuale sul sito.':'Puoi verificare la disponibilità sul sito.'),links};
 }
 function resolveBrand(q){if(!snapshot)return [];const found=new Map();for(const r of snapshot.vehicles){const name=r.brand.replace(/-/g,' ');if(has(q,name)){const title=r.title.split(' ')[0];found.set(name,title);}}return [...found.values()];}
 function resolveModel(q,brand){
   if(!snapshot)return null;
   const names=new Map();for(const r of snapshot.vehicles){if(brand&&dash(brand)!==r.brand)continue;const a=norm(r.title),m=norm(r.model);if(has(q,a)||has(q,m)&&(!/^\d$/.test(m)||brand))names.set(r.brand+'/'+r.model,r);}
   if(names.size!==1)return null;const r=[...names.values()][0],brandName=r.title.split(' ')[0];return {brand:brandName,model:r.title.slice(brandName.length).trim(),key:r.title,rows:[]};
 }
 return {setSnapshot,refresh,detect,condition,query,listPrice,resolveModel,resolveBrand};
})();
