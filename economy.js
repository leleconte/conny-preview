/* Client-side calculations: no user inputs leave the browser. Amounts are scenarios, not quotes. */
const ConnyEconomy=(()=>{
 'use strict';
 const norm=ConnyNLU.norm;
 const USAGE=new Map(CONNY_USAGE_DATA.map(d=>[d.url+'|'+d.version+'|'+d.fuel,d]));
 const id=r=>r.url+'|'+r.version+'|'+r.fuel;
 const datum=r=>r.kind==='listino'?USAGE.get(id(r)):null;
 const integer=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
 const money=n=>integer(n)+' euro';
 const range=(lo,hi,fmt=money)=>fmt(lo)===fmt(hi)?fmt(lo):fmt(lo)+' - '+fmt(hi);
 const decimal=n=>n.toLocaleString('it-IT',{maximumFractionDigits:2});
 const label={benzina:'benzina',diesel:'gasolio',electric:'elettricità',gpl:'GPL'};
 const rateUnit=k=>k==='electric'?' euro/kWh':' euro/l';
 const action=(code)=>({code});
 const response=(text,links=[],actions=[])=>({text,links,actions});
 const isPlug=r=>['plug-in','reev'].includes(r.fuel);
 const isUsed=r=>r.kind!=='listino';
 const fuelLabel=r=>ConnyNLU.fuelName[r.fuel]||r.fuel;
 const fullName=r=>r.key+' '+r.version;
 const newState=()=>({active:false,done:false,stage:'',distance:null,requests:[],targets:[],annual:null,daily:null,annualAssumption:'',charge:'',rates:{},exampleRates:[],expenses:{},residual:{},expensesEnabled:false,residualEnabled:false,extraIndex:0,years:5});
 let session=newState();
 const numPattern='(?:\\d{1,3}(?:[. ]\\d{3})+|\\d+(?:[,.]\\d{1,2})?)';
 const parsed=s=>{let v=String(s).trim();if(/^\d{1,3}(?:[. ]\d{3})+$/.test(v))v=v.replace(/[. ]/g,'');else v=v.replace(',','.');let n=Number(v);return Number.isFinite(n)?n:null;};
 const bounded=(n,lo,hi)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
 const example=q=>/^(?:usa (?:un |l )?(?:esempio|stima|valori (?:di esempio|indicativi))|(?:fai|fammi) (?:una )?stima|non so|non saprei|non lo so|stima|esempio|valori indicativi|va bene|ok)$/i.test(q);
 const cancel=q=>/^(?:annulla|basta|stop|lascia perdere|non mi interessa|torna alla ricerca|non voglio il confronto)$/.test(q);
 function intent(raw,context=false){
   const q=norm(raw);if(/\b(?:finanziament\w*|rata|rate mensili|prestito|leasing|noleggio|tasso|taeg|tan|anticipo|garanzia|finanziaria)\b/.test(q))return false;
   if(/\b(?:costi? (?:di (?:utilizzo|uso|gestione|esercizio|possesso|mantenimento|proprieta)|annui|annuali|chilometrici|complessivi)|spes[ae] (?:di (?:utilizzo|gestione|carburante|energia)|annua|annuale)|quanto (?:mi )?(?:costa|costerebbe|spendo|spenderei|pagherei) (?:a )?(?:mantenere|usare|gestire)|quanto (?:mi )?(?:costa|spendo|spenderei) (?:di |per )(?:benzina|carburante|gasolio|ricarica|energia|elettricita)|costo totale di possesso|total cost of ownership|tco|(?:quanto|quale) (?:mi )?(?:risparmio|risparmierei)|calcol\w* (?:i |il |la )?(?:costi|costo|spesa) (?:annui|annuo|in 5 anni|di utilizzo)|confront\w* (?:i |il )?costi)\b/.test(q))return true;
   if(unitFrom(raw)!==null&&/\b(?:quanto|cost\w*|spend\w*|spesa)\b/.test(q))return true;
   if(/\b(?:quanto|costi?|costano|costa|spes[ae]|risparmi\w*)\b/.test(q)&&/\b(?:all anno|l anno|annui|annual\w*|al mese|ogni mese|per km|per 100 km|(?:a|in|nei prossimi|su) (?:cinque|5) anni)\b/.test(q)&&!/\b(?:assicurazione|bollo|tagliando|manutenzione)\b/.test(q))return true;
   return context&&/^(?:quale (?:mi )?conviene(?: di piu)?|qual e la piu economica da mantenere|quale costa meno da mantenere|quale mi fa risparmiare)$/.test(q);
 }
 function unitFrom(raw){const q=norm(raw);if(/\b(?:al km|per km|al chilometro|per chilometro)\b/.test(q))return 1;const m=String(raw).toLowerCase().match(/\b(?:per(?: fare| percorrere)?|ogni|percorrere|fare)\s+(\d{1,4})\s*(?:km|chilometr[io])\b/);const n=Number(m?.[1]);return bounded(n,1,5000)?n:null;}
 function annualFrom(raw,stage){
   const q=norm(raw),s=String(raw).toLowerCase();
   const yearly=s.match(new RegExp('('+numPattern+')\\s*(mila|k)?\\s*(?:km|chilometr[io])?\\s*(?:all[’\' ]?anno|l[’\' ]?anno|annui|annuali|in un anno|per anno|ogni anno)\\b','i'));
   const monthly=s.match(new RegExp('('+numPattern+')\\s*(mila|k)?\\s*(?:km|chilometr[io])?\\s*(?:al mese|mensili|ogni mese)\\b','i'));
   const bare=stage==='annual'&&s.trim().match(new RegExp('^('+numPattern+')\\s*(mila|k)?\\s*(?:km|chilometr[io])?$','i'));
   const m=yearly||monthly||bare;if(m){let n=parsed(m[1]);if(m[2])n*=1000;if(monthly)n*=12;return bounded(n,100,150000)?Math.round(n):null;}return null;
 }
 function dailyFrom(raw){const m=String(raw).toLowerCase().match(/\b(\d{1,4})\s*(?:km|chilometr[io])\s*(?:al giorno|a giorno|giornalieri|ogni giorno|quotidianamente)/);let n=Number(m?.[1]);return bounded(n,1,1000)?n:null;}
 function weeklyFrom(raw){const q=norm(raw),m=q.match(/\b([1-7]|uno|due|tre|quattro|cinque|sei|sette)\s*giorn[oi]\s*(?:a settimana|alla settimana|settimanali|su 7)?\b/);return m?({uno:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7}[m[1]]||Number(m[1])):null;}
 function chargeFrom(raw){const q=norm(raw);if(/\b(?:non ricarico|senza ricarica|mai|non posso|non ho|no|batteria scarica)\b/.test(q))return 'no';if(/\b(?:colonnin\w*|pubblic\w*)\b/.test(q))return 'public';if(/\b(?:si|certo|ricarico|ogni giorno|casa|lavoro|wallbox|garage)\b/.test(q))return 'yes';if(/\b(?:non so|dipende|non saprei)\b/.test(q))return 'unknown';return '';}
 function ratesNeeded(){const keys=new Set();for(const r of session.targets){const d=datum(r);if(!d)continue;if(d.type==='electric')keys.add('electric');else if(d.type==='liquid')keys.add(r.fuel==='diesel'?'diesel':'benzina');else if(d.type==='weighted'){if(session.charge==='no'){if(d.depleted)keys.add('benzina');}else {keys.add('benzina');keys.add('electric');}}else if(d.type==='depleted'&&session.charge==='no')keys.add('benzina');}return [...keys];}
 const rateAliases={benzina:'benzina|carburante',diesel:'diesel|gasolio',electric:'elettricit[aà]|corrente|luce|energia|ricarica|kwh'};
 function getRates(raw,missing,allowBare=false){
   const s=String(raw).toLowerCase().trim(),out={};
   for(const k of missing){const aliases=rateAliases[k];const a=s.match(new RegExp('(?:^|\\b)(?:'+aliases+')\\s*(?:(?:a|di|costa|pago|al|prezzo|tariffa|è|e)\\s+){0,4}[:=]?\\s*(?:€\\s*)?(\\d{1,2}(?:[.,]\\d{1,3})?)(?![\\d,.])','i'));
     const unit=k==='electric'?'kwh':'(?:l|litro)';const b=s.match(new RegExp('(?:^|\\s)(\\d{1,2}(?:[.,]\\d{1,3})?)\\s*(?:€|euro|eur)?\\s*(?:/|al|per)\\s*'+unit+'\\b','i'));
     let x=a?parsed(a[1]):b&&(k==='electric'||missing.filter(z=>z!=='electric').length===1)?parsed(b[1]):null;
     if(allowBare&&missing.length===1&&/^\d{1,2}(?:[.,]\d{1,3})?(?:\s*(?:€|euro))?$/.test(s))x=parsed(s.replace(/\s*(?:€|euro)$/,''));
     if(bounded(x,k==='electric'?0:0.1,k==='electric'?3:5))out[k]=x;
   }return out;
 }
 function defaultRates(){return {benzina:1.8,diesel:1.7,electric:session.charge==='yes'?.30:.60};}
 function inputs(raw,stage){
   const q=norm(raw),annual=annualFrom(raw,stage),daily=dailyFrom(raw),weekly=weeklyFrom(raw);
   if(daily)session.daily=daily;
   if(annual){session.annual=annual;session.annualAssumption='';}
   else if(weekly&&session.daily){const n=session.daily*weekly*52;if(bounded(n,100,150000)){session.annual=n;session.annualAssumption=session.daily+' km al giorno x '+weekly+' giorni/settimana x 52 settimane';}}
   else if(stage==='annual'&&example(q)){session.annual=session.daily?session.daily*250:15000;if(!bounded(session.annual,100,150000))session.annual=null;session.annualAssumption=session.daily?session.daily+' km x 250 giorni/anno (ipotesi)':'15.000 km/anno ipotizzati';}
   if(stage==='charge'||/\b(?:ricarico|posso ricaricare|colonnin\w*|batteria scarica|senza ricarica)\b/.test(q)){const ch=chargeFrom(raw);if(ch)session.charge=ch;}
   const allRates=getRates(raw,Object.keys(rateAliases),false);
   const missing=stage==='rates'?ratesNeeded().filter(k=>session.rates[k]===undefined):[];
   const rates={...allRates,...(stage==='rates'?getRates(raw,missing,true):{})};
   for(const [k,v] of Object.entries(rates)){session.rates[k]=v;session.exampleRates=session.exampleRates.filter(x=>x!==k);}
   if(stage==='rates'&&example(q)){const d=defaultRates();for(const k of ratesNeeded())if(session.rates[k]===undefined){session.rates[k]=d[k];session.exampleRates.push(k);}}
 }
 // All financial arithmetic is linear in annual distance and tariff. No unverified future price assumptions.
 function estimate(r,annual,rates,charge,years=5){
   if(!bounded(annual,100,150000)||!bounded(years,1,10))return null;
   const d=datum(r);if(!d)return null;
   const k=r.fuel==='diesel'?'diesel':'benzina';
   const valid=x=>bounded(rates[x],x==='electric'?0:.1,x==='electric'?3:5);
   let lo,hi,description,alternate=null;
   if(d.type==='liquid'&&valid(k)){lo=d.lo*rates[k];hi=d.hi*rates[k];description=range(d.lo,d.hi,decimal)+' l/100 km';}
   else if(d.type==='electric'&&valid('electric')){lo=d.lo*rates.electric;hi=d.hi*rates.electric;description=range(d.lo,d.hi,decimal)+' kWh/100 km';}
   else if(isPlug(r)){
     const depleted=d.type==='depleted'?[d.lo,d.hi]:d.depleted;
     if(charge==='no'&&depleted&&valid('benzina')){lo=depleted[0]*rates.benzina;hi=depleted[1]*rates.benzina;description=range(...depleted,decimal)+' l/100 km a batteria scarica';}
     else if(['yes','public','unknown'].includes(charge)&&d.type==='weighted'&&valid('benzina')&&valid('electric')){lo=d.electric[0]*rates.electric+d.liquid[0]*rates.benzina;hi=d.electric[1]*rates.electric+d.liquid[1]*rates.benzina;description=range(...d.liquid,decimal)+' l + '+range(...d.electric,decimal)+' kWh/100 km (WLTP ponderato)';if(depleted)alternate=[depleted[0]*rates.benzina*annual/100,depleted[1]*rates.benzina*annual/100];}
     else return null;
   }else return null;
   const a=lo*annual/100,b=hi*annual/100;
   return {per100:[lo,hi],annual:[a,b],energy:[a*years,b*years],description,alternate,scope:d.scope,source:d.source};
 }
 function resolve(){
   const rows=ConnyCatalog.costRows();
   const resolved=[];
   for(let i=0;i<session.requests.length;i++){
     const req=session.requests[i];
     if(req.kind==='listing'){resolved.push(req);continue;}
     let matches=rows.filter(r=>r.key===req.key&&(!req.url||r.url===req.url)&&(!req.version||r.version===req.version)&&(!req.fuel||ConnyNLU.fuelCompatible(req.fuel,[r.fuel]))&&(!req.trim||norm(r.version).includes(req.trim))&&(!req.year||r.version.includes(req.year)));
     if(!matches.length){if(req.url){resolved.push({...req,price:null,kind:'listino',condition:'nuovo'});continue;}return response('Per '+req.key+' non ho un riferimento di listino per la versione richiesta. Indica un’altra motorizzazione o riprova dopo l’aggiornamento.',[{label:'Gamma '+req.key,url:ConnyNLU.rows.find(r=>r.key===req.key)?.source||'https://www.contauto.it/'}]);}
     const variants=[...new Set(matches.map(r=>r.fuel))];
     if(matches.length>1&&variants.length>1&&!req.url){session.stage='fuel';session.extraIndex=i;return response('Per '+req.key+' quale motorizzazione consideriamo? '+variants.map(f=>ConnyNLU.fuelName[f]).join(', ')+'.');}
     matches.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));resolved.push(matches[0]);
   }
   session.targets=[...new Map(resolved.map(r=>[id(r),r])).values()].slice(0,2);return null;
 }
 function named(raw,a){
   // Strip numeric distance/price clauses before model resolution, so 2008 km cannot become a Peugeot.
   const s=String(raw).replace(/\b\d[\d., ]*\s*(?:km|chilometri|euro|€|kwh|cv)\b/gi,' '),q=ConnyNLU.normalize(s);
   const ms=ConnyNLU.modelsOf(q,ConnyNLU.brandOf(q)).sort((a,b)=>{const pos=m=>Math.min(...m.aliases.filter(x=>ConnyNLU.has(q,x)).map(x=>(' '+q+' ').indexOf(' '+x+' ')));return pos(a)-pos(b);});
   if(ms.length===1){const fs=ConnyNLU.find(q,ConnyNLU.fuels).filter(f=>!['benzina','hybrid'].includes(f)||!ConnyNLU.find(q,ConnyNLU.fuels).some(x=>['plug-in','full-hybrid','reev'].includes(x)));const compare=/\b(?:confront\w*|vs|versus|rispetto|differenz\w*|tra|fra|oppure| o )\b/.test(q);if(compare&&fs.length===2)return fs.map(f=>({key:ms[0].key,fuel:f}));}
   // Assign fuel to the individual model clause, not indiscriminately to both models.
   const clauses=s.split(/\s+(?:e|ed|vs\.?|versus|rispetto a|oppure|contro)\s+/i);
   return ms.map(m=>{const c=clauses.find(x=>ConnyNLU.modelsOf(ConnyNLU.normalize(x),ConnyNLU.brandOf(ConnyNLU.normalize(x))).some(v=>v.key===m.key));const f=/\b(?:e|ë)[-–](?:\d|c\d)/i.test(c||'')?'bev':ConnyNLU.fuelOf(ConnyNLU.normalize(c||''));return {key:m.key,fuel:f|| (ms.length===1?a.fuel:''),trim:ms.length===1?a.trim:'',year:ms.length===1?a.year:''};});
 }
 function start(raw,a,context){
   session=newState();session.active=true;session.distance=unitFrom(raw);session.daily=context.dailyKm||null;session.charge=context.charge||'';
   const req=named(raw,a);
   if(a.conditions?.some(c=>c==='usato'||c==='km0')||req.length===1&&context.condition&&context.condition!=='nuovo'&&!a.conditions.includes('nuovo')&&!context.offers?.length){session.active=false;return response('Per una vettura usata o KM0 serve il consumo della motorizzazione e dell’anno esatti. Non applico i consumi del nuovo a una vettura diversa. Il consumo riportato nella scheda della singola vettura è il riferimento necessario.');}
   if(req.length>2){session.stage='models';return response('Per confrontare i costi con precisione scegli al massimo due modelli. Quali preferisci?');}
   session.requests=req.length?req:context.offers?.length?context.offers.map(r=>({...r})):context.model?[{key:context.model.key,fuel:context.fuel||''}]:[];
   inputs(raw,'start');return advance();
 }
 function advance(){
   if(!session.requests.length){session.stage='models';return response('Di quale auto vuoi stimare la spesa? Puoi indicarmi anche due modelli da confrontare.');}
   const issue=resolve();if(issue)return issue;
   if(!session.targets.length||!session.targets.some(datum)){session.active=false;session.done=false;return response('Per '+session.targets.map(r=>r.key).join(' e ')+' manca un consumo documentato associabile alla versione. Preferisco non inventare una stima. Possiamo confrontare un’altra motorizzazione.',session.targets.filter(r=>r.url).map(r=>({label:r.key+' - scheda',url:r.url})));}
   if(!session.annual&&!session.distance){session.stage='annual';return response(session.daily?'Mi hai indicato '+session.daily+' km al giorno: quanti chilometri fai in un anno, oppure quanti giorni alla settimana guidi?':'Quanti chilometri percorri in un anno? Puoi indicarmi anche i km giornalieri e i giorni alla settimana. ',[],[action('economy.example')]);}
   if(session.targets.some(r=>isPlug(r)&&datum(r))&&!session.charge){session.stage='charge';return response('Ricaricheresti regolarmente la plug-in, oppure la useresti soprattutto senza ricaricarla?',[],[action('economy.charged'),action('economy.uncharged')]);}
   const needed=ratesNeeded(),missing=needed.filter(k=>session.rates[k]===undefined);
   if(missing.length){session.stage='rates';const defs=defaultRates();return response('Quanto paghi '+missing.map(k=>label[k]).join(' e ')+'? Indicami '+missing.map(k=>label[k]+' '+decimal(defs[k])+rateUnit(k)).join(', ')+' (valori solo di esempio; posso usare questi per una simulazione).'+(missing.includes('electric')?' Per l’elettrico usa la tariffa realmente pagata a casa o alle colonnine.':''),[],[action('economy.example')]);}
   return session.distance?unitReport():report();
 }
 function unitReport(){
   session.active=false;session.done=true;session.stage='done';
   let lines=[],links=[];for(const r of session.targets){const e=estimate(r,100,session.rates,session.charge);if(!e){lines.push(r.key+': consumo non documentato per questo scenario.');continue;}const nums=e.per100.map(v=>v*session.distance/100),fmt=v=>decimal(v)+' euro';lines.push(r.key+' '+r.version+': '+range(...nums,fmt)+' per '+(session.distance===1?'1 km':session.distance+' km')+' ('+e.description+', '+(e.scope==='version'?'WLTP della versione':'dato di gamma')+').');links.push({label:r.key+' - consumi',url:e.source});}
   const keys=ratesNeeded();return response(lines.join('\n')+'\nTariffe '+(session.exampleRates.length?'ipotetiche':'indicate da te')+': '+keys.map(k=>label[k]+' '+decimal(session.rates[k])+rateUnit(k)).join('; ')+'. Consumi reali variabili.'+(session.targets.some(r=>isPlug(r)&&datum(r)?.type==='weighted')?' Per le plug-in il riferimento ponderato WLTP non equivale al tuo utilizzo effettivo.':''),links);
 }
 function report(){
   session.active=false;session.done=true;session.stage='done';
   // Re-resolve prices for the exact saved versions, to avoid displaying an expired purchase cost.
   const fresh=ConnyCatalog.costRows();session.targets=session.targets.map(r=>r.kind==='listino'?{...r,price:fresh.find(x=>id(x)===id(r))?.price??null}:r);
   const estimated=session.targets.map(r=>({r,e:estimate(r,session.annual,session.rates,session.charge,session.years)}));
   let text='Stima a '+session.years+' anni, '+integer(session.annual)+' km/anno';
   if(session.annualAssumption)text+=' ('+session.annualAssumption+')';text+='.';
   const keys=ratesNeeded();if(keys.length)text+='\nTariffe '+(session.exampleRates.length?'di simulazione (quelle non fornite da te sono ipotetiche)':'indicate da te')+': '+keys.map(k=>label[k]+' '+decimal(session.rates[k])+rateUnit(k)).join('; ')+'.';
   const totals=[];let links=[];
   for(const [i,{r,e}] of estimated.entries()){
     text+='\n\n'+(i+1)+'. '+fullName(r);
     if(!e){text+=': consumo non documentato per la versione o lo scenario di ricarica; nessuna stima affidabile.';if(r.url)links.push({label:r.key+' - scheda',url:r.url});continue;}
     text+='\n'+e.description+' ('+(e.scope==='version'?'WLTP della versione':'dato di gamma, indicativo')+').';
     text+='\nEnergia/carburante: '+range(...e.per100,decimal)+' euro/100 km; '+range(...e.annual)+'/anno (circa '+range(...e.annual.map(v=>v/12))+'/mese); '+range(...e.energy)+' in '+session.years+' anni.';
     const extra=session.expenses[i],resale=session.residual[i];
     if(r.price!==null&&Number.isFinite(r.price)){
       let t=e.energy.map(v=>v+r.price);let desc='Acquisto + energia';
       if(extra!==undefined&&extra!==null){t=t.map(v=>v+extra*session.years);desc+=' + spese inserite';}
       if(resale!==undefined&&resale!==null){t=t.map(v=>v-resale);desc+=' - rivendita ipotizzata';}
       text+='\n'+desc+': '+range(...t)+' (listino da '+money(r.price)+').';
       totals.push({i,r,t,extra:extra!==undefined&&extra!==null,resale:resale!==undefined&&resale!==null});
     }else text+='\nPrezzo di acquisto aggiornato non disponibile: calcolo limitato all’energia.';
     if(e.alternate)text+=' A batteria scarica: '+range(...e.alternate)+'/anno di benzina nello scenario WLTP dedicato.';
     links.push({label:r.key+' - listino/consumi',url:e.source});
   }
   if(totals.length===2&&totals[0].extra===totals[1].extra&&totals[0].resale===totals[1].resale){let [a,b]=totals;if(a.t[0]>b.t[0])[a,b]=[b,a];if(a.t[1]<b.t[0])text+='\n\nIn questo scenario '+a.r.key+' ('+fuelLabel(a.r)+') costa '+range(b.t[0]-a.t[1],b.t[1]-a.t[0])+' in meno.';else text+='\n\nLe fasce di costo si sovrappongono: non c’è un vincitore certo.';}
   const allExtras=estimated.every((_,i)=>session.expenses[i]!==undefined&&session.expenses[i]!==null),allResale=estimated.every((_,i)=>session.residual[i]!==undefined&&session.residual[i]!==null);
   text+='\n\nStima a tariffe costanti, non un preventivo; consumi reali variabili.'+(estimated.some(({e})=>e?.description.includes('ponderato'))?' Il WLTP ponderato plug-in non rappresenta una percentuale di ricarica personale.':'');
   text+=!allExtras?' Escluse assicurazione, bollo, manutenzione e altre spese.':'';text+=!allResale?' Valore residuo escluso.':'';text+=' Esclusi finanziamento, optional e spese di acquisto non documentate.';
   let actions=[];if(estimated.some(x=>x.e)){actions.push(action('economy.extras'));if(totals.length)actions.push(action('economy.residual'));}
   return response(text,links,actions);
 }
 function moneyInput(raw){const q=norm(raw);if(/^(?:salta|non so|non saprei|non lo so|non voglio inserirlo|ignora)$/.test(q))return {ok:true,value:null};const m=String(raw).trim().match(new RegExp('^('+numPattern+')\\s*(?:euro|€)?\\s*(?:all anno|l anno|annui)?$','i'));let v=m?parsed(m[1]):null;return bounded(v,0,500000)?{ok:true,value:v}:{ok:false};}
 function extraQuestion(){const r=session.targets[session.extraIndex];session.active=true;session.done=false;return response(session.stage==='extras'?'Per '+fullName(r)+', quanto prevedi di spendere in totale ogni anno per assicurazione, bollo, manutenzione e pneumatici? Indicami la cifra in euro, oppure scrivi salta.':'Quanto ipotizzi di ricavare rivendendo '+fullName(r)+' tra '+session.years+' anni? Indicami la cifra in euro, oppure scrivi salta.');}
 function follow(raw,a){
   const q=norm(raw);if(cancel(q)){session=newState();return response('Va bene, torniamo alla ricerca dell’auto.');}
   if(/^(?:aggiungi (?:assicurazione|spese annuali)|includi (?:assicurazione|spese annuali)|calcola anche le spese annuali)$/.test(q)&&session.targets.length){session.stage='extras';session.extraIndex=0;return extraQuestion();}
   if(/^(?:aggiungi (?:il )?valore residuo|includi (?:la )?rivendita|calcola la rivendita)$/.test(q)&&session.targets.length){session.stage='residual';session.extraIndex=0;return extraQuestion();}
   const stage=session.stage;
   if(stage==='extras'||stage==='residual'){let v=moneyInput(raw);if(!v.ok)return extraQuestion();if(stage==='residual'&&v.value!==null&&session.targets[session.extraIndex].price!==null&&v.value>session.targets[session.extraIndex].price)return response('Il valore di rivendita supera il prezzo di acquisto: indicami un importo non superiore al listino, oppure scrivi salta.');(stage==='extras'?session.expenses:session.residual)[session.extraIndex]=v.value;if(++session.extraIndex<session.targets.length)return extraQuestion();return report();}
   if(stage==='models'){let rr=named(raw,a);if(!rr.length||rr.length>2)return response('Indicami uno o due modelli precisi, ad esempio Peugeot 208 e Citroën C3.');session.requests=rr;}
   if(stage==='fuel'){const req=session.requests[session.extraIndex];const f=ConnyNLU.fuelOf(ConnyNLU.normalize(raw));if(!f)return resolve()||advance();req.fuel=f;}
   inputs(raw,stage);return advance();
 }
 function handles(raw,a,context){
   const q=norm(raw);
   if(!session.active&&!session.done)return false;
   if(a.reset)return false;
   if(cancel(q))return session.active;
   if(session.done&&/^(?:aggiungi (?:assicurazione|spese annuali|il valore residuo|valore residuo)|includi (?:assicurazione|spese annuali|la rivendita)|calcola (?:la rivendita|anche le spese annuali))$/.test(q))return true;
   if(session.done&&(annualFrom(raw,'done')||Object.keys(getRates(raw,Object.keys(rateAliases))).length||/\b(?:ricarico|senza ricarica|batteria scarica)\b/.test(q)))return !a.status&&!a.m&&!a.reset;
   if(!session.active)return false;
   if(a.status||/\b(?:cavalli|bagagliaio|velocita massima|test drive|officina|quanto costa acquistare|promozioni)\b/.test(q))return false;
   if(session.stage==='models')return !!a.m;
   if(session.stage==='fuel')return !!ConnyNLU.fuelOf(ConnyNLU.normalize(raw))&&!a.m;
   if(session.stage==='annual')return !!(annualFrom(raw,'annual')||dailyFrom(raw)||weeklyFrom(raw)||example(q)||/^\d[\d., ]*(?:\s*km)?$/.test(q));
   if(session.stage==='charge')return !!chargeFrom(raw);
   if(session.stage==='rates')return !!(Object.keys(getRates(raw,Object.keys(rateAliases))).length||Object.keys(getRates(raw,ratesNeeded().filter(k=>session.rates[k]===undefined),true)).length||example(q)||/^\d[\d., ]*(?:\s*(?:euro|eur))?$/.test(q));
   if(['extras','residual'].includes(session.stage))return moneyInput(raw).ok||/^\d[\d., ]*$/.test(q);
   return false;
 }
 function reset(){session=newState();}
 function interrupt(){if(session.active||session.done)reset();}
 const available=offers=>offers.some(datum);
 return {intent,start,follow,handles,reset,interrupt,available,estimate,annualFrom,getRates,datum};
})();
