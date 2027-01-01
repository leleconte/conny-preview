(() => {
  'use strict';
  const root=document.getElementById('conny-chat-v2');
  const messages=root.querySelector('#conny-messages'),form=root.querySelector('#conny-form'),input=root.querySelector('#conny-input'),send=root.querySelector('#conny-send');
  let busy=false,speechTimer;
  const mobileLayout=()=>matchMedia('(pointer:coarse)').matches||matchMedia('(max-width: 600px)').matches||(navigator.maxTouchPoints>0&&window.innerWidth<=1024);
  function syncEditing(){
    const anchor=nearEnd();
    root.classList.toggle('editing-mobile',mobileLayout()&&document.activeElement===input);
    resizeInput();
    if(anchor)scroll();
  }
  const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;};
  const scroll=()=>{messages.scrollTop=messages.scrollHeight;};
  const nearEnd=()=>Boolean(messages.scrollTop>0||messages.querySelector('.user'))&&messages.scrollHeight-messages.clientHeight-messages.scrollTop<48;
  // Long answers must show their beginning, not jump past the requested information.
  const revealReply=row=>{
    const area=messages.getBoundingClientRect(), reply=row.getBoundingClientRect();
    const inset=Math.min(16,messages.clientHeight/8);
    if(reply.height>messages.clientHeight-inset*2){
      messages.scrollTop=Math.max(0,messages.scrollTop+reply.top-area.top-inset);
    }else scroll();
  };
  function resizeInput(){
    const anchor=nearEnd();
    const caretAtEnd=input.selectionEnd===input.value.length, priorTop=input.scrollTop;
    input.style.height='auto';
    const css=getComputedStyle(input), max=parseFloat(css.maxHeight)||104;
    input.style.height=Math.min(max,Math.max(parseFloat(css.minHeight)||40,input.scrollHeight))+'px';
    if(document.activeElement===input)input.scrollTop=caretAtEnd?input.scrollHeight:priorTop;
    if(anchor)scroll();
  }
  function clearInput(){input.value='';resizeInput();}
  const url=(raw,photo=false)=>{
    if(photo)return '';
    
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
    if((result.cards||[]).length){const list=el('div','links');for(const v of result.cards){const card=el('div','catalog-card');card.append(el('strong','catalog-title',v.title),el('div','catalog-version',v.version),el('div','catalog-details',v.details));const a=makeLink('Guarda la vettura',v.url);if(a)card.append(a);list.append(card);}r.body.append(list);}
    if((result.links||[]).length){const l=el('div','links');for(const v of result.links){const a=makeLink(v.label,v.url);if(a)l.append(a);}r.body.append(l);}
    revealReply(r.row);
  }
  async function ask(q){
    q=q.trim().slice(0,2000);if(!q||busy)return;
    // On touch phones, dismiss the keyboard after sending so the reply has the full screen.
    if(mobileLayout()&&document.activeElement===input)input.blur();
    if(/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[ .-]?){8,}/.test(q)){clearInput();message('Per la tua privacy non inserire recapiti o dati personali nella chat.');return;}
    clearTimeout(speechTimer);root.classList.remove('speaking');root.classList.add('thinking');busy=true;send.disabled=true;clearInput();
    root.querySelector('#conny-suggestions')?.remove();
    message(q,'user');
    const loading=message('');const dots=el('div','typing');dots.setAttribute('aria-label','Conny sta elaborando');
    for(let i=0;i<3;i++)dots.append(el('span'));loading.bubble.append(dots);
    try{await new Promise(resolve=>setTimeout(resolve,300));if(ConnyCatalog.detect(q)||/\b(prezzo|stock|disponibile|costa|viene)\b/i.test(q))await ConnyCatalog.refresh();const result=ConnyPreview.answer(q);loading.row.remove();render(result);}
    catch(err){loading.row.remove();message('Non riesco a rispondere in questo momento. Riprova tra poco.');}
    finally{root.classList.remove('thinking');root.classList.add('speaking');busy=false;send.disabled=false;speechTimer=setTimeout(()=>root.classList.remove('speaking'),2100);}
  }
  ConnyCatalog.refresh();
  window.addEventListener('pageshow',e=>{if(e.persisted)window.location.reload();});
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
  input.addEventListener('input',resizeInput);
  input.addEventListener('focus',syncEditing);
  input.addEventListener('blur',syncEditing);
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();ask(input.value);}
  });
  // Avoid moving the button before the tap can submit; ask() then closes the mobile keyboard.
  send.addEventListener('pointerdown',e=>{if(document.activeElement===input)e.preventDefault();});
  root.querySelectorAll('[data-query]').forEach(b=>b.addEventListener('click',()=>ask(b.dataset.query)));
  // Visual viewport differs from the layout viewport on iOS when the keyboard opens.
  // Follow its vertical offset and height without forcing the conversation to the end.
  const viewport=window.visualViewport;
  let frame=0,lastHeight=0,lastTop=NaN,lastWidth=0;
  function resize(){
    frame=0;
    if(viewport&&Math.abs(viewport.scale-1)>.02)return; // Preserve pinch zoom.
    const height=Math.round(viewport?.height||window.innerHeight), top=Math.max(0,Math.round(viewport?.offsetTop||0)),width=window.innerWidth;
    if(height===lastHeight&&top===lastTop&&width===lastWidth)return;
    const anchor=nearEnd();lastHeight=height;lastTop=top;lastWidth=width;
    const style=document.documentElement.style;
    style.setProperty('--conny-height',height+'px');style.setProperty('--conny-top',top+'px');
    root.classList.toggle('compact-viewport',height<500);
    root.classList.toggle('tiny-viewport',height<300);
    syncEditing();
    if(anchor)scroll();
  }
  function queueResize(){if(!frame)frame=requestAnimationFrame(resize);}
  viewport?.addEventListener('resize',queueResize,{passive:true});
  viewport?.addEventListener('scroll',queueResize,{passive:true});
  window.addEventListener('resize',queueResize,{passive:true});
  window.addEventListener('orientationchange',queueResize,{passive:true});
  resize();
})();
