// Tasto Invio nelle note esercizio (Davide 20/12): su PC il coach sceglie in Aspetto > Note degli esercizi
// se Invio manda la nota o va a capo (predefinito: va a capo, com'era). Sul telefono Invio va sempre a capo. Supabase finto.
// node tools/screens/note-invio.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const extra = () => ({ exercise_notes: [{ id: 901, client_id: CL0, pro_id: PRO, exercise_id: 1, sender: CL0, body: 'Sento la spalla, va bene?', created_at: new Date().toISOString(), read_at: null }] });
async function run(b, origin, w) {
  const mob = w < 500, T = 'pro ' + w + ': ';
  const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra });
  const ins = [], prof = [];
  await p.route(/supabase\.co\/rest\/v1\/(exercise_notes|profiles)/, async r => { const u = r.request().url(), m = r.request().method();
    if (/exercise_notes/.test(u) && m === 'POST') { ins.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 201, json: [] }); }
    if (/exercise_notes/.test(u) && m === 'PATCH') return r.fulfill({ status: 204, body: '' });
    if (/profiles/.test(u) && m === 'PATCH') { prof.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204, body: '' }); }
    return r.fallback(); });
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
  const openNote = async () => { await p.evaluate(() => { const b = document.querySelector('#tr [data-th]'); b && b.click(); }); await p.waitForSelector('.tr-ov #trTx', { timeout: 5000 }); };
  const closeNote = async () => { await p.click('.tr-ov [data-x]'); await p.waitForTimeout(300); };
  // 1) predefinito: Invio va a capo, non invia
  ok(await p.evaluate(() => window.NOTEENTER && NOTEENTER.get()) === 'newline', T + 'predefinito: Invio va a capo');
  await openNote(); await p.locator('#trTx').click(); await p.keyboard.type('prima riga'); await p.keyboard.press('Enter'); await p.keyboard.type('seconda'); await p.waitForTimeout(300);
  ok(ins.length === 0 && (await p.locator('#trTx').inputValue()) === 'prima riga\nseconda', T + 'predefinito: Invio va a capo e non invia');
  await p.click('#trSe'); await p.waitForTimeout(400);
  ok(ins.length === 1 && ins[0].body === 'prima riga\nseconda', T + 'il pulsante Invia manda la nota su due righe');
  await closeNote();
  // 2) Aspetto > Note degli esercizi
  await p.evaluate(() => openTheme('noteenter')); await p.waitForSelector('#thSecNoteEnter');
  ok(await p.locator('input[name=thNoteEnter][value=newline]').isChecked(), T + 'in Aspetto è scelto «Invio va a capo»');
  ok(await p.locator('.thIdx').innerText().then(t => /Note degli esercizi/.test(t)).catch(() => false), T + 'voce «Note degli esercizi» nell\'indice di Aspetto');
  await p.locator('input[name=thNoteEnter][value=send]').check(); await p.waitForTimeout(400);
  ok(prof.length >= 1 && prof[prof.length - 1].prefs && prof[prof.length - 1].prefs.noteEnter === 'send', T + 'scelta salvata nel profilo (prefs.noteEnter = send)');
  ok(/Invio manda la nota|Invio va a capo/.test(await p.locator('#thNoteEnterMsg').innerText()), T + 'messaggio di conferma visibile');
  await p.locator('#thSecNoteEnter').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${__dirname}/out/ni-aspetto-${w}.png` });
  await p.evaluate(() => document.querySelectorAll('.thO').forEach(x => x.remove())); await p.waitForTimeout(200);
  // 3) con «Invio manda»
  ins.length = 0; await openNote(); await p.locator('#trTx').click();
  await p.keyboard.type('riga uno'); await p.keyboard.press('Shift+Enter'); await p.keyboard.type('riga due'); await p.waitForTimeout(200);
  ok(ins.length === 0 && (await p.locator('#trTx').inputValue()) === 'riga uno\nriga due', T + 'Maiusc+Invio va sempre a capo');
  await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  if (mob) {
    ok(ins.length === 0, T + 'sul telefono Invio non invia (va a capo)');
  } else {
    ok(ins.length === 1 && ins[0].body === 'riga uno\nriga due' && ins[0].exercise_id === 1 && ins[0].sender === PRO, T + 'su PC Invio manda la nota');
    ok((await p.locator('#trTx').inputValue()) === '', T + 'casella svuotata dopo l\'invio');
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    ok(ins.length === 1, T + 'Invio a casella vuota non manda niente');
  }
  await p.screenshot({ path: `${__dirname}/out/ni-nota-${w}.png` });
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS ' + errs.join(' | '));
  await p.context().close();
}
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { await run(b, origin, 1440); await run(b, origin, 390); } catch (e) { ok(false, 'eccezione ' + e.message); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
