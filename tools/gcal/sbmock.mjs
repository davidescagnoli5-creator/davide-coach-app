// Supabase finto in memoria per provare la funzione gcal in Node (solo le chiamate che usa).
export const T = {};
const tok = {};
export const setUser = (token, id) => { tok[token] = id; };
class Q {
  constructor(t) { this.t = t; this.f = []; this.op = 'select'; this.one = false; this.lim = null; this.ret = false; }
  select() { if (this.op === 'select') this.op = 'select'; else this.ret = true; return this; }
  eq(k, v) { this.f.push(r => String(r[k]) === String(v)); return this; }
  neq(k, v) { this.f.push(r => String(r[k]) !== String(v)); return this; }
  in(k, v) { this.f.push(r => v.map(String).includes(String(r[k]))); return this; }
  like(k, v) { const re = new RegExp('^' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$'); this.f.push(r => re.test(String(r[k]))); return this; }
  lt(k, v) { this.f.push(r => String(r[k]) < String(v)); return this; } gt(k, v) { this.f.push(r => String(r[k]) > String(v)); return this; }
  lte(k, v) { this.f.push(r => String(r[k]) <= String(v)); return this; } gte(k, v) { this.f.push(r => String(r[k]) >= String(v)); return this; }
  is(k, v) { this.f.push(r => v === null ? r[k] == null : r[k] === v); return this; }
  not(k, o, v) { this.f.push(r => !(o === 'is' && v === null ? r[k] == null : false)); return this; }
  order() { return this; } limit(n) { this.lim = n; return this; } range(a, b) { this.rng = [a, b]; return this; }
  maybeSingle() { this.one = true; return this; } single() { this.one = true; return this; }
  insert(rows) { this.op = 'insert'; this.rows = [].concat(rows); return this; }
  upsert(rows, o) { this.op = 'upsert'; this.rows = [].concat(rows); this.key = ((o && o.onConflict) || 'id').split(','); return this; }
  update(p) { this.op = 'update'; this.patch = p; return this; }
  delete() { this.op = 'delete'; return this; }
  run() {
    const L = T[this.t] = T[this.t] || []; const m = r => this.f.every(f => f(r));
    if (this.op === 'insert') { const out = this.rows.map(r => { const x = { id: L.length + 1, ...r }; L.push(x); return x; }); return { data: this.one ? out[0] : out, error: null }; }
    if (this.op === 'upsert') { this.rows.forEach(r => { const i = L.findIndex(x => this.key.every(k => String(x[k]) === String(r[k]))); if (i >= 0) L[i] = { ...L[i], ...r }; else L.push({ ...r }); }); return { data: null, error: null }; }
    if (this.op === 'update') { L.filter(m).forEach(r => Object.assign(r, this.patch)); return { data: null, error: null }; }
    if (this.op === 'delete') { for (let i = L.length - 1; i >= 0; i--) if (m(L[i])) L.splice(i, 1); return { data: null, error: null }; }
    let out = L.filter(m); if (this.rng) out = out.slice(this.rng[0], this.rng[1] + 1); if (this.lim) out = out.slice(0, this.lim);
    return { data: this.one ? (out[0] || null) : out.map(r => ({ ...r })), error: null };
  }
  then(a, b) { try { return Promise.resolve(this.run()).then(a, b); } catch (e) { return Promise.reject(e).then(a, b); } }
}
export function createClient() {
  return { from: t => new Q(t), auth: { getUser: async t => tok[t] ? { data: { user: { id: tok[t], email: tok[t] + '@x' } }, error: null } : { data: { user: null }, error: { message: 'token' } } } };
}
