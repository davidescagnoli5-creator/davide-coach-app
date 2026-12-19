// Ricerca universale + ritorno alla lista chat (Davide 19/12): node tools/screens/cerca-universale.js
// 1) La casella Cerca trova persone e parole dentro schede, piani, gruppi… (funzione universal_search nel database) e apre l'elemento.
// 2) Su telefono, dentro una chat di gruppo, il tasto ‹, il tasto Chat in alto e l'indietro di Android riportano alla lista chat.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const C1 = '00000000-0000-4000-8000-000000000101', C6 = '00000000-0000-4000-8000-000000000106';
const RPC = q => /panca/i.test(q) ? [
  { kind: 'workout', id: '11', client_id: C1, client_name: 'Alessandro Tavella', title: 'Upper 1 · Petto', snip: 'Panca piana con bilanciere 4x8 RIR 2', ts: new Date().toISOString() },
  { kind: 'exercise', id: '1', client_id: null, client_name: null, title: 'Panca piana con bilanciere', snip: 'Petto', ts: null }]
  : /luca/i.test(q) ? [{ kind: 'client', id: C6, client_id: C6, client_name: 'Luca Rossi', title: 'Luca Rossi', snip: 'client', ts: null }]
  : /generale/i.test(q) ? [{ kind: 'space', id: '1', client_id: null, client_name: null, title: 'Generale', snip: '', ts: null }] : [];
async function setup(b, w, h, mobile) {
  const p = await page(b, { role: 'pro', w, h, mobile, sab: mobile ? 48 : 0 });
  p._q = [];
  await p.route(/rest\/v1\/rpc\/universal_search/, async r => { const q = JSON.parse(r.request().postData() || '{}').q || ''; p._q.push(q); await new Promise(x => setTimeout(x, 150)); r.fulfill({ json: RPC(q) }); });
  await p.route(/rest\/v1\/com_posts/, r => r.request().method() !== 'GET' ? r.fallback() : r.fulfill({ json: [{ id: 900, pro_id: PRO, author: PRO, author_name: 'Davide Scagnoli', space_id: 1, group_id: null, body: 'Ciao a tutti! Benvenuti nel gruppo.', created_at: new Date().toISOString() }] }));
  return p;
}
(async () => {
  const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  /* ---------- telefono ---------- */
  const p = await setup(b, 390, 844, true);
  await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3500);
  const listOn = () => p.evaluate(() => { const l = document.querySelector('#chat #chL'); return !!l && l.getClientRects().length > 0 && l.offsetHeight > 50 && !document.querySelector('#gMs'); });
  const openGroup = async () => { await p.locator('#chL [data-gp="s:1"]').click(); await p.waitForTimeout(1200); return p.evaluate(() => !!document.querySelector('#gMs') && !!document.querySelector('#chat #gBk')); };
  ok(await p.locator('#chL [data-gp="s:1"]').count() > 0, 'telefono: il gruppo Generale è nella lista chat');
  ok(await openGroup(), 'telefono: la chat di gruppo si apre (dentro #chat, la sezione resta intera)');
  await p.locator('#gBk').click(); await p.waitForTimeout(700);
  ok(await listOn(), 'telefono: il tasto ‹ del gruppo torna alla lista chat');
  ok(await openGroup(), 'telefono: riapro il gruppo');
  await p.locator('#mobTop [data-mt="messaggi"]').click(); await p.waitForTimeout(900);
  ok(await listOn(), 'telefono: ritoccando il tasto Chat in alto si torna alla lista chat');
  ok(await openGroup(), 'telefono: riapro il gruppo ancora');
  await p.evaluate(() => window.__nativeBack && window.__nativeBack()); await p.waitForTimeout(800);
  ok(await listOn() && await p.evaluate(() => location.hash) === '#messaggi', 'telefono: l\'indietro di Android torna alla lista chat');
  // chat privata: il tasto Chat in alto torna alla lista (già c'era, resta)
  await p.locator(`#chL [data-p="${C1}"]`).first().click(); await p.waitForTimeout(1000);
  await p.locator('#mobTop [data-mt="messaggi"]').click(); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.querySelector('#chMs') || !document.querySelector('#chW.th')), 'telefono: da una chat privata il tasto Chat torna alla lista');
  // ricerca universale dal telefono
  await p.locator('#mobTop [data-mt="cerca"]').click(); await p.waitForTimeout(400);
  ok(await p.locator('.nsO input').isVisible(), 'telefono: la lente apre la ricerca');
  await p.locator('.nsO input').fill('panca'); await p.waitForTimeout(1200);
  const txt = await p.locator('.nsO .ls').innerText();
  ok(/Schede di allenamento/i.test(txt) && /Upper 1 · Petto/.test(txt), 'telefono: «panca» trova la scheda che contiene l\'esercizio');
  ok(/Alessandro Tavella/.test(txt) && /Panca piana con bilanciere 4x8/.test(txt), 'telefono: il risultato mostra cliente e frase trovata');
  ok(/Esercizi/i.test(txt), 'telefono: «panca» trova anche l\'esercizio in libreria');
  ok(p._q.includes('panca'), 'telefono: la ricerca interroga il database (universal_search)');
  await p.locator('.nsO input').fill('luca'); await p.waitForTimeout(1200);
  ok(/Persone/i.test(await p.locator('.nsO .ls').innerText()), 'telefono: «luca» trova la persona');
  await p.locator('.nsO .nsI', { hasText: 'Luca Rossi' }).first().click(); await p.waitForTimeout(1800);
  ok(/^#clienti/.test(await p.evaluate(() => location.hash)) && /Luca Rossi/.test(await p.evaluate(() => (document.querySelector('.caClientHead h1') || {}).textContent || '')), 'telefono: toccando la persona si apre la sua scheda');
  await p.locator('#mobTop [data-mt="cerca"]').click(); await p.waitForTimeout(300);
  await p.locator('.nsO input').fill('generale'); await p.waitForTimeout(1200);
  await p.locator('.nsO .nsI', { hasText: 'Generale' }).first().click(); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => location.hash === '#messaggi' && !!document.querySelector('#gMs')), 'telefono: toccando un gruppo si apre la chat del gruppo');
  await p.locator('#gBk').click(); await p.waitForTimeout(700);
  ok(await listOn(), 'telefono: e dal gruppo aperto dalla ricerca si torna alla lista');
  await p.locator('#mobTop [data-mt="cerca"]').click(); await p.waitForTimeout(300);
  await p.locator('.nsO input').fill('dashboard'); await p.waitForTimeout(900);
  ok(/Dashboard/.test(await p.locator('.nsO .ls').innerText()), 'telefono: le sezioni si trovano ancora per nome');
  await p.screenshot({ path: 'tools/screens/out/cerca-universale-390.png' });
  const e1 = (p._errs || []).filter(m => !/realtime|postgres_changes/.test(m)); ok(!e1.length, 'telefono: nessun errore JS ' + e1.join(' | '));
  /* ---------- computer ---------- */
  const d = await setup(b, 1440, 900, false);
  await d.goto(`${origin}/#dashboard`); await d.waitForTimeout(3000);
  await d.locator('.nsSide input').click(); await d.locator('.nsSide input').fill('panca'); await d.waitForTimeout(1200);
  const dt = await d.locator('.nsDD').innerText();
  ok(/Schede di allenamento/i.test(dt) && /Upper 1/.test(dt) && /Sezioni|Allenamento/i.test(dt), 'computer: la casella nella barra trova schede ed elementi');
  await d.screenshot({ path: 'tools/screens/out/cerca-universale-1440.png' });
  await d.locator('.nsDD .nsI', { hasText: 'Upper 1' }).first().click(); await d.waitForTimeout(2000);
  ok(await d.evaluate(() => location.hash) === '#allenamento', 'computer: il clic sulla scheda porta in Allenamento di quel cliente');
  const e2 = (d._errs || []).filter(m => !/realtime|postgres_changes/.test(m)); ok(!e2.length, 'computer: nessun errore JS ' + e2.join(' | '));
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTUTTO OK'); process.exit(fail ? 1 : 0);
})();
