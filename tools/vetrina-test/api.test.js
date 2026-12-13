// Prove reali: Postgres con RLS vere + funzione greviews vera + finto Google.
const M = require('./mock'); const { createClient } = require('@supabase/supabase-js'); const assert = require('assert');
const U = 'http://localhost:54321';
const PRO = '11111111-1111-1111-1111-111111111111', CLI = '22222222-2222-2222-2222-222222222222', OTHER = '33333333-3333-3333-3333-333333333333', CLI2 = '44444444-4444-4444-4444-444444444444';
const as = uid => createClient(U, M.KEY, { global: { headers: { Authorization: 'Bearer ' + M.jwt(uid) } }, auth: { persistSession: false } });
const anon = createClient(U, M.KEY, { auth: { persistSession: false } });
let ok = 0; const t = async (n, f) => { try { await f(); ok++; console.log('✓', n); } catch (e) { console.log('✗', n, '\n ', e.message); process.exitCode = 1; } };
(async () => {
  const srv = await M.start(); const P = M.pool;
  for (const s of ["truncate auth.users cascade", "delete from showcase", "delete from messages", "delete from consents", "delete from health_days", "delete from progress_photos", "delete from storage.objects", "delete from net.calls", "delete from push_cfg"]) await P.query(s);
  for (const [id, role, name, pro] of [[PRO, 'pro', 'Davide Coach', null], [CLI, 'client', 'Marco Rossi', PRO], [OTHER, 'pro', 'Altro Coach', null], [CLI2, 'client', 'Anna Bianchi', OTHER]]) { await P.query('insert into auth.users values ($1)', [id]); await P.query('insert into profiles values ($1,$2,$3,$4,$5)', [id, role, name, 'C' + id[0], pro]); }
  await P.query(`insert into push_cfg values ('admin_id',$1),('gcal_key',repeat('k',64)),('gcal_client_id','x.apps.googleusercontent.com'),('gcal_client_secret','secret12345')`, [PRO]);
  await P.query(`insert into showcase (pro_id, slug, published, data) values ($1,'davide',true,'{}'),($2,'altro',true,'{}')`, [PRO, OTHER]);
  // dati del cliente: peso e composizione su 12 settimane
  for (let i = 0; i <= 84; i += 7) await P.query(`insert into health_days values ($1, date '2026-09-01' + $2::int, $3)`, [CLI, i, JSON.stringify({ weight: +(88 - i * 0.07).toFixed(1), fat: +(24 - i * 0.04).toFixed(1), ...(i % 14 === 0 ? { muscle: +(36 + i * 0.01).toFixed(1) } : {}) })]);
  await P.query(`insert into health_days values ($1, '2026-12-01', '{"steps":9000}')`, [CLI]);
  const pro = as(PRO), cli = as(CLI), other = as(OTHER), cli2 = as(CLI2);
  // foto progressi caricate dal cliente nel bucket privato files
  const jpg = require('fs').readFileSync('/tmp/t/face.jpg');
  for (const [k, d] of [['a', '2026-09-01'], ['b', '2026-11-24']]) { const p = `${CLI}/${PRO}/progress/${k}.jpg`; const u = await cli.storage.from('files').upload(p, jpg, { contentType: 'image/jpeg' }); assert(!u.error, u.error?.message); await cli.from('progress_photos').insert({ client_id: CLI, pro_id: PRO, path: p, angle: 'fronte', taken_on: d }); }
  const ph = (await cli.from('progress_photos').select('id').order('taken_on')).data;

  await t('Recensioni: senza chiave la ricerca non parte', async () => { const r = await pro.functions.invoke('greviews', { body: { a: 'status' } }); assert.equal(r.data.places, false); assert.equal(r.data.admin, true);
    const f = await pro.functions.invoke('greviews', { body: { a: 'find', q: 'Studio test' } }); assert(f.error); });
  await t('Recensioni: chiave sbagliata rifiutata, giusta salvata (solo admin)', async () => {
    M.GOOGLE.badKey = true; let r = await pro.functions.invoke('greviews', { body: { a: 'setup', key: 'AIza' + 'x'.repeat(35) } }); assert(r.error); M.GOOGLE.badKey = false;
    r = await other.functions.invoke('greviews', { body: { a: 'setup', key: 'AIza' + 'x'.repeat(35) } }); assert(r.error, 'un coach qualsiasi non deve poter salvare la chiave');
    r = await pro.functions.invoke('greviews', { body: { a: 'setup', key: 'AIza' + 'x'.repeat(35) } }); assert(!r.error, r.error?.message);
    assert.equal((await P.query(`select v from push_cfg where k='places_key'`)).rows[0].v.length, 39); });
  await t('Recensioni: il cliente non può usare le azioni da coach', async () => { const r = await cli.functions.invoke('greviews', { body: { a: 'find', q: 'Studio' } }); assert(r.error); });
  await t('Recensioni: ricerca scheda e scelta', async () => {
    const f = await pro.functions.invoke('greviews', { body: { a: 'find', q: 'Studio Test Coach Milano' } }); assert.equal(f.data.places.length, 1); assert.equal(f.data.places[0].rating, 4.8);
    const s = await pro.functions.invoke('greviews', { body: { a: 'set', id: f.data.places[0].id } }); assert(!s.error, s.error?.message);
    const g = (await pro.from('showcase_google').select('*').single()).data; assert.equal(g.place_name, 'Studio Test Coach'); assert.equal(g.show, true); });
  await t('Pagina pubblica: media, totale e 5 recensioni dal vivo (niente salvato)', async () => {
    const r = await (await fetch(U + '/functions/v1/greviews?s=davide')).json(); assert.equal(r.src, 'places'); assert.equal(r.total, 57); assert.equal(r.reviews.length, 5); assert.equal(r.reviews[0].author, 'Autore 5'); // dalla più recente
    assert.equal((await P.query('select count(*)::int n from ext_reviews')).rows[0].n, 0); });
  await t('Pagina pubblica: vetrina non pubblicata = 404', async () => { await P.query(`update showcase set published=false where slug='altro'`); const r = await fetch(U + '/functions/v1/greviews?s=altro'); assert.equal(r.status, 404); });
  await t('Coach: "show" modificabile, il resto no', async () => {
    const a = await pro.from('showcase_google').update({ show: false }).eq('pro_id', PRO).select(); assert(!a.error, a.error?.message);
    assert.equal((await (await fetch(U + '/functions/v1/greviews?s=davide')).json()).src, 'none');
    const b = await pro.from('showcase_google').update({ rating: 5, total: 999 }).eq('pro_id', PRO); assert(b.error, 'il coach non deve poter cambiare media e totale');
    await pro.from('showcase_google').update({ show: true }).eq('pro_id', PRO); });
  await t('Token Google e recensioni salvate: illeggibili/inscrivibili da client e anonimi', async () => {
    assert.equal(((await pro.from('showcase_gtok').select('*')).data || []).length, 0);
    const w = await pro.from('ext_reviews').insert({ pro_id: PRO, src: 'google', ext_id: 'fake', stars: 5, body: 'finta' }); assert(w.error, 'non si devono poter inserire recensioni finte'); });
  await t('Profilo Google Business: collegamento OAuth, import di tutte (63, 2 pagine), sedi', async () => {
    const u = await pro.functions.invoke('greviews', { body: { a: 'gbp_url', origin: 'https://app.test' } }); const st = new URL(u.data.url).searchParams.get('state'); assert(new URL(u.data.url).searchParams.get('scope').includes('business.manage'));
    const bad = await fetch(U + '/functions/v1/greviews?code=good&state=' + st.replace(/.$/, 'x')); assert((await bad.text()).includes('non valido'));
    const cb = await fetch(U + '/functions/v1/greviews?code=good&state=' + encodeURIComponent(st)); const html = await cb.text(); assert(html.includes('Profilo Google collegato'), html.slice(0, 300));
    const g = (await pro.from('showcase_google').select('*').single()).data; assert.equal(g.gbp_loc, 'accounts/1/locations/9'); assert.equal(g.total, 63); assert.equal(+g.rating, 4.6);
    assert.equal((await pro.from('ext_reviews').select('*')).data.length, 63);
    const pub = await (await fetch(U + '/functions/v1/greviews?s=davide')).json(); assert.equal(pub.src, 'gbp'); assert.equal(pub.reviews.length, 60); assert.equal(pub.reviews[0].reply, 'Grazie!'); assert.equal(pub.reviews.find(x => x.body === 'Testo GBP 3').author, 'Utente Google'); });
  await t('Aggiornamento automatico (cron ogni ora): nuova recensione compare, cancellata sparisce', async () => {
    M.GOOGLE.gbp.unshift({ reviewId: 'nuova', reviewer: { displayName: 'Nuovo cliente' }, starRating: 'FIVE', comment: 'Appena scritta', createTime: '2026-12-09T09:00:00Z', updateTime: '2026-12-09T09:00:00Z' }); M.GOOGLE.gbp.splice(10, 1);
    const no = await fetch(U + '/functions/v1/greviews', { method: 'POST', body: JSON.stringify({ a: 'tick' }) }); assert.equal(no.status, 401);
    const r = await (await fetch(U + '/functions/v1/greviews', { method: 'POST', headers: { 'x-gcal-key': 'k'.repeat(64) }, body: JSON.stringify({ a: 'tick' }) })).json(); assert.equal(r.ok, 1);
    const pub = await (await fetch(U + '/functions/v1/greviews?s=davide')).json(); assert.equal(pub.reviews[0].body, 'Appena scritta'); assert.equal(pub.total, 63);
    assert.equal((await P.query(`select count(*)::int n from ext_reviews where ext_id='r9'`)).rows[0].n, 0); });
  await t('Cron: job presente e chiama la funzione con la chiave', async () => { const j = (await P.query(`select * from cron.job where jobname='greviews_tick'`)).rows[0]; assert(j.schedule === '17 * * * *');
    await P.query(j.command); const c = (await P.query('select * from net.calls')).rows.pop(); assert(c.url.endsWith('/greviews')); assert.equal(c.headers['x-gcal-key'], 'k'.repeat(64)); });
  await t('Google non approvato (403): messaggio chiaro, vetrina resta sulle ultime recensioni', async () => {
    M.GOOGLE.gbpForbidden = true; const r = await pro.functions.invoke('greviews', { body: { a: 'sync' } }); assert(r.error);
    const g = (await pro.from('showcase_google').select('error').single()).data; assert(/approvazione di Google/.test(g.error), g.error); M.GOOGLE.gbpForbidden = false;
    await pro.functions.invoke('greviews', { body: { a: 'sync' } }); assert.equal((await pro.from('showcase_google').select('error').single()).data.error, null); });
  await t('Scollega profilo: token revocato, recensioni copiate cancellate, torna la scheda', async () => {
    const r = await pro.functions.invoke('greviews', { body: { a: 'disconnect' } }); assert(!r.error); assert(M.GOOGLE.calls.includes('revoke'));
    assert.equal((await P.query('select count(*)::int n from ext_reviews')).rows[0].n, 0); assert.equal((await P.query('select count(*)::int n from showcase_gtok')).rows[0].n, 0);
    assert.equal((await (await fetch(U + '/functions/v1/greviews?s=davide')).json()).src, 'places'); });

  // ---------- risultati ----------
  let rid;
  await t('Risultati: anteprima numeri dai dati veri', async () => {
    const r = await pro.rpc('showcase_result_preview', { p_client: CLI, p_since: null, p_until: null, p_metrics: ['weight', 'fat', 'muscle'] }); assert(!r.error, r.error?.message);
    assert.equal(+r.data.weight.from, 88); assert.equal(+r.data.weight.to, 82.1); assert.equal(+r.data.fat.to, 20.6); assert.equal(r.data.weeks, 12); assert(r.data.muscle);
    const x = await other.rpc('showcase_result_preview', { p_client: CLI, p_since: null, p_until: null, p_metrics: ['weight'] }); assert.equal(x.data, null, 'un altro coach non vede i dati'); });
  await t('Risultati: il coach non può creare per clienti non suoi né forzare "ok"', async () => {
    const a = await pro.from('showcase_results').insert({ pro_id: PRO, client_id: CLI2 }); assert(a.error);
    const b = await pro.from('showcase_results').insert({ pro_id: PRO, client_id: CLI, status: 'ok', metrics: ['weight', 'fat'], photo_before: ph[0].id, photo_after: ph[1].id, caption: 'Ricomposizione' }).select().single(); assert(!b.error, b.error?.message);
    assert.equal(b.data.status, 'pending'); rid = b.data.id;
    const c = await pro.from('showcase_results').update({ status: 'ok' }).eq('id', rid).select().single(); assert.equal(c.data.status, 'pending'); });
  await t('Pagina pubblica: niente finché il cliente non acconsente', async () => { const r = await anon.rpc('showcase_results_get', { p_slug: 'davide' }); assert.deepEqual(r.data, []); });
  await t('Cliente: vede la richiesta, carica la foto nel bucket results e acconsente (con iniziale)', async () => {
    const r = await cli.from('showcase_results').select('*').eq('status', 'pending'); assert.equal(r.data.length, 1);
    const up = await cli.storage.from('results').upload(`${CLI}/x1.jpg`, jpg, { contentType: 'image/jpeg' }); assert(!up.error, up.error?.message);
    const bad = await cli2.storage.from('results').upload(`${CLI}/intruso.jpg`, jpg, { contentType: 'image/jpeg' }); assert(bad.error, 'non si scrive nella cartella di un altro');
    const url = cli.storage.from('results').getPublicUrl(`${CLI}/x1.jpg`).data.publicUrl.replace(U, 'https://cprxonxsgbtfdvszyais.supabase.co');
    const ev = await cli.rpc('showcase_result_decide', { p_id: rid, p_ok: true, p_name_mode: 'name', p_before: 'https://evil.example/x.jpg', p_after: null }); assert(ev.error, 'url esterni rifiutati');
    const d = await cli.rpc('showcase_result_decide', { p_id: rid, p_ok: true, p_name_mode: 'initial', p_before: url, p_after: url }); assert(!d.error, d.error?.message);
    const d2 = await cli2.rpc('showcase_result_decide', { p_id: rid, p_ok: false }); assert.equal(d2.data, null, 'un altro cliente non decide per lui');
    assert.equal((await P.query(`select count(*)::int n from consents where kind = 'vetrina_risultato:' || $1 and granted`, [rid])).rows[0].n, 1); });
  await t('Pagina pubblica: risultato con iniziale, numeri e foto', async () => { const r = await anon.rpc('showcase_results_get', { p_slug: 'davide' }); assert.equal(r.data.length, 1); const x = r.data[0];
    assert.equal(x.name, 'M.'); assert.equal(+x.n.weight.to, 82.1); assert(x.before.includes('/results/' + CLI + '/')); assert.equal(x.n.muscle, undefined, 'muscolo non scelto = non mostrato'); });
  await t('Numeri sempre aggiornati: nuova pesata del cliente → vetrina cambia da sola', async () => { await P.query(`insert into health_days values ($1,'2026-12-05','{"weight":81.4}')`, [CLI]);
    const r = await anon.rpc('showcase_results_get', { p_slug: 'davide' }); assert.equal(+r.data[0].n.weight.to, 81.4); });
  await t('Se il coach cambia cosa si mostra, torna "in attesa" (serve un nuovo sì)', async () => { const c = await pro.from('showcase_results').update({ caption: 'Nuova frase', status: 'ok' }).eq('id', rid).select().single(); assert.equal(c.data.status, 'pending');
    assert.equal((await anon.rpc('showcase_results_get', { p_slug: 'davide' })).data.length, 0); await cli.rpc('showcase_result_decide', { p_id: rid, p_ok: true, p_name_mode: 'anon', p_before: null, p_after: null });
    const r = await anon.rpc('showcase_results_get', { p_slug: 'davide' }); assert.equal(r.data[0].name, null); });
  await t('Revoca del cliente: sparisce subito', async () => { const d = await cli.rpc('showcase_result_decide', { p_id: rid, p_ok: false }); assert(!d.error);
    assert.equal((await cli.from('showcase_results').select('status').eq('id', rid).single()).data.status, 'revoked'); assert.equal((await anon.rpc('showcase_results_get', { p_slug: 'davide' })).data.length, 0); });
  await t('Coach toglie un risultato: foto pubbliche cancellate', async () => {
    await cli.rpc('showcase_result_decide', { p_id: rid, p_ok: true, p_name_mode: 'anon', p_before: `https://cprxonxsgbtfdvszyais.supabase.co/storage/v1/object/public/results/${CLI}/x1.jpg`, p_after: null });
    const del = await pro.from('showcase_results').delete().eq('id', rid).select(); assert.equal((del.data || []).length, 0, 'delete diretto non permesso');
    const r = await pro.functions.invoke('greviews', { body: { a: 'sr_del', id: rid } }); assert(!r.error, r.error?.message);
    assert.equal((await P.query(`select count(*)::int n from storage.objects where bucket_id='results'`)).rows[0].n, 0); assert.equal((await P.query('select count(*)::int n from showcase_results')).rows[0].n, 0); });
  console.log(`\n${ok} prove superate`); srv.close(); await P.end();
})();
