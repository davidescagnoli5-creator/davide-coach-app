// Edge Function "push" (verify_jwt: false). La chiamano i trigger del database (push_event) a ogni evento.
// Rilegge la riga con la service role, decide chi avvisare, rispetta profiles.prefs.push, aggiorna il numero sull'icona
// (push_state) e invia Web Push (VAPID) e, se configurato, FCM per l'app Android. Un evento si invia una volta sola (push_log).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const APP = 'https://app-salute-davide.vercel.app';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const cut = (s: string, n = 140) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

let CFG: Record<string, string> | null = null;
async function cfg(): Promise<Record<string, string>> { if (CFG) return CFG; const { data } = await sb.from('push_cfg').select('k,v'); const c: Record<string, string> = Object.fromEntries((data || []).map((r: any) => [r.k, r.v])); CFG = c; return c; }
const names: Record<string, any> = {};
async function prof(id: string) { if (!id) return null; if (names[id]) return names[id]; const { data } = await sb.from('profiles').select('id,name,role,pro_id,prefs').eq('id', id).maybeSingle(); return (names[id] = data); }

type Msg = { to: string[]; title: string; body: string; url: string; tag: string };
async function plan(t: string, op: string, r: any): Promise<Msg | null> {
  if (t === 'messages') {
    const to = r.sender === r.client_id ? r.pro_id : r.client_id, s = await prof(r.sender);
    const b = r.kind === 'audio' ? '🎤 Messaggio vocale' : r.kind === 'file' ? '📎 ' + (r.file_name || 'File') : r.body;
    return { to: [to], title: s?.name || 'Nuovo messaggio', body: cut(b), url: '/#messaggi', tag: 'chat-' + r.sender };
  }
  if (t === 'map_notes') {
    if (op === 'INSERT') { const fromPro = r.author === r.pro_id, c = await prof(r.client_id);
      return { to: [fromPro ? r.client_id : r.pro_id], title: fromPro ? 'Il coach ha scritto sulla tua mappa' : `${c?.name || 'Cliente'}: ${r.kind === 'proposal' ? 'proposta sulla mappa' : 'commento sulla mappa'}`, body: cut(r.body), url: '/#mappa', tag: 'map-' + r.id }; }
    if (r.status === 'approved' || r.status === 'rejected') return { to: [r.client_id], title: r.status === 'approved' ? 'Proposta approvata dal coach' : 'Proposta non approvata', body: cut(r.reply || r.body), url: '/#mappa', tag: 'map-' + r.id };
    if (r.reply) return { to: [r.client_id], title: 'Il coach ha risposto sulla mappa', body: cut(r.reply), url: '/#mappa', tag: 'map-' + r.id };
    return null;
  }
  if (t === 'com_posts') {
    const { data: cl } = await sb.from('profiles').select('id,prefs').eq('pro_id', r.pro_id);
    let ids = (cl || []).filter((p: any) => p.prefs && p.prefs.community === true).map((p: any) => p.id);
    if (r.group_id != null) {
      const { data: gs } = await sb.from('client_groups').select('id').or(`id.eq.${r.group_id},parent_id.eq.${r.group_id}`);
      const { data: gm } = await sb.from('group_members').select('client_id').in('group_id', (gs || []).map((g: any) => g.id));
      const ok = new Set((gm || []).map((m: any) => m.client_id)); ids = ids.filter((i: string) => ok.has(i));
    }
    ids.push(r.pro_id);
    return { to: ids.filter((i: string) => i !== r.author), title: `${r.author_name || 'Community'} ha pubblicato`, body: cut(r.body || 'Foto o video'), url: '/#community', tag: 'com-' + r.id };
  }
  if (t === 'com_comments') {
    const { data: p } = await sb.from('com_posts').select('author').eq('id', r.post_id).maybeSingle();
    return p && p.author !== r.author ? { to: [p.author], title: `${r.author_name || 'Qualcuno'} ha commentato il tuo post`, body: cut(r.body), url: '/#community', tag: 'comc-' + r.post_id } : null;
  }
  if (t === 'posts') {
    const { data: cl } = await sb.from('profiles').select('id').eq('pro_id', r.pro_id); let ids = (cl || []).map((p: any) => p.id);
    if (Array.isArray(r.groups) && r.groups.length) {
      const { data: gs } = await sb.from('client_groups').select('id,parent_id'); const all = new Set<number>(r.groups);
      (gs || []).forEach((g: any) => { if (all.has(g.parent_id)) all.add(g.id); });
      const { data: gm } = await sb.from('group_members').select('client_id').in('group_id', [...all]); const ok = new Set((gm || []).map((m: any) => m.client_id)); ids = ids.filter((i: string) => ok.has(i));
    }
    return { to: ids, title: 'Bacheca: ' + cut(r.title, 60), body: cut(r.body || ''), url: '/#bacheca', tag: 'board-' + r.id };
  }
  if (t === 'form_assign') return { to: [r.client_id], title: 'Nuovo questionario dal coach', body: cut(r.title), url: '/#anamnesi', tag: 'form-' + r.id };
  if (t === 'workout_logs') { const c = await prof(r.client_id); return { to: [r.pro_id], title: `${c?.name || 'Un cliente'} ha completato un allenamento`, body: cut(r.name || ''), url: '/#allenamento', tag: 'wl-' + r.id }; }
  if (t === 'workouts') return { to: [r.client_id], title: 'Nuova scheda di allenamento', body: cut(r.name), url: '/#allenamento', tag: 'wk-' + r.id };
  if (t === 'feedback') { // idee e segnalazioni: nuove → amministratore; risposta o stato → chi le ha inviate
    const K: any = { idea: 'Proposta', feature: 'Nuova funzione', bug: 'Errore' }, ST: any = { new: 'ricevuta', planned: 'in programma', doing: 'in lavorazione', done: 'fatta', rejected: 'non prevista' };
    if (op === 'INSERT') { const C = await cfg(); if (!C.admin_id || C.admin_id === r.user_id) return null; const u = await prof(r.user_id);
      return { to: [C.admin_id], title: `${K[r.kind] || 'Segnalazione'} da ${u?.name || 'un utente'}${r.role === 'pro' ? ' (coach)' : ''}`, body: cut(r.title + (r.body ? ': ' + r.body : '')), url: '/#idee', tag: 'fb-' + r.id }; }
    return { to: [r.user_id], title: `La tua segnalazione è ${ST[r.status] || 'aggiornata'}`, body: cut(r.reply || r.title), url: '/#idee', tag: 'fb-' + r.id };
  }
  if (t === 'feedback_msgs') { // conversazione dentro una segnalazione: admin ↔ chi l'ha aperta
    const C = await cfg(); const { data: f } = await sb.from('feedback').select('id,user_id,title').eq('id', r.feedback_id).maybeSingle(); if (!f) return null;
    const fromAdmin = r.sender === C.admin_id, to = fromAdmin ? f.user_id : C.admin_id; if (!to || to === r.sender) return null;
    const u = fromAdmin ? null : await prof(r.sender);
    return { to: [to], title: fromAdmin ? `Davide ti ha risposto: ${cut(f.title, 60)}` : `${u?.name || 'Un utente'} su: ${cut(f.title, 60)}`, body: cut(r.body || ((r.files || []).length ? 'Ha inviato un allegato' : '')), url: '/#idee', tag: 'fb-' + f.id };
  }
  if (t === 'points' && r.kind === 'bonus') return { to: [r.user_id], title: `Il coach ti ha dato +${r.pts} punti`, body: cut(String(r.ref || '').split('|')[1] || ''), url: '/#mappa', tag: 'pt-' + r.id };
  return null;
}

// FCM HTTP v1 (solo se in push_cfg c'è fcm_sa = JSON del service account Firebase)
let fcmTok: { t: string; exp: number } | null = null;
const b64u = (b: ArrayBuffer | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function fcmToken(sa: any) {
  if (fcmTok && fcmTok.exp > Date.now() + 60e3) return fcmTok.t;
  const now = Math.floor(Date.now() / 1000), head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''); const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claim));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${head}.${claim}.${b64u(sig)}` });
  const j = await r.json(); fcmTok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3000) * 1000 }; return fcmTok.t;
}

async function send(m: Msg) {
  const C = await cfg(); const out = { web: 0, fcm: 0, gone: 0, err: [] as string[] };
  if (C.vapid_public && C.vapid_private) webpush.setVapidDetails(C.vapid_subject || 'mailto:noreply@example.com', C.vapid_public, C.vapid_private);
  const to = [...new Set(m.to.filter(Boolean))]; if (!to.length) return out;
  const { data: ps } = await sb.from('profiles').select('id,prefs').in('id', to);
  const on = (ps || []).filter((p: any) => !p.prefs || p.prefs.push !== false).map((p: any) => p.id); if (!on.length) return out;
  const { data: subs } = await sb.from('push_subs').select('*').in('user_id', on); if (!subs || !subs.length) return out;
  const badge: Record<string, number> = {};
  for (const u of new Set(subs.map((s: any) => s.user_id))) {
    const { data: st } = await sb.from('push_state').select('unread').eq('user_id', u).maybeSingle(); const n = ((st && st.unread) || 0) + 1;
    await sb.from('push_state').upsert({ user_id: u, unread: n, updated_at: new Date().toISOString() }); badge[u as string] = n;
  }
  const sa = C.fcm_sa ? JSON.parse(C.fcm_sa) : null;
  await Promise.all(subs.map(async (s: any) => {
    const payload = { title: m.title, body: m.body, url: m.url, tag: m.tag, badge: badge[s.user_id] || 1 };
    try {
      if (s.kind === 'web') { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency: 'high' }); out.web++; }
      else if (s.kind === 'fcm' && sa) {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + await fcmToken(sa), 'content-type': 'application/json' },
          body: JSON.stringify({ message: { token: s.endpoint, notification: { title: m.title, body: m.body }, data: { url: m.url, badge: String(payload.badge) }, android: { priority: 'high', notification: { tag: m.tag, notification_count: payload.badge, channel_id: 'default' } } } }) });
        if (r.status === 404 || r.status === 400) { const j = await r.json().catch(() => ({})); if (/UNREGISTERED|INVALID_ARGUMENT/.test(JSON.stringify(j))) { await sb.from('push_subs').delete().eq('id', s.id); out.gone++; } else out.err.push(JSON.stringify(j).slice(0, 200)); }
        else if (!r.ok) out.err.push('fcm ' + r.status); else out.fcm++;
      }
    } catch (e: any) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) { await sb.from('push_subs').delete().eq('id', s.id); out.gone++; } else out.err.push(String(e?.message || e).slice(0, 160));
    }
  }));
  return out;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const u = new URL(req.url);
    if (req.method === 'GET' && u.searchParams.has('gs')) { // configurazione client Firebase per la build dell'app Android (non segreta)
      const C = await cfg(); if (!C.fcm_gs) return new Response('', { status: 404, headers: CORS });
      return new Response(C.fcm_gs, { headers: { 'content-type': 'application/json', ...CORS } });
    }
    if (req.method === 'GET') { // diagnosi: configurazione presente, nessun dato personale
      const C = await cfg(); const { count } = await sb.from('push_subs').select('id', { count: 'exact', head: true });
      const { count: fc } = await sb.from('push_subs').select('id', { count: 'exact', head: true }).eq('kind', 'fcm');
      return J({ ok: true, vapid: !!(C.vapid_public && C.vapid_private), fcm: !!C.fcm_sa, gs: !!C.fcm_gs, admin: !!C.admin_id, subs: count || 0, fcm_subs: fc || 0 });
    }
    const b = await req.json().catch(() => ({}));
    if (b.setup) { // collegamento Firebase dall'app: solo l'account amministratore (push_cfg.admin_id)
      const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const { data } = await sb.auth.getUser(tok);
      const C = await cfg(); if (!data?.user || !C.admin_id || data.user.id !== C.admin_id) return J({ ok: false, error: 'solo l\'amministratore' }, 403);
      const rows: { k: string; v: string }[] = [];
      for (const f of [b.setup.a, b.setup.b]) {
        if (!f) continue; let j: any; try { j = typeof f === 'string' ? JSON.parse(f) : f; } catch { return J({ ok: false, error: 'file non leggibile' }, 400); }
        if (j.type === 'service_account' && j.private_key && j.client_email && j.project_id) rows.push({ k: 'fcm_sa', v: JSON.stringify(j) });
        else if (j.project_info && Array.isArray(j.client)) {
          if (!j.client.some((c: any) => c?.client_info?.android_client_info?.package_name === 'com.davidecoach.app')) return J({ ok: false, error: 'google-services.json senza il pacchetto com.davidecoach.app' }, 400);
          rows.push({ k: 'fcm_gs', v: JSON.stringify(j) });
        } else return J({ ok: false, error: 'file non riconosciuto: servono google-services.json o la chiave dell\'account di servizio' }, 400);
      }
      if (!rows.length) return J({ ok: false, error: 'nessun file' }, 400);
      const { error } = await sb.from('push_cfg').upsert(rows, { onConflict: 'k' }); if (error) return J({ ok: false, error: error.message }, 500);
      CFG = null; const N = await cfg(); return J({ ok: true, fcm: !!N.fcm_sa, gs: !!N.fcm_gs });
    }
    if (b.test && typeof b.test === 'string') { // prova: invia una notifica a chi l'ha chiesta, solo se ha un token valido
      const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const { data } = await sb.auth.getUser(tok);
      if (!data?.user || data.user.id !== b.test) return J({ ok: false, error: 'non autorizzato' }, 401);
      return J({ ok: true, sent: await send({ to: [b.test], title: 'Notifiche attive', body: 'Da ora ricevi qui gli avvisi di Davide Coach.', url: '/#oggi', tag: 'test' }) });
    }
    const t = String(b.t || ''), op = String(b.op || 'INSERT'), id = b.id;
    if (!t || id == null) return J({ ok: false, error: 'evento vuoto' }, 400);
    if (!['messages','map_notes','com_posts','com_comments','posts','form_assign','workout_logs','workouts','points','feedback','feedback_msgs'].includes(t)) return J({ ok: false, error: 'tabella non ammessa' }, 400);
    const { data: row } = await sb.from(t).select('*').eq('id', id).maybeSingle(); // la riga vera, non quella ricevuta
    if (!row) return J({ ok: false, error: 'riga assente' });
    const key = `${t}:${id}:${op}:${row.status || ''}:${row.reply ? 1 : 0}`;
    const { error: dup } = await sb.from('push_log').insert({ k: key }); if (dup) return J({ ok: true, skip: 'già inviata' });
    const m = await plan(t, op, row); if (!m) return J({ ok: true, skip: 'nessun destinatario' });
    return J({ ok: true, sent: await send(m) });
  } catch (e: any) { return J({ ok: false, error: String(e?.message || e).slice(0, 200) }, 500); }
});
