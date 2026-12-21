/* elx-log.js — caixa de log técnico (copiar e colar). Nunca registra chaves nem senhas. */
(function(){
  const K='elx_log_'+location.pathname;let L=[];try{L=JSON.parse(localStorage.getItem(K)||'[]')}catch(e){}
  const hora=()=>new Date().toLocaleTimeString('pt-BR',{timeZone:'America/Manaus'})+'.'+String(Date.now()%1000).padStart(3,'0');
  const limpa=s=>String(s).replace(/(apikey|authorization|bearer|p_chave|ai_key|key)["':=\s]+[A-Za-z0-9._\-]{12,}/gi,'$1=[oculto]').replace(/elx_[a-f0-9]{20,}/g,'elx_[oculto]').replace(/sb_publishable_[A-Za-z0-9_\-]+/g,'sb_[oculto]');
  let ta=null,pn=null;const SES=Math.random().toString(36).slice(2,8);let FQ=[];
  const DISP=()=>{try{return localStorage.getItem('elx_aux_nome')||('cel-'+(localStorage.getItem('elx_dev')||'?'))}catch(e){return '?'}};
  async function sobe(){if(!FQ.length||typeof sb==='undefined')return;const lote=FQ.splice(0,150);try{const {data:{session}}=await sb.auth.getSession();if(!session){FQ=lote.concat(FQ).slice(-400);return}const {error}=await sb.rpc('diag_enviar',{p_disp:DISP(),p_pagina:location.pathname.slice(0,40),p_sessao:SES,p_linhas:lote});if(error)throw error}catch(e){FQ=lote.concat(FQ).slice(-400)}}
  setInterval(sobe,6000);addEventListener('pagehide',sobe);
  function save(){try{localStorage.setItem(K,JSON.stringify(L.slice(-300)))}catch(e){}}
  function render(){if(ta&&pn&&pn.style.display!=='none'){ta.value=cab()+L.join('\n');ta.scrollTop=1e9}}
  function cab(){return '=== RELATÓRIO TÉCNICO ELAYON ===\nPágina: '+location.pathname+'\nHora: '+new Date().toLocaleString('pt-BR',{timeZone:'America/Manaus'})+'\nVersão: '+(window.__elxv||'?')+'\nNavegador: '+navigator.userAgent+'\nOnline: '+navigator.onLine+' | Tela: '+innerWidth+'x'+innerHeight+'\n---\n'}
  let UM='',UC=0;
  window.ELOG=function(tag,msg){let m;try{m=typeof msg==='string'?msg:JSON.stringify(msg)}catch(e){m=String(msg)}const k=tag+'|'+m;if(k===UM){UC++;return}if(UC>0){const n=UC;UC=0;UM='';ELOG('repetido','a linha anterior se repetiu mais '+n+' vez(es)')}UM=k;L.push(hora()+' ['+tag+'] '+limpa(m).slice(0,500));if(tag!=='canal-ruido'&&tag!=='diag')FQ.push({ts:Date.now(),tag:String(tag).slice(0,20),msg:limpa(m).slice(0,500)});if(L.length>300)L.shift();save();render()};
  window.addEventListener('error',e=>ELOG('erro',(e.message||'')+' @'+String(e.filename||'').split('/').pop()+':'+e.lineno));
  window.addEventListener('unhandledrejection',e=>ELOG('promessa',(e.reason&&e.reason.message)||e.reason));
  try{fetch('sw.js',{cache:'no-store'}).then(r=>r.text()).then(t=>{const v=(t.match(/elx-v\d+/)||['?'])[0];window.__elxv=v;ELOG('versao',v)}).catch(()=>{})}catch(e){}
  function ui(){
    const b=document.createElement('button');b.textContent='📋 Log';b.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99999;padding:8px 12px;border:0;border-radius:20px;background:#0e7490;color:#fff;font:700 13px system-ui;opacity:.85';
    pn=document.createElement('div');pn.style.cssText='display:none;position:fixed;left:8px;right:8px;bottom:50px;z-index:99999;background:#0b1d24;border:1px solid #14606f;border-radius:14px;padding:10px;display:none;gap:8px;flex-direction:column;max-height:70vh';
    ta=document.createElement('textarea');ta.readOnly=true;ta.style.cssText='width:100%;height:42vh;background:#06141a;color:#cfe;border:0;border-radius:8px;font:11px monospace;padding:8px';
    const r=document.createElement('div');r.style.cssText='display:flex;gap:8px';
    const bc=document.createElement('button'),bl=document.createElement('button'),bx=document.createElement('button');
    [[bc,'📄 Copiar tudo'],[bl,'🗑️ Limpar'],[bx,'✕ Fechar']].forEach(([x,t])=>{x.textContent=t;x.style.cssText='flex:1;padding:10px;border:0;border-radius:10px;background:#12333e;color:#22d3ee;font:700 13px system-ui';r.appendChild(x)});
    bc.onclick=async()=>{const t=cab()+L.join('\n');try{await navigator.clipboard.writeText(t);bc.textContent='✔ Copiado'}catch(e){ta.select();document.execCommand('copy');bc.textContent='✔ Copiado'}setTimeout(()=>bc.textContent='📄 Copiar tudo',1500)};
    bl.onclick=()=>{L=[];save();render()};bx.onclick=()=>{pn.style.display='none'};
    b.onclick=()=>{pn.style.display=pn.style.display==='none'?'flex':'none';render()};
    pn.append(ta,r);document.body.append(b,pn);
  }
  if(/[?&]log=1/.test(location.search)){if(document.body)ui();else document.addEventListener('DOMContentLoaded',ui)}
  ELOG('abriu',location.href.split('?')[0]);
})();
