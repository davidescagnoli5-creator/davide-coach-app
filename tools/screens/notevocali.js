// Allenamenti completati "Visto / Non visto" dalla lista + vocali nelle note esercizio (coach e cliente), Supabase finto:
// node tools/screens/notevocali.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const extra = role => ({
  workout_logs: [{ id: 501, client_id: CL0, pro_id: PRO, name: 'Upper 1', done_at: new Date().toISOString(), seen_at: null, feeling: 4, data: [{ ex: 1, name: 'Panca piana con bilanciere', sets: [{ load: 60, reps: 8, done: true }] }] },
    { id: 502, client_id: CL0, pro_id: PRO, name: 'Lower 1', done_at: new Date(Date.now() - 864e5).toISOString(), seen_at: new Date().toISOString(), feeling: 3, data: [] }],
  exercise_notes: [{ id: 901, client_id: CL0, pro_id: PRO, exercise_id: 1, sender: role === 'pro' ? CL0 : PRO, body: role === 'pro' ? 'Sento la spalla, va bene?' : 'Abbassa il carico a 55 kg', created_at: new Date().toISOString(), read_at: null },
    { id: 902, client_id: CL0, pro_id: PRO, exercise_id: 1, sender: CL0, body: '', file_path: CL0 + '/' + PRO + '/1-vocale.webm', file_name: 'Vocale 0:05', file_type: 'audio/webm', created_at: new Date().toISOString(), read_at: null }],
});
const fakeMic = () => {
  navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() { window.__micStops = (window.__micStops || 0) + 1; } }] });
  window.MediaRecorder = class { constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm;codecs=opus'; } static isTypeSupported(t) { return /webm/.test(t); }
    start() { this.state = 'recording'; this.iv = setInterval(() => this.ondataavailable && this.ondataavailable({ data: new Blob(['x'.repeat(200)], { type: 'audio/webm' }) }), 250); }
    stop() { clearInterval(this.iv); this.state = 'inactive'; this.ondataavailable && this.ondataavailable({ data: new Blob(['y'.repeat(50)], { type: 'audio/webm' }) }); setTimeout(() => this.onstop && this.onstop(), 10); } };
};
async function run(b, origin, role, w) {
  const p = await page(b, { role, w, h: w < 500 ? 844 : 900, mobile: w < 500, extra });
  await p.addInitScript(fakeMic);
  const ups = [], ins = [], pat = [];
  await p.route(/supabase\.co\/(storage|rest)\/v1\/(object|exercise_notes|workout_logs)/, async r => { const u = r.request().url(), m = r.request().method();
    if (/storage\/v1\/object\/files\//.test(u) && m === 'POST') { ups.push(decodeURIComponent(u.split('/object/files/')[1])); return r.fulfill({ json: { Key: 'files/x' } }); }
    if (/storage\/v1\/object\/sign/.test(u)) return r.fulfill({ json: { signedURL: '/x.webm' } });
    if (/exercise_notes/.test(u) && m === 'POST') { ins.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 201, json: [] }); }
    if (/workout_logs/.test(u) && m === 'PATCH') { pat.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204, body: '' }); }
    if (/exercise_notes/.test(u) && m === 'PATCH') return r.fulfill({ status: 204, body: '' });
    return r.fallback(); });
  const T = role + ' ' + w + ': ';
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
  if (role === 'pro') {
    await p.evaluate(() => { const b = document.querySelector('#tr [data-tab="done"]'); b && b.click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = document.querySelector('#tr [data-df="all"]'); b && b.click(); }); await p.waitForTimeout(300);
    ok(await p.locator('#tr [data-seen="501"]').count() === 1 && await p.locator('#tr [data-seen="502"]').count() === 1, T + 'ogni allenamento ha il tasto Visto/Non visto nella lista');
    await p.screenshot({ path: `${__dirname}/out/nv-lista-${w}.png` });
    ok(/Non visto/.test(await p.locator('#tr [data-seen="502"]').innerText()), T + 'allenamento già visto: tasto «Non visto»');
    const badge = () => p.evaluate(() => { const b = document.querySelector('#tr [data-tab="done"] .tr-b'); return b ? +b.textContent : 0; });
    const b0 = await badge();
    await p.click('#tr [data-seen="502"]'); await p.waitForTimeout(300);
    ok(pat.length === 1 && pat[0].seen_at === null, T + 'Non visto salva seen_at = null');
    ok(await badge() === b0 + 1, T + 'il numero sale di 1 (' + b0 + ' → ' + await badge() + ')');
    ok(/Visto/.test(await p.locator('#tr [data-seen="502"]').innerText()) && await p.locator('#tr [data-log="502"].tr-new').count() === 1, T + 'riga torna «nuovo» e il tasto diventa «Visto»');
    await p.click('#tr [data-seen="502"]'); await p.waitForTimeout(300);
    ok(pat.length === 2 && pat[1].seen_at && await badge() === b0, T + 'Visto salva la data e il numero torna ' + b0);
    // dalla finestra: Segna come non visualizzato
    await p.click('#tr [data-log="501"]'); await p.waitForTimeout(400);
    ok(await p.locator('.tr-ov [data-unseen]').innerText().then(t => /non visualizzato/.test(t)), T + 'nella finestra c\'è «Segna come non visualizzato»');
    await p.click('.tr-ov [data-unseen]'); await p.waitForTimeout(300);
    ok(pat[pat.length - 1].seen_at === null && await p.locator('.tr-ov').count() === 0, T + 'dalla finestra torna non visualizzato');
    await p.evaluate(() => { const b = document.querySelector('#tr [data-th]'); b && b.click(); }); await p.waitForTimeout(500);
  } else {
    await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove())); // messaggio del piano mostrato per primo al cliente
    await p.evaluate(() => { const b = document.querySelector('#tr [data-thc]'); b && b.click(); }); await p.waitForTimeout(600);
  }
  if (!await p.locator('.tr-ov #trMic').count()) { ok(false, T + 'finestra note con microfono non trovata'); return p.context().close(); }
  ok(true, T + 'nella finestra note c\'è «🎤 Vocale»');
  ok(await p.locator('.tr-ov .tr-msg audio').count() === 1, T + 'un vocale ricevuto si ascolta col lettore audio');
  if (w < 500) { // tieni premuto (tocco vero) = registra, rilasci = invia
    const cdp = await p.context().newCDPSession(p); const bb = await p.locator('.tr-ov #trMic').boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.querySelector('#trMic').classList.contains('rec')), T + 'tenendo premuto registra');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(700);
    ok(ups.length === 1 && ins.length === 1, T + 'rilasciando il vocale parte');
    ups.length = 0; ins.length = 0;
  }
  await p.screenshot({ path: `${__dirname}/out/nv-nota-${role}-${w}.png` });
  // tocco = inizia, ritocco = invia
  await p.click('.tr-ov #trMic'); await p.waitForTimeout(1600);
  ok(await p.evaluate(() => document.querySelector('#trMic').classList.contains('rec')) && /registro/.test(await p.locator('#trFn').innerText()), T + 'tocco: registra con il tempo che scorre');
  await p.screenshot({ path: `${__dirname}/out/nv-registra-${role}-${w}.png` });
  await p.click('.tr-ov #trMic'); await p.waitForTimeout(600);
  ok(ups.length === 1 && ups[0].startsWith(CL0 + '/' + PRO + '/') && /\.webm$/.test(ups[0]), T + 'vocale caricato in files/{cliente}/{coach}/…webm (' + ups[0] + ')');
  ok(ins.length === 1 && ins[0].file_type === 'audio/webm' && /^Vocale 0:0[12]$/.test(ins[0].file_name) && ins[0].sender === (role === 'pro' ? PRO : CL0) && ins[0].exercise_id === 1, T + 'nota vocale salvata (' + JSON.stringify({ n: ins[0] && ins[0].file_name, s: ins[0] && ins[0].sender }) + ')');
  ok(await p.evaluate(() => (window.__micStops || 0) >= 1), T + 'microfono spento dopo l\'invio');
  // annulla: chiudo la finestra mentre registra → niente invio
  await p.click('.tr-ov #trMic'); await p.waitForTimeout(800);
  await p.click('.tr-ov [data-x]'); await p.waitForTimeout(500);
  ok(ups.length === 1 && ins.length === 1, T + 'chiudendo la finestra mentre registra non parte niente');
  // il vocale si vede come lettore audio
    const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS ' + errs.join(' | '));
  await p.context().close();
}
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { await run(b, origin, 'pro', 390); await run(b, origin, 'pro', 1440); await run(b, origin, 'client', 390); } catch (e) { ok(false, 'eccezione ' + e.message); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
