/* Editgoo AI Chatbot widget. Embed:
   <script src="https://www.editgoo.com/chatbot-widget.js" data-chatbot-id="CHATBOT_ID" async></script> */
(function(){
  'use strict';
  var script=document.currentScript||document.querySelector('script[data-chatbot-id]');
  if(!script)return;
  var botId=script.getAttribute('data-chatbot-id')||'';
  if(!/^[0-9a-f-]{36}$/.test(botId)||window['__editgooChatbot_'+botId])return;
  window['__editgooChatbot_'+botId]=true;
  var base=new URL(script.src,location.href).origin;
  var api=base+'/api/chatbot-widget/'+botId;
  var storeKey='editgoo-chatbot-'+botId;
  var hex=/^#[0-9a-f]{6}$/i;

  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}

  fetch(api).then(function(r){return r.ok?r.json():null}).then(function(cfg){if(cfg&&cfg.name)mount(cfg)}).catch(function(){});

  function mount(cfg){
    var primary=hex.test(cfg.primaryColor)?cfg.primaryColor:'#e0374c';
    var accent=hex.test(cfg.accentColor)?cfg.accentColor:'#151d30';
    var host=el('div');host.style.cssText='position:fixed;right:20px;bottom:20px;z-index:2147483000';
    var root=host.attachShadow({mode:'open'});
    var style=el('style');
    style.textContent=
      ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}'+
      '.launch{width:58px;height:58px;border-radius:50%;border:0;background:'+primary+';color:#fff;cursor:pointer;box-shadow:0 8px 24px #0003;display:grid;place-items:center;margin-left:auto}'+
      '.launch svg{width:28px;height:28px}'+
      '.panel{position:absolute;right:0;bottom:72px;width:min(370px,calc(100vw - 40px));height:min(540px,calc(100vh - 110px));background:#fff;border-radius:16px;box-shadow:0 18px 48px #0003;display:none;flex-direction:column;overflow:hidden;border:1px solid #e6e6ee}'+
      '.panel.open{display:flex}'+
      '.head{display:flex;align-items:center;gap:10px;padding:14px 16px;background:'+primary+';color:#fff}'+
      '.head img{width:32px;height:32px;border-radius:8px;object-fit:cover;background:#fff}'+
      '.head b{flex:1;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
      '.close{background:none;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1;padding:4px 6px}'+
      '.log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#f7f7fa}'+
      '.msg{max-width:85%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}'+
      '.bot{background:#fff;color:'+accent+';border:1px solid #e6e6ee;align-self:flex-start;border-bottom-left-radius:4px}'+
      '.me{background:'+primary+';color:#fff;align-self:flex-end;border-bottom-right-radius:4px}'+
      '.err{background:#fff3f5;color:#8f1d36;border:1px solid #f4c4cf;align-self:flex-start}'+
      'form{display:flex;gap:8px;padding:10px;border-top:1px solid #e6e6ee;background:#fff}'+
      'input{flex:1;min-width:0;border:1px solid #d5d9e2;border-radius:10px;padding:10px 12px;font-size:14px;color:#151d30}'+
      'button.send{border:0;border-radius:10px;background:'+primary+';color:#fff;font-weight:700;padding:0 14px;cursor:pointer;font-size:14px}'+
      'button.send:disabled{opacity:.6;cursor:wait}'+
      '.by{font-size:11px;color:#8a8f9c;text-align:center;padding:0 0 8px;background:#fff}.by a{color:inherit}';
    root.appendChild(style);

    var panel=el('div','panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',cfg.name);
    var head=el('div','head');
    if(cfg.logo&&/^data:image\/(png|jpeg|webp);base64,/.test(cfg.logo)){var img=el('img');img.src=cfg.logo;img.alt='';head.appendChild(img)}
    head.appendChild(el('b',null,cfg.name));
    var close=el('button','close','×');close.type='button';close.setAttribute('aria-label','Close chat');head.appendChild(close);
    var log=el('div','log');log.setAttribute('aria-live','polite');
    var form=el('form');var input=el('input');input.placeholder='Type your question…';input.maxLength=1000;input.setAttribute('aria-label','Your question');
    var send=el('button','send','Send');send.type='submit';form.appendChild(input);form.appendChild(send);
    var by=el('div','by');var link=el('a',null,'Powered by Editgoo');link.href=base+'/ai-chatbot-builder';link.target='_blank';link.rel='noopener';by.appendChild(link);
    panel.appendChild(head);panel.appendChild(log);panel.appendChild(form);if(cfg.showCredit!==false)panel.appendChild(by);

    var launch=el('button','launch');launch.type='button';launch.setAttribute('aria-label','Open chat with '+cfg.name);
    launch.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
    root.appendChild(panel);root.appendChild(launch);
    document.body.appendChild(host);

    function add(text,cls){var m=el('div','msg '+cls,text);log.appendChild(m);log.scrollTop=log.scrollHeight;return m}
    add(cfg.welcomeMessage||'Hi! How can I help?','bot');
    function toggle(open){panel.classList.toggle('open',open);if(open)input.focus()}
    launch.addEventListener('click',function(){toggle(!panel.classList.contains('open'))});
    close.addEventListener('click',function(){toggle(false)});

    // Resending after a lost connection reuses the id, so the server never answers (or counts) one message twice.
    function newId(){return window.crypto&&crypto.randomUUID?crypto.randomUUID():undefined}
    var failed=null;
    var conversationId=null;try{conversationId=localStorage.getItem(storeKey)}catch(e){}
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var text=input.value.trim();if(!text||send.disabled)return;
      var requestId=failed&&failed.text===text?failed.id:newId();failed={text:text,id:requestId};
      add(text,'me');input.value='';send.disabled=true;
      var wait=add('…','bot');
      fetch(api+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text,conversationId:conversationId,requestId:requestId})})
        .then(function(r){return r.json().then(function(d){return {ok:r.ok,d:d}})})
        .then(function(res){
          wait.remove();failed=null;
          if(!res.ok){add(res.d&&res.d.error||'Something went wrong. Please try again.','err');return}
          conversationId=res.d.conversationId;try{localStorage.setItem(storeKey,conversationId)}catch(e){}
          add(res.d.reply,'bot');
        })
        .catch(function(){wait.remove();add('Could not reach the assistant. Check your connection and try again.','err');input.value=text})
        .then(function(){send.disabled=false;input.focus()});
    });
  }
})();
