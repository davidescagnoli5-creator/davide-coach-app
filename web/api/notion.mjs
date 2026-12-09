// Importa una mappa strategica da Notion: pagina "Timeline e Roadmap Operativa" (con il database Timeline dentro),
// il database stesso o una singola pagina di fase. Restituisce {title, phases:[{name,start,end,status,md}]}: il testo in Markdown
// lo legge web/mapnew.js (stesso lettore dei file esportati). La chiave è quella dell'integrazione interna del coach
// (resta sul suo dispositivo e arriva qui solo per la richiesta) oppure NOTION_TOKEN nelle variabili di Vercel. Solo utenti collegati.
import { tokenOf, userOf, body } from './_sb.mjs';

const NV = '2022-06-28';
const MAXREQ = 180;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const user = await userOf(tokenOf(req));
  if (!user) return res.status(401).json({ error: 'Accedi all\'app per importare da Notion.' });
  const b = await body(req);
  const key = String(b.token || process.env.NOTION_TOKEN || '').trim();
  if (!key) return res.status(400).json({ error: 'Manca la chiave dell\'integrazione Notion: incollala nel riquadro "Collegamento a Notion".' });
  const id = idOf(b.url);
  if (!id) return res.status(400).json({ error: 'Il link non sembra una pagina Notion: deve contenere un codice di 32 caratteri.' });
  let n = 0;
  const api = async (path, opt) => {
    if (++n > MAXREQ) throw Object.assign(new Error('La pagina è troppo grande: importa una fase alla volta.'), { status: 413 });
    const r = await fetch('https://api.notion.com/v1/' + path, { method: opt ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + key, 'Notion-Version': NV, 'content-type': 'application/json' }, body: opt ? JSON.stringify(opt) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.message || ('Notion ' + r.status)), { status: r.status, code: j.code });
    return j;
  };
  try {
    let page = null;
    try { page = await api('pages/' + id); } catch (e) { if (e.status !== 404 && e.code !== 'validation_error') throw e; }
    if (!page) { // forse è il database Timeline
      const db = await api('databases/' + id);
      return res.json({ title: plain(db.title), phases: await rows(api, id) });
    }
    const title = titleOf(page);
    const blocks = await children(api, id);
    const dbs = blocks.filter(x => x.type === 'child_database');
    if (dbs.length) {
      let phases = [];
      for (const d of dbs) phases = phases.concat(await rows(api, d.id));
      return res.json({ title, phases });
    }
    const md = await toMd(api, blocks, 0);
    const p = props(page);
    return res.json({ title, phases: [{ name: p.name || title, start: p.start, end: p.end, status: p.status, md }] });
  } catch (e) {
    const s = e.status || 502;
    const msg = s === 401 ? 'La chiave Notion non è valida: copiala di nuovo dalla pagina delle integrazioni.'
      : s === 404 || e.code === 'object_not_found' ? 'Notion non mi fa vedere la pagina: aggiungi l\'integrazione dalla pagina (menu ⋯ → Connessioni) e riprova.'
      : s === 429 ? 'Notion ha limitato le richieste: riprova tra un minuto.' : String(e.message || e).slice(0, 200);
    return res.status(s >= 400 && s < 600 ? s : 502).json({ error: msg });
  }
}

function idOf(u) {
  const s = String(u || '').replace(/-/g, '');
  const m = s.match(/([0-9a-f]{32})(?![0-9a-f])/i);
  if (!m) return '';
  const h = m[1].toLowerCase();
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const plain = rt => (rt || []).map(t => t.plain_text || '').join('');
function props(pg) {
  const o = { name: '', start: '', end: '', status: '' };
  for (const [k, v] of Object.entries(pg.properties || {})) {
    if (v.type === 'title') o.name = plain(v.title);
    else if (v.type === 'date' && v.date && !o.start) { o.start = (v.date.start || '').slice(0, 10); o.end = (v.date.end || '').slice(0, 10); }
    else if ((v.type === 'status' || v.type === 'select') && v[v.type] && !o.status) o.status = v[v.type].name || '';
  }
  return o;
}
const titleOf = pg => props(pg).name || 'Pagina Notion';
async function children(api, id) {
  const out = []; let cur;
  do { const j = await api(`blocks/${id}/children?page_size=100${cur ? '&start_cursor=' + cur : ''}`); out.push(...(j.results || [])); cur = j.has_more ? j.next_cursor : null; } while (cur);
  return out;
}
async function rows(api, dbId) {
  const all = []; let cur;
  do { const j = await api(`databases/${dbId}/query`, Object.assign({ page_size: 100 }, cur ? { start_cursor: cur } : {})); all.push(...(j.results || [])); cur = j.has_more ? j.next_cursor : null; } while (cur);
  const ph = all.map(pg => Object.assign(props(pg), { id: pg.id }));
  ph.sort((a, b) => (a.start || '9') < (b.start || '9') ? -1 : 1);
  const out = [];
  for (let i = 0; i < ph.length; i += 4) { // 4 alla volta: Notion concede circa 3 richieste al secondo
    const part = await Promise.all(ph.slice(i, i + 4).map(async p => ({ name: p.name, start: p.start, end: p.end, status: p.status, md: await toMd(api, await children(api, p.id), 0) })));
    out.push(...part);
  }
  return out;
}
async function toMd(api, blocks, depth) {
  let s = '';
  for (const x of blocks) {
    const v = x[x.type] || {}, t = plain(v.rich_text), pad = '  '.repeat(Math.min(depth, 3));
    if (/^heading_[123]$/.test(x.type)) s += '\n' + '#'.repeat(+x.type.slice(-1) + 1) + ' ' + t + '\n';
    else if (x.type === 'bulleted_list_item' || x.type === 'to_do') s += pad + '- ' + t + '\n';
    else if (x.type === 'numbered_list_item') s += pad + '1. ' + t + '\n';
    else if (x.type === 'toggle') s += (depth < 2 && t.length <= 48 ? '\n### ' : pad + '- ') + t + '\n';
    else if (x.type === 'table_row') s += (v.cells || []).map(plain).join(' | ') + '\n';
    else if (x.type === 'child_page') s += '\n## ' + (v.title || '') + '\n';
    else if (t) s += t + '\n';
    if (x.has_children && depth < 4 && x.type !== 'child_page' && x.type !== 'child_database') s += await toMd(api, await children(api, x.id), depth + 1);
  }
  return s;
}
