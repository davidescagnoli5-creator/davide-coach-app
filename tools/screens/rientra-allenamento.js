// Rientrare in un allenamento già svolto (Davide 23/12, Nicolò Tadiello: «cliccando sull'allenamento eseguito mi dà solo il condividi»):
// video dopo le note, serie mancanti, correzioni. Le versioni precedenti non si perdono mai. Supabase finto.
// node tools/screens/rientra-allenamento.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out';
const W = { id: 77, client_id: CL0, pro_id: PRO, name: 'Spalle e Braccia', created_at: new Date().toISOString(), weeks: 1, items: [{ ex: 1, sets: 2, reps: '8-10', rest: 0 }, { ex: 2, sets: 2, reps: '10', rest: 0 }] };
const LOG = () => ({ id: 2690, client_id: CL0, pro_id: PRO, workout_id: 77, name: W.name, done_at: new Date(Date.now() - 36e5).toISOString(), seen_at: new Date().toISOString(), feeling: null, note: 'Volume 720 kg · Faccine: 💪',
  data: [{ ex: 1, name: 'Panca', swapped: false, note: 'sentito bene', files: [], sets: [{ load: 40, reps: 8, done: true, rpe: 8 }, { load: 40, reps: '', done: false }] }, { ex: 2, name: 'Curl', swapped: false, note: '', files: [], sets: [{ load: 12, reps: 10, done: true }] }] });
async function open(b, origin, w, role, row) {
  const p = await page(b, { role, w, h: 844, mobile: w < 500, extra: () => ({ messages: [], workouts: [W], workout_logs: [row], exercise_notes: [] }) }); p.setDefaultTimeout(8000);
  const S = { row, patch: [], notes: [], fail: 0 };
  await p.route(/supabase\.co\/storage\/v1\/object\/files\//, r => r.request().method() === 'POST' ? r.fulfill({ json: { Key: 'files/x' } }) : r.fallback());
  await p.route(/supabase\.co\/rest\/v1\/(exercise_notes|workout_logs)/, async r => { const q = r.request(), m = q.method(), t = /exercise_notes/.test(q.url()) ? 'notes' : 'logs';
    if (m === 'POST') { const o = Object.assign({ id: 900 + S.notes.length }, JSON.parse(q.postData())); S.notes.push(o); return r.fulfill({ status: 201, json: (q.headers().accept || '').includes('pgrst.object') ? o : [o] }); }
    if (m === 'DELETE') { S.del = 1; return r.fulfill({ status: 204, body: '' }); }
    if (t === 'logs' && m === 'PATCH') { if (S.fail) { S.fail--; return r.fulfill({ status: 500, json: { message: 'server occupato' } }); } const u = JSON.parse(q.postData()); S.patch.push(u); Object.assign(S.row, u); return r.fulfill({ json: [{ id: 2690 }] }); }
    if (t === 'logs' && m === 'GET') return r.fulfill({ json: (q.headers().accept || '').includes('pgrst.object') ? S.row : [S.row] });
    return r.fallback(); });
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2800); return [p, S];
}
async function client(b, origin, w) {
  const T = w + ': ', first = LOG(), [p, S] = await open(b, origin, w, 'client', LOG());
  const L = p.locator('.tr-ov .trLg');
  await p.locator('#tr [data-logrow="2690"] b').first().click(); ok(await L.count() === 1, T + 'toccando la riga dello Storico si rientra nell\'allenamento');
  ok(await p.locator('#tr [data-share="2690"]').count() === 1 || !(await p.evaluate(() => !!window.SHARE)), T + '«Condividi» resta'); ok(await p.locator('#tr [data-late="2690"]').count() === 1, T + '«📹 Video» resta');
  ok(await L.locator('[data-lsave]').isDisabled() && S.patch.length === 0, T + 'aprire e guardare non scrive nulla');
  await p.setInputFiles('.tr-ov [data-upf="0"]', [{ name: 'dopo.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(90000, 7) }]);
  await L.locator('[data-med="0"] video').waitFor({ state: 'attached' }).catch(() => {});
  ok(S.row.data[0].files.length === 1 && S.notes.length === 1 && S.row.data[0].note === 'sentito bene' && !S.row.data[0].prev, T + 'video aggiunto dopo: la nota già scritta resta', S.row.data[0]);
  await p.fill('.tr-ov input[data-k="0"][data-j="1"][data-f="reps"]', '7'); await L.locator('[data-ldone][data-k="0"][data-j="1"]').click();
  await L.locator('[data-ladd="1"]').click(); await p.fill('.tr-ov input[data-k="1"][data-j="1"][data-f="reps"]', '9'); await p.fill('.tr-ov textarea[data-k="1"]', 'gomito ok'); await p.fill('.tr-ov [data-ladd-note]', 'caricati i video');
  await p.screenshot({ path: `${OUT}/ra-${w}.png` });
  ok(await p.evaluate(() => { const x = document.querySelector('.tr-ov .tr-bx'); return x.scrollWidth <= x.clientWidth + 1; }), T + 'niente scorrimento laterale');
  await L.locator('.trBack').click(); await p.locator('#tr [data-logopen="2690"]').first().click();
  ok(await p.inputValue('.tr-ov textarea[data-k="1"]') === 'gomito ok', T + 'chiuso senza salvare: le modifiche si ritrovano');
  // nel frattempo un altro dispositivo ha aggiunto un file: non si deve perdere
  S.row.data[1].files = [{ path: 'altro/tel.mp4', name: 'tel.mp4', type: 'video/mp4' }];
  S.fail = 1; await L.locator('[data-lsave]').click(); await p.waitForTimeout(500); ok(/Non salvato/.test(await L.locator('[data-lst]').innerText()), T + 'errore del server scritto, niente perso');
  await L.locator('[data-lsave]').click(); await L.waitFor({ state: 'detached' });
  const [a, c] = S.row.data;
  ok(a.sets[1].reps === 7 && a.sets[1].done && a.sets[0].rpe === 8 && a.sets[0].load === 40 && a.files.length === 1, T + 'serie mancante completata, il resto identico', a);
  ok(c.sets.length === 2 && c.sets[1].reps === 9 && c.sets[1].done && c.note === 'gomito ok' && c.files.length === 1, T + 'serie e nota aggiunte, file di un altro dispositivo conservato', c);
  ok(a.prev.length === 1 && JSON.stringify(a.prev[0].sets) === JSON.stringify(first.data[0].sets) && a.prev[0].note === 'sentito bene', T + 'la versione originale resta salvata', a.prev);
  ok(S.row.note.startsWith(first.note + ' · Aggiunto il ') && /caricati i video$/.test(S.row.note), T + 'il report già inviato resta, l\'aggiunta va in coda', S.row.note);
  ok(S.row.seen_at === null && !S.del && S.patch.every(u => Object.keys(u).every(k => ['data', 'note', 'seen_at'].includes(k))), T + 'torna da vedere per il coach, nessuna cancellazione');
  // dalla scheda già svolta
  await p.evaluate(() => sessionStorage.setItem('trOpen', JSON.stringify({ w: 77, y: 0 }))); await p.reload(); await p.locator('#tr .trDoneB [data-logopen="2690"]').click();
  ok(await L.count() === 1 && await p.locator('#trBack').count() === 1, T + 'dalla scheda già svolta si rientra in quello registrato'); await L.locator('[data-th]').first().click(); await p.locator('#trFi').waitFor({ state: 'attached' });
  await p.locator('.tr-ov [data-back]').click(); ok(await L.isVisible(), T + 'dalle note si torna all\'allenamento'); await L.locator('.trBack').click();
  // da Oggi > Completati
  await p.evaluate(() => { sessionStorage.removeItem('trOpen'); location.hash = '#oggi'; }); await p.reload(); await p.waitForTimeout(2500);
  const cm = p.locator('#cmpBox [data-cml="2690"]').first(); const n = await cm.count(); ok(n === 1, T + 'in Oggi l\'allenamento completato c\'è');
  if (n) { await cm.evaluate(e => e.click()); await L.waitFor().catch(() => {}); ok(await L.count() === 1, T + 'da Oggi > Completati si apre quell\'allenamento'); }
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes|500/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs); await p.context().close(); return S.row;
}
async function pro(b, origin, row) {
  const [p] = await open(b, origin, 1440, 'pro', row); await p.evaluate(() => window.trainOpen(null, 2690)); await p.locator('.tr-ov .trPrev').first().waitFor({ state: 'attached' });
  await p.locator('.tr-ov .trPrev summary').first().click(); const t = await p.locator('.tr-ov').innerText(); ok(/40 kg × 8/.test(t) && /sentito bene/.test(t) && /gomito ok/.test(t), 'coach: vede la versione nuova e com\'era prima', t.slice(0, 400));
  await p.screenshot({ path: `${OUT}/ra-coach.png` }); await p.context().close();
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(9200 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { const [r] = await Promise.all([client(b, origin, 390), client(b, origin, 1440)]); await pro(b, origin, r); } catch (e) { ok(false, 'eccezione ' + e.message.split('\n').slice(0, 5).join(' ')); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
