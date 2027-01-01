(() => {
  'use strict';
  const root=document.getElementById('conny-chat-v2');
  const messages=root.querySelector('#conny-messages'),form=root.querySelector('#conny-form'),input=root.querySelector('#conny-input'),send=root.querySelector('#conny-send');
  let busy=false,speechTimer;
  const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;};
  const scroll=()=>{messages.scrollTop=messages.scrollHeight;};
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
  function message(text,kind='ai'){
    const row=el('div','conny-message '+kind);
    if(kind==='ai'){const avatar=el('span','avatar');avatar.setAttribute('aria-hidden','true');row.append(avatar);}
    const body=el('div','body');const bubble=el('div','bubble',text);body.append(bubble);row.append(body);messages.append(row);while(messages.children.length>120)messages.firstElementChild.remove();scroll();return {row,body,bubble};
  }
  function render(result){
    const r=message(result.text||'Non ho ricevuto una risposta. Riprova.');
    if((result.cards||[]).length){const list=el('div','links');for(const v of result.cards){const card=el('div','catalog-card');card.append(el('strong','catalog-title',v.title),el('div','catalog-version',v.version),el('div','catalog-details',v.details));const a=makeLink('Guarda la vettura',v.url);if(a)card.append(a);list.append(card);}r.body.append(list);}
    if((result.links||[]).length){const l=el('div','links');for(const v of result.links){const a=makeLink(v.label,v.url);if(a)l.append(a);}r.body.append(l);}
    scroll();
  }
  async function ask(q){
    q=q.trim().slice(0,2000);if(!q||busy)return;
    if(/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[ .-]?){8,}/.test(q)){input.value='';message('Per la tua privacy non inserire recapiti o dati personali nella chat.');return;}
    clearTimeout(speechTimer);root.classList.remove('speaking');root.classList.add('thinking');busy=true;send.disabled=true;input.value='';
    root.querySelector('#conny-suggestions')?.remove();
    message(q,'user');
    const loading=message('');const dots=el('div','typing');dots.setAttribute('aria-label','Conny sta elaborando');
    for(let i=0;i<3;i++)dots.append(el('span'));loading.bubble.append(dots);
    try{await new Promise(resolve=>setTimeout(resolve,300));if(ConnyCatalog.detect(q)||/\b(prezzo|stock|disponibile|costa|viene)\b/i.test(q))await ConnyCatalog.refresh();const result=ConnyPreview.answer(q);loading.row.remove();render(result);}
    catch(err){loading.row.remove();message('Non riesco a rispondere in questo momento. Riprova tra poco.');}
    finally{root.classList.remove('thinking');root.classList.add('speaking');busy=false;send.disabled=false;speechTimer=setTimeout(()=>root.classList.remove('speaking'),2100);scroll();}
  }
  ConnyCatalog.refresh();
  window.addEventListener('pageshow',e=>{if(e.persisted)window.location.reload();});
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
  root.querySelectorAll('[data-query]').forEach(b=>b.addEventListener('click',()=>ask(b.dataset.query)));
  const viewport=window.visualViewport;function resize(){if(viewport)document.documentElement.style.setProperty('--conny-height',viewport.height+'px');scroll();}if(viewport){viewport.addEventListener('resize',resize);resize();}
})();
