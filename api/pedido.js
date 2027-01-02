// api/pedido.js
// Caixa de pedidos entre o cockpit (G41) e o celular controlado (G20).
//  POST  (cockpit)  header x-sessao + {cmd}  -> deixa UM pedido da lista fechada: print | parar
//  GET   (Tasker)   header x-sessao          -> retira o pedido UMA vez (texto puro) ou 404 se não há
// Cada pergunta do G20 avisa o cockpit (vivo) e cada retirada avisa (ack): é o "ping-pong" que mostra onde parou.
// Pedido vale 30 s; depois some. Guarda só o código da sessão, a palavra do pedido e a hora.
// Nada de print, áudio, texto digitado ou dado pessoal. Chave de serviço só no servidor.
const ID = /^[a-z0-9]{10,20}$/;
const LISTA = ['print', 'parar'];           // lista fechada: o Tasker nunca recebe código para executar
const VALE_MS = 30 * 1000;

function cfg() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const svc = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anon = (process.env.SUPABASE_ANON_KEY || '').trim();
  return url && svc ? { url, svc, anon } : null;
}
// Avisa o cockpit (melhor esforço, só com a chave pública): { t:'vivo' } a cada pergunta do G20 e { t:'ack', cmd } quando ele retira um pedido.
async function avisa(c, codigo, payload) {
  if (!c.anon) return;
  try {
    await fetch(c.url + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: c.anon, Authorization: 'Bearer ' + c.anon, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: 'elx-' + codigo, event: 'm', payload, private: false }] }) });
  } catch (e) { /* o aviso é conforto; o pedido já seguiu */ }
}
const hdr = (c, extra) => Object.assign({ apikey: c.svc, Authorization: 'Bearer ' + c.svc, 'Content-Type': 'application/json' }, extra || {});

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const c = cfg();
  if (!c) return res.status(500).json({ error: 'Configuração do servidor incompleta.' });
  const codigo = String(req.headers['x-sessao'] || '').toLowerCase();
  if (!ID.test(codigo)) return res.status(400).json({ error: 'Sessão inválida.' });
  const tabela = c.url + '/rest/v1/elx_ped';
  const limite = () => new Date(Date.now() - VALE_MS).toISOString();

  try {
    if (req.method === 'POST') {
      const origem = req.headers.origin;   // só a própria página do cockpit
      if (origem) { let h = ''; try { h = new URL(origem).host; } catch (e) {} if (h !== req.headers.host) return res.status(403).json({ error: 'Origem não permitida.' }); }
      const corpo = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch (e) { return {}; } })() : (req.body || {});
      const cmd = String(corpo.cmd || '');
      if (!LISTA.includes(cmd)) return res.status(400).json({ error: 'Pedido fora da lista.' });

      // "parar" tem prioridade: enquanto houver um parar vivo, nada o substitui
      const r0 = await fetch(tabela + '?codigo=eq.' + codigo + '&select=cmd,criado', { headers: hdr(c) });
      if (!r0.ok) return res.status(502).json({ error: 'Banco indisponível (' + r0.status + ').' });
      const lin = (await r0.json())[0];
      if (lin && lin.cmd === 'parar' && new Date(lin.criado).getTime() > Date.now() - VALE_MS && cmd !== 'parar') return res.status(409).json({ error: 'Há um pedido de parar em espera.' });

      const r1 = await fetch(tabela, { method: 'POST', headers: hdr(c, { Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify({ codigo, cmd, criado: new Date().toISOString() }) });
      if (!r1.ok) return res.status(502).json({ error: 'Não consegui registrar (' + r1.status + ').' });
      return res.status(200).json({ ok: true });
    }

    // GET: retirada única e atômica (só pega se ainda vale)
    const r = await fetch(tabela + '?codigo=eq.' + codigo + '&criado=gt.' + encodeURIComponent(limite()), { method: 'DELETE', headers: hdr(c, { Prefer: 'return=representation' }) });
    if (!r.ok) return res.status(502).json({ error: 'Banco indisponível (' + r.status + ').' });
    const linhas = await r.json();
    if (!linhas.length) { await avisa(c, codigo, { t: 'vivo' }); return res.status(404).json({ error: 'Sem pedido.' }); }
    const cmd = String(linhas[0].cmd || '');
    if (!LISTA.includes(cmd)) return res.status(500).json({ error: 'Registro inválido.' });
    await avisa(c, codigo, { t: 'ack', cmd });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(cmd);
  } catch (e) {
    return res.status(502).json({ error: 'Falha ao falar com o banco.' });
  }
};
