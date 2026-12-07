// Edge Function "flows" (verify_jwt: false): motore delle automazioni costruite dal coach.
// POST { action: 'tick' } con header x-flows-key (pg_cron ogni 10 minuti): inneschi + avanzamento di tutti i flussi.
// POST { action: 'run' } con il token del coach: fa partire subito i passi in attesa dei suoi flussi (dopo un avvio manuale).
// Nodo: { t: 'wait', days, hours } | { t: 'msg', text } | { t: 'form', form_id } | { t: 'task', text, due_days }
//       | { t: 'tag', ctype } | { t: 'note', text } | { t: 'if', cond: {...}, yes: [...], no: [...] }
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-flows-key', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const DAY = 864e5;
const isoD = (t: number) => new Date(t).toISOString().slice(0, 10);
const romeToday = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Rome' }));

type Node = any; type Flow = { id: number; pro_id: string; name: string; trigger: any; steps: Node[]; activated_at: string | null };

/* ---------- posizione dentro l'albero dei passi: [i] oppure [i, 'yes', j, ...] ---------- */
function listAt(steps: Node[], pos: any[]): Node[] | null { let L = steps; for (let i = 0; i < pos.length - 1; i += 2) { const n = L[pos[i]]; if (!n || n.t !== 'if') return null; L = n[pos[i + 1]] || []; } return L; }
function nodeAt(steps: Node[], pos: any[]) { const L = listAt(steps, pos); return L ? L[pos[pos.length - 1]] : undefined; }
function next(steps: Node[], pos: any[]): any[] | null { // passo successivo, risalendo dai rami finiti
  let p = pos.slice();
  while (p.length) { const L = listAt(steps, p); const i = p[p.length - 1] + 1; if (L && i < L.length) { p[p.length - 1] = i; return p; } if (p.length < 3) return null; p = p.slice(0, -2); }
  return null;
}

async function name(id: string) { const { data } = await db.from('profiles').select('name').eq('id', id).maybeSingle(); return (data?.name || '').split(' ')[0] || ''; }
async function cond(c: any, run: any): Promise<boolean> {
  const cid = run.client_id, since = new Date(Date.now() - (+c.days || 7) * DAY).toISOString();
  if (c.type === 'workout_in') { const { count } = await db.from('workout_logs').select('id', { count: 'exact', head: true }).eq('client_id', cid).gte('done_at', since); return (count || 0) >= (+c.min || 1); }
  if (c.type === 'diary_in') { const { count } = await db.from('food_diary').select('client_id', { count: 'exact', head: true }).eq('client_id', cid).gte('day', since.slice(0, 10)); return (count || 0) >= (+c.min || 1); }
  if (c.type === 'replied') { const { count } = await db.from('messages').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('sender', cid).gte('created_at', since); return (count || 0) > 0; }
  if (c.type === 'form_done') { let q = db.from('form_assign').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('status', 'done').gte('done_at', since); if (c.form_id) q = q.eq('form_id', +c.form_id); const { count } = await q; return (count || 0) > 0; }
  if (c.type === 'ctype') { const { data } = await db.from('coach_clients').select('ctype').eq('client_id', cid).maybeSingle(); return (data?.ctype || '').toLowerCase() === String(c.value || '').toLowerCase(); }
  if (c.type === 'sub_active') { const { count } = await db.from('client_subs').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('status', 'active'); return (count || 0) > 0; }
  if (c.type === 'has_plan') { const { count } = await db.from('meal_plans').select('client_id', { count: 'exact', head: true }).eq('client_id', cid); return (count || 0) > 0; }
  return false;
}
async function exec(n: Node, run: any, f: Flow): Promise<string> {
  const cid = run.client_id, pro = f.pro_id;
  const fill = async (s: string) => String(s || '').replaceAll('{nome}', await name(cid));
  if (n.t === 'msg') { const body = (await fill(n.text)).trim(); if (!body) return 'messaggio vuoto'; const r = await db.from('messages').insert({ client_id: cid, pro_id: pro, sender: pro, body }); return r.error ? 'errore: ' + r.error.message : 'messaggio inviato'; }
  if (n.t === 'form') { const { data: fm } = await db.from('forms').select('*').eq('id', +n.form_id).eq('pro_id', pro).maybeSingle(); if (!fm) return 'questionario non trovato';
    const r = await db.from('form_assign').insert({ form_id: fm.id, pro_id: pro, client_id: cid, title: fm.title, kind: fm.kind, intro: fm.intro || '', questions: fm.questions || [], due_date: isoD(Date.now() + 3 * DAY) }); return r.error ? 'errore: ' + r.error.message : 'questionario «' + fm.title + '» assegnato'; }
  if (n.t === 'task') { const r = await db.from('client_tasks').insert({ pro_id: pro, client_id: cid, title: (await fill(n.text)).slice(0, 200) || 'Azione da automazione', due: n.due_days != null && n.due_days !== '' ? isoD(Date.now() + +n.due_days * DAY) : null }); return r.error ? 'errore: ' + r.error.message : 'azione creata per il coach'; }
  if (n.t === 'note') { const r = await db.from('client_events').insert({ pro_id: pro, client_id: cid, kind: 'Automazione', title: (await fill(n.text)).slice(0, 200) || f.name }); return r.error ? 'errore: ' + r.error.message : 'nota aggiunta'; }
  if (n.t === 'tag') { const r = await db.from('coach_clients').upsert({ client_id: cid, pro_id: pro, ctype: String(n.ctype || '').slice(0, 60), updated_at: new Date().toISOString() }, { onConflict: 'client_id' }); return r.error ? 'errore: ' + r.error.message : 'tipologia: ' + (n.ctype || '–'); }
  return 'passo sconosciuto';
}

/* ---------- avanzamento di un cliente dentro un flusso ---------- */
async function advance(run: any, f: Flow) {
  let pos: any[] | null = run.pos, wake = Date.now(), log: any[] = Array.isArray(run.log) ? run.log.slice(-40) : [], status = 'running';
  for (let guard = 0; guard < 60; guard++) {
    if (!pos) { status = 'done'; break; }
    const n = nodeAt(f.steps, pos); if (!n) { status = 'done'; break; }
    if (n.t === 'wait') {
      const ms = ((+n.days || 0) * DAY) + ((+n.hours || 0) * 3600e3);
      // l'attesa sposta il cliente al passo dopo e lo "sveglia" più tardi
      wake = Date.now() + Math.max(ms, 60e3); log.push({ at: new Date().toISOString(), p: pos, r: `attesa ${n.days || 0} g ${n.hours || 0} h` }); pos = next(f.steps, pos); break;
    }
    if (n.t === 'if') { const ok = await cond(n.cond || {}, run); log.push({ at: new Date().toISOString(), p: pos, r: ok ? 'condizione: sì' : 'condizione: no' });
      const br = ok ? 'yes' : 'no'; pos = (n[br] || []).length ? [...pos, br, 0] : next(f.steps, pos); continue; }
    const r = await exec(n, run, f); log.push({ at: new Date().toISOString(), p: pos, r });
    pos = next(f.steps, pos);
  }
  if (!pos && status === 'running') status = 'done';
  await db.from('flow_runs').update({ pos: pos || run.pos, wake_at: new Date(wake).toISOString(), status, log, updated_at: new Date().toISOString() }).eq('id', run.id);
}

/* ---------- inneschi ---------- */
async function clientsOf(pro: string) {
  const { data: cl } = await db.from('profiles').select('id,name,created_at,info').eq('pro_id', pro);
  const { data: cc } = await db.from('coach_clients').select('client_id,active').eq('pro_id', pro);
  const off = new Set((cc || []).filter((x: any) => x.active === false).map((x: any) => x.client_id));
  return (cl || []).filter((c: any) => !off.has(c.id));
}
async function triggers(f: Flow): Promise<{ client_id: string; ref: string }[]> {
  const t = f.trigger || {}, out: { client_id: string; ref: string }[] = []; const since = new Date(Math.max(Date.parse(f.activated_at || '') || 0, Date.now() - 2 * DAY)).toISOString();
  const days = +t.days || 7; const today = romeToday(); const td = isoD(+today - today.getTimezoneOffset() * 6e4);
  if (t.type === 'manual') return out;
  const C = await clientsOf(f.pro_id); const ids = C.map((c: any) => c.id); if (!ids.length) return out;
  if (t.type === 'new_client') C.filter((c: any) => c.created_at >= since).forEach((c: any) => out.push({ client_id: c.id, ref: 'new' }));
  else if (t.type === 'birthday') C.filter((c: any) => c.info?.nascita && String(c.info.nascita).slice(5, 10) === td.slice(5, 10)).forEach((c: any) => out.push({ client_id: c.id, ref: 'b' + td.slice(0, 4) }));
  else if (t.type === 'workout_done') { const { data } = await db.from('workout_logs').select('id,client_id').in('client_id', ids).gte('done_at', since); (data || []).forEach((l: any) => out.push({ client_id: l.client_id, ref: 'w' + l.id })); }
  else if (t.type === 'form_done') { let q = db.from('form_assign').select('id,client_id').in('client_id', ids).eq('status', 'done').gte('done_at', since); if (t.form_id) q = q.eq('form_id', +t.form_id); const { data } = await q; (data || []).forEach((x: any) => out.push({ client_id: x.client_id, ref: 'f' + x.id })); }
  else if (t.type === 'photo_added') { const { data } = await db.from('progress_photos').select('client_id,taken_on').in('client_id', ids).gte('created_at', since); (data || []).forEach((x: any) => out.push({ client_id: x.client_id, ref: 'p' + x.taken_on })); }
  else if (t.type === 'inactive' || t.type === 'never_started') {
    const lim = new Date(Date.now() - days * DAY).toISOString();
    for (const c of C) {
      if (c.created_at > lim) continue;
      const [{ data: l }, { data: d }, { data: m }] = await Promise.all([
        db.from('workout_logs').select('done_at').eq('client_id', c.id).order('done_at', { ascending: false }).limit(1),
        db.from('food_diary').select('day').eq('client_id', c.id).order('day', { ascending: false }).limit(1),
        db.from('messages').select('created_at').eq('client_id', c.id).eq('sender', c.id).order('created_at', { ascending: false }).limit(1)]);
      const last = [l?.[0]?.done_at, d?.[0]?.day, m?.[0]?.created_at].filter(Boolean).sort().pop();
      if (t.type === 'never_started' && !l?.length && !d?.length) out.push({ client_id: c.id, ref: 'n' });
      if (t.type === 'inactive' && last && last < lim) out.push({ client_id: c.id, ref: 'i' + String(last).slice(0, 10) });
    }
  }
  else if (t.type === 'program_end') { const { data } = await db.from('workouts').select('client_id,start_date,weeks,archived').in('client_id', ids).not('start_date', 'is', null);
    (data || []).forEach((w: any) => { if (w.archived || !(w.weeks > 0)) return; const end = isoD(Date.parse(w.start_date) + w.weeks * 7 * DAY); const left = (Date.parse(end) - Date.parse(td)) / DAY; if (left >= 0 && left <= days) out.push({ client_id: w.client_id, ref: 'e' + end }); }); }
  else if (t.type === 'sub_end') { const { data } = await db.from('client_subs').select('client_id,end_date').in('client_id', ids).eq('status', 'active').not('end_date', 'is', null);
    (data || []).forEach((s: any) => { const left = (Date.parse(s.end_date) - Date.parse(td)) / DAY; if (left >= 0 && left <= days) out.push({ client_id: s.client_id, ref: 's' + s.end_date }); }); }
  return out;
}

async function tick(pro?: string) {
  let fq = db.from('flows').select('*').eq('active', true); if (pro) fq = fq.eq('pro_id', pro);
  const { data: flows } = await fq; const F: Record<number, Flow> = {}; let started = 0, moved = 0;
  for (const f of (flows || []) as Flow[]) {
    F[f.id] = f; if (pro) continue; // l'avvio manuale non rifà gli inneschi
    try { const T = await triggers(f); if (T.length) { const { data } = await db.from('flow_runs').upsert(T.map(x => ({ flow_id: f.id, pro_id: f.pro_id, client_id: x.client_id, ref: x.ref, pos: [0] })), { onConflict: 'flow_id,client_id,ref', ignoreDuplicates: true }).select('id'); started += (data || []).length; } }
    catch (e) { console.error('innesco', f.id, e); }
  }
  let rq = db.from('flow_runs').select('*').eq('status', 'running').lte('wake_at', new Date().toISOString()).order('wake_at').limit(300); if (pro) rq = rq.eq('pro_id', pro);
  const { data: runs } = await rq;
  for (const r of runs || []) {
    let f = F[r.flow_id]; if (!f) { const { data } = await db.from('flows').select('*').eq('id', r.flow_id).maybeSingle(); if (!data || !data.active) continue; f = F[r.flow_id] = data; }
    try { await advance(r, f); moved++; } catch (e) { console.error('passo', r.id, e); await db.from('flow_runs').update({ status: 'failed', log: [...(r.log || []), { at: new Date().toISOString(), r: 'errore: ' + String(e) }] }).eq('id', r.id); }
  }
  return { flows: (flows || []).length, started, moved };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let b: any = {}; try { b = await req.json(); } catch (_) {}
  if (b.action === 'tick') {
    const { data } = await db.from('push_cfg').select('v').eq('k', 'flows_key').maybeSingle();
    if (!data?.v || req.headers.get('x-flows-key') !== data.v) return J({ error: 'non autorizzato' }, 401);
    return J(await tick());
  }
  if (b.action === 'run') {
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + tok } }, auth: { persistSession: false } });
    const { data: { user } } = await u.auth.getUser(tok); if (!user) return J({ error: 'accedi' }, 401);
    const { data: p } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle(); if (p?.role !== 'pro') return J({ error: 'solo coach' }, 403);
    return J(await tick(user.id));
  }
  return J({ ok: true, info: 'motore automazioni' });
});
