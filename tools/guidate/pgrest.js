// Supabase finto per le Attività guidate, con dietro un Postgres vero: le tabelle, le regole e le funzioni sono quelle di
// supabase/attivita-guidate-step79.sql, non una copia scritta a mano. Serve ai test di schermo (tools/screens/guidate.js).
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '../..'), BIN = process.env.PGBIN || (fs.existsSync('/usr/lib/postgresql') ? fs.readdirSync('/usr/lib/postgresql') : []).sort((a, b) => b - a).map(v => `/usr/lib/postgresql/${v}/bin`).find(d => fs.existsSync(d + '/initdb')) || '/usr/lib/postgresql/16/bin';
const TAB = /^(activity_(templates|programs|sessions|logs|benchmarks|progression_proposals|history)|activities|messages|wearable_connections)$/;
function start() {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-')); fs.chmodSync(D, 0o777); const port = 55000 + Math.floor(Math.random() * 5000), root = process.getuid && process.getuid() === 0;
  const as = (c, a) => root ? execFileSync('runuser', ['-u', 'postgres', '--', c, ...a], { stdio: ['ignore', 'ignore', 'pipe'] }) : execFileSync(c, a, { stdio: ['ignore', 'ignore', 'pipe'] });
  as(BIN + '/initdb', ['-D', D + '/db', '-U', 'postgres', '-E', 'UTF8']); as(BIN + '/pg_ctl', ['-D', D + '/db', '-o', `-p ${port} -k ${D} -c listen_addresses='' -c fsync=off`, '-l', D + '/log', '-w', 'start']);
  const psql = (q, f) => execFileSync(BIN + '/psql', ['-h', D, '-p', String(port), '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-At', ...(f ? ['-f', f] : [])], { input: f ? '' : q, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 5e7, env: Object.assign({}, process.env, { PGCLIENTENCODING: 'UTF8' }) }).toString().trim();
  psql('', path.join(ROOT, 'tools/guidate/rls-base.sql')); psql('', path.join(ROOT, 'supabase/attivita-guidate-step79.sql'));
  psql(`alter table public.messages add column if not exists created_at timestamptz default now(), add column if not exists read_at timestamptz, add column if not exists delivered_at timestamptz, add column if not exists kind text default 'text', add column if not exists duration numeric, add column if not exists file_path text, add column if not exists transcript text, add column if not exists sender_type text;
    alter table public.activities add column if not exists max_hr numeric, add column if not exists hidden boolean default false, add column if not exists created_at timestamptz default now();
    create table if not exists public.wearable_connections (user_id uuid, provider text, status text, last_sync_at timestamptz, last_sync timestamptz, last_error text, created_at timestamptz default now());
    grant select, insert, update on public.messages, public.activities, public.wearable_connections to authenticated;`);
  const q = v => v === null || v === undefined ? 'null' : `'${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''")}'`, id = s => { if (!/^[a-z_0-9]+$/.test(s)) throw new Error('colonna ' + s); return s; };
  const rows = s => JSON.parse(psql(`select coalesce(json_agg(x), '[]') from (${s}) x`) || '[]');
  const as_ = (uid, s) => { try { const o = psql(`begin; set local role authenticated; select set_config('request.jwt.claims', ${q({ sub: uid, role: 'authenticated' })}, true) \\g /dev/null\n${s}; commit;`); return { json: o ? JSON.parse(o) : null }; } catch (e) { const m = /ERROR:\s+(.*)/.exec(String(e.stderr)) || [0, String(e.stderr || e)]; return { status: 400, json: { message: m[1], code: 'P0001' } }; } };
  const where = u => { const W = []; for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue; let m = /^(eq|neq|gt|gte|lt|lte|like)\.(.*)$/s.exec(v); if (m) W.push(`${id(k)} ${{ eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like' }[m[1]]} ${q(m[1] === 'like' ? m[2].replace(/\*/g, '%') : m[2])}`); else if ((m = /^in\.\((.*)\)$/s.exec(v))) W.push(`${id(k)} in (${m[1].split(',').map(x => q(x.replace(/^"|"$/g, ''))).join(',') || 'null'})`); else if ((m = /^is\.(null|not\.null)$/.exec(v))) W.push(`${id(k)} is ${m[1].replace('.', ' ')}`); } return W.length ? ' where ' + W.join(' and ') : ''; };
  function rest(uid, method, u, body, one) {
    const t = decodeURIComponent(u.pathname.split('/rest/v1/')[1]); if (t.startsWith('rpc/')) { const f = id(t.slice(4)); return as_(uid, `select to_json(x) from public.${f}(${Object.entries(body || {}).map(([k, v]) => `${id(k)} => ${q(v)}`).join(', ')}) x`); }
    const cols = b => Object.keys(b).map(id); let s;
    if (method === 'GET') { const o = (u.searchParams.get('order') || '').split(',').filter(Boolean).map(x => { const [c, d] = x.split('.'); return id(c) + (d === 'desc' ? ' desc' : ''); }), sel = (u.searchParams.get('select') || '*').split(',').map(c => c === '*' ? c : id(c)).join(','), l = +u.searchParams.get('limit'); s = `select coalesce(json_agg(x), '[]') from (select ${sel} from public.${id(t)}${where(u)}${o.length ? ' order by ' + o.join(', ') : ''}${l ? ' limit ' + l : ''}) x`; }
    else if (method === 'POST') { const L = Array.isArray(body) ? body : [body], K = cols(L[0]), up = u.searchParams.get('on_conflict') || (L[0].id ? 'id' : ''); s = `with r as (insert into public.${id(t)} (${K.join(',')}) values ${L.map(b => `(${K.map(k => q(b[k])).join(',')})`).join(',')}${up ? ` on conflict (${up}) do update set ${K.map(k => `${k} = excluded.${k}`).join(', ')}` : ''} returning *) select json_agg(r) from r`; }
    else if (method === 'PATCH') s = `with r as (update public.${id(t)} set ${cols(body).map(k => `${k} = ${q(body[k])}`).join(', ')}${where(u)} returning *) select coalesce(json_agg(r), '[]') from r`;
    else return { status: 405, json: { message: method } };
    const r = as_(uid, s); if (!r.status && one) r.json = (r.json || [])[0] || null; return r;
  }
  async function wire(p, uid, o = {}) { // o.off(): true = senza rete
    await p.route(/\/rest\/v1\//, async r => { const Q = r.request(), u = new URL(Q.url()), t = decodeURIComponent(u.pathname.split('/rest/v1/')[1]); if (!TAB.test(t) && !/^rpc\/activity_/.test(t)) return r.fallback(); if (o.off && o.off()) return r.abort(); let b = null; try { b = Q.postDataJSON(); } catch (e) {} const x = rest(uid, Q.method(), u, b, (Q.headers()['accept'] || '').includes('pgrst.object')); if (x.status && o.log) o.log.push(t + ': ' + x.json.message); return r.fulfill({ status: x.status || 200, json: x.json }); });
  }
  const stop = () => { try { as(BIN + '/pg_ctl', ['-D', D + '/db', '-m', 'immediate', 'stop']); } catch (e) {} fs.rmSync(D, { recursive: true, force: true }); };
  return { psql, rows, wire, stop, rest };
}
module.exports = { start };
