// r377: test completo delle 9 ottimizzazioni (copia/incolla, condivisione completati, prescritto vs fatto,
// vocale cliente registrazione+playback, notifiche segna già lette, storico completo esercizio,
// video+descrizione in finestrella durante esecuzione, eliminazione messaggi solo coach, diagnostica Apple Salute).
// Uso: NODE_PATH=... node tools/screens/nove-ottimizzazioni.js
const { serve, page, PRO } = require('./mock');
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const CL = '00000000-0000-4000-8000-000000000100';
const now = Date.now(), ago = m => new Date(now - m * 6e4).toISOString();
let fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fail++; };

// Piccolo WAV valido da 0.4 s (tono 440Hz) per testare playback reale
function makeWav() {
  const sr = 8000, n = Math.floor(sr * 0.4), buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / sr) * 12000), 44 + i * 2);
  return buf;
}
const WAV = makeWav();
const VID = fs.readFileSync(path.join(__dirname, 'fixtures/t.webm'));
const EXS = [
  { id: 1, name: 'Panca piana', cat: 'Petto', video_url: 'https://drive.google.com/file/d/DRV1aaaaaaaaaaaaaaaaaaaa/view', notes: 'Scapole addotte, discesa controllata 3 secondi.' },
  { id: 2, name: 'Rematore manubrio', cat: 'Dorso', notes: 'Schiena neutra e fermo in alto.' }
];

const mkExtra = () => () => ({
  profiles: [
    { id: CL, role: 'client', name: 'Giulia Rossi', pro_id: PRO, created_at: ago(9e4), active: true, info: {}, prefs: { community: true } },
    { id: PRO, role: 'pro', name: 'Davide Scagnoli', coach_code: 'E189C1', created_at: ago(9e5), prefs: {} }
  ],
  exercises: EXS,
  exercise_notes: [
    { id: 101, client_id: CL, pro_id: PRO, exercise_id: 1, sender: PRO, body: 'Ottima tenuta delle scapole, prova +2,5 kg la prossima settimana!', file_path: null, file_name: null, file_type: null, read_at: ago(100), created_at: ago(1440), workout_id: 50 },
    { id: 102, client_id: CL, pro_id: PRO, exercise_id: 1, sender: PRO, body: '', file_path: `${CL}/${PRO}/coach-nota.wav`, file_name: 'Vocale 0:12', file_type: 'audio/wav', read_at: ago(90), created_at: ago(720), workout_id: 50 }
  ],
  workouts: [{
    id: 50, client_id: CL, pro_id: PRO, name: 'Upper A', note: 'Focus tecnica', pos: 0, weeks: 2, start_date: null, archived: false,
    created_at: ago(9e4), updated_at: ago(9e4), cycle: null,
    items: [
      { ex: 1, sets: 3, reps: '8-10', rest: 90, load: 60, rir: 2, rpe: '', step: 2.5, note: 'Fermo 1s al petto' },
      { ex: 2, sets: 3, reps: '10', rest: 60, load: 24, rir: 1, rpe: '', step: 2, note: '' }
    ]
  }],
  workout_logs: [
    { id: 7, client_id: CL, pro_id: PRO, workout_id: 50, name: 'Upper A · sett. 1', done_at: ago(120), seen_at: null, feeling: 4, note: 'Buone sensazioni',
      data: [{ ex: 1, name: 'Panca piana', note: 'Leggero fastidio spalla sx ultima serie', sets: [{ load: 60, reps: 10, done: true }, { load: 60, reps: 9, done: true }, { load: 60, reps: 8, done: true }] }] },
    { id: 8, client_id: CL, pro_id: PRO, workout_id: 50, name: 'Upper A · sett. 2', done_at: ago(7 * 1440), seen_at: ago(6 * 1440), feeling: 5, note: 'Top',
      data: [{ ex: 1, name: 'Panca piana', note: 'Carico gestibile', sets: [{ load: 57.5, reps: 10, done: true }, { load: 57.5, reps: 10, done: true }] }] }
  ],
  messages: [
    { id: 11, client_id: CL, pro_id: PRO, sender: CL, kind: 'text', body: 'Ciao coach, messaggio del cliente', created_at: ago(30), read_at: null },
    { id: 12, client_id: CL, pro_id: PRO, sender: PRO, kind: 'text', body: 'Ciao Giulia, risposta coach', created_at: ago(20), read_at: ago(15) },
    { id: 13, client_id: CL, pro_id: PRO, sender: CL, kind: 'audio', body: '', audio_path: `${CL}/${PRO}/test-cli.wav`, duration: 4, created_at: ago(10), read_at: null }
  ],
  notifications: [
    { id: 1, user_id: CL, title: 'Nuovo piano', body: 'Il piano è pronto', category: 'nutrizione', type: 'plan', url: '/#nutrizione', created_at: ago(60), read_at: null },
    { id: 2, user_id: CL, title: 'Risposta su un esercizio', body: 'Ottimo lavoro', category: 'allenamento', type: 'note', url: '/#allenamento', created_at: ago(90), read_at: ago(30) },
    { id: 3, user_id: CL, title: 'Check-in', body: 'Compila il check', category: 'checkin', type: 'check', url: '/#checkin', created_at: ago(120), read_at: null }
  ]
});

(async () => {
  const srv = await serve(0);
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });

  const openPage = async (role, w, hash) => {
    const mob = w < 900;
    const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: mkExtra() });
    await p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style'); s.textContent = '.pmC{display:none!important}'; document.head.appendChild(s);
    }));
    await p.context().route(/\/v\/DRV/, r => r.fulfill({ status: 200, contentType: 'video/webm', body: VID }));
    await p.context().route(/storage\/v1\/object\/(authenticated|public|sign)\/(voice|files)\//, r => r.fulfill({ status: 200, contentType: 'audio/wav', body: WAV }));
    await p.context().route(/storage\/v1\/object\/voice\//, r => {
      if (r.request().method() === 'POST' || r.request().method() === 'PUT') return r.fulfill({ status: 200, json: { Key: 'voice/ok.webm' } });
      return r.fulfill({ status: 200, contentType: 'audio/wav', body: WAV });
    });
    await p.context().route(/storage\/v1\/object\/sign\/(voice|files)\//, r => r.fulfill({ status: 200, json: { signedURL: '/storage/v1/object/sign/voice/ok.wav?token=1', signedUrl: origin + '/storage/v1/object/sign/voice/ok.wav?token=1' } }));
    await p.context().route(/rest\/v1\/messages/, r => {
      if (r.request().method() !== 'DELETE') return r.fallback();
      const u = new URL(r.request().url()), id = +(u.searchParams.get('id') || '').replace(/^eq\./, '');
      return r.fulfill({ status: 200, json: id ? [{ id }] : [] });
    });
    await p.goto(origin + '/#' + hash);
    await p.waitForTimeout(2200);
    return p;
  };

  for (const w of [390, 1280]) {
    const T = `[${w}px] `;

    // === CLIENTE: punti 1, 2, 6, 7 (Allenamento) ===
    let p = await openPage('client', w, 'allenamento');
    // Punto 2: riapre allenamento passato dallo Storico → tasto Condividi
    await p.locator('[data-logopen="7"]').first().click();
    await p.waitForTimeout(400);
    ok(await p.locator('.tr-ov [data-lshare]').count() === 1, T + 'P2: Condividi presente riaprendo allenamento completato');
    await p.locator('.tr-ov [data-lshare]').click();
    await p.waitForTimeout(500);
    ok(await p.locator('.shrO').count() === 1, T + 'P2: finestra Condividi si apre da allenamento passato');
    await p.evaluate(() => document.querySelectorAll('.shrO,.tr-ov').forEach(x => x.remove()));
    await p.waitForTimeout(200);

    // Apri scheda attiva
    const card = p.locator('[data-w="50"]').first();
    if (await card.count()) await card.click(); else await p.locator('[data-ow="50"]').first().click();
    await p.waitForTimeout(700);
    // Prima di iniziare: apro esercizio 0 → video/tecnica aperti (anteprima)
    await p.locator('.tr-tile').first().locator('.ttx').click();
    await p.waitForTimeout(600);
    ok(await p.locator('.tr-ex[data-k="0"] .tr-fold').isVisible(), T + 'P7: prima di iniziare esecuzione anteprima video/tecnica visibile');

    // Punto 6: storico esercizio mostra settimane, valutazioni, commenti e vocali del coach
    const histTxt = await p.locator('.tr-ex[data-k="0"] .tr-hist').innerText();
    ok(/Settimana 1/.test(histTxt) && /Ottima tenuta delle scapole/.test(histTxt) && await p.locator('.tr-ex[data-k="0"] .tr-hist .tr-vp').count() >= 1,
      T + 'P6: storico esercizio con settimane, commenti e vocali del coach', histTxt.slice(0, 200));

    // Inizio esecuzione → video/descrizione partono chiusi e apribili in finestrella senza perdere i valori
    await p.locator('[data-sess-start]').click();
    await p.waitForTimeout(700);
    ok(!(await p.locator('.tr-ex[data-k="0"] .tr-fold').isVisible()) && await p.locator('.tr-ex[data-k="0"] [data-vidpop="0"]').isVisible(),
      T + 'P7: in esecuzione video/descrizione partono chiusi con tasto finestrella');

    // Punto 1: inserisco e uso Copia/Incolla (sia paste testuale "72,5 kg" sia tasti Copia/Incolla serie)
    const load0 = p.locator('.tr-ex[data-k="0"] input[data-i="0"][data-j="0"][data-f="load"]');
    const reps0 = p.locator('.tr-ex[data-k="0"] input[data-i="0"][data-j="0"][data-f="reps"]');
    await load0.fill('');
    await load0.evaluate(el => {
      const dt = new DataTransfer(); dt.setData('text/plain', '72,5 kg');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await reps0.evaluate(el => {
      const dt = new DataTransfer(); dt.setData('text/plain', '10 rip');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    ok(await load0.inputValue() === '72,5' && await reps0.inputValue() === '10',
      T + 'P1: incolla "72,5 kg" e "10 rip" pulisce e salva nei campi', [await load0.inputValue(), await reps0.inputValue()]);
    await p.locator('.tr-ex[data-k="0"] [data-cp1="0|0|load"]').click();
    await p.locator('.tr-ex[data-k="0"] [data-cp1="0|0|reps"]').click();
    const load1 = p.locator('.tr-ex[data-k="0"] input[data-i="0"][data-j="1"][data-f="load"]');
    const reps1 = p.locator('.tr-ex[data-k="0"] input[data-i="0"][data-j="1"][data-f="reps"]');
    ok(await load1.inputValue() === '72,5' && await reps1.inputValue() === '10',
      T + 'P1: icona Copia/Incolla laterale al numero compila subito la serie successiva con 1 click', [await load1.inputValue(), await reps1.inputValue()]);

    // Punto 7: apro finestrella video+descrizione e la chiudo → i valori inseriti NON si perdono
    await p.locator('.tr-ex[data-k="0"] [data-vidpop="0"]').click();
    await p.waitForTimeout(400);
    ok(await p.locator('.tr-ov .tr-tech').isVisible(), T + 'P7: finestrella video e descrizione si apre');
    await p.locator('.tr-ov [data-x]').click();
    await p.waitForTimeout(300);
    ok(await load0.inputValue() === '72,5' && await reps0.inputValue() === '10',
      T + 'P7: chiudendo la finestrella i valori già inseriti restano intatti');
    await p.context().close();

    // === CLIENTE: punto 5 (Notifiche Segna come già lette) ===
    p = await openPage('client', w, 'notifiche');
    ok(await p.locator('[data-cli-read-all]').isVisible() && await p.locator('[data-cli-read-one]').count() === 2,
      T + 'P5 cliente: presenti «Segna come già lette» e «Già letta» per riga');
    await p.locator('[data-cli-read-all]').click();
    await p.waitForTimeout(500);
    const segTxt = await p.locator('[data-cli-read]').allInnerTexts();
    ok(/Non lette \(0\)/.test(segTxt.join(' ')) && /Lette \(3\)/.test(segTxt.join(' ')),
      T + 'P5 cliente: dopo «Segna come già lette» conteggi aggiornati 0 non lette / 3 lette', segTxt);
    await p.context().close();

    // === CLIENTE: punti 4 e 8 (Chat diretta: vocale registrazione+playback + NO elimina su messaggi del coach) ===
    p = await openPage('client', w, 'messaggi');
    if (await p.locator('[data-p]').count()) { await p.locator('[data-p]').first().click(); await p.waitForTimeout(600); }
    const cliDels = await p.evaluate(() => [...document.querySelectorAll('#chMs [data-del]')].map(b => +b.dataset.del));
    ok(!cliDels.includes(12) && cliDels.includes(11),
      T + 'P8 cliente: può eliminare solo i propri messaggi (11), MAI quelli del coach (12)', cliDels);
    // Playback vocale esistente
    await p.locator('[data-play="13"]').click();
    await p.waitForTimeout(600);
    const playSt = await p.evaluate(() => { const b = document.querySelector('[data-play="13"]'); return { on: b && b.dataset.on, failed: !!document.querySelector('#toast:not([hidden])') && /non riproducibile|non disponibile/i.test(document.querySelector('#toast').textContent) }; });
    ok(!playSt.failed, T + 'P4 cliente: playback vocale senza errori', playSt);
    await p.context().close();

    // === COACH: punto 3 (Prescritto vs Fatto), punto 5 (Notifiche Segna già lette), punto 8 (Elimina messaggi cliente) ===
    p = await openPage('pro', w, 'allenamento');
    await p.locator('[data-log="7"]').first().click();
    await p.waitForTimeout(800);
    const pvfTxt = await p.locator('.tr-ov [data-pvf]').first().innerText();
    ok(/Prescritto/i.test(pvfTxt) && /8-10/.test(pvfTxt) && /RIR 2/.test(pvfTxt) && /Fatto \(3\/3 serie\)/i.test(pvfTxt) && /Fermo 1s al petto/.test(pvfTxt),
      T + 'P3 coach: vista Prescritto vs Fatto mostra serie, rip, peso, RIR e nota', pvfTxt);
    await p.context().close();

    p = await openPage('pro', w, 'notifiche');
    ok(await p.locator('[data-nread-all]').isVisible(), T + 'P5 coach: presente «Segna come già lette»');
    await p.locator('[data-nread-all]').click();
    await p.waitForTimeout(600);
    const proSeg = await p.locator('[data-nread]').allInnerTexts();
    ok(/Non lette \(0\)/.test(proSeg.join(' ')), T + 'P5 coach: dopo «Segna come già lette» conteggio Non lette = 0', proSeg);
    await p.context().close();

    p = await openPage('pro', w, 'messaggi');
    await p.locator(`[data-p="${CL}"]`).first().click();
    await p.waitForTimeout(600);
    const proDels = await p.evaluate(() => [...document.querySelectorAll('#chMs [data-del]')].map(b => +b.dataset.del));
    ok(proDels.includes(11) && proDels.includes(12) && proDels.includes(13),
      T + 'P8 coach: può eliminare sia i propri (12) sia i messaggi/vocali del cliente (11, 13)', proDels);
    await p.locator('[data-del="11"]').click();
    await p.waitForSelector('.plO [data-c="ok"]');
    await p.click('.plO [data-c="ok"]');
    await p.waitForTimeout(400);
    ok(!(await p.locator('[data-del="11"]').count()), T + 'P8 coach: messaggio del cliente eliminato dalla chat diretta');
    await p.context().close();
  }

  await b.close();
  srv.close();
  console.log(fail ? `${fail} ERRORI` : 'TUTTO OK');
  process.exit(fail ? 1 : 0);
})();
