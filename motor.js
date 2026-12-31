/* Elayon · motor de execução interno (protótipo experimental). Só age DENTRO da página que o inclui.
   Só números no relatório. Sem senhas, sem texto digitado, sem imagens enviadas. */
(function(){
if(window.ElxMotor)return;
const LIM=30;
const S={x:.5,y:.5,parado:false,log:[],t:[],arr:null,rec:null,ouvindo:false};
const css=`#elx-cur{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border:3px solid #22d3ee;border-radius:50%;background:#22d3ee33;z-index:2147483646;pointer-events:none}
#elx-gr{position:fixed;inset:0;z-index:2147483645;pointer-events:none;display:none;background:
linear-gradient(to right,transparent calc(33.33% - 1px),#22d3ee66 calc(33.33% - 1px),#22d3ee66 33.33%,transparent 33.33%,transparent calc(66.66% - 1px),#22d3ee66 calc(66.66% - 1px),#22d3ee66 66.66%,transparent 66.66%),
linear-gradient(to bottom,transparent calc(33.33% - 1px),#22d3ee66 calc(33.33% - 1px),#22d3ee66 33.33%,transparent 33.33%,transparent calc(66.66% - 1px),#22d3ee66 calc(66.66% - 1px),#22d3ee66 66.66%,transparent 66.66%)}
#elx-gr b{position:absolute;width:33.33%;height:33.33%;font:12px sans-serif;color:#22d3ee;padding:4px;box-sizing:border-box}
#elx-fab{position:fixed;right:10px;bottom:10px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;align-items:flex-end;font-family:sans-serif}
#elx-fab button{width:54px;height:54px;border-radius:50%;border:2px solid #22d3ee;background:#0f1d24;color:#e6f6fa;font-size:22px;padding:0}
#elx-fab button.on{background:#22d3ee;color:#04222b}
#elx-fab #elx-stop{border-color:#f87171;color:#f87171}
#elx-st{background:#0f1d24ee;color:#e6f6fa;border:1px solid #22d3ee55;border-radius:8px;padding:4px 8px;font-size:11px;max-width:60vw}`;
const $=(t,a,p)=>{const e=document.createElement(t);Object.assign(e,a||{});(p||document.body).appendChild(e);return e};
let cur,gr,fab,st,bMic,bGr,bStop;
const px=()=>({X:S.x*innerWidth,Y:S.y*innerHeight});
const status=m=>{if(st)st.textContent=m};
function pinta(){const{X,Y}=px();cur.style.transform=`translate(${X}px,${Y}px)`}
function codigo(ds){let x0=0,y0=0,w=1,h=1;for(const c of ds){const d=+c;w/=3;h/=3;x0+=((d-1)%3)*w;y0+=Math.floor((d-1)/3)*h}return{x:x0+w/2,y:y0+h/2}}
function mover(x,y){S.x=Math.max(0,Math.min(1,x));S.y=Math.max(0,Math.min(1,y));pinta()}
function alvo(){const{X,Y}=px();return document.elementFromPoint(X,Y)}
function bloq(el){
  if(!el)return'nada embaixo';
  if(el.closest('#elx-fab'))return'botão do motor';
  if(el.closest('[data-elx-bloquear]'))return'área bloqueada';
  const i=el.closest('input,textarea,select,button,a,label');
  if(i){const n=((i.id||'')+(i.name||'')+(i.type||'')).toLowerCase();if(/pass|senha|token|tk\b|chave|secret|key/.test(n)||i.type==='password')return'campo sensível'}
  return'';
}
function limite(){const n=Date.now();S.t=S.t.filter(t=>n-t<60000);if(S.t.length>=LIM)return true;S.t.push(n);return false}
function ev(el,tipo,X,Y){
  const o={bubbles:true,cancelable:true,clientX:X,clientY:Y,view:window};
  if(tipo.startsWith('pointer'))el.dispatchEvent(new PointerEvent(tipo,{...o,pointerId:1,pointerType:'touch',isPrimary:true}));
  else el.dispatchEvent(new MouseEvent(tipo,o));
}
const dorme=ms=>new Promise(r=>setTimeout(r,ms));
function visivel(e){if(e.closest('#elx-fab,#elx-cur,#elx-gr'))return false;const r=e.getClientRects();if(!r.length)return false;const cs=getComputedStyle(e);return cs.visibility!=='hidden'&&cs.display!=='none'}
function snap(){
  const els=[...document.querySelectorAll('button,a,input,select,textarea,summary,[role=button],[data-elx]')].filter(visivel).map(e=>{
    const r=e.getBoundingClientRect(),campo=/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName),b=!!e.closest('[data-elx-bloquear]');
    return{t:e.tagName[0]+(e.type?e.type[0]:''),id:e.id||'',tx:(campo||b)?'':(e.textContent||'').trim().slice(0,30),
      x:Math.round(r.left+scrollX),y:Math.round(r.top+scrollY),w:Math.round(r.width),h:Math.round(r.height),
      c:(e.checked?1:0)+(e.open?2:0)+(e.disabled?4:0),n:campo&&!b?(e.value||'').length:0}});
  let h=0;const f=document.getElementById('elx-fab'),fd=f?f.style.display:'';if(f)f.style.display='none';const tx=(document.body.innerText||'');if(f)f.style.display=fd;for(let i=0;i<tx.length;i++)h=(h*31+tx.charCodeAt(i))|0;
  return{sy:Math.round(scrollY),alt:document.documentElement.scrollHeight,vh:innerHeight,vw:innerWidth,h:h,el:els}
}
function difere(a,b){return{rolou:a.sy!==b.sy,mudou:JSON.stringify(a.el)!==JSON.stringify(b.el)||a.h!==b.h}}
async function agir(c){
  if(S.parado)return{ok:false,motivo:'parado'};
  let m;
  if(m=c.match(/^(?:mouse |ir |vai )?([1-9]{3})$/)){const p=codigo(m[1]);mover(p.x,p.y);return{ok:true}}
  if(m=c.match(/^(cima|baixo|esquerda|direita)\s+(\d{1,4})$/)){const d=+m[2],{X,Y}=px();
    mover(m[1]==='esquerda'?(X-d)/innerWidth:m[1]==='direita'?(X+d)/innerWidth:S.x,m[1]==='cima'?(Y-d)/innerHeight:m[1]==='baixo'?(Y+d)/innerHeight:S.y);return{ok:true}}
  if(m=c.match(/^(rola|rolar)\s+(cima|baixo)$/)){scrollBy({top:(m[2]==='baixo'?1:-1)*Math.round(innerHeight*.8),behavior:'instant'});await dorme(80);return{ok:true}}
  if(c==='topo'){scrollTo(0,0);return{ok:true}}
  if(c==='fim'){scrollTo(0,document.documentElement.scrollHeight);return{ok:true}}
  if(/^(parar|para)$/.test(c)){parar();return{ok:true}}
  if(!/^(clica|clique|toque|toca|arrasta|solta|segura\s*\d*)$/.test(c))return{ok:false,motivo:'não entendi'};
  const el=alvo(),b=bloq(el);if(b)return{ok:false,motivo:b};
  if(limite())return{ok:false,motivo:'limite por minuto'};
  const{X,Y}=px();
  if(/^(clica|clique|toque|toca)$/.test(c)){ev(el,'pointerdown',X,Y);ev(el,'mousedown',X,Y);if(el.focus)try{el.focus({preventScroll:true})}catch(e){}
    ev(el,'pointerup',X,Y);ev(el,'mouseup',X,Y);ev(el,'click',X,Y);return{ok:true}}
  if(c==='arrasta'){S.arr={el,X,Y};ev(el,'pointerdown',X,Y);ev(el,'mousedown',X,Y);return{ok:true}}
  if(c==='solta'){if(!S.arr)return{ok:false,motivo:'nada sendo arrastado'};const a=S.arr;S.arr=null;
    for(let i=1;i<=6;i++){const x=a.X+(X-a.X)*i/6,y=a.Y+(Y-a.Y)*i/6;ev(a.el,'pointermove',x,y);ev(a.el,'mousemove',x,y)}
    const f=document.elementFromPoint(X,Y)||a.el;ev(a.el,'pointerup',X,Y);ev(f,'mouseup',X,Y);return{ok:true}}
  const s=Math.min(10,+(c.match(/\d+/)||[1])[0]);ev(el,'pointerdown',X,Y);await dorme(s*1000);ev(el,'pointerup',X,Y);return{ok:true};
}
async function passo(cmd){
  const c=String(cmd).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const a=snap(),r=await agir(c);await dorme(60);const b=snap(),d=difere(a,b),{X,Y}=px();
  const reg={n:S.log.length+1,cmd:c,ok:r.ok,motivo:r.motivo||'',mudou:d.mudou,rolou:d.rolou,x:+S.x.toFixed(3),y:+S.y.toFixed(3),sy:b.sy,t:Date.now()};
  S.log.push(reg);status((r.ok?'✔ ':'✖ ')+c+(r.ok?(d.mudou||d.rolou?' · mudou':' · sem efeito'):' · '+r.motivo));return reg
}
function mirar(sel){const e=typeof sel==='string'?document.querySelector(sel):sel;if(!e)return false;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();mover((r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight);return true}
function parar(){S.parado=true;S.arr=null;try{S.rec&&S.rec.stop()}catch(e){}S.ouvindo=false;bMic.classList.remove('on');status('■ PARADO · toque ■ de novo para liberar')}
function liberar(){S.parado=false;status('liberado')}
async function mic(){
  if(S.parado){status('parado');return}
  if(S.ouvindo){try{S.rec&&S.rec.stop()}catch(e){}S.ouvindo=false;bMic.classList.remove('on');status('mic desligado');return}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  try{if(navigator.mediaDevices){const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop())}}catch(e){status('mic negado');return}
  S.ouvindo=true;bMic.classList.add('on');status('ouvindo · fale o comando ou converse');
  window.dispatchEvent(new CustomEvent('elx:conversa-ativa'));
  if(!SR)return;
  const r=S.rec=new SR();r.lang='pt-BR';r.continuous=false;r.interimResults=false;
  r.onresult=async e=>{const t=e.results[e.results.length-1][0].transcript;
    const reg=await passo(t);
    if(!reg.ok&&reg.motivo==='não entendi'){window.dispatchEvent(new CustomEvent('elx:fala',{detail:{texto:t}}));status('enviado para a IA de conversa')}};
  r.onend=()=>{if(S.ouvindo&&!S.parado)try{r.start()}catch(e){}};
  try{r.start()}catch(e){}
}
function montar(){
  $('style',{textContent:css},document.head);
  cur=$('div',{id:'elx-cur'});gr=$('div',{id:'elx-gr'});for(let i=0;i<9;i++){const b=$('b',{textContent:i+1},gr);b.style.left=(i%3)*33.33+'%';b.style.top=Math.floor(i/3)*33.33+'%'}
  fab=$('div',{id:'elx-fab'});st=$('div',{id:'elx-st',textContent:'motor pronto'},fab);
  bGr=$('button',{id:'elx-grid',textContent:'▦',title:'grade'},fab);bMic=$('button',{id:'elx-mic',textContent:'🎙',title:'microfone e IA de conversa'},fab);bStop=$('button',{id:'elx-stop',textContent:'■',title:'PARAR'},fab);
  bGr.onclick=()=>{gr.style.display=gr.style.display==='block'?'none':'block'};bMic.onclick=mic;bStop.onclick=()=>S.parado?liberar():parar();
  addEventListener('resize',pinta);pinta();
}
function relatorio(){const l=S.log;return{tipo:'motor',versao:1,comandos:l.length,ok:l.filter(x=>x.ok).length,recusados:l.filter(x=>!x.ok).length,com_efeito:l.filter(x=>x.mudou||x.rolou).length,sem_efeito:l.filter(x=>x.ok&&!x.mudou&&!x.rolou).length,aviso:'só números'}}
window.ElxMotor={passo,mirar,snap,relatorio,parar,liberar,mover,estado:()=>({x:S.x,y:S.y,parado:S.parado,ouvindo:S.ouvindo}),log:()=>S.log.map(x=>({...x}))};
if(document.body)montar();else addEventListener('DOMContentLoaded',montar);
})();
