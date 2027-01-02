/* Local semantic slots and manufacturer/dealer range index. No personal data or network calls. */
const ConnyNLU=(()=>{
 'use strict';
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const has=(q,x)=>(' '+q+' ').includes(' '+x+' ');
 const slug=s=>norm(s).replace(/ /g,'-');
 const unique=a=>[...new Set(a)];
 const formal={
  'station wagon':'station wagon|stationwagon|station vagon|station waggon|stescion wagon|sw|wagon|giardinetta|familiare station|auto familiare lunga',
  suv:'suv|crossover|fuoristrada|sport utility|jeep tipo suv|macchina alta|auto alta|rialzata',
  city:'city car|citycar|minicar|macchinina|piccola da citta|auto da citta|macchina piccola|per la citta|facile da parcheggiare',
  utilitaria:'utilitaria|utilitarie|due volumi|segmento b|piccola utilitaria|compatta|compatte',
  berlina:'berlina|berline|sedan|fastback',
  berlina2:'berlina 2 volumi|berlina due volumi|2 volumi|due volumi|hatchback|compatta 5 porte',
  berlina3:'berlina 3 volumi|berlina tre volumi|tre volumi|3 volumi|sedan',
  monovolume:'monovolume|monovolumi|mpv|multispazio|minivan|people carrier',
  sportiva:'sportiva|sportive|auto sportiva|macchina sportiva|sportiveggianti|sportiva vera',
  commerciale:'commerciale|commerciali|furgone|furgoni|van|pick up|mezzo da lavoro|trasporto merci',
  famiglia:'famiglia|famiglie|familiare|familiari|figli|bambini|spaziosa|spazioso|bagagliaio grande|baule grande|tanto spazio|comoda per viaggiare',
  neopatentati:'neopatentato|neopatentati|neopatentata|prima patente|appena preso la patente|patente appena presa|per mia figlia neopatentata',
  efficiente:'consumi poco|consuma poco|consumare poco|bassi consumi|risparmiare carburante|beve poco|economica nei consumi|pochi consumi|che non consumi'
 };
 const brandAliases={
  Peugeot:'peugeot|pegiot|pegiott|pejot|peugot|pegeot|peug|peugeut|pigiot',
  'Citroën':'citroen|citron|citrone|citroenn|citroen',
  'Škoda':'skoda|scoda|skodaa',
  BYD:'byd|b y d|bi uai di|bid|b y d',
  Changan:'changan|chang an|changhan|cangan|changanh|ciangan|changan g',
  Leapmotor:'leapmotor|leap motor|leepmotor|lepmotor|lipmotor',
  OMODA:'omoda|ommoda|omodaa',
  JAECOO:'jaecoo|jaeco|jaeko|jaecou|geco|jae coo',
  Fiat:'fiat',Toyota:'toyota',BMW:'bmw',Audi:'audi',Ford:'ford',Renault:'renault',Volkswagen:'volkswagen|vw',Mercedes:'mercedes|mercedes benz',Jeep:'jeep',Kia:'kia',Hyundai:'hyundai',Dacia:'dacia',Nissan:'nissan',Opel:'opel','Alfa Romeo':'alfa romeo',Volvo:'volvo',MINI:'mini',Suzuki:'suzuki',Tesla:'tesla','Land Rover':'land rover'
 };
 const fuels={bev:'elettrica|elettrico|elettriche|elettrici|bev|full electric|100 elettric|a batteria|solo elettrica',diesel:'diesel|gasolio|bluehdi|tdi',benzina:'benzina|benzine|puretech|tsi|tgdi',hybrid:'ibrida|ibrido|ibride|ibridi|hybrid|mhev|mild hybrid', 'full-hybrid':'full hybrid|full ibrida|full ibrido|hev|shs h','plug-in':'plug in|plugin|phev|dm i|dmi|shs p|ibrida ricaricabile',reev:'reev|range extender|e rev',gpl:'gpl|gas' };
 const gears={automatico:'automatico|automatica|automatiche|automatici|senza frizione|cambio auto|non voglio cambiare marcia|eat8|dsg|dct|edcs6|e dcs6|at8|cvt',manuale:'manuale|manuali|con frizione|cambio a mano|5 marce|6 marce'};
 const conds={usato:'usato|usata|usati|usate|seconda mano|auto aziendale|aziendale|preowned',km0:'km0|km 0|km zero|chilometri zero|chilometro zero|chilometraggio zero|zero chilometri|zero km|0 km|k m zero',nuovo:'nuovo|nuova|nuovi|nuove|pronta consegna'};
 const categoryName={'station wagon':'station wagon',suv:'SUV e crossover',city:'city car',utilitaria:'utilitarie',berlina:'berline',berlina2:'berline compatte a due volumi',berlina3:'berline a tre volumi',monovolume:'monovolume',sportiva:'auto sportive',commerciale:'veicoli commerciali',famiglia:'auto per famiglia',neopatentati:'auto per neopatentati',efficiente:'auto orientate al risparmio di carburante'};
 const brandSource=b=>'https://www.contauto.it/auto/nuove/'+slug(b)+'/';
 const rows=[];
 const add=(brand,model,category,fuel='',aliases='',opts={})=>rows.push({brand,model,key:brand+' '+model,categories:category.split('|'),fuels:fuel?fuel.split('|'):[],aliases:unique([norm(model),norm(brand+' '+model),...aliases.split('|').filter(Boolean).map(norm)]),slug:opts.slug||slug(model),source:opts.source||brandSource(brand),gear:opts.gear||'',seats:opts.seats||null,body:opts.body||'',sport:opts.sport||false});
 // Range evidence: Contauto official configurators (01–02/01/2027) and existing source-backed facts.
 add('Peugeot','208','berlina|berlina2|utilitaria|city|neopatentati','benzina|hybrid|bev','e 208|duecentotto|duecento otto');
 add('Peugeot','2008','suv|famiglia','benzina|hybrid|bev','e 2008|duemilaotto|duemila otto');
 add('Peugeot','308','berlina|berlina2|utilitaria|famiglia','hybrid|plug-in|bev','trecentotto|trecento otto');
 add('Peugeot','308 SW','station wagon|famiglia','hybrid|plug-in|bev','308 wagon|308 station wagon|e 308 sw|trecentotto sw',{slug:'308',body:'station wagon'});
 add('Peugeot','3008','suv|famiglia','hybrid|plug-in|bev','e 3008|tremilaotto|tremila otto');
 add('Peugeot','408','suv|berlina|famiglia','hybrid|bev','e 408');
 add('Peugeot','5008','suv|famiglia','hybrid|plug-in|bev','e 5008',{seats:7});
 add('Peugeot','E-Rifter','monovolume|famiglia','bev','e rifter',{slug:'e-rifter'});
 add('Peugeot','Rifter','monovolume|famiglia|commerciale','benzina|diesel');
 add('Peugeot','Rifter Long','monovolume|famiglia','diesel','rifter lungo',{slug:'rifter'});
 add('Peugeot','Traveller','monovolume|famiglia','diesel|bev','e traveller');
 for(const m of ['Partner','Expert','Boxer'])add('Peugeot',m,'commerciale','diesel|bev','e '+m,{source:'https://www.contauto.it/veicoli-commerciali/peugeot/'});
 add('Citroën','C3','berlina|berlina2|utilitaria|city|neopatentati','benzina|hybrid|bev','c 3|ec3|e c3');
 add('Citroën','C3 Aircross','suv|famiglia','benzina|hybrid|bev','c 3 aircross');
 add('Citroën','C4','berlina|berlina2|utilitaria|famiglia','hybrid|bev','c 4|e c4');
 add('Citroën','C4 X','berlina|berlina3|famiglia','hybrid|bev','c4x|c 4 x|e c4 x');
 add('Citroën','C5 X','berlina|suv|famiglia','hybrid','c5x|c 5 x');
 add('Citroën','C5 Aircross','suv|famiglia','hybrid|plug-in|bev','c 5 aircross');
 add('Citroën','Berlingo','monovolume|famiglia|commerciale','diesel|bev','e berlingo');
 add('Citroën','Berlingo M','monovolume|famiglia','diesel|bev','berlingo medio',{slug:'berlingo'});
 add('Citroën','SpaceTourer','monovolume|famiglia','diesel|bev','spacetourer|space tourer|e spacetourer');
 add('Citroën','Jumpy','commerciale|monovolume','diesel|bev','e jumpy',{source:'https://www.contauto.it/veicoli-commerciali/citroen/'});
 add('Citroën','Jumper','commerciale','diesel|bev','e jumper',{source:'https://www.contauto.it/veicoli-commerciali/citroen/'});
 add('Škoda','Fabia','berlina|berlina2|utilitaria|city|neopatentati','benzina');
 add('Škoda','Scala','berlina|berlina2|utilitaria|famiglia','benzina');
 add('Škoda','Kamiq','suv|famiglia','benzina','kamiq|kamik');
 add('Škoda','Karoq','suv|famiglia','benzina|diesel','karok|karoq');
 add('Škoda','Kodiaq','suv|famiglia','benzina|diesel|hybrid|plug-in','kodiak|kodiaq',{seats:7});
 add('Škoda','Elroq','suv|famiglia','bev','elrok|elroq',{gear:'automatico'});
 add('Škoda','Enyaq','suv|famiglia','bev','enyaq|eniak|enyak',{gear:'automatico'});
 add('Škoda','Enyaq Coupé','suv|famiglia','bev','enyaq coupe|enyaq coupé|enyak coupe',{gear:'automatico'});
 add('Škoda','Epiq','suv|city','bev','epiq|epik',{gear:'automatico'});
 add('Škoda','Peaq','suv|famiglia','bev','peaq|peak',{gear:'automatico',seats:7});
 add('Škoda','Octavia','berlina|berlina3|famiglia','benzina|diesel');
 add('Škoda','Octavia Wagon','station wagon|famiglia','benzina|diesel','octavia sw|octavia combi|octavia station wagon',{slug:'octavia',body:'station wagon',source:'https://www.contauto.it/auto/nuove/skoda/octavia/wagon-5-porte/2024/'});
 add('Škoda','Superb Wagon','station wagon|famiglia','benzina|diesel|hybrid|plug-in','superb|superb sw|superb combi|superb station wagon',{slug:'superb',body:'station wagon'});
 add('BYD','Atto 2','suv|famiglia','bev|plug-in','atto2|atto 2 dm i|atto2 dmi|atto 2 dmi');
 add('BYD','Atto 3 EVO','suv|famiglia','bev','atto 3|atto3|atto3 evo',{slug:'atto-3'});
 add('BYD','Dolphin Surf','berlina|berlina2|city|utilitaria|neopatentati','bev','dolphin surf|dolphinsurf');
 add('BYD','Dolphin','berlina|berlina2|utilitaria|city','bev');
 add('BYD','Dolphin G DM-i','berlina|berlina2|utilitaria','plug-in','dolphin g|dolphing|dolphin g dmi',{slug:'dolphin-g-dm-i'});
 add('BYD','Seal','berlina|berlina3','bev');
 add('BYD','Seal 6 DM-i','berlina|berlina3|famiglia','plug-in','seal 6|seal6|seal 6 dmi',{slug:'seal-6-dm-i'});
 add('BYD','Seal 6 DM-i Touring','station wagon|famiglia','plug-in','seal 6 touring|seal6 touring|seal 6 sw|seal 6 dm i touring',{slug:'seal-6-dm-i',body:'station wagon'});
 add('BYD','Seal U','suv|famiglia','bev|plug-in','seal u dm i|sealu|seal u dmi');
 add('BYD','Sealion 7','suv|famiglia','bev','seal ion 7|sealion7');
 add('BYD','Han','berlina|berlina3','bev');
 add('BYD','Tang','suv|famiglia','bev','tang',{seats:7});
 add('Changan','Deepal S05','suv|famiglia','bev|plug-in|hybrid','deepal s5|s05|s5|s 05|dipal s05');
 add('Changan','Deepal S07','suv|famiglia','bev','deepal s7|s07|s7|s 07|dipal s07');
 add('Leapmotor','T03','berlina|berlina2|city|utilitaria|neopatentati','bev','t 03|t3');
 add('Leapmotor','B03','berlina|berlina2|city|utilitaria','bev','b 03');
 add('Leapmotor','B03X','suv|famiglia','bev','b 03x|b03 x');
 add('Leapmotor','B05','berlina|berlina2|utilitaria|sportiva','bev','b 05');
 add('Leapmotor','B10','suv|famiglia','bev|reev','b 10');
 add('Leapmotor','C10','suv|famiglia','bev|reev','c 10');
 add('OMODA','5','suv|famiglia','benzina|hybrid|full-hybrid|bev','omoda5|omoda 5 ev|omoda 5 shs h');
 add('OMODA','7','suv|famiglia','plug-in','omoda7|omoda 7 shs p');
 add('OMODA','9','suv|famiglia','plug-in','omoda9|omoda 9 shs p');
 add('JAECOO','5','suv|famiglia','benzina|full-hybrid|bev','jaecoo5|jaecoo 5 shs h');
 add('JAECOO','7','suv|famiglia','benzina|full-hybrid|plug-in','jaecoo7|jaecoo 7 shs h|jaecoo 7 shs p');
 add('JAECOO','8','suv|famiglia','plug-in','jaecoo8|jaecoo 8 shs p');
 const brands=Object.keys(brandAliases);
 const mandates=brands.slice(0,8);
 // Damerau-Levenshtein, bounded to domain vocabulary (no fuzzy numeric model codes).
 function distance(a,b){if(Math.abs(a.length-b.length)>2)return 3;let prev=Array.from({length:b.length+1},(_,i)=>i),old=null;for(let i=1;i<=a.length;i++){let cur=[i];for(let j=1;j<=b.length;j++){let v=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(old&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,old[j-2]+1);cur.push(v)}old=prev;prev=cur;}return prev[b.length]}
 const vocab=new Map();
 function addVocab(words,canonical){for(const x of words.split('|').map(norm))if(x&&!x.includes(' ')&&x.length>=4&&!/\d/.test(x))vocab.set(x,canonical||x)}
 for(const [b,a] of Object.entries(brandAliases))addVocab(a,norm(b));
 for(const m of [formal,fuels,gears,conds])for(const a of Object.values(m))addVocab(a);
 for(const a of ['disponibile|disponibili|disponibilita|disponibilie','consumo|consumi|consuma|consumare','prezzo|prezzi|costa|costano','cavalli|potenza|autonomia|chilometraggio|bagagliaio','cerco|cercare|preferisco|vorrei|stazione','allure|active|boost|design|comfort|premium|selection'])addVocab(a);
 const avoid=new Set(['macchina','macchine','automobile','automobili','plug','ricaricare','ricaricarsi','beve','sapere','interessa','velocita','autonomia','consumo','consumi','consuma','spendere','spenderei','spendiamo','cavalli','potente','benzina','motore','motori','dati','carica','caricare','quanta','quante','quanti','spazio','vero','vera','vero','corsa','citta','grande','strada','prezzo','sono','come','cosa','casa','bene','male','auto','moto','oggi','anno','anni','tipo','vita','posto','posti','parlo','poco','solo','cambio','caro','car','nuovo','nuova','quale','quali','quanto','quanti','quante','voglio','volete','avete','avere','fammi','dimmi','dici','costo','costi','posso','usare','vado','fare','fate','dove','della','delle','dalla','dello','dello','sono','sempre','mila','mille','sotto','sopra','spesa','spendo','prezzo','prezzi','non','senza','grazie','disponibilità','prima','fino','siete']);
 function normalize(raw){
   let q=norm(raw).replace(/\b(station\s+wagg?on|stationwagon|stascion wagon|stescion wagon|stacion wagon)\b/g,'station wagon').replace(/\b([\d]+)(km|cv|euro|k)\b/g,'$1 $2').replace(/\b(km)\s+0\b/g,'km0').replace(/\b([bcts])\s+(0?\d+x?)\b/g,'$1$2').replace(/\b(omoda|jaecoo|atto)([0-9])\b/g,'$1 $2').replace(/\b(duemila\s*otto|tremila\s*otto|duecento?\s*otto|trecento?\s*otto)\b/g,x=>x.startsWith('duemila')?'2008':x.startsWith('tremila')?'3008':x.startsWith('duecent')?'208':'308').replace(/\b(gtplus|gtline|gtpack|allureplus|activepack)\b/g,x=>x.replace(/^(gt|allure|active)/,'$1 '));
   return q.split(' ').map(t=>{
     if(!t||avoid.has(t)||/\d/.test(t))return t;
     if(vocab.has(t))return vocab.get(t);
     if(t.length<5)return ({prez:'prezzo',prezo:'prezzo',cstao:'costa',bva:'va'})[t]||t;
     let best=99,out=null,tie=false;
     for(const [v,c] of vocab){if(v[0]!==t[0]||Math.abs(v.length-t.length)>(t.length>=8?2:1))continue;let d=distance(t,v);if(d<best){best=d;out=c;tie=false}else if(d===best&&out!==c)tie=true;}
     return !tie&&best<=(t.length>=8?2:1)?out:t;
   }).join(' ');
 }
 const find=(q,dict)=>Object.entries(dict).flatMap(([k,a])=>a.split('|').some(x=>has(q,norm(x)))?[k]:[]);
 const brandOf=q=>find(q,brandAliases);
 function modelsOf(q,bs=[],prior=''){
   const found=[];
   for(const r of rows){
     if(bs.length&&!bs.includes(r.brand))continue;
     let score=0,alias='';
     for(const a of r.aliases){
       if(!has(q,a)||/^\d$/.test(a)&&!bs.includes(r.brand)&&prior!==r.brand)continue;
       if(a.length>score){score=a.length;alias=a;}
     }
     if(score)found.push({r,score,alias});
   }
   found.sort((a,b)=>b.score-a.score);
   return found.filter((x,i)=>!found.slice(0,i).some(y=>y.r.brand===x.r.brand&&(has(norm(y.r.model),norm(x.r.model))||has(y.alias,x.alias)))).map(x=>x.r);
 }
 const fuelOf=q=>{const f=find(q,fuels);return ['plug-in','reev','full-hybrid','bev','diesel','gpl','hybrid','benzina'].find(x=>f.includes(x))||'';};
 const moneyValue=s=>{let n=String(s).trim().toLowerCase().replace(/\s/g,'');if(/^(?:\d{1,3})(?:[.,]\d{3})+$/.test(n))n=n.replace(/[.,]/g,'');else n=n.replace(',','.');const v=Number(n);return Number.isFinite(v)?v:null};
 function amount(raw,q,kind){
   const s=String(raw).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
   const number='(\\d{1,3}(?:[., ]\\d{3})+|\\d+(?:[.,]\\d{1,2})?)';
   const suffix=kind==='km'?'(?:km|chilometr[io])(?![a-z0-9]|\\s*(?:0|zero)\\b)':'(?:euro|€|eur)(?![a-z0-9])';
   let rx=new RegExp(number+'\\s*(mila|k)?\\s*'+suffix,'g'),v=null,m;
   while((m=rx.exec(s))){let value=moneyValue(m[1]);if(value!==null){if(m[2])value*=1000;if(kind==='km'&&value>=100&&value<=2000000||kind==='budget'&&value>=1000&&value<=5000000)v=value;}}
   if(v!==null)return Math.floor(v);
   if(kind==='budget'&&/\b(budget|spend|spesa|sotto|entro|massimo|max|fino|non oltre|non piu di|tetto|mila|economica)\w*/.test(q)&&!(/\b(km|chilometri|chilometraggio)\b/.test(q)&&!/(euro|€|budget|spendere)/.test(s))){
     let m=s.match(new RegExp(number+'\\s*(mila|k)\\b'));if(m){let z=moneyValue(m[1]);if(z!==null&&z>=1&&z<=5000)return Math.floor(z*1000)}
     m=s.match(new RegExp('(?:budget|massimo|max|sotto|entro|fino a|non oltre|spendere|tetto)\\s*(?:di\\s*)?'+number+'(?:\\s*(mila|k))?'));if(m){let z=moneyValue(m[1]);if(m[2])z*=1000;if(z>=1000&&z<=5000000)return Math.floor(z);}
   }
   return null;
 }
 const statusWords=/\b(disponibil\w*|stock|avete|avresti|hai|ne hai|ce l avete|ce l hai|ce sta|ce stanno|tenete|tenit|tenim|ci sta|ci sono|c e|posso comprar|in vendita|trovo|trovate|mostrami|fammi vedere|famme vede|dammi le|quali avete|pronta consegna|in esposizione|in sede)\b/;
 const priceWords=/\b(prezzo|prezzi|prezo|prez|costo|costi|costa|costano|costerebb\w*|listino|quotazione|quanto (?:mi )?(?:viene|verrebbe|pagherei|pago|spenderei|chiedete|chiedi|la fate|me la fate|devo spendere|dovrei spendere|dovrei sborsare)|da quanto parte|da che cifra parte|a quanto|a che cifra|quanti euro|offerta|offerte|promozioni|sconto)\b/;
 const shoppingWords=/\b(cerco|cercavo|sto cercando|vorrei|voglio|mi interessa|mi serve|mi piacerebbe|consigliami|consiglio|mi consigli|preferisco|preferibilmente|prenderei|acquistare|comprare|per me|per la mia|per mio|ho bisogno di|trovare)\b/;
 const technicalAsk=/\b(quanto|quanti|quante|quale|quali|che|come|misura|ha|monta|fa|e dotat\w*|dotazioni|specifiche|scheda tecnica|caratteristiche|differenza|confront\w*|paragona)\b/;
 const technicalNouns=/\b(cavalli|cv|potenza|consum\w*|autonomia|batteria|ricarica|accelerazione|velocita|coppia|bagagliaio|baule|dimensioni|lunghezza|larghezza|altezza|posti|motori|motorizzazioni|motore|cilindrata|cambio|trazione|versioni|allestimenti|optional|dotazioni|sensori|retrocamera|carplay|emissioni|co2)\b/;
 const specificTech=/\b(cavalli|potenza|autonomia|batteria|ricarica|accelerazione|velocita|coppia|bagagliaio|baule|dimensioni|lunghezza|larghezza|altezza|cilindrata|motorizzazioni|motori|consumo|consuma|consumi)\b/;
 const trims=['gt exclusive','gt plus','gt pack','gt line','allure business','allure plus','allure pack','active pack','monte carlo','lumiere','edition','style','premium','selection','allure','active','comfort','design','boost','pure','max','pro','plus','you','gt'];
 const empty=()=>({brand:'',model:null,categories:[],fuel:'',excludedFuel:'',gear:'',conditions:[],budget:null,maxKm:null,minSeats:null,trim:'',year:'',motor:'',last:'',active:false});
 function analyze(raw,prev=empty()){
   const q=normalize(raw),bs=brandOf(q),ms=modelsOf(q,bs,prev.brand),m=ms[0]||null;
   let cats=find(q,formal);if(cats.includes('station wagon'))cats=cats.filter(c=>c!=='famiglia');if(cats.includes('berlina2')||cats.includes('berlina3'))cats=cats.filter(c=>!['berlina','utilitaria'].includes(c));
   const fuel=fuelOf(q),gear=find(q,gears)[0]||'';let conditions=find(q,conds);if(prev.active&&/^(?:entrambe|tutte e due|entrambi|indifferente|qualsiasi|non importa|sia usato che km0|va bene tutto|una o l altra)$/.test(q))conditions=['usato','km0'];
   const budget=amount(raw,q,'budget'),km=amount(raw,q,'km');
   const kmMax=km??(/\b(pochi km|pochi chilometri|basso chilometraggio|chilometraggio basso|poco chilometrata|poco chilometrato)\b/.test(q)?30000:null);
   let seats=Number(q.match(/\b([2-9])\s*(?:posti|persone|passeggeri)\b/)?.[1]||0)||(/\b(?:cinque|5)\s*(?:persone|posti|in famiglia)\b/.test(q)?5:/\b(?:sette|7)\s*posti\b/.test(q)?7:null);
   const trim=trims.find(t=>has(q,t)&&!(t==='max'&&/\b(max\s+\d|velocita max)\b/.test(q)))||'';
   const year=(q.match(/\b(?:anno|immatricolata|immatricolato|del|dal|my|model year)\s+(20\d\d|19\d\d)\b/)?.[1]||'');
   const motor=q.match(/\b(\d{2,3})\s*cv\b/)?.[1]||'';
   const clear=/\b(lascia perdere|lascia stare|non mi interessa|non importa|indifferente|qualsiasi|senza preferenza|togli|elimina|rinuncio|non serve|non voglio piu|dimentica)\b/.test(q);
   const reset=/\b(cambia argomento|ricominciamo|ripartiamo da capo|altra ricerca|nuova ricerca|azzera|dimentica tutto|cambio idea completamente)\b/.test(q);
   const buy=shoppingWords.test(q),status=statusWords.test(q)&&!/\b(hai informazioni|avete informazioni|hai notizie|hai una scheda|avete una scheda)\b/.test(q);
   const price=priceWords.test(q)&&budget===null&&!/\b(costi di gestione|costo di ricarica|quanto costa ricaricare|quanto costa mantenere|quanto costa un pieno|a quanto arriva|a quanto puo arrivare)\b/.test(q);
   const comparison=/\b(confront\w*|differenz\w*|versus|vs|paragona|meglio)\b/.test(q);
   const versionQuestion=/\b(quali versioni|che versioni|versioni della|che allestimenti|quali allestimenti|gamma completa|quali motorizzazioni|che motorizzazioni|quali motori)\b/.test(q);
   const tech=(technicalAsk.test(q)&&technicalNouns.test(q)||specificTech.test(q)&&!!(m||prev.last==='tech')||versionQuestion||comparison)&&!((buy||status)&&!technicalAsk.test(q))&&!(/\b(consuma poco|consumo poco|consumi poco|bassi consumi|pochi consumi)\b/.test(q)&&!comparison);
   const hasSlots=!!(m||bs.length||cats.length||fuel||gear||conditions.length||budget!==null||kmMax!==null||seats||trim||year||motor||clear);
   let route='other';
   if(reset&&!hasSlots&&!buy&&!status)route='reset';
   else if(price)route='price';
   else if(status&&(hasSlots||prev.active||/\b(qualcosa|vetture|auto|macchine|che cosa)\b/.test(q))&&(!tech||/\b(disponibil\w*|in stock|in vendita|pronta consegna|avete una|avete un|hai una|hai un|tenete|ce l avete|c e|ci sono|quali avete)\b/.test(q)))route='stock';
   else if(tech&&!buy)route='tech';
   else if((conditions.some(c=>c!=='nuovo')||budget!==null||kmMax!==null)&&(hasSlots||prev.active))route=prev.active&&prev.last==='advice'&&!status&&!conditions.length?'advice':'stock';
   else if((cats.length||buy||gear||fuel||seats||clear)&&(hasSlots||buy||prev.active))route=(prev.active&&prev.last==='stock'&&!cats.length&&!m?'stock':'advice');
   else if((m||bs.length||trim||motor||year||gear||fuel)&&prev.active)route=['stock','price'].includes(prev.last)?prev.last:'advice';
   else if(versionQuestion||tech)route='tech';
   return {q,bs,ms,m,cats,fuel,gear,conditions,budget,kmMax,seats,trim,year,motor,clear,reset,buy,status,price,comparison,versionQuestion,tech,route,hasSlots};
 }
 function apply(prev,a){
   let p=a.reset?empty():{...prev,categories:[...prev.categories],conditions:[...prev.conditions]};
   const q=a.q;
   if(a.route==='reset')return empty();
   if(!['stock','price','advice'].includes(a.route))return p;
   if(a.buy&&!a.m&&!a.bs.length&&a.cats.length&& !/\b(preferisc|preferibilmente|invece|anche|oppure)\w*/.test(q)){p.model=null;p.brand='';p.trim='';p.motor='';p.year='';}
   if(a.m){if(p.model?.key!==a.m.key){p.trim='';p.year='';p.motor='';if(p.model&&p.model.brand!==a.m.brand)p.fuel='';}p.model=a.m;p.brand=a.m.brand;if(p.categories.length&&!p.categories.some(c=>a.m.categories.includes(c)))p.categories=[];}
   else if(a.bs.length===1){if(p.brand!==a.bs[0]||a.status){p.model=null;p.trim='';p.year='';p.motor='';}p.brand=a.bs[0];}
   if(a.cats.length){const newCats=a.cats.filter(c=>!['neopatentati','efficiente','famiglia'].includes(c));if(newCats.length&&p.model&&!newCats.some(c=>p.model.categories.includes(c))){p.model=null;p.brand='';p.trim='';p.motor='';}p.categories=a.cats;}
   if(a.fuel){if(a.clear)p.fuel='';else if(new RegExp('\\b(?:non|senza|no)\\s+(?:il |la |un |una )?'+a.fuel.replace('-','[ -]')+'\\b').test(q)&&!/\bpreferisco\b/.test(q)){p.excludedFuel=a.fuel;p.fuel='';}else{p.fuel=a.fuel;p.excludedFuel='';}}
   if(a.gear)p.gear=a.clear?'':a.gear;
   if(a.conditions.length)p.conditions=a.clear&&a.conditions.length!==2?[]:a.conditions;
   if(a.budget!==null)p.budget=a.budget;
   if(a.kmMax!==null)p.maxKm=a.kmMax;
   if(a.seats)p.minSeats=a.seats;
   if(a.trim)p.trim=a.clear?'':a.trim;
   if(a.year)p.year=a.year;
   if(a.motor)p.motor=a.motor;
   if(a.clear){if(/\b(budget|prezzo|spesa|limite|tetto)\b/.test(q))p.budget=null;if(/\b(km|chilometraggio|chilometri)\b/.test(q))p.maxKm=null;if(/\b(cambio|automatico|automatica|manuale)\b/.test(q))p.gear='';if(/\b(alimentazione|carburante)\b/.test(q))p.fuel=p.excludedFuel='';if(/\b(marca|marchio)\b/.test(q))p.brand='',p.model=null;}
   p.last=a.route;p.active=true;return p;
 }
 const fuelCompatible=(f,list)=>!f||list.includes(f)||(f==='hybrid'&&list.some(x=>['hybrid','full-hybrid','plug-in','reev'].includes(x)));
 function recommend(p){
   let cats=p.categories.filter(c=>!['efficiente','neopatentati'].includes(c)),list=rows.filter(r=>(!p.brand||r.brand===p.brand)&&(!p.model||p.model.key===r.key)&&(!cats.length||cats.some(c=>r.categories.includes(c)))&&fuelCompatible(p.fuel,r.fuels)&&(!p.excludedFuel||r.fuels.some(f=>f!==p.excludedFuel)));
   if(p.minSeats>5)list=list.filter(r=>r.seats>=p.minSeats&&!(r.key==='Škoda Kodiaq'&&p.fuel==='plug-in'));
   if(p.categories.includes('neopatentati'))list=list.filter(r=>r.categories.includes('city')||r.categories.includes('utilitaria'));
   if(p.categories.includes('efficiente')&&!p.fuel)list=list.filter(r=>r.fuels.some(x=>['bev','hybrid','full-hybrid','plug-in','reev'].includes(x)));
   return list;
 }
 const fuelName={bev:'elettrica',diesel:'diesel',benzina:'benzina',hybrid:'ibrida','full-hybrid':'full hybrid','plug-in':'plug-in hybrid',reev:'REEV',gpl:'GPL'};
 const summary=p=>[p.categories.map(c=>categoryName[c]).join(' / '),p.fuel&&fuelName[p.fuel],p.excludedFuel&&'senza '+fuelName[p.excludedFuel],p.gear&&'cambio '+p.gear,p.budget!==null&&p.budget!==undefined?'fino a '+p.budget.toLocaleString('it-IT')+' euro':'',p.maxKm!==null&&p.maxKm!==undefined?'fino a '+p.maxKm.toLocaleString('it-IT')+' km':'',p.minSeats?'almeno '+p.minSeats+' posti':'',p.trim&&p.trim.toUpperCase()].filter(Boolean).join(', ');
 return {norm,normalize,has,slug,rows,brands,mandates,categoryName,fuelName,brandOf,modelsOf,fuelOf,find,fuels,gears,conds,empty,analyze,apply,recommend,summary,fuelCompatible};
})();
