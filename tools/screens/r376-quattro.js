// r376 (Davide 02/01): copia/incolla serie, condividi allenamento passato, previsto/fatto lato coach, vocale normalizzato, Segna come già lette.
// node tools/screens/r376-quattro.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), cp = require('child_process');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out';
const W = { id: 77, client_id: CL0, pro_id: PRO, name: 'Spalle e Braccia', created_at: new Date().toISOString(), weeks: 1, start_date: new Date().toISOString().slice(0, 10),
  items: [{ ex: 1, sets: 3, reps: '8-10', rest: 120, load: 40, rpe: 8, note: 'Anca indietro' }, { ex: 2, sets: 2, reps: '10', rest: 60 }] };
const LOG = () => ({ id: 2690, client_id: CL0, pro_id: PRO, workout_id: 77, name: W.name, done_at: new Date(Date.now() - 36e5).toISOString(), seen_at: null, feeling: null, note: 'Volume 720 kg',
  data: [{ ex: 1, name: 'Panca piana con bilanciere', swapped: false, note: '', files: [], sets: [{ load: 40, reps: 8, done: true }, { load: 40, reps: 7, done: true }] }] });
async function open(b, origin, w, role) {
  const p = await page(b, { role, w, h: w < 500 ? 844 : 900, mobile: w < 500, extra: () => ({ messages: [], workouts: [W], workout_logs: [LOG()], exercise_notes: [
      { id: 601, client_id: CL0, pro_id: PRO, exercise_id: 1, sender: PRO, body: 'Torace aperto, gomiti leggermente in avanti.', file_path: null, created_at: new Date(Date.now() - 2 * 864e5).toISOString(), read_at: new Date().toISOString() },
      { id: 602, client_id: CL0, pro_id: PRO, exercise_id: 1, sender: PRO, body: '', file_path: 'x/vocale.webm', file_name: 'Vocale 0:12', file_type: 'audio/webm', created_at: new Date(Date.now() - 9 * 864e5).toISOString(), read_at: new Date().toISOString() }], notifications: [
      { id: 501, user_id: CL0, type: 'piani', title: 'Nuova scheda pronta', body: '', url: '#allenamento', created_at: new Date().toISOString(), read_at: null },
      { id: 502, user_id: CL0, type: 'piani', title: 'Piano aggiornato', body: '', url: '#nutrizione', created_at: new Date().toISOString(), read_at: null },
      { id: 503, user_id: CL0, type: 'piani', title: 'Avviso vecchio', body: '', url: '#oggi', created_at: new Date().toISOString(), read_at: new Date().toISOString() }] }) });
  p.setDefaultTimeout(9000);
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2800); return p;
}
async function client(b, origin, w) {
  const T = 'cliente ' + w + ': ', p = await open(b, origin, w, 'client');
  // 2) condividi da allenamento passato rientrato
  await p.locator('#tr [data-logrow="2690"] b').first().click();
  ok(await p.locator('.tr-ov [data-lshare]').count() === 1, T + 'allenamento passato: «Condividi» dentro il dettaglio');
  await p.locator('.tr-ov [data-lshare]').click(); await p.waitForTimeout(900);
  ok(await p.locator('.shrO').count() === 1, T + 'Condividi apre la condivisione dell\'allenamento passato');
  await p.screenshot({ path: `${OUT}/r376-share-${w}.png` });
  await p.evaluate(() => document.querySelectorAll('.shrO').forEach(x => x.remove()));
  // copia/incolla anche nel dettaglio passato
  await p.locator('.tr-ov input[data-k="0"][data-j="0"][data-f="load"] + [data-cp]').click(); await p.waitForTimeout(200);
  ok(/Copiato 40/.test(await p.locator('#toast').innerText().catch(() => '')), T + 'copia dal dettaglio passato');
  await p.locator('.tr-ov .trBack').click(); await p.waitForTimeout(300);
  // 1) copia/incolla in compilazione
  await p.evaluate(() => sessionStorage.setItem('trOpen', JSON.stringify({ w: 77, y: 0 }))); await p.reload(); await p.waitForTimeout(2800);
  const load0 = '#tr input[data-i="0"][data-j="0"][data-f="load"]', reps1 = '#tr input[data-i="0"][data-j="1"][data-f="reps"]';
  ok(await p.locator(load0).count() === 1, T + 'scheda aperta con caselle serie');
  if (!(await p.locator(load0).isVisible())) { await p.locator('#tr [data-ek="0"]').first().click(); await p.waitForTimeout(500); }
  await p.fill(load0, '42,5'); await p.locator(load0 + ' + [data-cp]').click(); await p.waitForTimeout(200);
  ok(/Copiato 42,5/.test(await p.locator('#toast').innerText().catch(() => '')), T + '⧉ copia il valore della casella piena');
  await p.locator(reps1 + ' + [data-cp]').click(); await p.waitForTimeout(200);
  ok(await p.inputValue(reps1) === '42,5', T + '📋 incolla in un\'altra casella vuota');
  const draft = await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('trDraft')); return k ? JSON.parse(localStorage.getItem(k)) : null; });
  ok(draft && draft.items[0].sets[1].reps === '42,5', T + 'valore incollato salvato nella bozza come gli altri', draft && draft.items[0].sets);
  await p.screenshot({ path: `${OUT}/r376-serie-${w}.png` });
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs);
  await p.context().close();
}
async function pro(b, origin, w) {
  const T = 'coach ' + w + ': ', p = await open(b, origin, w, 'pro');
  await p.evaluate(() => window.trainOpen(null, 2690));
  await p.locator('.tr-ov [data-pf]').first().waitFor({ state: 'attached' });
  const t = await p.locator('.tr-ov').innerText();
  ok(/Previsto: 3 serie × 8-10/.test(t) && /40 kg/.test(t) && /RPE 8/.test(t), T + 'previsto con serie, ripetizioni e specifiche dalla scheda', t.slice(0, 500));
  ok(/8-10 @ 40 kg/.test(t) && /40 kg × 8 ✓/.test(t) && /40 kg × 7 ✓/.test(t), T + 'previsto e fatto affiancati per serie', t.slice(0, 500));
  await p.screenshot({ path: `${OUT}/r376-coach-${w}.png` });
  await p.context().close();
}
async function voice(b, origin) {
  const p = await open(b, origin, 390, 'client');
  // webm/opus vero (come registra Android) -> deve diventare WAV riproducibile ovunque
  const webm = cp.execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-c:a', 'libopus', '-f', 'webm', '-'], { maxBuffer: 1 << 22 });
  const r = await p.evaluate(async b64 => {
    const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const v = await voiceBlob(new Blob([buf], { type: 'audio/webm' }), 'audio/webm');
    const head = new Uint8Array(await v.blob.slice(0, 4).arrayBuffer());
    const a = new Audio(URL.createObjectURL(v.blob)); const dur = await new Promise(res => { a.onloadedmetadata = () => res(a.duration); a.onerror = () => res(-1); setTimeout(() => res(-2), 4000); });
    const mp4 = await voiceBlob(new Blob(['x'], { type: 'audio/mp4' }), 'audio/mp4');
    return { mime: v.mime, ext: v.ext, riff: String.fromCharCode(...head), dur, mp4ext: mp4.ext, mimePref: voiceMime() };
  }, webm.toString('base64'));
  ok(r.mime === 'audio/wav' && r.ext === 'wav' && r.riff === 'RIFF' && r.dur > .5, 'vocale webm Android normalizzato in WAV riproducibile', r);
  ok(r.mp4ext === 'm4a', 'vocale mp4 iPhone resta mp4', r);
  ok(!r.mimePref || /mp4|webm|ogg/.test(r.mimePref), 'formato di registrazione scelto tra quelli supportati', r);
  await p.context().close();
}

async function notif(b, origin, w, role) {
  const T = 'notifiche ' + role + ' ' + w + ': ', p = await open(b, origin, w, role);
  await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(3000);
  if (role === 'client') {
    ok(await p.locator('[data-cli-unread-all]').count() === 1, T + '«Segna come non lette» resta');
    const btn = p.locator('[data-cli-read-all]');
    ok(await btn.count() === 1 && /Segna come già lette \(2\)/.test(await btn.innerText()), T + '«Segna come già lette (2)» presente', await btn.innerText().catch(() => ''));
    await p.screenshot({ path: `${OUT}/r376-notifiche-${w}.png` });
    await btn.click(); await p.waitForTimeout(1200);
    const t = await p.locator('#cp-notifiche').innerText();
    ok(/Non lette \(0\)/.test(t) && /Lette \(3\)/.test(t), T + 'dopo il tocco: Non lette (0), Lette (3)', t.slice(0, 300));
    ok(await p.locator('[data-cli-read-all]').isDisabled(), T + 'con zero non lette il tasto è spento');
  } else {
    ok(await p.locator('[data-nunread]').count() === 1, T + '«Segna come non lette» resta');
    const btn = p.locator('[data-nreadall]');
    ok(await btn.count() === 1, T + '«Segna come già lette» presente');
    const before = await btn.innerText();
    if (!/\(0\)/.test(before)) { await btn.click(); await p.waitForTimeout(1500); }
    const t = await p.locator('#cp-notifiche').innerText();
    ok(/Non lette \(0\)/.test(t), T + 'dopo il tocco: Non lette (0) (prima: ' + before + ')', t.slice(0, 300));
    ok(await p.locator('[data-nreadall]').isDisabled(), T + 'con zero non lette il tasto è spento');
  }
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs);
  await p.context().close();
}

async function storicoVideo(b, origin, w) {
  const T = 'storico/video cliente ' + w + ': ', p = await open(b, origin, w, 'client');
  await p.evaluate(() => sessionStorage.setItem('trOpen', JSON.stringify({ w: 77, y: 0 }))); await p.reload(); await p.waitForTimeout(2800);
  await p.locator('#tr [data-ek="0"]').first().click(); await p.waitForTimeout(900);
  const t = await p.locator('#tr .tr-ex[data-k="0"]').innerText();
  ok(/Commenti e vocali del coach/.test(t) && /Torace aperto/.test(t) && /Settimana del/.test(t), T + 'storico esercizio con commenti coach per settimana', t.slice(0, 400));
  ok(await p.locator('#tr .tr-hist-coach .tr-vp').count() === 1, T + 'vocale del coach riproducibile nello storico');
  await p.screenshot({ path: `${OUT}/r376-storico-${w}.png` });
  ok(await p.locator('#tr [data-fold]').count() >= 1, T + 'prima dell\'esecuzione video/tecnica come oggi');
  const load0 = '#tr input[data-i="0"][data-j="0"][data-f="load"]';
  await p.fill(load0, '41');
  const start = p.locator('#trStart, [data-sess-start]').first();
  if (await start.count()) { await start.click(); await p.waitForTimeout(900); }
  ok(await p.locator('#tr [data-vtech="0"]').count() === 1, T + 'in esecuzione video/tecnica chiusi con tasto finestrella');
  ok(await p.locator('#tr .tr-fold:visible').count() === 0, T + 'video/descrizione non aperti di default in esecuzione');
  await p.locator('#tr [data-vtech="0"]').click(); await p.waitForTimeout(700);
  ok(await p.locator('.tr-ov .tr-tech').count() >= 1, T + 'finestrella con descrizione tecnica aperta');
  await p.screenshot({ path: `${OUT}/r376-finestrella-${w}.png` });
  await p.locator('.tr-ov [data-x]').first().click(); await p.waitForTimeout(400);
  ok(await p.inputValue(load0) === '41', T + 'chiusa la finestrella, valori inseriti intatti');
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs);
  await p.context().close();
}

async function moderazione(b, origin, w) {
  const T = 'moderazione ' + w + ': ';
  const msgs = [
    { id: 701, client_id: CL0, pro_id: PRO, sender: CL0, body: 'Messaggio di prova del cliente', kind: 'text', created_at: new Date(Date.now() - 36e5).toISOString(), read_at: new Date().toISOString() },
    { id: 702, client_id: CL0, pro_id: PRO, sender: PRO, body: 'Risposta di prova del coach', kind: 'text', created_at: new Date().toISOString(), read_at: new Date().toISOString() }];
  const mk = async role => {
    const p = await page(b, { role, w, h: w < 500 ? 844 : 900, mobile: w < 500, extra: () => ({ messages: msgs.map(m => ({ ...m })), workouts: [W], workout_logs: [LOG()], exercise_notes: [] }) });
    p.setDefaultTimeout(9000); p._del = [];
    await p.route(/rest\/v1\/messages/, async r => { if (r.request().method() !== 'DELETE') return r.fallback();
      const id = +new URL(r.request().url()).searchParams.get('id').slice(3); p._del.push(id); return r.fulfill({ json: [{ id }] }); });
    await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3000); return p;
  };
  const pro = await mk('pro');
  const peer = pro.locator('[data-p]').first(); if (await peer.count()) { await peer.click(); await pro.waitForTimeout(1500); }
  ok(await pro.locator('[data-del="701"]').count() === 1, T + 'coach: elimina sul messaggio del proprio cliente');
  await pro.screenshot({ path: `${OUT}/r376-moderazione-${w}.png` });
  if (await pro.locator('[data-del="701"]').count()) { await pro.locator('[data-del="701"]').click(); await pro.waitForTimeout(600);
    const okB = pro.locator('.plO [data-c="ok"]'); if (await okB.count()) await okB.click(); await pro.waitForTimeout(900); }
  ok(pro._del.join() === '701' && !(await pro.locator('body').innerText()).includes('Messaggio di prova del cliente'), T + 'messaggio cliente eliminato per tutti', pro._del);
  await pro.context().close();
  const cli = await mk('client');
  ok(await cli.locator('[data-del="702"]').count() === 0, T + 'cliente: nessun elimina sul messaggio del coach');
  await cli.context().close();
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(9300 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { await client(b, origin, 390); await client(b, origin, 1440); await pro(b, origin, 390); await pro(b, origin, 1440); await voice(b, origin); await notif(b, origin, 390, 'client'); await notif(b, origin, 1440, 'client'); await notif(b, origin, 390, 'pro'); await notif(b, origin, 1440, 'pro'); await storicoVideo(b, origin, 390); await storicoVideo(b, origin, 1440); await moderazione(b, origin, 390); await moderazione(b, origin, 1440); }
  catch (e) { ok(false, 'eccezione ' + e.message.split('\n').slice(0, 5).join(' ')); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
