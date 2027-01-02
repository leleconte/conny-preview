(() => {
  'use strict';
  const root=document.getElementById('conny-chat-v2');
  const messages=root.querySelector('#conny-messages'),form=root.querySelector('#conny-form'),input=root.querySelector('#conny-input'),send=root.querySelector('#conny-send');
  let busy=false,speechTimer;
  const mobileLayout=()=>matchMedia('(pointer:coarse)').matches||matchMedia('(max-width: 600px)').matches||(navigator.maxTouchPoints>0&&window.innerWidth<=1024);
  const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;};
  let resizeAnchor=null,anchorTimer=0;
  const scroll=()=>{resizeAnchor=null;messages.scrollTop=messages.scrollHeight;};
  const nearEnd=()=>Boolean(messages.scrollTop>0||messages.querySelector('.user'))&&messages.scrollHeight-messages.clientHeight-messages.scrollTop<48;
  const captureScroll=()=>({bottom:nearEnd(),top:messages.scrollTop});
  const restoreScroll=anchor=>{
    messages.scrollTop=anchor.bottom?messages.scrollHeight:Math.min(anchor.top,Math.max(0,messages.scrollHeight-messages.clientHeight));
  };
  // Keep the same reading position throughout a native keyboard animation,
  // rather than re-evaluating the bottom of the chat on every intermediate frame.
  function beginResize(){
    resizeAnchor??=captureScroll();
    clearTimeout(anchorTimer);
    anchorTimer=setTimeout(()=>{resizeAnchor=null;},180);
    return resizeAnchor;
  }
  for(const name of ['touchstart','wheel','pointerdown','keydown']){
    messages.addEventListener(name,()=>{resizeAnchor=null;},{passive:true});
  }
  // Long answers must show their beginning, not jump past the requested information.
  const revealReply=row=>{
    resizeAnchor=null;
    const area=messages.getBoundingClientRect(), reply=row.getBoundingClientRect();
    const inset=Math.min(16,messages.clientHeight/8);
    if(reply.height>messages.clientHeight-inset*2){
      messages.scrollTop=Math.max(0,messages.scrollTop+reply.top-area.top-inset);
    }else scroll();
  };
  function resizeInput(){
    const anchor=resizeAnchor||captureScroll();
    const caretAtEnd=input.selectionEnd===input.value.length, priorTop=input.scrollTop;
    input.style.height='auto';
    const css=getComputedStyle(input), max=parseFloat(css.maxHeight)||104;
    input.style.height=Math.min(max,Math.max(parseFloat(css.minHeight)||40,input.scrollHeight))+'px';
    if(document.activeElement===input)input.scrollTop=caretAtEnd?input.scrollHeight:priorTop;
    restoreScroll(anchor);
  }
  function clearInput(){input.value='';resizeInput();}
  const url=(raw,photo=false)=>{
    if(photo&&/^images\/[0-9]+\.(?:jpg|jpeg|webp|png)$/i.test(raw))return './'+raw;
    
    try{
      const u=new URL(raw);
      const domains=photo?['www.contauto.it','contauto.it','cdn.dealerk.it','cdnwp.dealerk.com','webspark-assets.dealerk.com']:['www.contauto.it','contauto.it','www.skoda-auto.it','www.byd.com','www.peugeot.it','stage1-www.peugeot.it','www.citroen.it','www.media.stellantis.com','www.leapmotor.net','omodajaecooitalia.com','www.changaneurope.com','professional.peugeot.it','www.omodajaecooitalia.com','store-veicolicommerciali.citroen.it','public.servicebox.peugeot.com','website-editor.changaneurope.com'];
      return u.protocol==='https:'&&domains.includes(u.hostname)&&!u.username&&!u.password&&(!u.port||u.port==='443')?u.href:'';
    }catch{return '';}
  };
  const makeLink=(label,raw,cls='chat-link')=>{
    const href=url(raw);if(!href)return null;
    const a=el('a',cls,label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
  };
  function message(text,kind='ai',autoScroll=true){
    const row=el('div','conny-message '+kind);
    if(kind==='ai'){const avatar=el('span','avatar');avatar.setAttribute('aria-hidden','true');row.append(avatar);}
    const body=el('div','body');const bubble=el('div','bubble',text);body.append(bubble);row.append(body);messages.append(row);while(messages.children.length>120)messages.firstElementChild.remove();if(autoScroll)scroll();return {row,body,bubble};
  }
  function render(result){
    const r=message(result.text||'Non ho ricevuto una risposta. Riprova.','ai',false);
    if((result.cards||[]).length){const list=el('div','links');for(const v of result.cards){const card=el('div','catalog-card');card.append(el('strong','catalog-title',v.title),el('div','catalog-version',v.version),el('div','catalog-details',v.details));const photo=url(v.image,true);if(photo){if(photo.startsWith('./images/')){const img=el('img','catalog-photo');img.src=photo;img.loading='lazy';img.alt='Foto '+v.title;card.append(img);}else{const l=el('a','chat-link','Guarda la foto');l.href=photo;l.target='_blank';l.rel='noopener noreferrer';card.append(l);}}const a=makeLink('Guarda la vettura',v.url);if(a)card.append(a);list.append(card);}r.body.append(list);}
    if((result.links||[]).length){const l=el('div','links');for(const v of result.links){const a=makeLink(v.label,v.url);if(a)l.append(a);}r.body.append(l);}
    // Only fixed, local actions are rendered, never arbitrary commands from data sources.
    const costActions={
      'economy.compare':['Confronta i costi in 5 anni','Confronta i costi in 5 anni'],
      'economy.calculate':['Calcola i costi in 5 anni','Calcola i costi in 5 anni'],
      'economy.example':['Usa valori di esempio','Usa esempio'],
      'economy.charged':['Ricarica regolare','Ricarico regolarmente'],
      'economy.uncharged':['Senza ricarica','Non ricarico'],
      'economy.extras':['Aggiungi spese annuali','Aggiungi spese annuali'],
      'economy.residual':['Aggiungi valore residuo','Aggiungi valore residuo']
    };
    if(result.actions?.length){const list=el('div','links economic-actions');for(const v of result.actions.slice(0,3)){if(!Object.hasOwn(costActions,v.code))continue;const [label,query]=costActions[v.code];const b=el('button','suggestion',label);b.type='button';b.addEventListener('click',()=>ask(query));list.append(b);}if(list.childElementCount)r.body.append(list);}
    revealReply(r.row);
  }
  async function ask(q){
    q=q.trim().slice(0,2000);if(!q||busy)return;
    // On touch phones, dismiss the keyboard after sending so the reply has the full screen.
    if(mobileLayout()&&document.activeElement===input)input.blur();
    if(/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[ .-]?){8,}/.test(q)){clearInput();message('Per la tua privacy non inserire recapiti o dati personali nella chat.');return;}
    clearTimeout(speechTimer);root.classList.remove('speaking');root.classList.add('thinking');busy=true;send.disabled=true;clearInput();
    root.querySelector('#conny-suggestions')?.remove();
    root.querySelectorAll('.economic-actions').forEach(x=>x.remove());
    message(q,'user');
    const loading=message('');const dots=el('div','typing');dots.setAttribute('aria-label','Conny sta elaborando');
    for(let i=0;i<3;i++)dots.append(el('span'));loading.bubble.append(dots);
    try{await new Promise(resolve=>setTimeout(resolve,300));if(ConnyPreview.needsInventory(q))await ConnyCatalog.refresh();const result=ConnyPreview.answer(q);loading.row.remove();render(result);}
    catch(err){loading.row.remove();message('Non riesco a rispondere in questo momento. Riprova tra poco.');}
    finally{root.classList.remove('thinking');root.classList.add('speaking');busy=false;send.disabled=false;speechTimer=setTimeout(()=>root.classList.remove('speaking'),2100);}
  }
  window.addEventListener('pageshow',e=>{if(e.persisted)window.location.reload();});
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
  input.addEventListener('input',resizeInput);
  input.addEventListener('focus',queueResize);
  input.addEventListener('blur',queueResize);
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();ask(input.value);}
  });
  // Avoid moving the button before the tap can submit; ask() then closes the mobile keyboard.
  send.addEventListener('pointerdown',e=>{if(document.activeElement===input)e.preventDefault();});
  root.querySelectorAll('[data-query]').forEach(b=>b.addEventListener('click',()=>ask(b.dataset.query)));
  // Focus is not the keyboard. In particular, Safari fires blur BEFORE the
  // closing animation and can dismiss the keyboard while the field keeps focus.
  // Use one geometry source and retain the last resting viewport until recovery.
  const viewport=window.visualViewport;
  let frame=0,settleTimer=0,last=null,keyboard={width:0,reference:0,engaged:false,hidden:false};
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  function keyboardGeometry(previous,{mobile,focused,width,height,layoutHeight,settled=false}){
    if(!mobile)return {width,reference:height,engaged:false,hidden:false,closed:1};
    const rotated=Math.abs(width-previous.width)>45;
    let reference=previous.reference||height;
    if(rotated)reference=focused?Math.max(layoutHeight,height):height;
    let engaged=focused||(!rotated&&previous.engaged);
    if(!engaged)reference=height;
    reference=Math.max(reference,height);
    let loss=Math.max(0,reference-height);
    // Browser toolbars can leave a small residual difference after dismissal.
    // Only rebase after a quiet period and never during a genuine large occlusion.
    if(!focused&&(loss<=24||(settled&&loss<=100))){
      engaged=false;reference=height;loss=0;
    }
    const progress=engaged?clamp((loss-24)/100,0,1):0;
    // Hysteresis prevents flashing shortcuts as viewport events bounce.
    const hidden=engaged&&(previous.hidden&&!rotated?loss>36:loss>=64);
    return {width,reference,engaged,hidden,closed:1-progress};
  }
  function resize(settled=false){
    frame=0;
    if(viewport&&Math.abs(viewport.scale-1)>.02)return; // Preserve pinch zoom.
    const height=Math.max(1,Math.floor(viewport?.height||window.innerHeight));
    const top=Math.max(0,Math.round(viewport?.offsetTop||0));
    const width=window.innerWidth, mobile=mobileLayout(),focused=document.activeElement===input;
    const state=keyboardGeometry(keyboard,{width,height,mobile,focused,layoutHeight:document.documentElement.clientHeight,settled});
    keyboard=state;
    const closed=Math.round(state.closed*1000)/1000;
    const compact=!mobile&&height<500, tiny=mobile?height<210:height<300;
    const next={height,top,width,mobile,hidden:state.hidden,closed,compact,tiny};
    if(last&&Object.keys(next).every(key=>next[key]===last[key]))return;
    const anchor=beginResize(), previous=last;last=next;
    const style=document.documentElement.style;
    if(!previous||height!==previous.height)style.setProperty('--conny-height',height+'px');
    if(!previous||top!==previous.top)style.setProperty('--conny-top',top+'px');
    if(!previous||closed!==previous.closed)style.setProperty('--conny-chrome',String(closed));
    root.classList.toggle('mobile-layout',mobile);
    root.classList.toggle('keyboard-occluded',state.hidden);
    root.classList.toggle('compact-viewport',compact);
    root.classList.toggle('tiny-viewport',tiny);
    const notice=root.querySelector('.notice');
    notice.inert=closed<.5;
    // Never force textarea auto-height on intermediate keyboard frames.
    if(!previous||width!==previous.width||tiny!==previous.tiny||mobile!==previous.mobile)resizeInput();
    restoreScroll(anchor);
  }
  function queueResize(){
    if(!frame)frame=requestAnimationFrame(()=>resize());
    clearTimeout(settleTimer);
    settleTimer=setTimeout(()=>{if(!frame)resize(true);else requestAnimationFrame(()=>resize(true));},260);
  }
  viewport?.addEventListener('resize',queueResize,{passive:true});
  viewport?.addEventListener('scroll',queueResize,{passive:true});
  window.addEventListener('resize',queueResize,{passive:true});
  window.addEventListener('orientationchange',queueResize,{passive:true});
  resize();
})();
