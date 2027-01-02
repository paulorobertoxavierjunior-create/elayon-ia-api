// api/par.js
// Pareamento de um toque entre o cockpit (G41) e o celular controlado (G20).
//  POST  {codigo}  -> o cockpit registra o código novo da sessão. Vale 60 s e só uma retirada.
//  GET             -> o Tasker retira o código UMA vez e ele some.
// Guarda só o código (texto curto) e a hora limite. Nada de print, áudio ou dado pessoal.
// Usa a chave de SERVIÇO só aqui, no servidor; ela nunca vai para a página nem para o Tasker.
const ID = /^[a-z0-9]{10,20}$/;
const JANELA_MS = 60 * 1000;

function cfg() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const svc = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anon = (process.env.SUPABASE_ANON_KEY || '').trim();
  return url && svc ? { url, svc, anon } : null;
}
const hdr = (c, extra) => Object.assign({ apikey: c.svc, Authorization: 'Bearer ' + c.svc, 'Content-Type': 'application/json' }, extra || {});

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const c = cfg();
  if (!c) return res.status(500).json({ error: 'Configuração do servidor incompleta.' });
  const tabela = c.url + '/rest/v1/elx_par';

  try {
    if (req.method === 'POST') {
      // só aceita vir da própria página (bloqueia uso a partir de outro site aberto no navegador)
      const origem = req.headers.origin;
      if (origem) { let h = ''; try { h = new URL(origem).host; } catch (e) {} if (h !== req.headers.host) return res.status(403).json({ error: 'Origem não permitida.' }); }
      const corpo = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch (e) { return {}; } })() : (req.body || {});
      const codigo = String(corpo.codigo || '').toLowerCase();
      if (!ID.test(codigo)) return res.status(400).json({ error: 'Código inválido.' });

      // não sobrescreve um pareamento vivo que ainda não foi retirado
      const r0 = await fetch(tabela + '?id=eq.1&select=expira,usado', { headers: hdr(c) });
      if (!r0.ok) return res.status(502).json({ error: 'Banco indisponível (' + r0.status + ').' });
      const linha = (await r0.json())[0];
      if (linha && !linha.usado && new Date(linha.expira).getTime() > Date.now()) return res.status(409).json({ error: 'Já existe um pareamento aberto. Espere até 60 s.' });

      const ate = new Date(Date.now() + JANELA_MS).toISOString();
      const r1 = await fetch(tabela, { method: 'POST', headers: hdr(c, { Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify({ id: 1, codigo, expira: ate, usado: false }) });
      if (!r1.ok) return res.status(502).json({ error: 'Não consegui registrar (' + r1.status + ').' });
      return res.status(200).json({ ok: true, ate });
    }

    // GET: retirada única, atômica (só atualiza se ainda não foi usado e não expirou)
    const agora = new Date().toISOString();
    const r = await fetch(tabela + '?id=eq.1&usado=eq.false&expira=gt.' + encodeURIComponent(agora), {
      method: 'PATCH', headers: hdr(c, { Prefer: 'return=representation' }), body: JSON.stringify({ usado: true })
    });
    if (!r.ok) return res.status(502).json({ error: 'Banco indisponível (' + r.status + ').' });
    const linhas = await r.json();
    if (!linhas.length) return res.status(404).json({ error: 'Sem pareamento aberto.' });
    const codigo = String(linhas[0].codigo || '');
    if (!ID.test(codigo)) return res.status(500).json({ error: 'Registro inválido.' });

    // avisa o cockpit que o celular controlado pegou o código (melhor esforço, só com a chave pública)
    if (c.anon) {
      try {
        await fetch(c.url + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: c.anon, Authorization: 'Bearer ' + c.anon, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ topic: 'elx-' + codigo, event: 'm', payload: { t: 'par' }, private: false }] }) });
      } catch (e) { /* o aviso é só conforto; o código já foi entregue */ }
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(codigo);
  } catch (e) {
    return res.status(502).json({ error: 'Falha ao falar com o banco.' });
  }
};
