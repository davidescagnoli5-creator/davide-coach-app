// Avvisi del coach fuori dall'app: segnali (stesso calcolo dell'app, signals.js) ed eventi
// (messaggi, questionari compilati, allenamenti, richieste di appuntamento, mappe) su push, email, Telegram, WhatsApp.
// Chiamata da pg_cron ogni 10 minuti (action "tick", chiave x-notify-key) e dall'app (status, test, tg-unlink).
// Preferenze in profiles.prefs.notify: ch (categoria → canali), when (subito/riepilogo, ore, giorni, non disturbare), email, wa, tgCode, names.
// Push per messaggi, allenamenti e mappe le manda già la funzione "push": qui solo push per segnali, questionari e agenda.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import './signals.js';
const S: any = (globalThis as any).SIGNALS;

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const APP = 'https://app-salute-davide.vercel.app';
const DAY = 864e5;

let CFG: Record<string, string> | null = null;
async function cfg() { if (CFG) return CFG; const { data } = await sb.from('push_cfg').select('k,v'); CFG = Object.fromEntries((data || []).map((r: any) => [r.k, r.v])); return CFG!; }
const providers = (C: Record<string, string>) => ({ email: !!C.resend_key, tg: !!(C.tg_token && C.tg_bot), wa: !!(C.wa_token && C.wa_phone_id) });

const CH_DEF = { push: true, email: false, tg: false, wa: false };
const chOf = (p: any, c: string) => Object.assign({}, CH_DEF, (p.ch || {})[c] || {});
const SIGCH: Record<string, string> = { op: 'sig_op', ad: 'sig_ad', com: 'sig_com', sal: 'sig_sal' };
const PAIN = /(dolore|fastidio|infortun|fitta|bruciore|strappo|gonfiore|formicol|intorpid|mi fa male|fa male)/i;
const LAB: Record<string, string> = { sig_op: 'segnali operativi', sig_ad: 'segnali di aderenza', sig_com: 'segnali di comunicazione', sig_sal: 'segnali di salute', messaggi: 'messaggi', questionari: 'questionari compilati', allenamenti: 'allenamenti completati', agenda: 'richieste di appuntamento', mappe: 'novità su mappe e community' };
const URL_OF: Record<string, string> = { messaggi: '/#messaggi', questionari: '/#anamnesi', allenamenti: '/#allenamento', agenda: '/#agenda', mappe: '/#mappa' };

// ora locale del coach (Europe/Rome se non indicato)
function local(tz: string, t = Date.now()) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Europe/Rome', hour: '2-digit', minute: '2-digit', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23' });
  const p: any = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { hm: `${p.hour}:${p.minute}`, min: +p.hour * 60 + +p.minute, day: `${p.year}-${p.month}-${p.day}`, wd };
}
const toMin = (s: string) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
function quiet(w: any, L: any) { const q = w.quiet; if (!q || !q.on) return false; const a = toMin(q.from), b = toMin(q.to); return a <= b ? L.min >= a && L.min < b : L.min >= a || L.min < b; }

/* ---------- canali ---------- */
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
async function sendPush(uid: string, title: string, body: string, url: string, tag: string) {
  const C = await cfg(); let n = 0;
  if (C.vapid_public && C.vapid_private) webpush.setVapidDetails(C.vapid_subject || 'mailto:noreply@example.com', C.vapid_public, C.vapid_private);
  const { data: p } = await sb.from('profiles').select('prefs').eq('id', uid).maybeSingle(); if (p && p.prefs && p.prefs.push === false) return 0;
  const { data: subs0 } = await sb.from('push_subs').select('*').eq('user_id', uid);
  // telefono del professionista legato al profilo pro anche con un altro account aperto (push_keep, Davide 16/12)
  const { data: keep } = await sb.from('push_keep').select('user_id,endpoint,kind').eq('user_id', uid);
  const subs: any[] = [...(subs0 || [])]; for (const k of (keep || [])) if (!subs.some((s: any) => s.endpoint === k.endpoint)) subs.push({ ...k, id: null, keep: true });
  if (!subs.length) return 0;
  const sa = C.fcm_sa ? JSON.parse(C.fcm_sa) : null;
  const expo = subs.filter((s: any) => s.kind === 'expo');
  if (expo.length) { try { const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(expo.map((s: any) => ({ to: s.endpoint, title, body, sound: 'default', channelId: 'default', data: { url } }))) }); if (r.ok) n += expo.length; } catch (_) {} }
  for (const s of subs.filter((s: any) => s.kind !== 'expo')) {
    try {
      if (s.kind === 'web') { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url, tag }), { TTL: 86400, urgency: 'high' }); n++; }
      else if (s.kind === 'fcm' && sa) {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + await fcmToken(sa), 'content-type': 'application/json' },
          body: JSON.stringify({ message: { token: s.endpoint, notification: { title, body }, data: { url }, android: { priority: 'high', notification: { tag, channel_id: 'default' } } } }) });
        if (r.ok) n++;
      }
    } catch (e: any) { if (e && (e.statusCode === 404 || e.statusCode === 410)) { if (s.keep) await sb.from('push_keep').delete().eq('user_id', uid).eq('endpoint', s.endpoint); else await sb.from('push_subs').delete().eq('id', s.id); } }
  }
  return n;
}
async function sendEmail(to: string, subject: string, text: string) {
  const C = await cfg(); if (!C.resend_key || !to) return false;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#0b0d12">${text.split('\n').map(l => l ? `<p style="margin:0 0 8px">${l.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' } as any)[c])}</p>` : '').join('')}<p><a href="${APP}/#notifiche" style="background:#1a73e8;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:700">Apri l'app</a></p><p style="color:#6b7280;font-size:12px">Scegli cosa ricevere in Notifiche &gt; Come e quando.</p></div>`;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + C.resend_key, 'content-type': 'application/json' }, body: JSON.stringify({ from: C.mail_from || 'Davide Coach <onboarding@resend.dev>', to: [to], subject, html, text: text + '\n\n' + APP + '/#notifiche' }) });
  if (!r.ok) throw new Error('email ' + r.status + ' ' + (await r.text()).slice(0, 160)); return true;
}
async function sendTg(chat: string, text: string) {
  const C = await cfg(); if (!C.tg_token || !chat) return false;
  const r = await fetch(`https://api.telegram.org/bot${C.tg_token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: text + '\n\n' + APP + '/#notifiche', disable_web_page_preview: true }) });
  if (!r.ok) throw new Error('telegram ' + r.status + ' ' + (await r.text()).slice(0, 160)); return true;
}
async function sendWa(to: string, text: string) {
  const C = await cfg(); if (!C.wa_token || !C.wa_phone_id || !to) return false;
  // fuori dalle 24 ore da un messaggio del coach, WhatsApp accetta solo modelli approvati: il modello ha un solo campo {{1}}
  const body = C.wa_template
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: C.wa_template, language: { code: C.wa_lang || 'it' }, components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\n+/g, ' · ').slice(0, 900) }] }] } }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: text } };
  const r = await fetch(`https://graph.facebook.com/v21.0/${C.wa_phone_id}/messages`, { method: 'POST', headers: { authorization: 'Bearer ' + C.wa_token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('whatsapp ' + r.status + ' ' + (await r.text()).slice(0, 160)); return true;
}

/* ---------- dati per i segnali (come in coachpro.js) ---------- */
async function coachData(pro: string) {
  const since = new Date(Date.now() - 45 * DAY).toISOString().slice(0, 10);
  const q = async (p: any) => { const r = await p; return r.error ? [] : (r.data || []); };
  const cl = await q(sb.from('profiles').select('id,name,created_at').eq('pro_id', pro));
  const ids = cl.map((c: any) => c.id); if (!ids.length) return null;
  const [cc, ss, logs, msg, diary, wk, csubs, health, fasg, groups, members, mp, sp, wi] = await Promise.all([
    q(sb.from('coach_clients').select('*').eq('pro_id', pro)),
    q(sb.from('signal_state').select('*').eq('pro_id', pro)),
    q(sb.from('workout_logs').select('id,client_id,name,data,feeling,note,done_at').eq('pro_id', pro).order('done_at', { ascending: false }).limit(500)),
    q(sb.from('messages').select('client_id,sender,created_at,read_at').eq('pro_id', pro).order('created_at', { ascending: false }).limit(1500)),
    q(sb.from('food_diary').select('client_id,day').eq('pro_id', pro).gte('day', since)),
    q(sb.from('workouts').select('id,client_id,name,archived,weeks,start_date').eq('pro_id', pro)),
    q(sb.from('client_subs').select('*').eq('pro_id', pro)),
    q(sb.from('health_days').select('client_id,day,data').in('client_id', ids).gte('day', new Date(Date.now() - 22 * DAY).toISOString().slice(0, 10))),
    q(sb.from('form_assign').select('id,client_id,title,status,due_date').eq('pro_id', pro).eq('status', 'todo')),
    q(sb.from('client_groups').select('id,name,parent_id').eq('pro_id', pro)),
    q(sb.from('group_members').select('group_id,client_id').in('client_id', ids)),
    q(sb.from('meal_plans').select('client_id,start:plan->>start,nweeks:plan->>nweeks,weeks:plan->>weeks').eq('pro_id', pro)),
    q(sb.from('supp_plans').select('client_id,start:plan->>start,nweeks:plan->>nweeks').eq('pro_id', pro)),
    q(sb.from('weigh_ins').select('client_id,day,kg').in('client_id', ids).gte('day', new Date(Date.now() - 90 * DAY).toISOString().slice(0, 10)).order('day', { ascending: false }))
  ]);
  return { ok: true, cl, cc, ss, logs, msg, diary, wk, csubs, health, fasg, groups, members, mp, sp, wi };
}

// eventi nuovi dall'ultimo controllo
async function events(pro: string, since: string) {
  const out: { cat: string; k: string; who: string; at: string; sent?: boolean }[] = [];
  const { data: cl } = await sb.from('profiles').select('id,name').eq('pro_id', pro); const nm = (id: string) => (cl || []).find((c: any) => c.id === id)?.name || 'Un cliente';
  const ids = (cl || []).map((c: any) => c.id); if (!ids.length) return out;
  const r1 = await sb.from('messages').select('id,client_id,sender,created_at').eq('pro_id', pro).gt('created_at', since).neq('sender', pro).limit(200);
  (r1.data || []).forEach((m: any) => out.push({ cat: 'messaggi', k: 'msg:' + m.id, who: nm(m.client_id), at: m.created_at }));
  const r2 = await sb.from('form_assign').select('id,client_id,done_at').eq('pro_id', pro).eq('status', 'done').gt('done_at', since).limit(100);
  // chi ha già avuto la push dalla funzione "push" (riga formdone:ID nel centro notifiche) non la riceve due volte
  const gia = new Set((r2.data || []).length ? ((await sb.from('notifications').select('ref').eq('user_id', pro).in('ref', (r2.data || []).map((f: any) => 'formdone:' + f.id))).data || []).map((x: any) => x.ref) : []);
  (r2.data || []).forEach((f: any) => out.push({ cat: 'questionari', k: 'form:' + f.id, who: nm(f.client_id), at: f.done_at, sent: gia.has('formdone:' + f.id) }));
  const r3 = await sb.from('workout_logs').select('id,client_id,done_at').eq('pro_id', pro).gt('done_at', since).limit(100);
  (r3.data || []).forEach((l: any) => out.push({ cat: 'allenamenti', k: 'wl:' + l.id, who: nm(l.client_id), at: l.done_at }));
  const r4 = await sb.from('appointments').select('id,client_id,created_at').eq('pro_id', pro).eq('status', 'requested').gt('created_at', since).limit(100);
  (r4.data || []).forEach((a: any) => out.push({ cat: 'agenda', k: 'ap:' + a.id, who: nm(a.client_id), at: a.created_at }));
  const r5 = await sb.from('map_notes').select('id,client_id,author,created_at').eq('pro_id', pro).neq('author', pro).gt('created_at', since).limit(100);
  (r5.data || []).forEach((n: any) => out.push({ cat: 'risposte', k: 'map:' + n.id, who: nm(n.client_id), at: n.created_at }));
  const r6 = await sb.from('exercise_notes').select('id,client_id,sender,body,created_at').eq('pro_id', pro).neq('sender', pro).gt('created_at', since).limit(100);
  (r6.data || []).forEach((n: any) => out.push({ cat: PAIN.test(String(n.body || '')) ? 'dolore' : 'risposte', k: 'en:' + n.id, who: nm(n.client_id), at: n.created_at }));
  const r7 = await sb.from('profiles').select('id,name,created_at').eq('pro_id', pro).eq('role', 'client').gt('created_at', since).limit(50);
  (r7.data || []).forEach((c: any) => out.push({ cat: 'clienti_nuovi', k: 'nc:' + c.id, who: c.name || 'Un cliente', at: c.created_at }));
  const r8 = await sb.from('client_subs').select('id,client_id,created_at,updated_at').eq('pro_id', pro).gt('updated_at', since).limit(50);
  (r8.data || []).forEach((s: any) => out.push({ cat: 'pagamenti', k: 'sub:' + s.id + ':' + (s.updated_at || ''), who: nm(s.client_id), at: s.updated_at || s.created_at }));
  const r9 = await sb.from('feedback').select('id,user_id,created_at').gt('created_at', since).limit(50);
  const { data: adm } = await sb.from('push_cfg').select('v').eq('k', 'admin_id').maybeSingle();
  if (adm && adm.v === pro) (r9.data || []).filter((f: any) => f.user_id !== pro).forEach((f: any) => out.push({ cat: 'idee', k: 'fb:' + f.id, who: nm(f.user_id), at: f.created_at }));
  return out;
}

// Davide 2026-12-18: sempre persona di derivazione, su ogni canale/dispositivo:
// «Nome Cognome · 1 questionario compilato». Raggruppato per persona, mai totale anonimo.
function phrase(cat: string, list: { who: string; label?: string }[], _names?: boolean) {
  const byWho = new Map<string, { who: string; label?: string }[]>();
  list.forEach(x => { const w = String(x.who || 'Cliente').trim() || 'Cliente'; byWho.set(w, [...(byWho.get(w) || []), x]); });
  const one = (n: number) => {
    if (cat.startsWith('sig_')) return `${n} ${n === 1 ? LAB[cat].replace('segnali', 'segnale') : LAB[cat]}`;
    const base: Record<string, string> = { messaggi: n === 1 ? '1 nuovo messaggio' : `${n} nuovi messaggi`, questionari: n === 1 ? '1 questionario compilato' : `${n} questionari compilati`, allenamenti: n === 1 ? '1 allenamento completato' : `${n} allenamenti completati`, agenda: n === 1 ? '1 richiesta di appuntamento' : `${n} richieste di appuntamento`, risposte: n === 1 ? '1 risposta' : `${n} risposte`, dolore: n === 1 ? '1 segnalazione di disagio' : `${n} segnalazioni di disagio`, idee: n === 1 ? '1 nuova segnalazione' : `${n} nuove segnalazioni`, clienti_nuovi: n === 1 ? '1 nuovo cliente collegato' : `${n} nuovi clienti collegati`, pagamenti: n === 1 ? '1 aggiornamento abbonamento' : `${n} aggiornamenti abbonamento` };
    return base[cat] || `${n} novità`;
  };
  return [...byWho.entries()].map(([who, L]) => `${who} · ${one(L.length)}${cat.startsWith('sig_') && L[0].label ? ` (${String(L[0].label).toLowerCase()})` : ''}`).join('; ');
}

async function deliver(uid: string, p: any, st: any, byCat: Record<string, any[]>, opts: { title: string; allowPushFor: (c: string) => boolean; L: any; noQuiet?: boolean }) {
  const ch: Record<string, string[]> = { push: [], email: [], tg: [], wa: [] }; const pushUrls: string[] = [];
  const w = p.when || {}; const q = !opts.noQuiet && quiet(w, opts.L); const names = true; // nome derivazione sempre
  for (const [cat, list] of Object.entries(byCat)) {
    if (!list.length) continue; const c = chOf(p, cat); const line = phrase(cat, list, names);
    const nuovi = list.filter((x: any) => !x.sent);
    if (c.push && opts.allowPushFor(cat) && !q && nuovi.length) { ch.push.push(phrase(cat, nuovi, names)); list.forEach((x: any) => { if (x.url) pushUrls.push(x.url); }); }
    if (c.email && p.email) ch.email.push(line);
    if (c.tg && st?.tg_chat && !q) ch.tg.push(line);
    if (c.wa && p.wa && !q) ch.wa.push(line);
  }
  const res: Record<string, any> = {};
  const go = async (k: string, f: () => Promise<any>) => { try { res[k] = await f(); } catch (e: any) { res[k] = 'errore: ' + String(e?.message || e).slice(0, 120); } };
  if (ch.push.length) await go('push', () => sendPush(uid, ch.push[0].split('; ')[0], ch.push.join(' · '), '/#notifiche', 'notify'));
  if (ch.email.length) await go('email', () => sendEmail(p.email, ch.email[0].split('; ')[0], ch.email.join('\n')));
  if (ch.tg.length) await go('tg', () => sendTg(st.tg_chat, ch.tg.map(l => '• ' + l).join('\n')));
  if (ch.wa.length) await go('wa', () => sendWa(p.wa, ch.wa.join(' · ')));
  return { res, quiet: q };
}

/* ---------- giro ogni 10 minuti ---------- */
async function tgLink() {
  const C = await cfg(); if (!C.tg_token) return 0;
  const off = +(C.tg_offset || 0); let n = 0;
  const r = await fetch(`https://api.telegram.org/bot${C.tg_token}/getUpdates?timeout=0&offset=${off}`).then(x => x.json()).catch(() => null);
  if (!r || !r.ok) return 0; let last = off - 1;
  for (const u of r.result || []) {
    last = Math.max(last, u.update_id); const m = u.message; const t = m && m.text ? String(m.text) : ''; const code = (t.match(/^\/start\s+(\S+)/) || [])[1];
    if (!code) continue;
    const { data: ps } = await sb.from('profiles').select('id').eq('prefs->notify->>tgCode', code).limit(1);
    if (ps && ps[0]) { await sb.from('notify_state').upsert({ user_id: ps[0].id, tg_chat: String(m.chat.id), updated_at: new Date().toISOString() }); await sendTg(String(m.chat.id), 'Collegato: da ora ricevi qui gli avvisi che scegli in Notifiche.'); n++; }
  }
  if (last >= off) { await sb.from('push_cfg').upsert({ k: 'tg_offset', v: String(last + 1) }, { onConflict: 'k' }); CFG = null; }
  return n;
}

async function tick() {
  const out: any = { tg: await tgLink(), coaches: 0, sent: [] as any[] };
  const { data: pros } = await sb.from('profiles').select('id,name,prefs').eq('role', 'pro');
  const { data: sts } = await sb.from('notify_state').select('*'); const ST = new Map((sts || []).map((s: any) => [s.user_id, s]));
  for (const pr of pros || []) {
    const p = (pr.prefs || {}).notify || {}; const w = Object.assign({ mode: 'subito', hours: ['08:00'], days: [0, 1, 2, 3, 4, 5, 6] }, p.when || {});
    const st: any = ST.get(pr.id) || { user_id: pr.id };
    const now = new Date().toISOString(); const L = local(p.tz || 'Europe/Rome');
    const wantsOut = Object.values(p.ch || {}).some((c: any) => c && (c.email || c.tg || c.wa)) || !p.ch || Object.keys(SIGCH).some(k => chOf(p, SIGCH[k]).push);
    if (!wantsOut) continue; out.coaches++;
    if (!w.days.includes(L.wd)) { await sb.from('notify_state').upsert({ ...st, ev_since: st.ev_since || now, updated_at: now }); continue; }
    // segnali nuovi
    const D = await coachData(pr.id); const sig = D ? S.compute(D, pr.prefs || {}) : [];
    const keys = sig.map((s: any) => S.key(s));
    const { data: sentRows } = keys.length ? await sb.from('notify_sent').select('k').eq('user_id', pr.id).in('k', keys) : { data: [] as any[] };
    const sent = new Set((sentRows || []).map((r: any) => r.k));
    // giro fermo da più di un'ora (funzione sostituita o spenta): riparte da adesso, senza rovesciare gli avvisi arretrati
    if (st.primed && Date.now() - Date.parse(st.updated_at || now) > 36e5) st.primed = false;
    if (!st.primed) { // primo giro: i segnali già aperti non partono tutti insieme
      if (keys.length) await sb.from('notify_sent').upsert(keys.map((k: string) => ({ user_id: pr.id, k })), { onConflict: 'user_id,k', ignoreDuplicates: true });
      await sb.from('notify_state').upsert({ ...st, primed: true, ev_since: now, updated_at: now }); continue;
    }
    const newSig = sig.filter((s: any) => !sent.has(S.key(s)));
    const ev = await events(pr.id, st.ev_since || now);
    const byCat: Record<string, any[]> = {};
    newSig.forEach((s: any) => { const c = SIGCH[s.cat]; (byCat[c] = byCat[c] || []).push({ who: s.c.name, label: S.KINDS[s.k].label, k: S.key(s), url: '/#segnali?n=nc-' + s.c.id }); });
    ev.forEach((e: any) => { const m = /^([a-z]+):(.+)$/.exec(e.k || ''); const sec: any = { msg: 'messaggi', form: 'anamnesi', wl: 'allenamento', ap: 'agenda', map: 'mappa', en: 'allenamento', nc: 'clienti', sub: 'abbonamento', fb: 'idee' }; if (m && sec[m[1]]) e.url = '/#' + sec[m[1]] + '?n=' + (m[1] === 'form' ? 'formdone-' : m[1] + '-') + m[2].split(':')[0]; (byCat[e.cat] = byCat[e.cat] || []).push(e); });
    // gli eventi (messaggi, questionari, agenda…) li manda già la funzione "push" col contenuto: da qui arriverebbe un doppione senza testo (Davide 25/12)
    // i questionari compilati restano qui: la tabella form_assign non ha un trigger push sull'aggiornamento
    const allow = (c: string) => c.startsWith('sig_') || c === 'questionari';
    let r: any = null;
    if ((w.mode === 'subito' || w.mode === 'entrambi') && Object.keys(byCat).length) {
      r = await deliver(pr.id, p, st, byCat, { title: 'Davide Coach: novità dai clienti', allowPushFor: allow, L });
      if (!r.quiet) {
        if (newSig.length) await sb.from('notify_sent').upsert(newSig.map((s: any) => ({ user_id: pr.id, k: S.key(s) })), { onConflict: 'user_id,k', ignoreDuplicates: true });
        st.ev_since = now;
      }
    } else if (w.mode === 'riepilogo') { st.ev_since = st.ev_since || now; if (newSig.length) await sb.from('notify_sent').upsert(newSig.map((s: any) => ({ user_id: pr.id, k: S.key(s) })), { onConflict: 'user_id,k', ignoreDuplicates: true }); }
    // riepilogo alle ore scelte: tutto quello che c'è da vedere adesso
    const slot = (w.hours || []).find((h: string) => { const d = L.min - toMin(h); return d >= 0 && d < 10; });
    if ((w.mode === 'riepilogo' || w.mode === 'entrambi') && slot && st.last_digest !== L.day + ' ' + slot) {
      const all: Record<string, any[]> = {};
      sig.forEach((s: any) => { const c = SIGCH[s.cat]; (all[c] = all[c] || []).push({ who: s.c.name, label: S.KINDS[s.k].label }); });
      const unread = (D?.msg || []).filter((m: any) => m.sender === m.client_id && !m.read_at); if (unread.length) all.messaggi = unread.map((m: any) => ({ who: (D!.cl.find((c: any) => c.id === m.client_id) || {}).name || 'Cliente' }));
      const { data: fd } = await sb.from('form_assign').select('client_id').eq('pro_id', pr.id).eq('status', 'done').is('seen_at', null); if (fd && fd.length) all.questionari = fd.map((f: any) => ({ who: (D?.cl.find((c: any) => c.id === f.client_id) || {}).name || 'Cliente' }));
      const { data: ap } = await sb.from('appointments').select('client_id').eq('pro_id', pr.id).eq('status', 'requested').gt('starts_at', now); if (ap && ap.length) all.agenda = ap.map((a: any) => ({ who: (D?.cl.find((c: any) => c.id === a.client_id) || {}).name || 'Cliente' }));
      if (Object.keys(all).length) { const d = await deliver(pr.id, p, st, all, { title: `Riepilogo delle ${slot}`, allowPushFor: () => true, L }); out.sent.push({ pro: pr.id, digest: d.res }); }
      st.last_digest = L.day + ' ' + slot;
    }
    if (r) out.sent.push({ pro: pr.id, now: r.res, quiet: r.quiet, n: newSig.length + ev.length });
    await sb.from('notify_state').upsert({ user_id: pr.id, tg_chat: st.tg_chat || null, ev_since: st.ev_since || now, last_digest: st.last_digest || null, primed: true, updated_at: now });
  }
  await sb.from('notify_sent').delete().lt('sent_at', new Date(Date.now() - 120 * DAY).toISOString());
  return out;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (b.action === 'tick') {
      const C = await cfg(); if (!C.notify_key || req.headers.get('x-notify-key') !== C.notify_key) return J({ ok: false, error: 'non autorizzato' }, 401);
      return J({ ok: true, ...(await tick()) });
    }
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); const { data } = await sb.auth.getUser(tok);
    const uid = data?.user?.id; if (!uid) return J({ ok: false, error: 'accedi di nuovo' }, 401);
    const C = await cfg(); const { data: st } = await sb.from('notify_state').select('*').eq('user_id', uid).maybeSingle();
    if (b.action === 'status') return J({ ok: true, providers: providers(C), tg_bot: C.tg_bot || null, tg_linked: !!st?.tg_chat });
    if (b.action === 'tg-unlink') { await sb.from('notify_state').update({ tg_chat: null }).eq('user_id', uid); return J({ ok: true }); }
    if (b.action === 'test') {
      const { data: pr } = await sb.from('profiles').select('prefs').eq('id', uid).maybeSingle(); const p = (pr?.prefs || {}).notify || {};
      const txt = 'Prova: gli avvisi dei tuoi clienti arriveranno così.';
      if (b.ch === 'push') { const n = await sendPush(uid, 'Davide Coach', txt, '/#notifiche', 'notify-test'); return n ? J({ ok: true }) : J({ ok: false, error: 'nessun dispositivo con le push attive' }); }
      if (b.ch === 'email') { if (!p.email) return J({ ok: false, error: 'manca l\'indirizzo email' }); await sendEmail(p.email, 'Prova avvisi Davide Coach', txt); return J({ ok: true }); }
      if (b.ch === 'tg') { if (!st?.tg_chat) return J({ ok: false, error: 'Telegram non collegato' }); await sendTg(st.tg_chat, txt); return J({ ok: true }); }
      if (b.ch === 'wa') { if (!p.wa) return J({ ok: false, error: 'manca il numero WhatsApp' }); await sendWa(p.wa, txt); return J({ ok: true }); }
      return J({ ok: false, error: 'canale sconosciuto' }, 400);
    }
    return J({ ok: false, error: 'azione sconosciuta' }, 400);
  } catch (e: any) { return J({ ok: false, error: String(e?.message || e).slice(0, 200) }, 500); }
});
