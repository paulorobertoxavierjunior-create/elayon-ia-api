// api/print.js
// Recebe o print do celular controlado (Tasker), reduz e repassa pelo canal efêmero.
// NADA é gravado: a imagem entra, é reduzida na memória e sai pelo Realtime Broadcast.
// Só usa a chave PÚBLICA do Supabase (a mesma de /api/config).
const sharp = require('sharp');

const MAX_BYTES = 3 * 1024 * 1024;
const ID = /^[a-z0-9]{6,20}$/;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const url = (process.env.SUPABASE_URL || '').trim(), key = (process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return res.status(500).json({ error: 'Configuração do servidor incompleta.' });

  const sessao = String(req.headers['x-sessao'] || '').toLowerCase();
  if (!ID.test(sessao)) return res.status(400).json({ error: 'Sessão inválida.' });

  const partes = []; let total = 0;
  try {
    for await (const c of req) { total += c.length; if (total > MAX_BYTES) return res.status(413).json({ error: 'Imagem grande demais.' }); partes.push(c); }
  } catch (e) { return res.status(400).json({ error: 'Corpo ilegível.' }); }
  const buf = Buffer.concat(partes);
  if (!buf.length) return res.status(400).json({ error: 'Sem imagem.' });

  let out, info;
  try {
    const r = await sharp(buf).rotate().resize({ width: 360, withoutEnlargement: true }).jpeg({ quality: 50 }).toBuffer({ resolveWithObject: true });
    out = r.data; info = r.info;
  } catch (e) { return res.status(415).json({ error: 'Não é uma imagem válida.' }); }
  if (out.length > 200 * 1024) return res.status(413).json({ error: 'Imagem reduzida ainda grande.' });

  const w = Number(req.headers['x-largura']) || 0, h = Number(req.headers['x-altura']) || 0; // tamanho real da tela, se o Tasker mandar
  const payload = { t: 'print', w: w || info.width, h: h || info.height, img: 'data:image/jpeg;base64,' + out.toString('base64') };
  try {
    const r = await fetch(url.replace(/\/$/, '') + '/realtime/v1/api/broadcast', {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: 'elx-' + sessao, event: 'm', payload, private: false }] })
    });
    if (!r.ok) return res.status(502).json({ error: 'Canal recusou (' + r.status + ').' });
  } catch (e) { return res.status(502).json({ error: 'Canal indisponível.' }); }
  return res.status(200).json({ ok: true, bytes: out.length });
};
module.exports.config = { api: { bodyParser: false } };
