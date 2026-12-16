// Strumenti della chat chiusi di default + Cerca a richiesta + chat in finestra senza spazio vuoto: node tools/screens/chattools.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const C1 = '00000000-0000-4000-8000-000000000101';
const T = ['Ciao coach, oggi allenamento fatto!', 'Perfetto, come ti sei sentito?', "Bene, un po' stanco sulle gambe", 'Normale, domani scarico', 'Posso spostare il pasto libero a sabato?', 'Sì, nessun problema', 'Ho preso 0,5 kg questa settimana', 'Tranquillo, è acqua: guardiamo la media', 'Ok grazie mille', 'Mandami la foto del pranzo', 'Ecco il pranzo di oggi', 'Ottimo, porzioni giuste'];
const rows = T.map((t, k) => ({ id: 500 + k, client_id: C1, pro_id: PRO, sender: k % 2 ? PRO : C1, body: t, kind: 'text', created_at: new Date(Date.now() - (12 - k) * 3600e3).toISOString(), read_at: new Date().toISOString(), delivered_at: new Date().toISOString() }));
(async () => { const srv = await serve(8600 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]]) {
    const p = await page(b, { role: 'pro', w, h });
    await p.route(/rest\/v1\/messages/, r => { if (r.request().method() !== 'GET') return r.fallback(); const d = /order=created_at\.desc/.test(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d ? rows.slice().reverse() : rows) }); });
    await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3000);
    await p.locator(`#chLi [data-p="${C1}"]`).click(); await p.waitForTimeout(1500);
    const vis = s => p.locator(s).isVisible();
    ok(await vis('#chTl') && !(await vis('#chTools')), `${w}: strumenti chiusi, pulsante Strumenti visibile`);
    const hd = await p.locator('.ch-hd').boundingBox(); ok(hd.height < 70, `${w}: testata su una riga (h=${Math.round(hd.height)})`);
    ok(!(await p.locator('.ch-th .fdBox').first().isVisible()), `${w}: casella Cerca nascosta di default`);
    await p.locator('#chTl').click(); await p.waitForTimeout(300);
    for (const id of ['chFl', 'chUn', 'chPlan', 'chSupp', 'chAi', 'chSr']) ok(await vis('#' + id), `${w}: nel pannello c'è #${id}`);
    await p.locator('#chSr').click(); await p.waitForTimeout(400);
    ok(await p.locator('.ch-th .fdBox').isVisible(), `${w}: Cerca nei messaggi mostra la casella`);
    await p.locator('.ch-th .fdBox input').fill('pranzo'); await p.waitForTimeout(300);
    const shown = await p.locator('#chMs .ch-m:visible').count(); ok(shown === 2, `${w}: ricerca filtra (${shown} messaggi)`);
    await p.locator('#chSr').click(); await p.waitForTimeout(300);
    ok((await p.locator('#chMs .ch-m:visible').count()) === 12, `${w}: chiudendo la ricerca tornano tutti i messaggi`);
    await p.locator('#chTl').click(); await p.waitForTimeout(200); ok(!(await vis('#chTools')), `${w}: Strumenti si richiude`);
    await p.locator('#chTl').click(); await p.locator('#chFl').click(); await p.waitForTimeout(1500);
    const fw = p.locator('.fcW').filter({ has: p.locator('.fcM') }).last();
    const m = await fw.locator('.fcM').boundingBox(); const fb = fw.locator(':scope>.fdBox');
    ok(!(await fb.isVisible()), `${w}: finestra, Cerca nascosta di default`);
    ok(m.height > (w < 700 ? 300 : 250), `${w}: finestra, i messaggi occupano lo spazio (h=${Math.round(m.height)})`);
    await fw.locator('[data-a=find]').click(); await p.waitForTimeout(300);
    const bb = await fb.boundingBox(); ok(bb && bb.height < 70, `${w}: finestra, la casella Cerca è una riga (h=${bb && Math.round(bb.height)})`);
    const m2 = await fw.locator('.fcM').boundingBox(); ok(m2.height > m.height - 80, `${w}: finestra, i messaggi restano visibili con Cerca aperta`);
    await p.screenshot({ path: `tools/screens/out/chattools-${w}.png` });
    // vocale dalla chat in finestra: tieni premuto, rilascia = invia
    await p.route(/storage\/v1\/object\/voice/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ Key: 'voice/x' }) }));
    await p.route(/rest\/v1\/messages/, r => { if (r.request().method() !== 'POST') return r.fallback(); const row = JSON.parse(r.request().postData()); const o = Object.assign({ id: 9900 + Math.floor(Math.random() * 99), created_at: new Date().toISOString() }, Array.isArray(row) ? row[0] : row); globalThis.lastIns = o; return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(o) }); });
    await p.route(/\/api\/transcribe/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Prova vocale dalla finestra' }) }));
    const mic = fw.locator('.fcMic'); ok(await mic.isVisible(), `${w}: finestra, c'è il microfono`);
    const mb = await mic.boundingBox(); await p.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2); await p.mouse.down(); await p.waitForTimeout(500);
    ok(await fw.locator('.fcF.rec').count() === 1, `${w}: tenendo premuto registra`);
    await p.waitForTimeout(1500); await p.screenshot({ path: `tools/screens/out/chattools-${w}-rec.png` }); await p.mouse.up(); await p.waitForTimeout(1500);
    ok(globalThis.lastIns && globalThis.lastIns.kind === 'audio' && /\.(webm|m4a|ogg)$/.test(globalThis.lastIns.audio_path || '') && globalThis.lastIns.duration >= 1, `${w}: vocale inviato (${globalThis.lastIns && globalThis.lastIns.audio_path})`);
    ok(await fw.locator('.fcTr', { hasText: 'Prova vocale' }).count() === 1, `${w}: trascrizione mostrata`);
    // un tocco: mani libere, poi Annulla
    globalThis.lastIns = null; await mic.click(); await p.waitForTimeout(800);
    ok(await fw.locator('.fcF.rec.lock').count() === 1 && await fw.locator('.fcRx').isVisible(), `${w}: un tocco = registrazione a mani libere`);
    await fw.locator('.fcRx').click(); await p.waitForTimeout(600); ok(!globalThis.lastIns && await fw.locator('.fcF.rec').count() === 0, `${w}: Annulla non invia nulla`);
    // elenco "Apri una chat in finestra": due tocchi veloci, un solo elenco, niente doppia ricerca, si chiude sempre
    if (!(await p.locator('#fcBtn').isVisible())) { await fw.locator('[data-a=min]').click(); await p.waitForTimeout(500); }
    ok(await p.locator('#fcBtn').isVisible(), `${w}: pulsante elenco chat visibile`);
    {
      await p.evaluate(() => { document.getElementById('fcBtn').click(); document.getElementById('fcBtn').click(); document.getElementById('fcBtn').click(); }); await p.waitForTimeout(1200);
      ok(await p.locator('.fcPk').count() <= 1, `${w}: tocchi veloci, al massimo un elenco (${await p.locator('.fcPk').count()})`);
      if (!(await p.locator('.fcPk').count())) { await p.locator('#fcBtn').click(); await p.waitForTimeout(800); }
      ok(await p.locator('.fcPk').count() === 1 && await p.locator('.fcPk .fdBox').count() === 0, `${w}: elenco con una sola casella Cerca`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(await p.locator('.fcPk').count() === 0, `${w}: Esc chiude l'elenco`);
      await p.locator('#fcBtn').click(); await p.waitForTimeout(800); await p.mouse.click(5, h / 2); await p.waitForTimeout(300); ok(await p.locator('.fcPk').count() === 0, `${w}: tocco fuori chiude l'elenco`);
      await p.locator('#fcBtn').click(); await p.waitForTimeout(800); const nb = await p.evaluate(() => window.__nativeBack ? window.__nativeBack() : 'none'); await p.waitForTimeout(300);
      ok(nb !== 'none' && await p.locator('.fcPk').count() === 0, `${w}: tasto indietro chiude l'elenco`);
    }
    await p.close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto ok'); process.exit(fail ? 1 : 0);
})();
