// Test fix 2026-12-10 (terzo passaggio): player vocale senza 404 Vercel (src solo
// blob: o URL firmato completo Supabase Storage), prezzi clienti corretti, MRR clienti
// solo autonomi paganti, pacchetti coach normalizzati.
// Esegui: node tools/test-fix6-20261210.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };
const R = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const chat = R('web/chat.js'), bz = R('web/business.js'), idx = R('web/index.html'), sw = R('web/sw.js');
const fix6 = R('supabase/owner-billing-fix6.sql'), ent = R('supabase/account-enterprise.sql'), aut = R('supabase/clienti-autonomi.sql');
const HOST = 'https://cprxonxsgbtfdvszyais.supabase.co';
const SIGN = HOST + '/storage/v1/object/sign/voice/';

/* 1) simulazione risoluzione audio: l'URL finale è sempre blob: o host storage */
{
  const grab = (re) => { const m = chat.match(re); assert(m, 'blocco non trovato: ' + re); return m[0]; };
  const normPathSrc = grab(/const normPath = p => \{[\s\S]*?\};/);
  const candsSrc = grab(/const audioCandidates = m => \{[\s\S]*?\};/);
  const resSrc = grab(/const STORAGE_SIGN[\s\S]*?async function urlFor\(path, m\) \{ return resolveAudio\(m \|\| \{ audio_path: path \}, false\); \}/);
  const normPath = eval(normPathSrc.replace('const normPath =', ''));
  const audioCandidates = eval(candsSrc.replace('const audioCandidates =', ''));
  const CFG = { url: HOST };
  const AU = {};
  const PLAY = { a: { src: '' } };
  // mock storage: download riesce per c1/p1/f.webm; firma restituisce anche una variante solo-percorso
  const storage = mode => ({
    from: () => ({
      download: async p => (p === 'c1/p1/f.webm' ? { data: new Blob(['x']), error: null } : { data: null, error: { message: 'not found' } }),
      createSignedUrl: async p => (mode === 'path-only'
        ? { data: { signedUrl: '/object/sign/voice/' + p + '?token=t' }, error: null }
        : mode === 'full'
          ? { data: { signedUrl: SIGN + p + '?token=t' }, error: null }
          : { data: { signedUrl: 'https://app-salute-davide.vercel.app/voice/' + p }, error: null }),
      list: async () => ({ data: [], error: null })
    })
  });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async u => ({ status: 206, url: u });
  globalThis.URL.createObjectURL = () => 'blob:https://app-salute-davide.vercel.app/uuid-1';
  const build = mode => {
    const sb = { storage: storage(mode) };
    const api = eval('(function(){' + resSrc + '; return { resolveAudio, setAudioSrc, fixSignedUrl, validAudioUrl, STORAGE_SIGN }; })()');
    return api;
  };
  const msg = { audio_path: 'voice/c1/p1/f.webm', client_id: 'c1', pro_id: 'p1' };
  let api = build('full');
  let u = await api.resolveAudio(msg, false);
  ok('download riuscito → blob URL preferito', u.startsWith('blob:'));
  ok('setAudioSrc accetta blob:', api.setAudioSrc(u) === u && PLAY.a.src === u);
  api = build('path-only');
  delete AU['c1/p1/f.webm'];
  // download disattivato per provare la via firmata solo-percorso
  api = (() => { const sb = { storage: { from: () => ({ download: async () => ({ data: null, error: {} }), createSignedUrl: async p => ({ data: { signedUrl: '/object/sign/voice/' + p + '?token=t' }, error: null }), list: async () => ({ data: [], error: null }) }) } }; return eval('(function(){' + resSrc + '; return { resolveAudio, setAudioSrc, fixSignedUrl, validAudioUrl }; })()'); })();
  u = await api.resolveAudio(msg, true);
  ok('URL firmato solo-percorso ricomposto con host storage', u.startsWith(SIGN));
  api = (() => { const sb = { storage: { from: () => ({ download: async () => ({ data: null, error: {} }), createSignedUrl: async p => ({ data: { signedUrl: SIGN + p + '?token=t' }, error: null }), list: async () => ({ data: [], error: null }) }) } }; return eval('(function(){' + resSrc + '; return { resolveAudio, setAudioSrc, fixSignedUrl, validAudioUrl }; })()'); })();
  u = await api.resolveAudio(msg, true);
  ok('URL firmato completo accettato', u.startsWith(SIGN) && u.includes('c1/p1/f.webm'));
  // URL firmato verso host sbagliato: mai in src, risoluzione fallisce pulita
  api = (() => { const sb = { storage: { from: () => ({ download: async () => ({ data: null, error: {} }), createSignedUrl: async p => ({ data: { signedUrl: 'https://app-salute-davide.vercel.app/voice/' + p }, error: null }), list: async () => ({ data: [], error: null }) }) } }; return eval('(function(){' + resSrc + '; return { resolveAudio, setAudioSrc, fixSignedUrl, validAudioUrl }; })()'); })();
  let threw = false; try { await api.resolveAudio(msg, true); } catch (e) { threw = true; }
  ok('URL verso dominio app rifiutato: risoluzione fallisce, nessun src', threw);
  ok('setAudioSrc rifiuta percorso grezzo', (() => { try { api.setAudioSrc('c1/p1/f.webm'); return false; } catch (e) { return true; } })());
  ok('setAudioSrc rifiuta percorso relativo /voice/...', (() => { try { api.setAudioSrc('/voice/c1/p1/f.webm'); return false; } catch (e) { return true; } })());
  ok('validAudioUrl: blob e storage sì, app e grezzo no', api.validAudioUrl('blob:x') && api.validAudioUrl(SIGN + 'a/b.webm?token=t') && !api.validAudioUrl('https://app-salute-davide.vercel.app/x.webm') && !api.validAudioUrl('a/b.webm') && !api.validAudioUrl(''));
  ok('fixSignedUrl ricompone anche senza slash iniziale', api.fixSignedUrl('object/sign/voice/a/b.webm?token=t').startsWith(SIGN));
  globalThis.fetch = oldFetch;
}

/* 2) assegnazioni src nel codice: solo tramite setAudioSrc */
{
  ok('nessuna assegnazione diretta PLAY.a.src = await', !chat.includes('PLAY.a.src = await'));
  ok('playMsg usa setAudioSrc', chat.includes('setAudioSrc(await urlFor(m.audio_path, m))'));
  ok('retry errore usa setAudioSrc con risoluzione forzata', chat.includes('setAudioSrc(await resolveAudio(m, true))'));
  ok('stesso vocale senza sorgente valida: ri-risoluzione', chat.includes('PLAY.id !== m.id || !PLAY.a.src || PLAY.failed === m.id'));
  ok('download blob preferito alla firma', chat.indexOf('const u = await blobOk(p)') < chat.indexOf('const u = await signedOk(p)'));
  ok('verifica firma controlla anche host finale supabase.co', chat.includes('supabase\\.co$'));
  ok('cache AU accettata solo se URL valido', chat.includes('validAudioUrl(AU[key])'));
  ok('script chat.js versionato (cache fresca)', idx.includes('/chat.js?v=6'));
  ok('script business.js versionato', idx.includes('/business.js?v=6'));
  ok('service worker: cache bump dc-files-v2', sw.includes("const CACHE = 'dc-files-v2'"));
}

/* 3) prezzi clienti corretti e fallback allineati */
{
  ok('fix6: correzione condizionale Base 9.99/99 → 4.99/49', fix6.includes("(x->>'id' = 'base' and (x->>'month')::numeric = 9.99 and (x->>'year')::numeric = 99)") && fix6.includes("'{month}', '4.99'::jsonb") && fix6.includes("'{year}', '49'::jsonb"));
  ok('fix6: correzione condizionale Plus 19.99/199 → 9.99/99', fix6.includes("(x->>'id' = 'plus' and (x->>'month')::numeric = 19.99 and (x->>'year')::numeric = 199)") && fix6.includes("'{month}', '9.99'::jsonb") && fix6.includes("'{year}', '99'::jsonb"));
  ok('fix6: solo valori errati noti sostituiti (exists guard)', fix6.includes('and exists (select 1 from jsonb_array_elements'));
  ok('fallback codice: Base 4,99/49 e Plus 9,99/99', bz.includes("{ id: 'base', name: 'Autonomo Base', month: 4.99, year: 49") && bz.includes("{ id: 'plus', name: 'Autonomo Plus', month: 9.99, year: 99"));
  ok('client_price SQL: riserve 4,99/49 e 9,99/99', aut.includes("when 'base' then case when p_period = 'anno' then 49 else 4.99 end") && aut.includes("when 'plus' then case when p_period = 'anno' then 99 else 9.99 end"));
}

/* 4) MRR clienti solo autonomi paganti + pacchetti coach normalizzati */
for (const [name, sql] of [['fix6', fix6], ['enterprise', ent], ['autonomi', aut]]) {
  ok(name + ': MRR clienti esclude clienti con coach attivo', sql.includes('not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = \'active\'))'));
  ok(name + ': conteggio coach_included esposto', sql.includes("'coach_included'"));
  ok(name + ': pacchetti con stato normalizzato lower(btrim)', sql.includes("lower(btrim(status)) = 'active'"));
  ok(name + ': equivalente mensile con periodo normalizzato', sql.includes("case lower(btrim(period)) when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end"));
  ok(name + ': una tantum riportato a parte', sql.includes("'one_time_n'") && sql.includes("'one_time_total'"));
  ok(name + ': chiavi compatibili active/monthly_equiv mantenute', sql.includes("'active', (select count(*) from public.client_subs") && sql.includes("'monthly_equiv'"));
}
{
  ok('fix6: SELECT finale con prezzi, scomposizione MRR e pacchetti', fix6.includes('base_mese') && fix6.includes('attivi_con_coach_esclusi') && fix6.includes('autonomi_paganti_per_piano') && fix6.includes('pacchetti_per_stato_periodo') && fix6.includes('mrr_clienti_da_rpc'));
  ok('fix6: definizioni metriche dichiarate', fix6.includes('MRR clienti autonomi = somma mensile') && fix6.includes('Equivalente mensile pacchetti'));
  ok('Area Owner: nota dichiara esclusi con coach', bz.includes('B.clients.coach_included') && bz.includes('non paganti autonomi'));
  ok('Area Owner: etichetta MRR clienti autonomi paganti', bz.includes('clienti autonomi paganti ${eur(B.mrr_clients || 0)}'));
  ok('owner_billing resta solo owner', fix6.includes("raise exception 'solo owner'") && fix6.includes('revoke execute on function public.owner_billing(int) from public, anon'));
}

console.log('\nFIX6: ' + pass + '/' + pass + ' verdi');
