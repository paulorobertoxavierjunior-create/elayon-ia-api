/* Elayon · canal efêmero para o Viewer. Só transmite; não guarda nada em tabela. O link vale só enquanto a apresentação está aberta. */
(function(){
const ABC='abcdefghjkmnpqrstuvwxyz23456789';
function novoId(){const a=new Uint8Array(10);crypto.getRandomValues(a);return[...a].map(x=>ABC[x%ABC.length]).join('')}
async function abrir(id,onMsg){
  const envs=[],fechas=[];let via=[];
  try{const bc=new BroadcastChannel('elx-'+id);bc.onmessage=e=>onMsg(e.data);envs.push(m=>bc.postMessage(m));fechas.push(()=>bc.close());via.push('mesmo aparelho')}catch(e){}
  try{
    if(window.supabase&&location.protocol.startsWith('http')){
      const r=await fetch('/api/config');
      if(r.ok){const c=await r.json();
        if(c.supabaseUrl&&c.supabaseAnonKey){
          const cl=window.supabase.createClient(c.supabaseUrl,c.supabaseAnonKey,{auth:{persistSession:false,autoRefreshToken:false}});
          const ch=cl.channel('elx-'+id,{config:{broadcast:{self:false}}});
          ch.on('broadcast',{event:'m'},p=>onMsg(p.payload));
          await new Promise(res=>{let ok=false;const t=setTimeout(()=>res(),6000);ch.subscribe(s=>{if(s==='SUBSCRIBED'&&!ok){ok=true;clearTimeout(t);res()}})});
          envs.push(m=>{try{ch.send({type:'broadcast',event:'m',payload:m})}catch(e){}});
          fechas.push(()=>{try{cl.removeChannel(ch)}catch(e){}});via.push('rede')}}}
  }catch(e){}
  return{via:()=>via.join(' + ')||'nenhum',enviar:m=>envs.forEach(f=>f(m)),fechar:()=>{fechas.forEach(f=>f());envs.length=0}}
}
window.ElxCanal={abrir,novoId};
})();
