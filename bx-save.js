/* BX-SAVE 1.1 — catálogo público e contribuições moderadas. */
(function(){
 'use strict';
 var API=(window.BX_SAVE_API_URL||'').replace(/\/$/,'');
 var currentGameId='';
 var currentGameTitle='';
 var requestToken=0;
 function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
 function endpoint(path){return API+path;}
 function getFilters(panel){var o={};panel.querySelectorAll('[data-save-filter]').forEach(function(n){o[n.dataset.saveFilter]=n.value||'';});return o;}
 function queryString(obj){return Object.keys(obj).filter(function(k){return obj[k];}).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(obj[k]);}).join('&');}
 function build(gameId){
  var info=document.querySelector('#gameDialog .dialog-info');if(!info||info.querySelector('.bx-save-tabs'))return;
  currentGameId=String(gameId||'');
  var title=document.querySelector('#gameDialog h2,.game-dialog h2');currentGameTitle=title?title.textContent.trim():'Jogo do catálogo';
  var tabs=el('div','bx-save-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Conteúdo do jogo');
  var dt=el('button','bx-save-tab is-active','Detalhes');dt.type='button';dt.dataset.saveTab='details';dt.setAttribute('role','tab');dt.setAttribute('aria-selected','true');
  var st=el('button','bx-save-tab','Saves');st.type='button';st.dataset.saveTab='saves';st.setAttribute('role','tab');st.setAttribute('aria-selected','false');var count=el('span','bx-save-tab-count','…');st.appendChild(count);tabs.appendChild(dt);tabs.appendChild(st);
  var details=el('section','bx-save-panel');details.dataset.savePanel='details';
  var desc=Array.prototype.find.call(info.children,function(n){return n.tagName==='P';});
  var actions=Array.prototype.find.call(info.children,function(n){return n.classList&&n.classList.contains('dialog-buttons');});
  var anchor=desc||actions||null;info.insertBefore(tabs,anchor);info.insertBefore(details,anchor);
  if(desc)details.appendChild(desc);if(actions)details.appendChild(actions);
  var panel=el('section','bx-save-panel bx-save-library');panel.dataset.savePanel='saves';panel.dataset.saveGame=currentGameId;panel.hidden=true;
  panel.innerHTML='<div class="bx-save-heading"><div><span class="kicker">BX-SAVE · BIBLIOTECA GRATUITA</span><h3>Saves disponíveis</h3><p>Consulte registros revisados e filtre por CUSA, região, versão e progresso. CUSA sozinho não garante compatibilidade.</p></div><span class="bx-save-status">ACESSO LIVRE</span></div>'+
  '<div class="bx-save-filters"><label>Buscar<input type="search" data-save-filter="q" placeholder="Nome ou descrição"></label><label>CUSA<input type="search" data-save-filter="cusa" placeholder="CUSA12345"></label><label>Região<select data-save-filter="region"><option value="">Todas</option><option value="USA">América</option><option value="EUR">Europa</option><option value="JPN">Japão</option><option value="ASIA">Ásia</option></select></label><label>Versão<input type="search" data-save-filter="version" placeholder="Ex.: 1.10"></label><label>Progresso<select data-save-filter="progress"><option value="">Todos</option><option value="start">Início</option><option value="partial">Parcial</option><option value="complete">100% / Completo</option><option value="other">Outro</option></select></label></div>'+
  '<div class="bx-save-results" aria-live="polite"><div class="bx-save-empty"><strong>Carregando biblioteca…</strong></div></div>'+
  '<div class="bx-save-footer"><p>Contribuições passam por revisão antes de aparecer publicamente.</p><button type="button" class="bx-save-contribute" data-open-contribution>＋ Sugerir um save</button></div>'+
  '<form class="bx-save-form" data-save-form hidden><h4>Enviar contribuição</h4><p>Envie apenas metadados e link de fonte legítima/autorizada. Não envie arquivos protegidos nem dados pessoais.</p>'+
  '<label>Nome do save<input name="title" maxlength="120" required placeholder="Ex.: Progresso completo"></label>'+
  '<label>Descrição<textarea name="description" maxlength="1000" required placeholder="O que contém este save?"></textarea></label>'+
  '<div class="bx-save-form-grid"><label>CUSA<input name="cusa" required maxlength="9" placeholder="CUSA12345"></label><label>Região<select name="region" required><option value="">Selecione</option><option value="USA">América</option><option value="EUR">Europa</option><option value="JPN">Japão</option><option value="ASIA">Ásia</option></select></label>'+
  '<label>Versão do jogo<input name="version" maxlength="30" required placeholder="Ex.: 1.00"></label><label>Progresso<select name="progress" required><option value="">Selecione</option><option value="start">Início</option><option value="partial">Parcial</option><option value="complete">100% / Completo</option><option value="other">Outro</option></select></label></div>'+
  '<label>Link da fonte autorizada (HTTPS)<input name="sourceUrl" type="url" maxlength="2048" required placeholder="https://…"></label>'+
  '<label>Compatibilidade / observações<textarea name="compatibility" maxlength="500" placeholder="Versão testada, edição e observações"></textarea></label>'+
  '<label>Instruções<textarea name="instructions" maxlength="1000" placeholder="Como identificar e utilizar a contribuição"></textarea></label>'+
  '<label class="bx-save-honeypot" aria-hidden="true">Não preencher<input name="website" tabindex="-1" autocomplete="off"></label>'+
  '<div class="bx-save-form-actions"><button type="button" data-cancel-contribution>Cancelar</button><button type="submit">Enviar para revisão</button></div><p class="bx-save-form-message" aria-live="polite"></p></form>';
  info.appendChild(panel);load(panel);
 }
 function render(panel,items){
  var host=panel.querySelector('.bx-save-results'),tab=panel.querySelector('[data-save-tab="saves"]');host.innerHTML='';
  var count=document.querySelector('#gameDialog [data-save-tab="saves"] .bx-save-tab-count');if(count)count.textContent=String(items.length);
  if(!items.length){host.innerHTML='<div class="bx-save-empty"><span class="bx-save-empty-icon">▤</span><strong>Nenhum save verificado cadastrado ainda</strong><p>Não exibimos arquivos sem origem e compatibilidade confirmadas. Você pode enviar uma sugestão para análise.</p></div>';return;}
  items.forEach(function(x){
   var card=el('article','bx-save-entry');var h=el('h4','',x.title);card.appendChild(h);card.appendChild(el('p','',x.description));
   var meta=el('div','bx-save-entry-meta');[x.cusa,x.region,'Versão '+x.version,x.progressLabel||x.progress,x.integrity||'Revisão aprovada'].forEach(function(v){meta.appendChild(el('span','',v));});card.appendChild(meta);
   if(x.compatibility)card.appendChild(el('p','bx-save-entry-note','Compatibilidade: '+x.compatibility));
   if(x.instructions)card.appendChild(el('p','bx-save-entry-note','Instruções: '+x.instructions));
   var link=el('a','','Abrir fonte autorizada ↗');link.href=x.url;link.target='_blank';link.rel='noopener noreferrer';var p=el('p','bx-save-entry-link');p.appendChild(link);card.appendChild(p);host.appendChild(card);
  });
 }
 async function load(panel){
  if(!panel)return;var token=++requestToken;
  if(!API){panel.querySelector('.bx-save-results').innerHTML='<div class="bx-save-empty"><strong>Biblioteca online aguardando ativação</strong><p>A interface está pronta. Falta publicar o Worker na Cloudflare, criar o banco D1 e definir a URL da API no arquivo bx-save-config.js.</p></div>';var c=panel.querySelector('.bx-save-tab-count');if(c)c.textContent='0';return;}
  var f=getFilters(panel);try{
   var response=await fetch(endpoint('/api/saves?'+queryString(Object.assign({gameId:panel.dataset.saveGame},f))),{headers:{'accept':'application/json'}});
   var data=await response.json();if(token!==requestToken)return;if(!response.ok)throw new Error(data.error||'Falha ao consultar a biblioteca.');
   render(panel,Array.isArray(data.items)?data.items:[]);
  }catch(err){if(token!==requestToken)return;panel.querySelector('.bx-save-results').innerHTML='<div class="bx-save-empty"><strong>Não foi possível carregar os saves</strong><p>'+esc(err.message)+'</p><p>Verifique a conexão ou tente novamente.</p><button type="button" data-retry-saves>Tentar novamente</button></div>';}
 }
 function showMessage(form,msg,isError){var p=form.querySelector('.bx-save-form-message');p.textContent=msg;p.classList.toggle('is-error',!!isError);}
 async function submit(form){
  if(!API){showMessage(form,'A API ainda não foi ativada. A contribuição online estará disponível após configurar a Cloudflare.',true);return;}
  var submit=form.querySelector('[type="submit"]');submit.disabled=true;showMessage(form,'Enviando para análise…',false);
  var fd=new FormData(form);var progress=fd.get('progress');var payload={
   gameId:currentGameId,gameTitle:currentGameTitle,title:fd.get('title'),description:fd.get('description'),
   cusa:fd.get('cusa'),region:fd.get('region'),version:fd.get('version'),progress:progress,
   progressLabel:({start:'Início',partial:'Parcial',complete:'100% / Completo',other:'Outro'})[progress],
   sourceUrl:fd.get('sourceUrl'),compatibility:fd.get('compatibility'),instructions:fd.get('instructions'),website:fd.get('website')
  };
  try{var r=await fetch(endpoint('/api/contributions'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});var data=await r.json();if(!r.ok)throw new Error(data.error||'Não foi possível enviar.');form.reset();showMessage(form,'Contribuição recebida! Ela só aparecerá na biblioteca depois da revisão.',false);}
  catch(err){showMessage(form,err.message,true);}finally{submit.disabled=false;}
 }
 var original=window.showDialog;if(typeof original==='function'){window.showDialog=function(id){var result=original.apply(this,arguments);build(id);return result;};}
 document.addEventListener('click',function(e){
  var tab=e.target.closest('[data-save-tab]');if(tab){var dlg=tab.closest('#gameDialog');dlg.querySelectorAll('[data-save-tab]').forEach(function(t){var active=t===tab;t.classList.toggle('is-active',active);t.setAttribute('aria-selected',String(active));});dlg.querySelectorAll('[data-save-panel]').forEach(function(p){p.hidden=p.dataset.savePanel!==tab.dataset.saveTab;});if(tab.dataset.saveTab==='saves')load(dlg.querySelector('[data-save-panel="saves"]'));return;}
  if(e.target.closest('[data-open-contribution]')){var p=e.target.closest('[data-save-panel="saves"]');p.querySelector('[data-save-form]').hidden=false;p.querySelector('[data-save-form] input').focus();return;}
  if(e.target.closest('[data-cancel-contribution]')){e.target.closest('form').hidden=true;return;}
  if(e.target.closest('[data-retry-saves]'))load(e.target.closest('[data-save-panel="saves"]'));
 });
 document.addEventListener('change',function(e){if(e.target.matches('[data-save-filter]'))load(e.target.closest('[data-save-panel="saves"]'));});
 var debounce;document.addEventListener('input',function(e){if(e.target.matches('[data-save-filter="q"],[data-save-filter="cusa"],[data-save-filter="version"]')){clearTimeout(debounce);var p=e.target.closest('[data-save-panel="saves"]');debounce=setTimeout(function(){load(p);},300);}});
 document.addEventListener('submit',function(e){if(e.target.matches('[data-save-form]')){e.preventDefault();submit(e.target);}});
})();