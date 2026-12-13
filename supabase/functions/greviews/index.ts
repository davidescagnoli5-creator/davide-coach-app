// Edge Function "greviews" (verify_jwt: false): recensioni Google nella vetrina e risultati dei clienti.
// GET  ?s=<slug>                     pubblico (c.html): media, numero e recensioni Google della vetrina
// GET  ?code=&state=                 ritorno dal consenso Google Business Profile (state firmato con gcal_key)
// POST { a: 'status' | 'find' | 'set' | 'off' | 'show' | 'gbp_url' | 'sync' | 'disconnect' | 'setup' | 'sr_del' }  dal coach (token Supabase)
// POST { a: 'tick' } con header x-gcal-key  dal database (pg_cron, ogni ora): aggiorna i profili Google Business collegati
// Due modi:
//  - scheda Google (Places API, chiave in push_cfg places_key): media, numero totale e le 5 recensioni che Google sceglie.
//    Le regole di Google vietano di salvarle: si leggono dal vivo a ogni apertura della sezione.
//  - profilo Google Business collegato dal titolare (OAuth business.manage): tutte le recensioni, copiate in ext_reviews e aggiornate ogni ora.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const FN = Deno.env.get('GREVIEWS_FN_URL') || 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/greviews';
const PLACES = Deno.env.get('PLACES_API') || 'https://places.googleapis.com/v1';
const GBP_ACC = Deno.env.get('GBP_ACC_API') || 'https://mybusinessaccountmanagement.googleapis.com/v1';
const GBP_INFO = Deno.env.get('GBP_INFO_API') || 'https://mybusinessbusinessinformation.googleapis.com/v1';
const GBP_V4 = Deno.env.get('GBP_V4_API') || 'https://mybusiness.googleapis.com/v4';
const OAUTH = Deno.env.get('GOOGLE_OAUTH_TOKEN') || 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/business.manage';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: unknown, s = 200, h: Record<string, string> = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS, ...h } });
const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

async function cfg() {
  const { data } = await db.from('push_cfg').select('k,v').in('k', ['gcal_client_id', 'gcal_client_secret', 'gcal_key', 'admin_id', 'places_key', 'gbp_ok']);
  const C: Record<string, string> = {}; (data || []).forEach((r: any) => C[r.k] = r.v);
  C.id = Deno.env.get('GOOGLE_CLIENT_ID') || C.gcal_client_id || ''; C.secret = Deno.env.get('GOOGLE_CLIENT_SECRET') || C.gcal_client_secret || '';
  C.places = Deno.env.get('PLACES_KEY') || C.places_key || ''; return C;
}
async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' } as any)[c]);
}
const b64u = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' } as any)[c]);
const unb64u = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const escH = (s: string) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]);
const page = (title: string, body: string, back = '') => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(title)}</title><body style="font-family:system-ui;padding:32px;max-width:520px;margin:auto"><h2>${escH(title)}</h2><p>${escH(body)}</p>${back ? `<p><a href="${escH(back)}">Torna all'app</a></p><script>setTimeout(()=>location.href=${JSON.stringify(back)},2500)</script>` : ''}</body>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

async function userOf(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!tok) return null;
  const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + tok } }, auth: { persistSession: false } });
  const { data } = await u.auth.getUser(tok); if (!data?.user) return null;
  const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle(); return p?.role === 'pro' ? data.user : null;
}

/* ---------- scheda Google (Places API New) ---------- */
async function places(path: string, key: string, mask: string, init: RequestInit = {}) {
  const r = await fetch(PLACES + path, { ...init, headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': mask, ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j?.error?.message || 'Google ' + r.status); return j;
}
async function liveReviews(placeId: string, key: string) {
  const p = await places('/places/' + encodeURIComponent(placeId) + '?languageCode=it', key, 'displayName,rating,userRatingCount,googleMapsUri,reviews');
  return { src: 'places', name: p.displayName?.text || '', rating: p.rating ?? null, total: p.userRatingCount ?? 0, url: p.googleMapsUri || '', place_id: placeId, write_url: 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(placeId),
    reviews: (p.reviews || []).map((v: any) => ({ author: v.authorAttribution?.displayName || 'Utente Google', photo: v.authorAttribution?.photoUri || '', author_url: v.authorAttribution?.uri || '',
      stars: v.rating || 0, body: v.text?.text || v.originalText?.text || '', when: v.relativePublishTimeDescription || '', date: v.publishTime || null, url: v.googleMapsUri || '' }))
      .sort((a: any, b: any) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)) };
}

/* ---------- profilo Google Business (OAuth del titolare) ---------- */
async function gtoken(pro: string, C: any): Promise<string> {
  const { data: T } = await db.from('showcase_gtok').select('*').eq('pro_id', pro).maybeSingle(); if (!T) throw new Error('non collegato');
  if (T.access_token && T.expires_at && Date.parse(T.expires_at) > Date.now() + 60e3) return T.access_token;
  const r = await fetch(OAUTH, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: C.id, client_secret: C.secret, refresh_token: T.refresh_token, grant_type: 'refresh_token' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { await db.from('showcase_google').update({ error: 'Collegamento Google scaduto: ricollega il profilo (' + (j.error || r.status) + ')' }).eq('pro_id', pro); throw new Error('refresh ' + (j.error || r.status)); }
  await db.from('showcase_gtok').update({ access_token: j.access_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString() }).eq('pro_id', pro);
  return j.access_token;
}
async function gget(url: string, tok: string) {
  const r = await fetch(url, { headers: { authorization: 'Bearer ' + tok } }); const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = j?.error?.message || String(r.status); const e: any = new Error(m); e.status = r.status; throw e; } return j;
}
function gbpError(e: any) {
  const m = String(e?.message || e);
  if (e?.status === 403 || e?.status === 429 || /not been used|disabled|quota|PERMISSION_DENIED|SERVICE_DISABLED/i.test(m)) return 'Google non ha ancora abilitato l\'accesso alle API del Profilo dell\'attività per questa app (serve l\'approvazione di Google). Intanto la vetrina mostra la scheda Google con media e 5 recensioni.';
  return 'Google ha risposto: ' + m;
}
// tutte le sedi del titolare (account → sedi), con il place_id di Maps per riconoscere quella giusta
async function locations(tok: string) {
  const acc = await gget(GBP_ACC + '/accounts?pageSize=20', tok); const out: any[] = [];
  for (const a of (acc.accounts || []).slice(0, 10)) {
    let pt = ''; let n = 0;
    do { const l = await gget(`${GBP_INFO}/${a.name}/locations?readMask=name,title,metadata,storefrontAddress&pageSize=100${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`, tok);
      (l.locations || []).forEach((x: any) => out.push({ loc: `${a.name}/${x.name}`, title: x.title || '', place_id: x.metadata?.placeId || '', url: x.metadata?.mapsUri || '', addr: (x.storefrontAddress?.addressLines || []).join(', ') + (x.storefrontAddress?.locality ? ', ' + x.storefrontAddress.locality : '') }));
      pt = l.nextPageToken || ''; } while (pt && ++n < 5);
  }
  return out;
}
async function syncPro(pro: string, C: any) {
  const { data: G } = await db.from('showcase_google').select('*').eq('pro_id', pro).maybeSingle(); if (!G?.gbp_loc) return 0;
  try {
    const tok = await gtoken(pro, C); const rows: any[] = []; let pt = ''; let n = 0; let head: any = {};
    do { const j = await gget(`${GBP_V4}/${G.gbp_loc}/reviews?pageSize=50&orderBy=${encodeURIComponent('updateTime desc')}${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`, tok);
      if (!n) head = j;
      (j.reviews || []).forEach((v: any) => rows.push({ pro_id: pro, src: 'google', ext_id: v.reviewId || v.name, author: v.reviewer?.isAnonymous ? 'Utente Google' : (v.reviewer?.displayName || 'Utente Google'), author_photo: v.reviewer?.profilePhotoUrl || null, author_url: null,
        stars: STARS[v.starRating] || null, body: v.comment || '', reply: v.reviewReply?.comment || null, created: v.createTime || null, updated: v.updateTime || v.createTime || null }));
      pt = j.nextPageToken || ''; } while (pt && ++n < 40);
    for (let i = 0; i < rows.length; i += 200) { const { error } = await db.from('ext_reviews').upsert(rows.slice(i, i + 200), { onConflict: 'pro_id,src,ext_id' }); if (error) throw error; }
    // recensioni cancellate su Google: spariscono anche qui (solo se abbiamo letto tutte le pagine)
    if (!pt) { const ids = rows.map(r => r.ext_id); const { data: old } = await db.from('ext_reviews').select('ext_id').eq('pro_id', pro).eq('src', 'google');
      const gone = (old || []).map((o: any) => o.ext_id).filter((x: string) => !ids.includes(x)); if (gone.length) await db.from('ext_reviews').delete().eq('pro_id', pro).eq('src', 'google').in('ext_id', gone); }
    await db.from('showcase_google').update({ rating: head.averageRating ?? null, total: head.totalReviewCount ?? rows.length, last_sync: new Date().toISOString(), error: null }).eq('pro_id', pro);
    return rows.length;
  } catch (e) { await db.from('showcase_google').update({ error: gbpError(e) }).eq('pro_id', pro); throw e; }
}

async function publicBlock(slug: string) {
  const { data: S } = await db.from('showcase').select('pro_id,published').eq('slug', slug.toLowerCase()).maybeSingle();
  if (!S?.published) return null;
  const { data: G } = await db.from('showcase_google').select('*').eq('pro_id', S.pro_id).maybeSingle();
  if (!G || !G.show) return { src: 'none' };
  if (G.gbp_loc && G.last_sync) {
    const { data: R } = await db.from('ext_reviews').select('author,author_photo,stars,body,reply,created').eq('pro_id', S.pro_id).eq('src', 'google').order('created', { ascending: false }).limit(60);
    return { src: 'gbp', name: G.gbp_title || G.place_name || '', rating: G.rating, total: G.total, url: G.place_url || '', place_id: G.place_id || '', write_url: G.place_id ? 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(G.place_id) : '', reviews: (R || []).map((r: any) => ({ author: r.author, photo: r.author_photo, stars: r.stars, body: r.body, reply: r.reply, date: r.created })) };
  }
  if (G.place_id) { const C = await cfg(); if (!C.places) return { src: 'none' }; return await liveReviews(G.place_id, C.places); }
  return { src: 'none' };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  // pagina pubblica
  if (req.method === 'GET' && url.searchParams.get('s')) {
    try { const o = await publicBlock(url.searchParams.get('s')!); return o ? J(o) : J({ error: 'vetrina non trovata' }, 404); }
    catch (e) { console.error('public', e); return J({ src: 'none', error: 'Google non raggiungibile' }); }
  }
  // ritorno dal consenso Google
  if (req.method === 'GET' && (url.searchParams.get('code') || url.searchParams.get('error'))) {
    const C = await cfg(); const st = url.searchParams.get('state') || ''; const [raw, sig] = st.split('.');
    let s: any = {}; try { s = JSON.parse(unb64u(raw)); } catch (_) {}
    if (!raw || !sig || sig !== await hmac(C.gcal_key, 'gbp:' + raw) || Date.now() - (s.t || 0) > 15 * 60e3) return page('Collegamento non valido', 'Il link è scaduto o non è corretto. Riprova dalla Vetrina.');
    const back = (s.o || '') + '/#vetrina';
    if (url.searchParams.get('error')) return page('Collegamento annullato', 'Il profilo Google non è stato collegato.', back);
    const r = await fetch(OAUTH, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: url.searchParams.get('code')!, client_id: C.id, client_secret: C.secret, redirect_uri: FN, grant_type: 'authorization_code' }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) return page('Collegamento non riuscito', 'Google ha risposto: ' + (j.error_description || j.error || r.status), back);
    const { data: old } = await db.from('showcase_gtok').select('refresh_token').eq('pro_id', s.p).maybeSingle();
    const rt = j.refresh_token || old?.refresh_token; if (!rt) return page('Collegamento incompleto', 'Google non ha dato l\'accesso permanente. Rimuovi l\'app da myaccount.google.com/permissions e ricollega.', back);
    await db.from('showcase_gtok').upsert({ pro_id: s.p, refresh_token: rt, access_token: j.access_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString() }, { onConflict: 'pro_id' });
    const { data: G } = await db.from('showcase_google').select('place_id').eq('pro_id', s.p).maybeSingle();
    await db.from('showcase_google').upsert({ pro_id: s.p, error: null, updated_at: new Date().toISOString() }, { onConflict: 'pro_id' });
    try {
      const L = await locations(j.access_token);
      if (!L.length) { await db.from('showcase_google').update({ error: 'Con questo account Google non risulta nessuna attività. Entra con l\'account che gestisce il profilo.' }).eq('pro_id', s.p); return page('Nessuna attività trovata', 'Con questo account Google non risulta nessun profilo dell\'attività.', back); }
      const pick = L.find(x => G?.place_id && x.place_id === G.place_id) || (L.length === 1 ? L[0] : null);
      if (pick) { await db.from('showcase_google').update({ gbp_loc: pick.loc, gbp_title: pick.title, place_id: pick.place_id || G?.place_id || null, place_name: pick.title, place_url: pick.url || null, place_addr: pick.addr || null }).eq('pro_id', s.p); await syncPro(s.p, C); }
      return page('Profilo Google collegato', pick ? 'Le recensioni arrivano nella vetrina e si aggiornano da sole ogni ora.' : 'Scegli nella Vetrina quale attività collegare.', back);
    } catch (e) { await db.from('showcase_google').update({ error: gbpError(e) }).eq('pro_id', s.p); return page('Collegato, ma Google non dà ancora le recensioni', gbpError(e), back); }
  }
  let b: any = {}; try { b = await req.json(); } catch (_) {}
  if (b.a === 'tick') {
    const C = await cfg(); if (!C.gcal_key || req.headers.get('x-gcal-key') !== C.gcal_key) return J({ error: 'non autorizzato' }, 401);
    const { data: T } = await db.from('showcase_gtok').select('pro_id'); let ok = 0, ko = 0;
    for (const t of T || []) { try { await syncPro(t.pro_id, C); ok++; } catch (e) { ko++; console.error('tick', t.pro_id, e); } }
    return J({ ok, ko });
  }
  if (!b.a) return J({ ok: true, info: 'Recensioni Google' });
  const user = await userOf(req); if (!user) return J({ error: 'accedi come professionista' }, 401);
  const C = await cfg(); const admin = !!C.admin_id && C.admin_id === user.id;
  const mine = async () => (await db.from('showcase_google').select('*').eq('pro_id', user.id).maybeSingle()).data;
  try {
    if (b.a === 'status') {
      const G = await mine(); const { data: T } = await db.from('showcase_gtok').select('pro_id').eq('pro_id', user.id).maybeSingle();
      let live: any = null;
      if (G?.place_id && !G.last_sync && C.places && b.live) { try { live = await liveReviews(G.place_id, C.places); } catch (e) { live = { error: String((e as Error).message || e) }; } }
      let locs: any[] | null = null; if (T && G && !G.gbp_loc) { try { locs = await locations(await gtoken(user.id, C)); } catch (e) { locs = []; } }
      return J({ admin, places: !!C.places, oauth: !!(C.id && C.secret), gbp_ready: C.gbp_ok === '1', redirect: FN, g: G || null, gbp: !!T, live, locs });
    }
    if (b.a === 'setup') {
      if (!admin) return J({ error: 'solo l\'amministratore' }, 403);
      const k = String(b.key || '').trim(); if (!/^AIza[\w-]{30,}$/.test(k)) return J({ error: 'La chiave API di Google inizia con AIza: controlla di averla copiata tutta.' }, 400);
      try { await places('/places:searchText', k, 'places.id', { method: 'POST', body: JSON.stringify({ textQuery: 'Colosseo Roma', pageSize: 1 }) }); }
      catch (e) { return J({ error: 'Google rifiuta la chiave: ' + (e as Error).message + '. Controlla che "Places API (New)" sia attiva nel progetto e la fatturazione abilitata.' }, 400); }
      await db.from('push_cfg').upsert({ k: 'places_key', v: k }, { onConflict: 'k' }); return J({ ok: true });
    }
    if (b.a === 'find') {
      if (!C.places) return J({ error: 'Ricerca su Google non ancora attiva' }, 409);
      const q = String(b.q || '').trim().slice(0, 120); if (q.length < 3) return J({ error: 'Scrivi almeno 3 lettere' }, 400);
      // includePureServiceAreaBusinesses: molti coach hanno una scheda "a domicilio/online" senza indirizzo pubblico, che altrimenti Google esclude
      const j = await places('/places:searchText', C.places, 'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri', { method: 'POST', body: JSON.stringify({ textQuery: q, languageCode: 'it', regionCode: 'IT', pageSize: 8, includePureServiceAreaBusinesses: true }) });
      return J({ places: (j.places || []).map((p: any) => ({ id: p.id, name: p.displayName?.text || '', addr: p.formattedAddress || '', rating: p.rating ?? null, total: p.userRatingCount ?? 0, url: p.googleMapsUri || '' })) });
    }
    if (b.a === 'set') {
      const id = String(b.id || ''); if (!/^[\w-]{10,300}$/.test(id)) return J({ error: 'scheda non valida' }, 400);
      if (!C.places) return J({ error: 'Ricerca su Google non ancora attiva' }, 409);
      const p = await places('/places/' + encodeURIComponent(id), C.places, 'id,displayName,formattedAddress,googleMapsUri');
      const G = await mine(); const keepGbp = G?.gbp_loc && G.place_id === p.id;
      await db.from('showcase_google').upsert({ pro_id: user.id, place_id: p.id, place_name: p.displayName?.text || '', place_addr: p.formattedAddress || '', place_url: p.googleMapsUri || '', show: true, error: null, updated_at: new Date().toISOString(),
        ...(keepGbp ? {} : { gbp_loc: null, gbp_title: null, rating: null, total: null, last_sync: null }) }, { onConflict: 'pro_id' });
      if (!keepGbp) await db.from('ext_reviews').delete().eq('pro_id', user.id).eq('src', 'google');
      return J({ ok: true });
    }
    if (b.a === 'pick') {
      const L = await locations(await gtoken(user.id, C)); const x = L.find(l => l.loc === b.loc); if (!x) return J({ error: 'attività non trovata' }, 404);
      await db.from('showcase_google').update({ gbp_loc: x.loc, gbp_title: x.title, place_id: x.place_id || null, place_name: x.title, place_url: x.url || null, place_addr: x.addr || null, error: null }).eq('pro_id', user.id);
      return J({ ok: true, n: await syncPro(user.id, C) });
    }
    if (b.a === 'gbp_url') {
      if (!C.id || !C.secret) return J({ error: 'Accesso Google non configurato' }, 409);
      const o = String(b.origin || ''); if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(o) && !/^http:\/\/localhost(:\d+)?$/.test(o)) return J({ error: 'origine non valida' }, 400);
      const raw = b64u(JSON.stringify({ p: user.id, o, t: Date.now() })); const state = raw + '.' + await hmac(C.gcal_key, 'gbp:' + raw);
      const q = new URLSearchParams({ client_id: C.id, redirect_uri: FN, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state });
      return J({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + q });
    }
    if (b.a === 'show') { const { error } = await db.from('showcase_google').update({ show: b.show !== false, updated_at: new Date().toISOString() }).eq('pro_id', user.id); if (error) throw new Error(error.message); return J({ ok: true }); }
    if (b.a === 'sync') { const G = await mine(); if (!G?.gbp_loc) return J({ error: 'profilo Google non collegato' }, 404); try { return J({ ok: true, n: await syncPro(user.id, C) }); } catch (e) { return J({ error: gbpError(e) }, 502); } }
    if (b.a === 'disconnect') {
      const { data: T } = await db.from('showcase_gtok').select('refresh_token').eq('pro_id', user.id).maybeSingle();
      if (T?.refresh_token) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(T.refresh_token), { method: 'POST' }).catch(() => {});
      await db.from('showcase_gtok').delete().eq('pro_id', user.id);
      await db.from('ext_reviews').delete().eq('pro_id', user.id).eq('src', 'google');
      await db.from('showcase_google').update({ gbp_loc: null, gbp_title: null, gbp_email: null, rating: null, total: null, last_sync: null, error: null }).eq('pro_id', user.id);
      return J({ ok: true });
    }
    if (b.a === 'off') { await db.from('showcase_gtok').delete().eq('pro_id', user.id); await db.from('ext_reviews').delete().eq('pro_id', user.id); await db.from('showcase_google').delete().eq('pro_id', user.id); return J({ ok: true }); }
    // togliere un risultato: cancella anche le foto pubbliche copiate dal cliente
    if (b.a === 'sr_del') {
      const { data: R } = await db.from('showcase_results').select('id,pub_before,pub_after').eq('id', +b.id).eq('pro_id', user.id).maybeSingle(); if (!R) return J({ error: 'non trovato' }, 404);
      const paths = [R.pub_before, R.pub_after].filter(Boolean).map((u: string) => u.split('/object/public/results/')[1]).filter(Boolean);
      if (paths.length) await db.storage.from('results').remove(paths);
      await db.from('showcase_results').delete().eq('id', R.id); return J({ ok: true });
    }
    return J({ error: 'azione sconosciuta' }, 400);
  } catch (e) { console.error(b.a, e); return J({ error: String((e as Error).message || e) }, 502); }
});
