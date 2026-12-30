// Edge Function "accesso" (verify_jwt: false: chi la chiama non è ancora entrato). SQL: supabase/accesso-step80.sql
// POST { action:'channels' }                         -> { email, phone }  quali vie sono collegate
// POST { action:'request', id: email o telefono }    -> { rid, via }      stessa risposta che l'account esista o no
// POST { action:'reset', password, token | rid+code } -> { email }         cambia la password
// POST { action:'info', token }                      -> { name, coach }   link con un tocco: di chi è (non lo consuma)
// POST { action:'tap', token }                       -> sessione          consuma il link con un tocco
// Segreti (Supabase, Edge Functions, Secrets):
//   email:    MAIL_USER + MAIL_PASS (Gmail con «password per le app»; MAIL_HOST per un altro servizio, porta 465)
//   telefono: SQUAD_TOKEN + SQUAD_LOCATION (WhatsApp dal numero del coach) oppure TWILIO_SID + TWILIO_TOKEN + TWILIO_FROM (SMS)
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const E = (k: string) => (Deno.env.get(k) || '').trim();
const URL_SB = E('SUPABASE_URL'), SRK = E('SUPABASE_SERVICE_ROLE_KEY'), ANON = E('SUPABASE_ANON_KEY');
const APP = E('APP_URL') || 'https://app-salute-davide.vercel.app';
const opt = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_SB, SRK, opt);
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } });
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async (t: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
// il codice ha solo 6 cifre: si salva legato alla richiesta e a un segreto del server
const codeHash = (rid: string, code: string) => sha(`${rid}:${code}:${SRK}`);
const has = { mail: () => !!(E('MAIL_USER') && E('MAIL_PASS')), squad: () => !!(E('SQUAD_TOKEN') && E('SQUAD_LOCATION')), sms: () => !!(E('TWILIO_SID') && E('TWILIO_TOKEN') && E('TWILIO_FROM')) };
const channels = () => ({ email: has.mail(), phone: has.squad() || has.sms() });
const digits = (p: string) => { const t = p.trim(), d = t.replace(/\D/g, ''); return t.startsWith('+') ? d : d.startsWith('00') ? d.slice(2) : d.length === 12 && d.startsWith('39') ? d : '39' + d; };

async function rpc(fn: string, a: Record<string, unknown>) { const { data, error } = await admin.rpc(fn, a); if (error) throw new Error(fn + ': ' + error.message); return data; }

async function sendMail(to: string, code: string, link: string) {
  const t = nodemailer.createTransport({ host: E('MAIL_HOST') || 'smtp.gmail.com', port: +(E('MAIL_PORT') || 465), secure: E('MAIL_PORT') ? E('MAIL_PORT') === '465' : true, auth: { user: E('MAIL_USER'), pass: E('MAIL_PASS').replace(/\s/g, '') } });
  await t.sendMail({ from: `"Meridian" <${E('MAIL_FROM') || E('MAIL_USER')}>`, to, subject: `${code} è il tuo codice per Meridian`,
    text: `Hai chiesto una nuova password per Meridian.\n\nCodice: ${code}\n\nOppure apri questo link: ${link}\n\nValgono 30 minuti e una volta sola. Se non l'hai chiesto tu, ignora questa email: la password resta quella di prima.`,
    html: `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#0b0d12"><p>Hai chiesto una nuova password per Meridian. Scrivi questo codice nell'app:</p><p style="font-size:32px;font-weight:800;letter-spacing:6px;margin:12px 0">${code}</p><p>Oppure:</p><p><a href="${link}" style="background:#1a73e8;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Scegli la nuova password</a></p><p style="color:#5b6472;font-size:14px">Valgono 30 minuti e una volta sola. Se non l'hai chiesto tu, ignora questa email: la password resta quella di prima.</p></div>` });
}
async function sendPhone(phone: string, code: string) {
  const to = '+' + digits(phone), text = `${code} è il tuo codice per scegliere una nuova password di Meridian. Vale 30 minuti. Non darlo a nessuno.`;
  if (has.squad()) {
    const H = { authorization: 'Bearer ' + E('SQUAD_TOKEN'), version: '2021-07-28', 'content-type': 'application/json', accept: 'application/json' }, B = 'https://services.leadconnectorhq.com', loc = E('SQUAD_LOCATION');
    // solo contatti che esistono già: non se ne creano di nuovi
    const q = await fetch(`${B}/contacts/search/duplicate?locationId=${encodeURIComponent(loc)}&number=${encodeURIComponent(to)}`, { headers: H });
    const c = q.ok ? await q.json() : null, cid = c && c.contact && c.contact.id;
    if (cid) { const r = await fetch(B + '/conversations/messages', { method: 'POST', headers: H, body: JSON.stringify({ type: 'SMS', contactId: cid, message: text, ...(E('SQUAD_PROVIDER') ? { conversationProviderId: E('SQUAD_PROVIDER') } : {}) }) }); if (r.ok) return; if (!has.sms()) throw new Error('squad ' + r.status); }
    else if (!has.sms()) throw new Error('squad: contatto non trovato ' + q.status);
  }
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${E('TWILIO_SID')}/Messages.json`, { method: 'POST', headers: { authorization: 'Basic ' + btoa(E('TWILIO_SID') + ':' + E('TWILIO_TOKEN')), 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ To: to, From: E('TWILIO_FROM'), Body: text }) });
  if (!r.ok) throw new Error('sms ' + r.status);
}

async function deliver(rid: string, id: string, isMail: boolean) {
  const rows = await rpc('acc_find', { p_email: isMail ? id : '', p_phone: isMail ? '' : id }) as { user_id: string; email: string }[];
  const u = rows && rows[0]; if (!u) return;
  if (!await rpc('acc_limit', { p_k: 'u:' + u.user_id, p_max: 5, p_window: '1 day' })) return;
  if (!(isMail ? channels().email : channels().phone)) { await rpc('acc_tell_coach', { p_user: u.user_id }); return; }
  const token = hex(crypto.getRandomValues(new Uint8Array(24))), code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await rpc('acc_issue_reset', { p_id: rid, p_user: u.user_id, p_token_hash: await sha(token), p_code_hash: await codeHash(rid, code), p_channel: isMail ? 'email' : 'phone' });
  try { if (isMail) await sendMail(u.email, code, `${APP}/?recupera=${token}`); else await sendPhone(id, code); }
  catch (e) { console.error('invio non riuscito', (e as Error).message); await rpc('acc_tell_coach', { p_user: u.user_id }); } // se l'invio fallisce il coach lo sa
}
const undo = (id: string) => admin.from('access_tokens').update({ used_at: null }).eq('id', id);

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'Usa POST' }, 405);
  let b: Record<string, unknown> = {}; try { b = await req.json() || {}; } catch (_) { /* vuoto */ }
  const s = (k: string, n = 300) => typeof b[k] === 'string' ? (b[k] as string).slice(0, n) : '';
  const ip = (await sha((req.headers.get('x-forwarded-for') || '').split(',')[0].trim() + SRK)).slice(0, 24);
  try {
    if (b.action === 'channels') return J(channels());
    if (!await rpc('acc_limit', { p_k: 'ip:' + ip, p_max: 40, p_window: '1 hour' })) return J({ error: 'Troppi tentativi. Riprova tra un\'ora o scrivi al tuo coach.' }, 429);
    if (b.action === 'request') {
      const id = s('id', 200).trim(), isMail = id.includes('@');
      if (isMail ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id) : id.replace(/\D/g, '').length < 8) return J({ error: 'Scrivi la tua email o il tuo numero di telefono.' }, 400);
      if (!await rpc('acc_limit', { p_k: 'id:' + (await sha(isMail ? id.toLowerCase() : digits(id))).slice(0, 24), p_max: 1, p_window: '45 seconds' })) return J({ error: 'Hai appena chiesto un codice: aspetta un minuto e riprova.' }, 429);
      const rid = crypto.randomUUID(), c = channels(), job = deliver(rid, id, isMail).catch(e => console.error('recupero', e.message));
      // si risponde subito, uguale per tutti: dalla risposta non si capisce se l'account esiste
      const R = (globalThis as unknown as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime; if (R) R.waitUntil(job);
      return J({ rid, via: isMail ? (c.email ? 'email' : 'coach') : (c.phone ? 'phone' : 'coach') });
    }
    if (b.action === 'reset') {
      const pw = s('password', 200), token = s('token', 100), rid = s('rid', 40), code = s('code', 20).replace(/\D/g, '');
      if (pw.length < 8) return J({ error: 'La password deve avere almeno 8 caratteri.' }, 400);
      if (!token && !(/^[0-9a-f-]{36}$/i.test(rid) && code.length === 6)) return J({ error: 'Scrivi il codice di 6 cifre.' }, 400);
      const rows = await rpc('acc_consume', { p_kind: 'reset', p_token_hash: token ? await sha(token) : '', p_id: token ? null : rid, p_code_hash: token ? null : await codeHash(rid, code) }) as { id: string; user_id: string }[];
      if (!rows || !rows[0]) return J({ error: token ? 'Questo link è scaduto o è già stato usato: chiedine un altro.' : 'Codice sbagliato o scaduto. Controllalo oppure chiedine un altro.' }, 400);
      const { data, error } = await admin.auth.admin.updateUserById(rows[0].user_id, { password: pw });
      if (error || !data.user) { await undo(rows[0].id); return J({ error: /weak|pwned|character/i.test((error && error.message) || '') ? 'Password troppo semplice: scegline un\'altra.' : 'Password non cambiata: riprova tra poco.' }, 400); }
      return J({ email: data.user.email });
    }
    if (b.action === 'info') {
      const { data: t } = await admin.from('access_tokens').select('user_id,created_by').eq('token_hash', await sha(s('token', 100))).eq('kind', 'tap').is('used_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
      if (!t) return J({ error: 'Questo link è scaduto o è già stato usato. Chiedi al tuo coach di mandartene un altro.' }, 404);
      const { data: p } = await admin.from('profiles').select('id,name').in('id', [t.user_id, t.created_by]);
      const n = (i: string) => ((p || []).find(x => x.id === i) || { name: '' }).name || '';
      return J({ user_id: t.user_id, name: n(t.user_id), coach: n(t.created_by) });
    }
    if (b.action === 'tap') {
      const rows = await rpc('acc_consume', { p_kind: 'tap', p_token_hash: await sha(s('token', 100)) }) as { id: string; user_id: string }[];
      if (!rows || !rows[0]) return J({ error: 'Questo link è scaduto o è già stato usato. Chiedi al tuo coach di mandartene un altro.' }, 400);
      const { data: u } = await admin.auth.admin.getUserById(rows[0].user_id), em = u && u.user && u.user.email;
      const { data: l } = em ? await admin.auth.admin.generateLink({ type: 'magiclink', email: em }) : { data: null };
      const th = l && l.properties && l.properties.hashed_token;
      const { data: v } = th ? await createClient(URL_SB, ANON, opt).auth.verifyOtp({ token_hash: th, type: 'magiclink' }) : { data: null };
      if (!v || !v.session) { await undo(rows[0].id); return J({ error: 'Non riesco ad aprire il tuo profilo: riprova tra poco.' }, 500); }
      return J({ session: v.session });
    }
    return J({ error: 'Azione sconosciuta' }, 400);
  } catch (e) { console.error('accesso', (e as Error).message); return J({ error: 'Il servizio non risponde: riprova tra poco.' }, 500); }
});
