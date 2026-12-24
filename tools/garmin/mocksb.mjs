// mock minimale di supabase-js con tabelle in memoria
export const T = { push_cfg: [], wearable_connections: [], wearable_tokens: [], wearable_metrics: [], health_days: [], activity_details: [], activities: [] };
export const USERS = { 'tok-davide': { id: 'u-admin' }, 'tok-andrea': { id: 'u-andrea' } };
let idc = 1;
class Q {
  constructor(t) { this.t = t; this.f = []; this.op = 'select'; this.one = false; }
  select() { if (this.op === 'select') this.op = 'select'; this.ret = true; return this; }
  eq(c, v) { this.f.push(r => r[c] === v); return this; }
  neq(c, v) { this.f.push(r => r[c] !== v); return this; }
  like(c, v) { const re = new RegExp('^' + v.replace(/%/g, '.*') + '$'); this.f.push(r => re.test(r[c])); return this; }
  in(c, v) { this.f.push(r => v.includes(r[c])); return this; }
  gte(c, v) { this.f.push(r => r[c] >= v); return this; }
  order() { return this; } limit() { return this; }
  maybeSingle() { this.one = 'maybe'; return this; } single() { this.one = 'single'; return this; }
  upsert(rows, o) { this.op = 'upsert'; this.rows = Array.isArray(rows) ? rows : [rows]; this.conf = (o && o.onConflict || 'id').split(','); this.ign = o && o.ignoreDuplicates; return this; }
  update(v) { this.op = 'update'; this.v = v; return this; }
  delete() { this.op = 'delete'; return this; }
  then(res, rej) { try { res(this.run()); } catch (e) { rej(e); } }
  run() { const tb = T[this.t]; const m = r => this.f.every(f => f(r));
    if (this.op === 'upsert') { const out = []; for (const r of this.rows) { const ex = tb.find(x => this.conf.every(c => x[c] === r[c])); if (ex) { if (!this.ign) Object.assign(ex, r); out.push(ex); } else { const n = { id: 'id' + (idc++), ...r }; tb.push(n); out.push(n); } }
      return { data: this.one ? out[0] : out, error: null }; }
    if (this.op === 'update') { tb.filter(m).forEach(r => Object.assign(r, this.v)); return { data: null, error: null }; }
    if (this.op === 'delete') { for (let i = tb.length - 1; i >= 0; i--) if (m(tb[i])) tb.splice(i, 1); return { data: null, error: null }; }
    const rs = tb.filter(m).map(r => ({ ...r })); return { data: this.one ? (rs[0] || null) : rs, error: null }; }
}
export function createClient(url, key, opts) {
  const tok = opts?.global?.headers?.Authorization?.replace('Bearer ', '');
  return { from: t => new Q(t), auth: { getUser: async (t) => ({ data: { user: USERS[t] || null } }) } };
}
