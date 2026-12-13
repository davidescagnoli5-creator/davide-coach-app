// Cerca sezione (web/navsearch.js): casella in cima alla barra (computer) e lente in alto (telefono).
// Prova con Supabase finto (tools/screens/mock.js), coach e cliente, 1440 e 390 px.
// Esegui: node tools/test-navsearch.mjs
import { createRequire } from 'node:module'; import assert from 'node:assert';
const require = createRequire(import.meta.url);
const { serve, page } = require('./screens/mock'); const { chromium } = require('playwright');
const srv = await serve(9300 + Math.floor(Math.random() * 300)); const port = srv.address().port; const b = await chromium.launch();
const names = p => p.$$eval('.nsI b', bs => bs.map(x => x.textContent));
for (const [role, w] of [['pro', 1440], ['pro', 390], ['client', 390], ['client', 1440]]) {
  const mob = w < 600; const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob });
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(3500);
  const q = async s => { if (w > 900) { await p.click('.nsSide input'); await p.fill('.nsSide input', s); } else { await p.click('.nsBtn'); await p.fill('.nsO input', s); } await p.waitForTimeout(200); return names(p); };
  const esc = () => p.keyboard.press('Escape');
  if (role === 'pro') {
    assert.equal((await q('vetrina'))[0], 'Vetrina'); await esc();
    assert.equal((await q('recensioni'))[0], 'Recensioni'); 
    if (w > 900) await p.keyboard.press('Enter'); else await p.click('.nsI');
    await p.waitForTimeout(1300);
    assert.equal(await p.evaluate(() => location.hash), '#vetrina');
    assert.match(await p.evaluate(() => (document.querySelector('.nsFl') || {}).textContent || ''), /Recensioni/, 'Recensioni non evidenziata');
    assert((await q('pagamenti')).includes('Abbonamento')); await esc();
    assert.equal((await q('quasar'))[0], 'Quasar'); await esc();
    assert.equal((await q('mappa'))[0], 'Mappe clienti'); await esc();
  } else {
    assert.equal((await q('vetrina')).length, 0, 'il cliente non deve vedere la vetrina del coach'); await esc();
    assert.equal((await q('pagamenti'))[0], 'Abbonamento'); await esc();
    assert.equal((await q('mappa'))[0], 'Mappa strategica'); await esc();
  }
  assert((await q('')).length >= 15, 'elenco completo vuoto'); await esc();
  if (w > 900) { await p.keyboard.press('Control+k'); assert(await p.evaluate(() => !!document.activeElement.closest('.nsSide')), 'Ctrl+K'); await esc(); }
  console.log('ok', role, w); await p.close();
}
await b.close(); srv.close();
