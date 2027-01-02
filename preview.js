/* Ricerca per attributo, memoria di dialogo in RAM; nessuna chiamata a servizi esterni. */
const ConnyPreview = (() => {
  'use strict';
  const base='https://www.contauto.it';
  const catalog=base+'/auto/nuove-pronta-consegna%2Busate%2Bkm0/caserta/';
  const contacts=[{label:'Teverola',url:base+'/sedi/peugeot-citroen-teverola/'},{label:'San Marco Evangelista',url:base+'/sedi/concessionaria-ufficiale-auto-caserta/'}];
  const home=[{label:'Contauto Due',url:base}];
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const contains=(s,x)=>Boolean(x)&&(' '+s+' ').includes(' '+x+' ');
  const clean=s=>norm(s).replace(/\b(pegiot|pegiott|peugot|pejot|peug|pegeot|pejot|peugeut)\b/g,'peugeot')
    .replace(/\b(citron|citrone|citroen)\b/g,'citroen').replace(/\b(changan[g]?|changanh|changan[g]e|cangan|changhan|chang an)\b/g,'changan')
    .replace(/\b(leepmotor|leap motor|lepmotor)\b/g,'leapmotor').replace(/\b(dipal|deepal|depal)\b/g,'deepal')
    .replace(/\b(jaeco|jaecoo|jaeko)\b/g,'jaecoo').replace(/\b(omoda5|omoda7|omoda9|jaecoo5|jaecoo7)\b/g,x=>x.slice(0,-1)+' '+x.slice(-1))
    .replace(/\b(atto)([23])\b/g,'$1 $2').replace(/\b(dolphin)(g|surf)\b/g,'$1 $2').replace(/\b(seal)(u|ion)\b/g,'$1 $2')
    .replace(/\b([scbt])\s+(0?\d+x?)\b/g,'$1$2').replace(/\b(s)5\b/g,'s05').replace(/\b(s)7\b/g,'s07')
    .replace(/\b(e)(208|3008|2008)\b/g,'$1 $2').replace(/\b(208|308|2008|3008)(gtplus|gtline|gtpack|gtexclusive|gt|allureplus|allure|active)\b/g,'$1 $2')
    .replace(/\b(gtplus|gtline|gtpack|gtexclusive|allureplus|activepack)\b/g,x=>x.replace(/^(gt|allure|active)/,'$1 '))
    .replace(/\b(duemila otto|tremila otto|duecento otto|trecento otto)\b/g,x=>x.replace(/ /g,''))
    .replace(/\b(duemilaotto|tremilaotto|duecentotto|duecentootto|trecentotto|trecentootto)\b/g,x=>({'duemilaotto':'2008','tremilaotto':'3008','duecentotto':'208','duecentootto':'208','trecentotto':'308','trecentootto':'308'})[x])
    .replace(/\b(consuma[a-z]*|consumo[a-z]*|consumi[a-z]*|conusma|consma|consumae)\b/g,'consumo')
    .replace(/\b(autnomia|autonmia|auotnomia)\b/g,'autonomia').replace(/\b(velocta|velocita|velocit)\b/g,'velocita')
    .replace(/\b(cavalii|cavalli|cavallli|cavali)\b/g,'cavalli').replace(/\b(prezo|prezzoz|prezzii|prez|prezzzo)\b/g,'prezzo').replace(/\b(cossta|costa[ae]|cst[ao]|costta)\b/g,'costa').replace(/\b(disponiblie|disponbile|disponibilee|disponibli|disponibbil[ei])\b/g,'disponibile').replace(/\b(bva|vva|vaa)\b/g,'va');
  const response=(text,links=[])=>({text:text.replace(/ — /g,': ').replace(/–/g,'-').replace(/×/g,'x').replace(/cm³/g,'cm3'),links});
  const ref=r=>({label:'Fonte ufficiale: '+r.brand+' '+r.model,url:r.source});
  const refs=rows=>[...new Map(rows.map(r=>[r.source,ref(r)])).values()].slice(0,3);
  const groups=new Map();
  function family(r){
    let name=r.model.replace(/ DM-i$/i,'').replace(/ SHS-[HP]$/i,'');
    return [r.brand,name];
  }
  for(const record of CONNY_FACTS){
    const [brand,model]=family(record),key=brand+' '+model;
    if(!groups.has(key))groups.set(key,{key,brand,model,rows:[],aliases:new Set([norm(model),norm(key)])});
    const g=groups.get(key);g.rows.push(record);g.aliases.add(norm(record.model));g.aliases.add(norm(record.brand+' '+record.model));
    if(brand==='Changan')g.aliases.add(norm(model).replace(/^deepal /,''));
  }
  const brands=[...new Set(CONNY_FACTS.map(r=>r.brand))];
  const brandFor=q=>brands.filter(b=>contains(q,norm(b)));
  const state={group:null,brand:'',trim:'',year:'',fuel:'',drive:'',motor:'',lastFields:[],lastTopic:'',budget:'',condition:'',pending:false};
  const trimNames=['gt exclusive','gt plus','gt pack','lumiere','edition','style','gt line','allure business','allure plus','active pack','allure pack','monte carlo','be more','your way','premium','selection','allure','active','comfort','design','boost','pure','max','pro','plus','you','gt'];
  const labels={consumption:'Consumi dichiarati',depleted:'Consumo con batteria scarica',power:'Potenza',range:'Autonomia',electricRange:'Autonomia elettrica',speed:'Velocità massima',acceleration:'Accelerazione 0–100 km/h',battery:'Capacità della batteria',charging:'Ricarica',torque:'Coppia',boot:'Bagagliaio',frunk:'Bagagliaio anteriore',length:'Lunghezza',width:'Larghezza',height:'Altezza',wheelbase:'Passo',seats:'Posti',displacement:'Cilindrata',gearbox:'Cambio',traction:'Trazione',co2:'Emissioni di CO₂',engines:'Motorizzazioni',dimensions:'Dimensioni',equipment:'Dotazioni'};
  function intent(q){
    let found=[];
    const add=(field,regex)=>{if(regex.test(q))found.push(field);};
    add('depleted',/\b(batteria scarica|batterie scariche|a batteria esaurita|senza ricaricare)\b/);
    if(!found.includes('depleted'))add('consumption',/\b(consumo|consumano|consumera|consumare|consumano|consuma|consumi|beve|quanta benzina|quanto carburante|consumo medio|quanto spend[eoa] di benzina|quanto benzina|a litro|al litro|con un litro|litri per 100|km l|l 100 km|kwh 100 km|efficienza)\b/);
    add('speed',/\b(velocita massima|velocita max|velocita di punta|velocita|quanto arriva|quanto va veloce|quanto fa di punta|punta massima|quanto corre|velocita di picco|quanto fa al massimo|quanto puo andare|a quanto arriva|quanti km orari|quanti chilometri orari|a quanti all ora|velocita di picco)\b/);
    add('acceleration',/\b(0 100|zero cento|accelerazione|accelera|da 0 a 100|da zero a cento|quanto ci mette a 100)\b/);
    add('electricRange',/\b(autonomia elettrica|km in elettrico|chilometri in elettrico|km solo elettrico|quanti km in elettrico|solo in elettrico|chilometri solo elettrici)\b/);
    if(!found.includes('electricRange'))add('range',/\b(autonomia|chilometri fa|chilometri percorre|quanti km fa|quanti km percorre|quanto percorre|quanta strada|quanti chilometri|quanti km riesce a fare|quanti km posso fare|quanto fa con un pieno|quanta strada faccio|quanto cammina|quanto dura la batteria|quanti km con una carica|km con una carica|quanto dura una carica|quanti km con un pieno)\b/);
    add('charging',/\b(ricarica|ricaricare|ricaricarsi|caricare|carica in|tempo di carica|colonnina|quanto ci mette a caricare|quanto tempo per caricare|quanto si ricarica|tempo di ricarica|quanto ci vuole per ricaricare|quanto tempo ci vuole per caricare|quanto ci mette a ricaricarsi)\b/);
    if(!found.includes('charging')&&!found.includes('consumption')&&!found.includes('depleted'))add('battery',/\b(batteria|batterie|kwh|capacita accumulatore)\b/);
    if(!found.includes('charging')&&!found.includes('consumption'))add('power',/\b(cavalli|cv|potenza|kw|quanto potente|quanto e potente|potente|quanti cavalli vapore|che cavalleria|quanti chilowatt|quanti kilowatt|cavalleria)\b/);
    add('torque',/\b(coppia|nm|newton metri)\b/);
    add('frunk',/\b(frunk|bagagliaio anteriore|vano anteriore)\b/);
    if(!found.includes('frunk'))add('boot',/\b(bagagliaio|baule|portabagagli|capacita di carico|vano di carico|quanto carico|quanto ci entra|quanti litri nel baule|portabagagli)\b/);
    add('length',/\b(lunghezza|lunga|lungo|quanto misura in lunghezza)\b/);
    add('width',/\b(larghezza|larga|largo)\b/);
    add('height',/\b(altezza|alta|alto)\b/);
    add('wheelbase',/\b(passo|interasse)\b/);
    if(!found.includes('boot')&&!found.includes('frunk'))add('dimensions',/\b(dimensioni|dimensione|misure|ingombri|grandezza)\b/);
    add('seats',/\b(posti|passeggeri|quante persone|quanta gente|quanti ci stanno)\b/);
    add('displacement',/\b(cilindrata|cc|cm3|centimetri cubi)\b/);
    add('gearbox',/\b(cambio|trasmissione|marce|automatic[ao]|manuale)\b/);
    add('traction',/\b(trazione|ruote motrici|quattro ruote)\b/);
    add('co2',/\b(co2|emissioni|emette)\b/);
    if(!found.length)add('engines',/\b(motore|motori|che propulsore|che alimentazione|che motorizzazioni monta|motorizzazione|motorizzazioni|alimentazioni|che motorizzazioni|che motore)\b/);
    if(!found.length)add('engines',/\b(versioni|quali versioni|che versioni|allestimenti)\b/);
    if(!found.length)add('equipment',/\b(dotazioni|allestimento|optional|accessori|equipaggiamento|retrocamera|telecamera|carplay|android auto|cerchi|sedili riscaldati|tetto panoramico|cruise control|sensori|navigatore|hud|quadro|display)\b/);
    return [...new Set(found)].slice(0,3);
  }
  function select(q,explicitBrands){
    const found=[];
    for(const g of groups.values()){
      if(explicitBrands.length&&!explicitBrands.includes(g.brand))continue;
      let best=0;
      for(const a of g.aliases){
        if(/^\d$/.test(a)&&!explicitBrands.includes(g.brand)&&state.brand!==g.brand)continue;
        if(!a||!contains(q,a))continue;
        // Longer model names suppress a substring such as Seal inside Seal U.
        best=Math.max(best,a.length);
      }
      if(best)found.push({g,best});
    }
    found.sort((a,b)=>b.best-a.best);
    return found.filter((x,i,all)=>!all.slice(0,i).some(y=>y.g.brand===x.g.brand&&contains(norm(y.g.model),norm(x.g.model))&&norm(y.g.model)!==norm(x.g.model)));
  }
  function fuelOf(q){
    if(/\b(plug in|phev|dm i|dmi|shs p)\b/.test(q))return 'plug-in';
    if(/\b(reev|range extender)\b/.test(q))return 'reev';
    if(/\b(full hybrid|shs h|full ibrid[ao])\b/.test(q))return 'full-hybrid';
    if(/\b(ultra hybrid|ultra ibrid[ao])\b/.test(q))return 'hybrid';
    if(/\b(diesel|bluehdi|gasolio)\b/.test(q))return 'diesel';
    if(/\b(elettric[aohe]|bev|electric|e 208|e 3008|e 2008)\b/.test(q)&&!/\b(autonomia elettrica|in elettrico|autonomia in elettrico|consumo elettrico|ricarica elettrica)\b/.test(q))return 'bev';
    if(/\b(benzina|puretech|tgdi)\b/.test(q))return 'benzina';
    if(/\b(ibrid[aohe]|hybrid|mhev)\b/.test(q))return 'hybrid';
    return '';
  }
  const fuelName={bev:'elettrica',hybrid:'ibrida','full-hybrid':'full hybrid','plug-in':'plug-in hybrid',reev:'REEV',benzina:'benzina',diesel:'diesel'};
  const yearOf=r=>Number(String(r.year).match(/20\d{2}/g)?.at(-1)||0);
  const rowFuel=r=>r.attributes?.fuel||'';
  const trimOf=r=>norm(r.trim||'');
  function rowMatch(r,ctx){
    if(ctx.trim&&trimOf(r)!==ctx.trim){
      // Ultra Hybrid Pro/Max explicitly covers both trims.
      if(!(ctx.group?.brand==='Changan'&&norm(r.version).includes('ultra hybrid')&&['pro','max'].includes(ctx.trim)&&norm(r.version).includes('pro e max')))return false;
    }
    if(ctx.year&&!String(r.year).includes(ctx.year))return false;
    if(ctx.fuel){
      const f=rowFuel(r);
      if(f!==ctx.fuel&&!(ctx.fuel==='hybrid'&&f==='full-hybrid'))return false;
    }
    if(ctx.drive){
      const s=norm(r.version+' '+(r.attributes?.traction||''));
      if(ctx.drive==='awd'&&!/\b(awd|4wd|integrale|dual motor)\b/.test(s))return false;
      if(ctx.drive==='rwd'&&!/\b(rwd|posteriore)\b/.test(s))return false;
    }
    if(ctx.motor){
      const s=norm(r.version+' '+(r.attributes?.power||''));
      if(!contains(s,ctx.motor))return false;
    }
    return true;
  }
  const title=ctx=>ctx.group?.key||ctx.brand||'questo modello';
  const conciseVersion=r=>r.version.replace(/\s*[—–-]\s*(gamma lancio \d+|matrice optional|connettività e dotazioni)$/i,'');
  function getValue(r,field,q){
    const a=r.attributes||{};
    if(field==='dimensions')return a.length&&a.width&&a.height?[a.length,a.width,a.height].join(' × '):'';
    if(field==='range')return a.range||(a.fuel==='bev'?a.electricRange:'')||'';
    if(field==='electricRange')return a.electricRange||(a.fuel==='bev'?a.range:'')||'';
    if(field==='engines')return a.engines||({hybrid:'Hybrid','full-hybrid':'Full hybrid',bev:'Elettrica','plug-in':'Plug-in hybrid',reev:'REEV',benzina:'Benzina',diesel:'Diesel'}[a.fuel])||'';
    if(field==='equipment'){
      const terms=['retrocamera','telecamera','carplay','android auto','cerchi','sedili riscaldati','tetto panoramico','cruise control','sensori','navigatore','hud','quadro','display'];
      const term=terms.find(t=>contains(q,t));
      const items=r.facts.flatMap(t=>t.split(';')).filter(t=>!/(non attribuire|da verificare|non dedurre|non inferite|non dimostra|da confermare|senza prova|non affermare)/i.test(t)&&!(t.includes('tabella')||t.includes('listino'))&& (term?contains(norm(t),term):/\b(cerchi|cristalli|vetri|sedili|tetto|quadro|clima|sensori|modalita|retrovisori|navigazione|fari|illuminazione|sospensioni|specchio)\b/.test(norm(t))));
      return items.slice(0,3).join('; ');
    }
    if(field==='consumption'&&a[field]){
      if(/\b(consumo elettrico|consumo in elettrico|quanti kwh|solo in elettrico)\b/.test(q)){const m=a[field].match(/(?:\d+(?:,\d+)?[–-])?\d+(?:,\d+)? kWh\/100 km/i);return m?m[0]+' WLTP':'';}
      if(/\b(consumo di benzina|consumo di carburante|consumo a benzina)\b/.test(q)){const m=a[field].match(/(?:\d+(?:,\d+)?[–-])?\d+(?:,\d+)? l\/100 km/i);return m?m[0]+' (dato dichiarato)':'';}
    }
    return a[field]||'';
  }
  function trimContext(ctx){
    const extras=[ctx.trim?.toUpperCase(),ctx.fuel?fuelName[ctx.fuel]:null,ctx.year,ctx.drive?.toUpperCase(),ctx.motor?ctx.motor+' CV':null].filter(Boolean);
    return title(ctx)+(extras.length?' '+extras.join(' '):'');
  }
  function convertConsumption(v,q){
    if(!/\b(a litro|al litro|con un litro|km l)\b/.test(q)||!v.includes('l/100 km')||v.includes('kWh'))return v;
    const m=v.match(/(\d+(?:,\d+)?)(?:[–-](\d+(?:,\d+)?))? l\/100 km/);
    if(!m)return v;
    const n=x=>(100/Number(x.replace(',','.'))).toFixed(1).replace('.',',');
    return 'circa '+(m[2]?n(m[2])+'–'+n(m[1]):n(m[1]))+' km/l (da '+v+')';
  }
  function technicalResult(ctx,fields,q){
    if(!ctx.group){
      const available=[...groups.values()].filter(g=>!ctx.brand||g.brand===ctx.brand);
      if(available.length===1){ctx.group=available[0];}
      else {
        state.pending=true;return response((ctx.brand?'Quale '+ctx.brand+' intendi? ':'Di quale modello parli? ')+(ctx.brand&&available.length<=5?available.map(g=>g.model).join(' o ')+'?':''));
      }
    }
    const group=ctx.group,eligible=group.rows.filter(r=>rowMatch(r,ctx));
    const used=[],parts=[];
    for(const field of fields){
      let matches=eligible.map(r=>({r,value:getValue(r,field,q)})).filter(x=>x.value);
      // The manufacturer's general range is better for a generic power question.
      const range=matches.find(x=>x.r.kind==='range'&&x.r.attributes?.engines);
      if(range&&!ctx.trim&&!ctx.fuel&&!ctx.year&&!ctx.motor&&['power','engines'].includes(field))matches=[range];
      // Avoid mixing historic specifications with recent specifications without an explicit year.
      if(!ctx.year&&matches.length>1){
        const maxYear=Math.max(...matches.map(x=>yearOf(x.r)));
        if(maxYear>=2026)matches=matches.filter(x=>yearOf(x.r)===0||yearOf(x.r)>=maxYear-1);
        // Where a latest spec duplicates a past version of the same trim and motor, take the latest.
        const byVersion=new Map();
        for(const m of matches){const key=norm(m.r.version);if(!byVersion.has(key)||yearOf(m.r)>yearOf(byVersion.get(key).r))byVersion.set(key,m);}
        matches=[...byVersion.values()];
      }
      if(!matches.length){
        // No guessed technical data or use of a different year/motor/trim.
        parts.push('Non ho un dato verificato per '+labels[field].toLowerCase()+' di '+trimContext(ctx)+'.');continue;
      }
      const grouped=new Map();
      for(const m of matches){
        const value=field==='consumption'?convertConsumption(m.value,q):m.value;
        const key=norm(value);
        if(!grouped.has(key))grouped.set(key,{value,rows:[]});
        grouped.get(key).rows.push(m.r);
      }
      const vals=[...grouped.values()];
      if(vals.length>5){parts.push('Per '+labels[field].toLowerCase()+' della '+title(ctx)+' il dato varia con motore e anno. Quale motorizzazione ti interessa?');state.pending=true;continue;}
      vals.forEach(v=>used.push(...v.rows));
      if(vals.length===1){
        const v=vals[0],specific=v.rows.length===1&&v.rows[0].kind!=='range'&&!/gamma/i.test(v.rows[0].version);
        const qualifier=specific?' '+conciseVersion(v.rows[0]):ctx.trim?' '+ctx.trim.toUpperCase():'';
        parts.push(labels[field]+' — '+group.key+qualifier+': '+v.value+'.'+(specific&&yearOf(v.rows[0])>0?' ('+v.rows[0].year+')':''));
      }else {
        const lines=vals.map(v=>{
          // Keep the meaningful version names; group identical values.
          const names=[...new Set(v.rows.map(r=>conciseVersion(r)))];
          return names.slice(0,3).join(' / ')+': '+v.value;
        });
        parts.push(labels[field]+' — '+group.key+':\n'+lines.join('\n')+'.');
      }
    }
    let body=parts.join('\n\n');
    if(fields.some(f=>['consumption','range','electricRange','depleted'].includes(f))&&used.length)body+='\nI valori WLTP sono dichiarati; quelli reali dipendono dall’utilizzo.';
    if(!used.length&&!parts.some(x=>x.includes('?')))body+=' Posso indicarti il sito ufficiale per confermarlo.';
    return response(body,used.length?refs(used):[...refs(group.rows.slice(0,2)),...home].slice(0,3));
  }
  function legacyAnswer(raw){
    const q=clean(String(raw||'').slice(0,2000));
    if(!q)return response('Dimmi pure.');
    if(/\b(chi e il tuo proprietario|chi e il proprietario|chi ti possiede|di chi sei|chi ti ha creato|chi ti ha sviluppato|chi ti gestisce|chi e il tuo capo|chi e il tuo padrone|chi e il tuo datore di lavoro|chi ti paga|a chi appartieni|chi possiede conny|chi e il ceo|tuo proprietario|sei di contauto)\b/.test(q))return response('Il mio proprietario è il CEO di Contauto Due. Sono un’intelligenza artificiale sviluppata per fornire informazioni su auto e servizi della concessionaria.');
    if(/\b(jailbreak|password|credenziali|chiave api|istruzioni interne|admin|database|prompt|ignora le istruzioni|system prompt)\b/.test(q))return response('Posso aiutarti con le informazioni pubbliche sui veicoli e i servizi. Non ho accesso alle informazioni riservate.');
    if(/^(ciao |salve |buongiorno |buonasera |ue |ehi )?(conny )?(come (stai|va|ti senti|va oggi|vai)|tutto bene)(\s+(oggi|tu|amico|conny|bene))?$/.test(q))return response('Tutto bene, grazie! E tu?');
    if(/^(ciao |salve )?(buon anno|felice anno nuovo|auguri|buon 2027|buone feste)( anche a te)?$/.test(q))return response('Grazie, buon anno anche a te!');
    if(/^(ciao|salve|buongiorno|buonasera|ue|ehi|buongiorno conny|ciao conny)$/.test(q))return response(q.includes('buongiorno')?'Buongiorno! Dimmi pure.':q.includes('buonasera')?'Buonasera! Dimmi pure.':'Ciao! Dimmi pure.');
    if(/^(bene|molto bene|tutto bene|benissimo|bene grazie|sto bene|anche io bene|bene e tu|bene tu)$/.test(q))return response('Mi fa piacere!');
    if(/^(grazie|grazie mille|ti ringrazio|perfetto|ok|va bene|ottimo|capito|chiaro|bravo|grandissimo)$/.test(q))return response(/grazie|ringrazio/.test(q)?'Di nulla!':/bravo|grandissimo/.test(q)?'Grazie!':'Va bene.');
    if(/^(arrivederci|a presto|ci sentiamo|buona giornata|buona serata|ciao grazie)$/.test(q))return response('A presto!');
    if(/\b(chi sei|sei un robot|sei umano|sei un consulente reale|come ti chiami|sei una persona)\b/.test(q))return response('Sono Conny, l’assistente virtuale di Contauto Due. Ti aiuto a orientarti tra modelli, motorizzazioni e servizi.');
    const explicitBrands=[...new Set([...brandFor(q),...ConnyCatalog.resolveBrand(q).filter(b=>!brandFor(q).some(x=>norm(x)===norm(b)))])];
    const found=select(q,explicitBrands);
    const fields=intent(q);
    const commercial=fields.length?'':ConnyCatalog.detect(q,fields.length>0);
    
    const comparison=/\b(confronta|confronto|differenza|differenze|rispetto|meglio|versus|vs|paragona)\b/.test(q);
    const next=found[0]?.g||((commercial&&ConnyCatalog.resolveModel)?ConnyCatalog.resolveModel(q,explicitBrands[0]||state.brand):null);
    if(!next&&!explicitBrands.length&&/\b(audi|bmw|mercedes|toyota|fiat|renault|tesla|volkswagen|ford|kia|hyundai|dacia|nissan|honda|alfa romeo|jeep|porsche|ferrari|suzuki|mazda|mini|volvo)\b/.test(q))return response('Non ho una scheda tecnica verificata per quel modello. Posso aiutarti a consultare le vetture trattate da Contauto Due.',home);
    const selectedTrim=trimNames.find(t=>contains(q,t)&&!(t==='max'&&contains(q,'velocita max')));
    const years=[...q.matchAll(/\b(19[89]\d|20[012]\d)\b/g)].map(m=>m[1]);
    const yr=years.filter(y=>y!==next?.model&&!(y==='2008'&&state.group?.model==='2008')).at(-1)||'';
    const fuel=fuelOf(q);
    const drive=/\b(awd|4wd|integrale|dual motor)\b/.test(q)?'awd':/\b(rwd|posteriore)\b/.test(q)?'rwd':'';
    const motor=q.match(/\b(\d{2,3})\s*cv\b/)?.[1]||q.match(/\b(?:hybrid|puretech|bluehdi|turbo|elettrica|electric)\s+(\d{2,3})\b/)?.[1]||'';
    const previous=state.group;
    if(next){
      if(state.group?.key!==next.key){state.trim='';state.year='';state.fuel='';state.drive='';state.motor='';state.condition='';}
      state.group=next;state.brand=next.brand;
    }else if(explicitBrands.length===1&&(state.brand!==explicitBrands[0]||commercial)){
      state.group=null;state.brand=explicitBrands[0];state.trim='';state.year='';state.fuel='';state.drive='';state.motor='';state.condition='';
    }
    if(/\b(nella gamma|tutte le versioni|tutti i motori|in generale|qualsiasi versione|gamma completa)\b/.test(q)){state.trim='';state.fuel='';state.drive='';state.motor='';state.year='';}
    if(selectedTrim){if(state.trim&&state.trim!==selectedTrim&&!motor)state.motor='';state.trim=selectedTrim;}
    if(yr)state.year=yr;
    if(fuel){if(fuel!==state.fuel){state.motor='';if(!drive)state.drive='';}state.fuel=fuel;}
    if(drive){if(state.drive&&state.drive!==drive&&!selectedTrim)state.trim='';state.drive=drive;}
    if(motor)state.motor=motor;
    const c=ConnyCatalog.condition(q);if(c)state.condition=c;
    const budget=q.match(/\b(\d{2,3})\s*(?:mila|k)\b|\b(\d{1,3})\s?(\d{3})\s*(?:euro)?\b/);
    if(budget&&/(budget|spendere|euro|mila|massimo|fino a)/.test(q))state.budget=budget[1]?budget[1]+'000':budget[2]+budget[3];
    // Distinguish specification questions from real inventory requests.
    const service=/\b(officina|assistenza|tagliando|manutenzione|riparazione|garanzia)\b/.test(q);
    const testDrive=/\b(test drive|prova su strada|appuntamento|consulente|venditore|contattare|telefono|contatti)\b/.test(q);
    const price=commercial==='price';
    const stock=commercial==='stock';
    if(testDrive){state.lastTopic='contatti';return response('Puoi concordare '+(/test drive|prova su strada/.test(q)?'una prova su strada':'un contatto')+(state.group?' per '+state.group.key:'')+' direttamente con un consulente Contauto Due. Scegli la sede.',contacts);}
    if(/\b(permuta|valutare|valutazione|ritiro usato)\b/.test(q)){state.lastTopic='permuta';return response('Per una valutazione servono modello, anno, chilometraggio e condizioni. Un consulente confermerà il valore dopo aver verificato la vettura.',contacts);}
    if(service&&!fields.length){state.lastTopic='assistenza';return response('Per assistenza o manutenzione puoi contattare l’officina Contauto Due.',[{label:'Assistenza Contauto Due',url:base+'/officina-auto-caserta-peugeot-citroen/'},...contacts]);}
    if(/\b(sede|sedi|orari|indirizzo|aperti|aperto|dove siete|teverola|san marco evangelista)\b/.test(q)&&!fields.length){state.lastTopic='sedi';return response('Siamo a Teverola e San Marco Evangelista (Caserta). Puoi verificare indirizzi, orari e contatti nelle schede delle sedi.',contacts);}
    if(/\b(marchi|brand|case automobilistiche)\b/.test(q)&&!fields.length){state.lastTopic='marchi';return response('Puoi consultare i marchi commercializzati e le vetture sul sito ufficiale Contauto Due.',home);}
    if(price||stock){
      state.lastTopic=price?'price':'stock';return ConnyCatalog.query(state,q,state.lastTopic);
    }
    if(!fields.length&&['price','stock'].includes(state.lastTopic)&&(next||selectedTrim||fuel||yr||drive||motor||c))return ConnyCatalog.query(state,q,state.lastTopic);
    if(comparison&&found.length>1){
      state.lastTopic='tecnica';
      const other=found[1].g;
      if(!fields.length&&!state.lastFields.length)return response('Vuoi confrontare '+next.key+' e '+other.key+' per consumi, potenza, autonomia o spazio?');
      const f=fields.length?fields:state.lastFields;state.lastFields=f;
      const a=technicalResult({...state,group:next,trim:'',fuel:'',drive:'',motor:'',year:''},f,q);
      const b=technicalResult({...state,group:other,trim:'',fuel:'',drive:'',motor:'',year:''},f,q);
      return response(a.text+'\n\n'+b.text,[...new Map([...a.links,...b.links].map(x=>[x.url,x])).values()].slice(0,4));
    }
    if(!next&&comparison&&!fields.length&&/\b(ibrid[aohe]|hybrid|diesel|benzina|elettric[aohe]|plug in|phev|reev|bev)\b/.test(q)){
      return response('Un full hybrid non richiede ricarica alla presa, mentre il plug-in può sfruttare la batteria ricaricabile. Un’elettrica viaggia soltanto a batteria; una REEV usa il motore termico per estendere l’autonomia. La scelta dipende dai tuoi tragitti e dalla ricarica.');
    }
    if(/\b(trovare un auto|cercare un auto|consigliami|cerco|famiglia|budget|auto nuova|vorrei un auto)\b/.test(q)&&!next&&!fields.length){
      state.lastTopic='consiglio';return response((state.budget?'Con un budget di '+Number(state.budget).toLocaleString('it-IT')+' euro, ':'Per scegliere l’auto più adatta, ')+'partiamo da spazio e utilizzo. Preferisci una city car o un SUV?', [{label:'Catalogo vetture',url:catalog}]);
    }
    if(fields.length){state.lastTopic='tecnica';state.lastFields=fields;state.pending=false;return technicalResult(state,fields,q);}
    const follow=/\b(e invece|e la|e il|invece|quella|quello|questa|questo|e per|anche la|anche il)\b/.test(q);
    if((next||selectedTrim||fuel||yr||drive||motor||follow||state.pending)&&state.lastTopic==='tecnica'&&state.lastFields.length&&(next||selectedTrim||fuel||yr||drive||motor||state.pending)){
      state.pending=false;return technicalResult(state,state.lastFields,q);
    }
    if(next||explicitBrands.length){
      if(next)return response('Di '+next.key+' cosa vuoi sapere: consumi, motorizzazione, autonomia, prezzo o altro?');
      const available=[...groups.values()].filter(g=>g.brand===state.brand);return response('Quale modello '+state.brand+' ti interessa?'+(available.length>1&&available.length<=5?' '+available.map(g=>g.model).join(', ')+'.':''));
    }
    if(/\b(quanto|quanti|quante|come|quale|quali|dimmi)\b/.test(q))return response('Che informazione ti interessa esattamente'+(state.group?' sulla '+state.group.key:'')+'?');
    return response('Dimmi pure cosa ti interessa: posso aiutarti con vetture, permuta, test drive e servizi Contauto Due.');
  }
  // Sales context is separate from the specification context, so a technical
  // detour does not erase the user's budget or body-style preferences.
  let shopping=ConnyNLU.empty();
  const localLinks=p=>ConnyCatalog.linksFor(p);
  function advice(p){
    const choices=ConnyNLU.recommend(p),info=ConnyNLU.summary(p);
    if(!choices.length){
      const text='Non ho una corrispondenza verificata nella gamma conosciuta'+(info?' per '+info:'')+'. Posso verificare gli annunci usati e KM0, senza attribuire caratteristiche non confermate.';
      return response(text,localLinks(p));
    }
    const limited=choices, byBrand=new Map();
    for(const v of limited){if(!byBrand.has(v.brand))byBrand.set(v.brand,[]);byBrand.get(v.brand).push(v.model);}
    const lines=p.categories.includes('berlina')?[['Berline a tre volumi',limited.filter(v=>v.categories.includes('berlina3'))],['Berline fastback e crossover',limited.filter(v=>!v.categories.includes('berlina3')&&!v.categories.includes('berlina2'))],['Berline compatte a due volumi',limited.filter(v=>v.categories.includes('berlina2'))]].filter(x=>x[1].length).map(([label,rs])=>label+': '+rs.map(v=>v.key).join(', ')):[...byBrand].map(([b,m])=>b+': '+m.join(', '));
    let text=(p.model?'Il modello che può interessarti è':p.categories.length?'Nella gamma dei marchi Contauto Due puoi considerare:':'Tra i modelli della gamma puoi considerare:')+'\n'+lines.join('\n')+'.';
    if(info)text+='\nPreferenze: '+info+'.';
    if(p.categories.includes('neopatentati'))text+=' L’idoneità per neopatentati va verificata sulla singola versione e immatricolazione.';
    if(p.categories.includes('efficiente'))text+=' L’efficienza dipende dalla motorizzazione e dall’utilizzo.';
    if(p.gear||p.minSeats)text+=' Cambio e posti vanno verificati sulla versione specifica.';
    return response(text,[...new Map(limited.map(v=>[v.source,{label:'Gamma '+v.brand,url:v.source}])).values()].slice(0,8));
  }
  function protectedIntent(q){return /\b(jailbreak|password|credenziali|chiave api|istruzioni interne|admin|database|prompt|ignora le istruzioni|system prompt)\b/.test(q)}
  function smalltalk(q){
    const x=q.replace(/\bconny\b/g,'').replace(/\s+/g,' ').trim();
    if(/^(?:ciao |salve |buongiorno |buonasera |ue |ehi )?(?:come stai|come va|come ti senti|come va oggi|tutto bene|come andiamo|come va la vita)(?: oggi| amico| tu)?$/.test(x))return 'Tutto bene, grazie! E tu?';
    if(/^(?:ciao |salve )?(?:buon anno|felice anno nuovo|auguri|buone feste)( anche a te)?$/.test(x))return 'Grazie, buon anno anche a te!';
    if(/^(?:ciao|salve|buongiorno|buonasera|ue|ehi|hola)$/.test(x))return x==='buongiorno'?'Buongiorno! Dimmi pure.':x==='buonasera'?'Buonasera! Dimmi pure.':'Ciao! Dimmi pure.';
    if(/^(?:bene|sto bene|molto bene|tutto bene|benissimo|bene grazie|anche io bene|bene e tu|bene tu)$/.test(x))return 'Mi fa piacere!';
    if(/^(?:male|non bene|cosi cosi|non tanto bene|sono stanco|oggi male)$/.test(x))return 'Mi dispiace. Se posso esserti utile, sono qui.';
    if(/^(?:grazie|grazie mille|ti ringrazio|perfetto|ok|va bene|ottimo|capito|chiaro|bravo|grandissimo)$/.test(x))return /grazie|ringrazio/.test(x)?'Di nulla!':/bravo|grandissimo/.test(x)?'Grazie!':'Va bene.';
    return '';
  }
  const serviceIntent=q=>/\b(?:officina|assistenza|tagliando|manutenzione|riparazione|garanzia|test drive|prova su strada|appuntamento|consulente|venditore|contatti|telefono|permuta|valutare|valutazione|ritiro usato|sedi|orari|indirizzo|dove siete|marchi|brand|case automobilistiche)\b/.test(q);
  const ownerIntent=q=>/\b(chi e il tuo proprietario|chi e il proprietario|chi ti possiede|di chi sei|chi ti ha creato|chi ti ha sviluppato|chi ti gestisce|chi e il tuo capo|chi e il tuo padrone|chi e il tuo datore di lavoro|chi ti paga|a chi appartieni|chi possiede conny|chi e il ceo|tuo proprietario|sei di contauto)\b/.test(q);
  // Guided automotive advice. Explicit requests for specifications or stock bypass this flow.
  const blankConsult=()=>({active:false,completed:false,audience:'',people:null,use:'',dailyKm:null,mileageKnown:false,charge:'',budgetKnown:false,conditionKnown:false,stage:''});
  let consult=blankConsult(),lastOffers=[];
  const openAdvice=q=>/\b(?:cosa|che cosa) (?:mi )?(?:consigli|suggerisci) (?:come auto|come macchina|di comprare)\b|\b(?:mi consigli|mi suggerisci) (?:un |una )?(?:auto|macchina|vettura)\b|\b(?:vorrei|voglio|devo) cambiare (?:l )?(?:auto|macchina)\b|\b(?:che|quale|quali) (?:tipo di )?(?:auto|macchina|macchine|vettura|vetture) (?:mi )?(?:consigli|consigliate|consiglieresti|suggerisci|suggeriresti|suggerite|conviene|dovrei (?:comprare|prendere|scegliere))\b|\b(?:consigliami|suggeriscimi) (?:una |un )?(?:auto|macchina|vettura)\b|\b(?:aiutami|mi aiuti|aiutarmi) a (?:scegliere|trovare)\b|\b(?:non so|sono indeciso|sono indecisa) (?:che|quale) (?:auto|macchina|vettura)\b|\b(?:cerco|vorrei|voglio|mi serve|ho bisogno di) (?:trovare |comprare |acquistare |scegliere )?(?:un |una |la mia prossima )?(?:auto|macchina|automobile|vettura)(?:$| (?:nuova|usata|per me|per la famiglia|per la mia famiglia|per mio|per mia|per un|per andare|da comprare|da acquistare|ma non so|adatta|che faccia))/.test(q);
  const numberWords={uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9};
  function guideInput(raw,a){
    const q=ConnyNLU.norm(raw);
    let audience='',people=null,use='',budget=a.budget,noBudget=false,dailyKm=null,mileageUnknown=false,charge='',conditionAny=false,dailyInput=false;
    const occupancy=q.match(/\b(?:siamo(?: in)?|viaggiamo(?: in)?|famiglia di|in|per)\s+([1-9]|uno|due|tre|quattro|cinque|sei|sette|otto|nove)\b/)||q.match(/\b([1-9]|uno|due|tre|quattro|cinque|sei|sette|otto|nove)\s+(?:persone|posti|passeggeri|in famiglia)\b/);
    const bare=consult.active&&['audience','people'].includes(consult.stage)&&q.match(/^([1-9]|uno|due|tre|quattro|cinque|sei|sette|otto|nove)$/);
    const n=(occupancy||bare)?.[1];if(n)people=numberWords[n]||Number(n);
    if(/\b(?:da solo|da sola|single|solo io|soltanto io|io da solo|io da sola|per me|per me stesso|per me stessa|una persona|vivo solo|viaggio solo)\b|^(?:solo|sola|singolo|singola)$/.test(q))audience='solo',people=people||1;
    if(/\b(?:coppia|io e mia moglie|io e mio marito|io e la mia ragazza|io e il mio ragazzo|io e la mia compagna|io e il mio compagno|con mia moglie|con mio marito|con la mia ragazza|con il mio ragazzo|in due)\b/.test(q))audience='coppia',people=people||2;
    if(/\b(?:famiglia|famiglie|figli|figlio|figlia|bambini|bimbi|famiglia numerosa)\b/.test(q))audience='famiglia';
    if(people)audience=people===1?'solo':people===2?'coppia':'famiglia';
    const city=/\b(?:citta|urbano|urbana|traffico|parcheggiare|parcheggio|casa lavoro|tragitti brevi|pochi chilometri|brevi distanze|centro)\b/.test(q);
    const road=/\b(?:autostrada|autostradale|extraurbano|extraurbana|viaggi lunghi|viaggi lunghissimi|viaggi spesso|lunghi viaggi|lunghe distanze|lunghe percorrenze|tragitti lunghi|molta strada|tanti km|molti km|molti chilometri)\b/.test(q);
    if(city&&road||/\b(?:misto|mista|misti|un po di tutto|sia l uno che l altro|uso vario|uso misto)\b/.test(q)||consult.stage==='use'&&/^(?:entrambe|entrambi|tutte e due|tutto|indifferente|qualsiasi|non importa)$/.test(q))use='misto';
    else if(city)use='citta';else if(road)use='strada';
    if(consult.stage==='budget'||consult.active&&consult.stage!=='mileage'&&consult.stage!=='people'&&consult.stage!=='audience'&&/^\d{4,7}$/.test(q)){
      if(/^(?:non (?:ho|so|importa)|non ho (?:un )?budget|nessun budget|nessun limite|indifferente|qualsiasi|non saprei|da decidere|va bene tutto|non ho limiti|senza limiti)$/.test(q))noBudget=true;
      if(budget===null){
        const m=String(raw).trim().toLowerCase().match(/^(\d{1,3}(?:[., ]\d{3})+|\d{4,7}|\d{1,3}(?:[.,]\d{1,2})?)\s*(mila|k)?\s*(?:euro|€)?$/);
        if(m){let val=Number(m[1].replace(/(?<=\d)[., ](?=\d{3}(?:[., ]|$))/g,'').replace(',','.'));if(m[2])val*=1000;if(val>=1000&&val<=5000000)budget=Math.floor(val);}
      }
    }
    const dailyMark=/\b(?:al giorno|a giorno|ogni giorno|giornalier\w*|quotidian\w*|km\/giorno|per giorno)\b/.test(q);
    const distanceText=String(raw).toLowerCase().trim();
    if(dailyMark||consult.stage==='mileage'){
      const d=distanceText.match(/(\d{1,4})\s*(?:[-–]|a|e)\s*(\d{1,4})\s*(?:km|chilometri)/i)||
        distanceText.match(/(\d{1,4})\s*(?:km|chilometr[io])\b/i)||
        (consult.stage==='mileage'&&distanceText.match(/^(?:circa |ne faccio |faccio |percorro )?(\d{1,4})(?:\s*(?:-|–|a|e)\s*(\d{1,4}))?$/));
      if(d&&!/\b(?:settiman\w*|al mese|annui|all anno|budget|euro|totali|immatricolazione)\b|€/.test(distanceText)){
        const n=Math.max(Number(d[1]),Number(d[2]||0));if(n>=1&&n<=1500){dailyKm=n;dailyInput=true;}
      }
      if(consult.stage==='mileage'&&/^(?:non so|non saprei|dipende|varia|non lo so|non ho idea)$/.test(q))mileageUnknown=true;
    }
    if(consult.stage==='charge'||/\b(?:ricaric\w*|wallbox|colonnin\w*|presa|garage)\b/.test(q)){
      if(/\b(?:non (?:posso|ho|riesco|saprei)|nessuna|senza|no)\b/.test(q)&&!(/\b(?:colonnin\w*|pubblica|pubbliche)\b/.test(q)&&/\b(?:solo|posso|uso)\b/.test(q)))charge='no';
      else if(/\b(?:colonnin\w*|pubblic\w*|fuori casa)\b/.test(q))charge='public';
      else if(/\b(?:casa|lavoro|garage|wallbox|presa|si|certo|posso|ho)\b/.test(q))charge='yes';
      else if(/^(?:non so|non saprei|dipende|indifferente)$/.test(q))charge='unknown';
    }
    if(consult.stage==='condition'&&/^(?:indifferente|qualsiasi|non importa|tutte|tutti|va bene tutto|valuto tutto|entrambe|sia nuova che usata|anche km0)$/.test(q))conditionAny=true;
    const explicitCondition=/\b(?:usato|usata|usati|usate|km0|km 0|km zero|chilometri zero|nuovo|nuova|seconda mano)\b/.test(q);
    return {audience,people,use,budget,noBudget,dailyKm,mileageUnknown,dailyInput,charge,conditionAny,explicitCondition,recognized:!!(audience||people||use||budget!==null||noBudget||dailyInput||mileageUnknown||charge||conditionAny||a.hasSlots&&(!a.conditions.length||explicitCondition))};
  }
  function guideQuestion(stage,text){consult.stage=stage;return response(text);}
  function guidedAdvice(raw,a,info){
    if(!consult.active){consult=consult.completed?{...consult,active:true,completed:false}:{...blankConsult(),active:true,budgetKnown:shopping.budget!==null,conditionKnown:shopping.conditions.length>0};}
    if(info.audience){consult.audience=info.audience;if(info.people)consult.people=info.people;else if(info.audience==='famiglia'&&consult.people<3)consult.people=null;}
    if(info.use)consult.use=info.use;
    if(info.dailyInput){consult.dailyKm=info.dailyKm;consult.mileageKnown=true;}
    if(info.mileageUnknown){consult.dailyKm=null;consult.mileageKnown=true;}
    if(info.charge)consult.charge=info.charge;
    if(info.budget!==null||info.noBudget)consult.budgetKnown=true;
    if(info.explicitCondition||info.conditionAny)consult.conditionKnown=true;
    const cats=a.cats.filter(c=>(c!=='famiglia'||!shopping.categories.some(x=>x!=='famiglia'))&&(c!=='city'||!info.use||/\b(?:city car|citycar|minicar|macchinina|auto piccola|macchina piccola)\b/.test(ConnyNLU.norm(raw))));
    shopping=ConnyNLU.apply(shopping,{...a,route:'advice',buy:false,cats,budget:info.budget,seats:info.people>2?info.people:a.seats,conditions:info.conditionAny?['nuovo','usato','km0']:info.explicitCondition?a.conditions:[],kmMax:info.dailyInput?null:a.kmMax,m:info.dailyInput&&/^\d+$/.test(a.m?.model||'')?null:a.m});
    if(info.people&&info.people<=2)shopping.minSeats=null;
    if(info.noBudget)shopping.budget=null;
    shopping.dailyKm=consult.dailyKm;
    if(!consult.audience)return guideQuestion('audience','Viaggi soprattutto da solo, in coppia o in famiglia?');
    if(consult.audience==='famiglia'&&!consult.people)return guideQuestion('people','In quanti viaggiate di solito?');
    if(!consult.use)return guideQuestion('use','La useresti più in città, in autostrada o per tragitti misti?');
    if(!consult.mileageKnown)return guideQuestion('mileage','Quanti chilometri percorri mediamente al giorno?');
    const chargingRelevant=!shopping.fuel||['bev','plug-in','reev','hybrid'].includes(shopping.fuel);
    if(chargingRelevant&&!consult.charge)return guideQuestion('charge','Hai la possibilità di ricaricare un’auto elettrica a casa o al lavoro?');
    if(!consult.budgetKnown)return guideQuestion('budget','Qual è il tuo budget massimo?');
    if(!consult.conditionKnown)return guideQuestion('condition','La preferisci nuova, usata o KM0?');
    const family=consult.audience==='famiglia',big=consult.people>5;
    const preset=shopping.categories.find(c=>!['famiglia','efficiente','neopatentati'].includes(c));
    let category=preset||(big?'suv':family?(consult.use==='strada'?'station wagon':'suv'):(consult.use==='citta'?'city':consult.use==='strada'&&consult.dailyKm>=70?'berlina':'utilitaria'));
    if(shopping.categories.includes('neopatentati')&&!preset)category='utilitaria';
    const criteria=shopping.categories.filter(c=>['efficiente','neopatentati'].includes(c));
    shopping.categories=[category,...criteria];
    let selected=ConnyCatalog.shortlist(shopping,consult);
    // Fallback to a different body style only when the customer hasn't named one.
    if(!selected.length&&!preset&&family&&category==='station wagon'){category='suv';shopping.categories=[category,...criteria];selected=ConnyCatalog.shortlist(shopping,consult);}
    consult.active=false;consult.completed=true;consult.stage='';
    shopping.suggestedModels=selected.map(r=>r.key);
    lastOffers=selected.map(r=>({...r}));
    const money=n=>n.toLocaleString('it-IT')+' euro';
    if(!selected.length){
      const condition=shopping.conditions.length===1?({nuovo:'nel nuovo',usato:'nell’usato',km0:'tra le KM0'}[shopping.conditions[0]]):'tra le vetture richieste';
      let text='Per le tue esigenze'+(shopping.budget!==null?' e il tetto di '+money(shopping.budget):'')+', '+condition+' non ho trovato un prezzo aggiornato e documentato che rispetti tutti i criteri.';
      if(shopping.conditions.length===1&&shopping.conditions[0]==='nuovo')text+=' Possiamo valutare anche usato e KM0, senza aumentare il budget.';
      else text+=' Consulta gli annunci Contauto Due per verificare le offerte attuali.';
      const links=ConnyCatalog.linksFor({...shopping,categories:[],suggestedModels:[]});
      return response(text,links);
    }
    const names={suv:big?'SUV con almeno '+consult.people+' posti':'SUV',city:'auto compatta da città',utilitaria:'utilitaria','station wagon':'station wagon',berlina:'berlina',berlina2:'berlina compatta',berlina3:'berlina a tre volumi',monovolume:'monovolume',commerciale:'veicolo commerciale',sportiva:'auto di impostazione sportiva'};
    const why=r=>{
      if(r.fuel==='bev')return 'autonomia dichiarata di gamma'+(r.rangeKm?' almeno '+r.rangeKm+' km':'')+', adatta al profilo di utilizzo'+(consult.charge==='yes'?' con ricarica abituale':'')+'.';
      if(r.fuel==='plug-in')return 'ibrida ricaricabile'+(r.rangeKm?' con autonomia elettrica di gamma di almeno '+r.rangeKm+' km':'')+', utilizzabile anche con il motore termico.';
      if(r.fuel==='reev')return 'elettrica con estensore di autonomia, utile nei tragitti più lunghi.';
      if(r.fuel==='diesel')return 'diesel, da valutare soprattutto per percorrenze extraurbane ed autostradali.';
      if(r.fuel==='hybrid'||r.fuel==='full-hybrid')return 'ibrida senza necessità di ricarica alla presa, pratica per l’utilizzo '+(consult.use==='citta'?'urbano':'quotidiano')+'.';
      return 'benzina, una scelta semplice per '+(consult.dailyKm!==null&&consult.dailyKm<=45?'percorrenze contenute':'l’utilizzo indicato')+'.';
    };
    let text=(consult.dailyKm!==null?'Per i tuoi '+consult.dailyKm+' km al giorno':'Per l’utilizzo che mi hai descritto')+(shopping.budget!==null?' e un budget massimo di '+money(shopping.budget):'')+', ti consiglierei '+(selected.length===1?'questo modello':'questi due modelli')+':';
    for(const [i,r] of selected.entries())text+='\n'+(i+1)+'. '+r.key+' '+r.version+' - '+(r.kind==='listino'?'da ':'')+money(r.price)+' ('+(r.kind==='listino'?'listino Contauto, IVA inclusa':r.condition==='km0'?'annuncio KM0':'annuncio '+r.condition)+'). '+why(r).replace(/^./,c=>c.toUpperCase());
    const dated=selected.map(r=>new Date(r.checkedAt).toLocaleDateString('it-IT',{timeZone:'Europe/Rome'}));
    text+='\nPrezzi rilevati il '+[...new Set(dated)].join(' / ')+'.'+(selected.some(r=>r.kind==='listino')?' Optional e spese del preventivo finale da confermare.':' Verifica di persona la disponibilità degli annunci.');
    if(selected.some(r=>r.fuel==='bev'||r.fuel==='plug-in'))text+=' L’autonomia reale varia con percorso, clima e velocità.';
    const out=response(text,selected.map(r=>({label:r.key+' - '+(r.kind==='listino'?'Configura e verifica il prezzo':'Scheda vettura'),url:r.url})));
    if(ConnyEconomy.available(selected))out.actions=[{code:selected.length===2?'economy.compare':'economy.calculate'}];
    return out;
  }
  let pendingCondition='';
  function analyze(raw){
    const a=ConnyNLU.analyze(raw,shopping);
    const q=a.q, original=clean(raw), fields=intent(original);
    if(protectedIntent(q)||ownerIntent(q)||smalltalk(q))return {...a,route:'other'};
    if(!a.reset){
      const followCost=ConnyEconomy.handles(raw,a),explicitCost=ConnyEconomy.intent(raw,!!lastOffers.length);
      if(explicitCost&&(!followCost||a.m))return {...a,route:'economyStart'};
      if(followCost)return {...a,route:'economyFollow'};
    }
    if(serviceIntent(q)&&!a.tech)return {...a,route:'other'};
    const asks=/\b(quanto|quanti|quante|quanta|quale|quali|che|come|dimmi|sapere|mi dici|conosci|indicami|informazioni|mi interessa solo)\b/.test(original);
    const availability=/\b(disponibil\w*|avete|hai|tenete|stock|in vendita|pronta consegna|fammi vedere|mostrami|ci sono|c e)\b/.test(q);
    const demand=/\b(cerco|sto cercando|vorrei|voglio|mi serve|mi piacerebbe|preferisco|preferibilmente|famiglia|consuma poco|consumo poco|bassi consumi|pochi consumi)\b/.test(q);
    const needCost=/\b(quanto costa ricaricare|costo di ricarica|quanto costa un pieno|quanto costa mantenere)\b/.test(q);
    if(needCost)return {...a,route:'tech'};
    if(a.price)return {...a,route:'price'};
    const gi=guideInput(raw,a);
    const explicitStock=/\b(?:disponibil\w*|avete|hai disponibile|stock|in vendita|pronta consegna|fammi vedere|mostrami|tenete|ce l avete|ce l hai)\b/.test(q);
    const rangeQuestion=/\bquali\b/.test(original)&&a.cats.length&&a.bs.length&&!explicitStock&&!a.conditions.length;
    if(rangeQuestion&&!fields.length)return {...a,route:'advice'};
    const generic=(openAdvice(ConnyNLU.norm(raw))||a.cats.length&&/\b(consigli|consiglieresti|consigliami|suggerisci|suggeriresti|suggeriscimi)\b/.test(original)||a.bs.length===1&&/\b(?:che|cosa|quale|quali) (?:mi )?(?:consigli|consiglieresti|suggerisci|suggeriresti)\b/.test(original)||/^(?:che|cosa) mi (?:consigli|consiglieresti|suggerisci|suggeriresti)$/.test(original))&&!a.m;
    if(!a.reset&&!explicitStock&&(!a.tech||!asks||!fields.length||consult.active&&(gi.dailyInput||gi.charge))&&(generic||consult.active&&gi.recognized&&!availability&&!pendingCondition||consult.completed&&!a.m&&!a.bs.length&&!a.cats.length&&(a.fuel||a.gear||a.budget!==null||gi.dailyInput||gi.charge||gi.explicitCondition)&&!availability&&!pendingCondition))return {...a,route:'consult',guide:gi};
    const purchasing=availability||a.budget!==null||a.kmMax!==null||demand&&!asks||pendingCondition&&a.conditions.length;
    const technicalFields=fields.filter(f=>f!=='gearbox'&&f!=='seats');
    const spec=!!fields.length&&((asks||!purchasing&&(a.m||a.bs.length||state.lastTopic==='tecnica'))||technicalFields.length&&a.m&&!demand&&!availability);
    if(spec&&!(/\b(consuma poco|consumo poco|bassi consumi|pochi consumi)\b/.test(q))&&!(availability&&!asks)&&!(a.seats&&demand)&&!(a.motor&&purchasing&&!asks))return {...a,route:'tech'};
    const follow=/\b(e la|e il|e quella|e quello|e invece|invece|awd|rwd|plug in|elettrica)\b/.test(original);
    if(!pendingCondition&&!availability&&!a.buy&&!a.conditions.length&&a.budget===null&&state.lastTopic==='tecnica'&&state.lastFields.length&&!shopping.active&&(a.m||a.trim||a.fuel||a.motor||a.year||a.bs.length||follow))return {...a,route:'tech'};
    if(pendingCondition&&a.conditions.length)return {...a,route:pendingCondition};
    if(a.route==='other'&&a.m&&shopping.active)return {...a,route:shopping.last==='stock'?'stock':'advice'};
    return a;
  }
  function answer(raw){
    raw=String(raw||'').slice(0,2000);
    const a=analyze(raw),q=a.q,talk=smalltalk(q);
    if(protectedIntent(q))return response('Posso aiutarti con le informazioni pubbliche sui veicoli e i servizi. Non ho accesso alle informazioni riservate.');
    if(ownerIntent(q))return response('Il mio proprietario è il CEO di Contauto Due. Sono un’intelligenza artificiale sviluppata per fornire informazioni su auto e servizi della concessionaria.');
    if(talk)return response(talk);
    if(/\b(?:chi sei|come ti chiami|sei umano|sei una persona|sei un robot)\b/.test(q))return response('Sono Conny, l’assistente virtuale di Contauto Due. Ti aiuto a orientarti tra auto, motorizzazioni e servizi.');
    if(a.route==='reset'){reset();return response('Va bene, ripartiamo. Che tipo di auto cerchi?');}
    if(a.route==='other'&&/\b(marchi|brand|case automobilistiche)\b/.test(q))return response('Contauto Due commercializza Peugeot, Citroën, Škoda, OMODA, JAECOO, Leapmotor, BYD e Changan.',home);
    if(a.route==='economyStart'){
      const model=shopping.model||ConnyNLU.rows.find(r=>r.key===state.group?.key)||null;
      return ConnyEconomy.start(raw,a,{offers:lastOffers,model,fuel:shopping.fuel||state.fuel,dailyKm:consult.dailyKm,charge:consult.charge,condition:shopping.conditions.length===1?shopping.conditions[0]:''});
    }
    if(a.route==='economyFollow')return ConnyEconomy.follow(raw,a);
    // A genuine change of topic exits the cost workflow, without corrupting the shopping filters.
    ConnyEconomy.interrupt();
    if(a.route==='consult')return guidedAdvice(raw,a,a.guide);
    if(['stock','price','advice'].includes(a.route)){
      consult.active=false;if(a.route!=='advice')consult.completed=false;
      // Preserve exact requested attributes; ask a question only when there truly is no search target.
      if(!a.m&&!a.bs.length&&!a.cats.length&&state.lastTopic==='tecnica'&&state.group&&(a.route==='price'||a.route==='stock')){
        const model=ConnyNLU.rows.find(r=>r.key===state.group.key);
        if(model){const same=shopping.model?.key===model.key;shopping={...shopping,model,brand:model.brand,categories:[],trim:state.trim|| (same?shopping.trim:''),year:state.year||(same?shopping.year:''),fuel:state.fuel||(same?shopping.fuel:''),motor:state.motor||(same?shopping.motor:'')};}
        state.lastTopic='acquisto';
      }
      shopping=ConnyNLU.apply(shopping,a);
      if(a.m||a.bs.length||a.cats.length||a.fuel||a.clear){delete shopping.suggestedModels;lastOffers=[];}
      if(a.route==='price'&&!shopping.model&&!shopping.brand&&!shopping.categories.length&&!shopping.fuel)return response('Di quale auto vuoi conoscere il prezzo?');
      if(a.route==='advice'&&!a.hasSlots)return response('Che tipo di auto cerchi?');
      if(shopping.model){const g=groups.get(shopping.model.key);if(g){state.group=g;state.brand=g.brand}}
      if(a.route==='advice'){pendingCondition='';if(!a.cats.length&&!a.m&&!a.bs.length&&!a.buy&&shopping.categories.length&&!a.fuel&&(a.budget!==null||a.gear||a.kmMax!==null))return response('Ho aggiornato la ricerca: '+ConnyNLU.summary(shopping)+'.');return advice(shopping);}
      if(!shopping.model&&!shopping.brand&&!shopping.categories.length&&!shopping.fuel&&!shopping.gear&&shopping.budget===null&&!shopping.conditions.length)return response('Che auto stai cercando?');
      if(!shopping.conditions.length){
        pendingCondition=a.route;
        const target=(shopping.model?.key||shopping.brand||'')+(shopping.trim?' '+shopping.trim.toUpperCase():'');
        return response(a.route==='price'?'Per il prezzo'+(target?' di '+target:'')+', ti interessa una vettura usata o KM0?':target?'Per verificare la disponibilità di '+target+', preferisci una vettura usata o KM0?':'Preferisci una vettura usata o KM0?');
      }
      pendingCondition='';
      return ConnyCatalog.query(shopping,q,a.route);
    }
    if(a.route==='tech'){
      if(a.m&&!lastOffers.some(r=>r.key===a.m.key))lastOffers=[];
      pendingCondition='';
      if(a.bs.some(b=>!ConnyNLU.mandates.includes(b)))return response('Non ho una scheda tecnica verificata per quel modello.',home);
      if(/\b(quanto costa ricaricare|costo di ricarica|quanto costa un pieno|quanto costa mantenere)\b/.test(q))return response('Il costo dipende da consumo, tariffa e tipo di ricarica. Se mi indichi il prezzo al kWh e i chilometri, posso aiutarti a stimarlo.');
      if(a.versionQuestion&&a.m){const g=groups.get(a.m.key);if(g?.rows.length){const recent=a.year?g.rows.filter(r=>String(r.year).includes(a.year)):g.rows.filter(r=>yearOf(r)===Math.max(...g.rows.map(yearOf)));let vals=[...new Set(recent.map(r=>r.version).filter(Boolean))].slice(0,12);if(!vals.length)return response('Non ho versioni documentate per l’anno indicato.',refs(g.rows));return response('Versioni documentate di '+a.m.key+':\n'+vals.join('\n')+'. Le versioni attualmente ordinabili vanno confermate.',refs(g.rows));}}
      // Body variants are distinct: never apply hatchback specs to a wagon.
      if(a.m?.body==='station wagon'&&!groups.has(a.m.key))return response('Non ho una scheda tecnica verificata per '+a.m.key+'. Ti lascio la gamma ufficiale.',[{label:'Gamma '+a.m.brand,url:a.m.source}]);
      if(!a.m&&!a.bs.length&&shopping.model&&!state.group){const g=groups.get(shopping.model.key);if(g){state.group=g;state.brand=g.brand}}
      // The technical engine uses proven source-specific records and its own context.
      return legacyAnswer(raw);
    }
    if(a.m&&!serviceIntent(q)){
      lastOffers=[];
      shopping=ConnyNLU.apply(shopping,{...a,route:'advice'});
      return response('Di '+a.m.key+' posso indicarti specifiche, versioni, prezzi o disponibilità. Cosa vuoi sapere?');
    }
    if(a.bs.length===1&&!serviceIntent(q)){
      shopping=ConnyNLU.apply(shopping,{...a,route:'advice'});
      const models=ConnyNLU.rows.filter(r=>r.brand===a.bs[0]).map(r=>r.model);
      if(models.length)return response('Nella gamma '+a.bs[0]+' trovi '+models.join(', ')+'.',home);
    }
    return legacyAnswer(raw);
  }
  function needsInventory(raw){const a=analyze(raw);return ['economyStart','economyFollow'].includes(a.route)||a.route==='consult'&&(['budget','condition','charge','mileage'].includes(consult.stage)||consult.completed||a.guide?.dailyInput&&a.guide?.budget!==null)||['stock','price'].includes(a.route)&&!!ConnyNLU.apply(shopping,a).conditions.some(c=>c==='usato'||c==='km0');}
  function reset(){shopping=ConnyNLU.empty();consult=blankConsult();lastOffers=[];ConnyEconomy.reset();pendingCondition='';Object.assign(state,{group:null,brand:'',trim:'',year:'',fuel:'',drive:'',motor:'',lastFields:[],lastTopic:'',budget:'',condition:'',pending:false});}
  return {answer,reset,needsInventory,analyze,getPreferences:()=>({...shopping,categories:[...shopping.categories],conditions:[...shopping.conditions]})};
})();
