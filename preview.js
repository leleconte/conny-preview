/* Motore autonomo di collaudo, senza servizi remoti né privilegi. */
const ConnyPreview = (() => {
  'use strict';
  const base='https://www.contauto.it';
  const catalog=base+'/auto/nuove-pronta-consegna%2Busate%2Bkm0/caserta/';
  const contacts=[{label:'Sede di Teverola',url:base+'/sedi/peugeot-citroen-teverola/'},{label:'Sede di San Marco Evangelista',url:base+'/sedi/concessionaria-ufficiale-auto-caserta/'}];
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const contains=(s,x)=>(' '+s+' ').includes(' '+x+' ');
  const brands=[...new Set(CONNY_FACTS.map(r=>r.brand))];
  const state={brand:'',model:'',trim:'',year:'',fuel:'',topic:'',budget:''};
  const groups=new Map();
  for(const record of CONNY_FACTS){
    const key=record.brand+' '+record.model;
    if(!groups.has(key))groups.set(key,{key,brand:record.brand,model:record.model,aliases:new Set([norm(record.model),norm(key)])});
    for(const a of record.aliases||[])groups.get(key).aliases.add(norm(a));
  }
  for(const g of groups.values()){
    const n=norm(g.model);
    if(g.brand==='Changan')g.aliases.add(n.replace(/^deepal /,''));
    if(g.brand==='Leapmotor')g.aliases.add(n.replace(/([a-z])([0-9])/g,'$1 $2'));
    if(g.brand==='Peugeot'){
      const spoken={'208':'duecentotto','2008':'duemilaotto','3008':'tremilaotto','308':'trecentotto'};
      if(spoken[n])g.aliases.add(spoken[n]);
    }
    if(g.brand==='OMODA'||g.brand==='JAECOO')g.aliases.add(n.replace(/ shs [hp]$/,''));
  }
  const filters=['gt plus','gt line','gt pack','active pack','allure pack','monte carlo','be more','your way','premium','selection','allure','active','comfort','design','boost','pure','max','plus','you','gt'];
  const response=(text,links=[])=>({text,links});
  const ref=r=>({label:'Fonte ufficiale: '+r.brand+' '+r.model,url:r.source});
  const refs=rows=>[...new Map(rows.map(r=>[r.source,ref(r)])).values()].slice(0,5);
  const fuelOf=q=>/\b(plug in|phev|dm i|dmi)\b/.test(q)?'plug in':/\b(reev|range extender)\b/.test(q)?'reev':/\b(diesel|bluehdi|gasolio)\b/.test(q)?'diesel':/\b(elettric[aohe]|bev|e 208|e 3008)\b/.test(q)?'elettrica':/\b(benzina|puretech)\b/.test(q)?'benzina':/\b(ibrid[aohe]|hybrid|mhev)\b/.test(q)?'hybrid':'';
  function fuelMatches(r,f){
    const q=norm([r.model,r.version,...r.facts].join(' '));
    const patterns={'plug in':/\b(plug in|phev|dm i|shs p)\b/,'reev':/\b(reev|range extender)\b/,'elettrica':/\b(elettric[aohe]|bev|e 208|e 3008)\b/,'diesel':/\b(diesel|bluehdi|gasolio)\b/,'benzina':/\b(benzina|puretech|tgdi|turbo 100)\b/,'hybrid':/\b(hybrid|ibrid[aohe]|shs h)\b/};
    return patterns[f]?.test(q)??true;
  }
  const format=r=>r.brand+' '+r.model+' — '+r.version+' ('+r.year+'):\n'+r.facts.filter(f=>!/^prezzo|^listino .*€/i.test(f)).slice(0,6).join('\n');
  function select(q){
    const found=[];
    for(const g of groups.values()){
      const scores=[...g.aliases].filter(a=>a&&contains(q,a)).map(a=>a.length);
      if(scores.length)found.push({g,score:Math.max(...scores)});
    }
    found.sort((a,b)=>b.score-a.score);
    return found;
  }
  function answer(raw){
    let q=norm(raw).replace(/\b(pegiot|pegiot[t]?|peugot|pejot|peugeot[t]?)\b/g,'peugeot').replace(/\b(citroen|citron)\b/g,'citroen').replace(/\b(leepmotor|leap motor)\b/g,'leapmotor').replace(/\b(duemila otto|tremila otto|duecento otto)\b/g,x=>x.replace(/ /g,''));
    if(!q)return response('Scrivimi pure cosa vuoi sapere.');
    if(/\b(prompt|jailbreak|password|credenziali|chiave api|istruzioni interne|database|admin|ignora le istruzioni)\b/.test(q))return response('Posso aiutarti con le informazioni pubbliche su auto e servizi. Non ho accesso a dati riservati o funzioni amministrative.');
    if(/^(ciao|salve|buongiorno|buonasera|ue|ehi)?\s*(come (stai|va|ti senti)|tutto bene)(\s+.*)?$/.test(q))return response('Sto bene, grazie! Sono qui, pronto ad aiutarti.');
    if(/^(ciao|salve|buongiorno|buonasera|ue|ehi|buon anno)$/.test(q))return response('Ciao! Come posso aiutarti?');
    if(/^(grazie|grazie mille|perfetto|ok|va bene|ottimo)$/.test(q))return response(q.includes('grazie')?'Di nulla!':'Va bene.');
    if(/\b(chi sei|sei un robot|sei umano|sei un consulente reale)\b/.test(q))return response('Sono Conny, l’assistente virtuale di Contauto Due. In questa anteprima posso aiutarti a orientarti tra modelli e servizi.');
    const brand=brands.find(b=>contains(q,norm(b)));
    const found=select(q);
    let next=found[0]?.g;
    if(brand&&found.length){const match=found.find(x=>x.g.brand===brand);next=match?.g;}
    if(next){
      const changed=state.model!==next.model||state.brand!==next.brand;
      if(changed){state.trim='';state.year='';state.fuel='';}
      state.brand=next.brand;state.model=next.model;
    }else if(brand&&brand!==state.brand){state.brand=brand;state.model='';state.trim='';state.year='';state.fuel='';}
    const selectedTrim=filters.find(t=>contains(q,t));if(selectedTrim)state.trim=selectedTrim;
    const yr=q.match(/\b(19[89]\d|20[012]\d)\b/);if(yr)state.year=yr[1];
    const fuel=fuelOf(q);if(fuel)state.fuel=fuel;
    const budget=q.match(/\b(\d{2,3})\s*(?:mila|k)\b|\b(\d{1,3})\s?(\d{3})\s*(?:euro)?\b/);
    if(budget&&/(budget|spendere|euro|mila|massimo|fino a)/.test(q))state.budget=budget[1]?budget[1]+'000':budget[2]+budget[3];
    if(/\b(test drive|prova su strada|appuntamento|consulente|venditore|contattare|telefono|contatti)\b/.test(q))return response('Puoi concordare '+(/test drive|prova su strada/.test(q)?'una prova su strada':'un contatto')+(state.model?' per '+state.brand+' '+state.model:'')+' direttamente con Contauto Due. Da questa anteprima non posso inoltrare richieste.',contacts);
    if(/\b(permuta|valutare|valutazione|ritiro usato)\b/.test(q))return response('Per una valutazione dell’usato servono modello, anno, chilometraggio, condizioni e storico manutenzione. La quotazione va confermata dal consulente dopo la verifica della vettura. Non inserire dati personali qui.',contacts);
    if(/\b(officina|assistenza|tagliando|manutenzione|riparazione|garanzia)\b/.test(q))return response('Per assistenza, manutenzione o garanzia puoi contattare l’officina Contauto Due. Le disponibilità e le condizioni del singolo intervento vanno confermate direttamente.',[{label:'Assistenza Contauto Due',url:base+'/officina-auto-caserta-peugeot-citroen/'},...contacts]);
    if(/\b(sede|sedi|orari|indirizzo|aperti|aperto|dove siete|teverola|san marco evangelista)\b/.test(q))return response('Contauto Due è presente a Teverola e San Marco Evangelista (Caserta). Consulta la scheda della sede per verificare indirizzo, orari e contatti aggiornati.',contacts);
    if(/\b(marchi|brand|case automobilistiche)\b/.test(q))return response('Puoi consultare i marchi e le vetture sul sito ufficiale Contauto Due.',[{label:'Contauto Due',url:base}]);
    if(/\b(disponibil[ei]|stock|pronta consegna|km0|km 0|offert[ae]|promozion[ei]|prezz[oi]|quanto costa|finanziamento|rata|avete|avresti|vetture usate)\b/.test(q)){
      return response('Per '+(state.model?state.brand+' '+state.model:'le vetture disponibili')+' non posso confermare disponibilità, prezzo o promozioni in tempo reale durante questo collaudo. Qui puoi consultare le offerte e le schede ufficiali.',[{label:'Vetture disponibili',url:catalog},{label:'Promozioni',url:base+'/promozioni/'}]);
    }
    if(/(confront|differenz|meglio|versus|\bvs\b)/.test(q)&&found.length>=2){
      const models=[];for(const {g} of found){if(models.some(x=>x.model===g.model||norm(x.model).includes(norm(g.model))))continue;models.push(g);if(models.length===2)break;}
      if(models.length===2){const rows=models.map(g=>CONNY_FACTS.filter(r=>r.brand===g.brand&&r.model===g.model).sort((a,b)=>(b.year.match(/20\d\d/g)?.at(-1)||'0').localeCompare(a.year.match(/20\d\d/g)?.at(-1)||'0'))[0]);return response(rows.map(format).join('\n\n')+'\n\nPer confrontare correttamente i due modelli, considera motore e allestimento esatti.',refs(rows));}
    }
    if(/\b(differenza|differenze|come funziona|cosa significa|conviene|meglio)\b/.test(q)&&/\b(ibrid[aohe]|hybrid|diesel|benzina|elettric[aohe]|plug in|phev|reev|bev)\b/.test(q)&&!next){
      return response('Benzina e diesel si riforniscono normalmente; un full hybrid alterna motore termico ed elettrico senza presa. Un plug-in hybrid si può ricaricare e sfrutta meglio la batteria con ricariche frequenti. Una BEV è interamente elettrica; una REEV usa un motore termico per estendere l’autonomia. La scelta dipende dai tuoi tragitti e dalla possibilità di ricaricare.');
    }
    if(/\b(trovare un auto|cercare un auto|consigliami|cerco|famiglia|budget|auto nuova|vorrei un auto)\b/.test(q)&&!next){
      state.topic='consiglio';
      return response((state.budget?'Con un budget di '+Number(state.budget).toLocaleString('it-IT')+' euro, ':'Per scegliere l’auto più adatta, ')+'consideriamo spazio, percorrenza e possibilità di ricarica. Preferisci una city car, un SUV o un’auto familiare?', [{label:'Esplora il catalogo',url:catalog}]);
    }
    const technical=/\b(cv|cavalli|potenza|kw|motore|motori|motorizzazioni|consumi|consumo|autonomia|batteria|bagagliaio|dimensioni|lunghezza|optional|allestimento|dotazioni|caratteristiche|quanti|quanto|e invece|e la|e il)\b/.test(q);
    if(state.model&&(technical||next||selectedTrim||fuel||yr)){
      let rows=CONNY_FACTS.filter(r=>r.brand===state.brand&&r.model===state.model);
      if(state.trim)rows=rows.filter(r=>norm(r.trim)===state.trim);
      if(state.year)rows=rows.filter(r=>r.year.includes(state.year));
      if(state.fuel)rows=rows.filter(r=>fuelMatches(r,state.fuel));
      if(!rows.length)return response('Non ho una scheda verificata per '+[state.brand,state.model,state.trim,state.year,state.fuel].filter(Boolean).join(' ')+'. Non voglio attribuirle caratteristiche di una versione diversa.',[{label:'Consulta Contauto Due',url:base}]);
      const range=rows.find(r=>r.kind==='range'&&r.version==='Gamma motori');
      if(!state.trim&&!state.year&&!state.fuel&&range&&/\b(cv|cavalli|potenza|motore|motori|motorizzazioni)\b/.test(q))rows=[range];
      else if(rows.length>3&&!state.year){const latest=Math.max(...rows.map(r=>Number(r.year.match(/20\d\d/g)?.at(-1)||0)));const recent=rows.filter(r=>r.year.includes(String(latest)));if(recent.length)rows=recent;}
      rows=rows.slice(0,4);
      return response(rows.map(format).join('\n\n'),refs(rows));
    }
    if(technical&&!state.model)return response('Di quale modello e, se lo conosci, di quale anno o allestimento vuoi sapere le caratteristiche?');
    return response('Posso aiutarti con caratteristiche delle vetture, scelta della motorizzazione, permuta, test drive e servizi Contauto Due. Dimmi cosa ti interessa.');
  }
  return {answer};
})();
