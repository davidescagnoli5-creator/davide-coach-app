// Tiziano 16/12: quello che il cliente deve fare o a cui deve rispondere sta in cima a Oggi; i conteggi si possono toccare.
// node tools/screens/compiti-cima.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
(async () => { const srv = await serve(8400 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra: () => ({ day_adjust: [{ id: 'da1', client_id: CL0, pro_id: PRO, day: (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date()), status: 'sent', sent_at: new Date().toISOString(), seen_at: null, reply: null, items: [{ titolo: 'Rulli', testo: 'Rulli alle 00:10-00:20: bevi prima.' }, { titolo: 'Acqua', testo: 'Bevi 2 litri.' }] }], messages: [{ id: 9, client_id: CL0, pro_id: PRO, sender: PRO, body: 'Come va?', created_at: new Date().toISOString(), read_at: null }] }) });
    await p.goto(`${origin}/#oggi`); await p.waitForTimeout(3500); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => (x.closest('[data-bn-overlay]') || x).remove()));
    const r = await p.evaluate(() => { const b = document.getElementById('cmpBox'), v = document.getElementById('v-oggi'); if (!b) return null;
      const hero = v.querySelector('.hero.hmIn') || document.getElementById('hmBox');
      return { h2: b.querySelector('h2').textContent.replace(/\d+|Tocca per aprire/g, '').trim(), now: [...b.querySelectorAll('.cm-now .cm-i b')].map(x => x.textContent), top: Math.round(b.getBoundingClientRect().top + scrollY), beforeHero: hero ? !!(b.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING) : null, pill: (b.querySelector('[data-cmgo="todo"]') || {}).textContent || '' }; });
    ok(r && r.h2 === 'Da fare ancora', w + ': titolo «Da fare ancora» (19/12, era «Da fare adesso»)', r);
    ok(r && r.now.length >= 1, w + ': voci da fare in elenco: ' + (r && r.now.join(' · ')), r);
    ok(r && r.now.some(t => /messaggio del coach/i.test(t)), w + ': c\'è il messaggio del coach da leggere', r && r.now);
    ok(r && r.beforeHero !== false, w + ': riquadro prima della panoramica, in cima (top ' + (r && r.top) + 'px)', r);
    ok(r && r.now.some(t => /Indicazioni del coach/.test(t)), w + ': indicazioni di oggi non viste in elenco', r && r.now);
    const past = await p.evaluate(() => [...document.querySelectorAll('#drOggi .drI')].map(x => x.classList.contains('drPast')));
    ok(JSON.stringify(past) === '[true,false]', w + ': indicazione con orario passato attenuata, l\'altra normale', past);
    await p.screenshot({ path: `tools/screens/out/cima-${w}.png` });
    if (await p.evaluate(() => document.getElementById('cmpBox').classList.contains('folded'))) { await p.locator('#cmpBox h2').click(); await p.waitForTimeout(300); } // 19/12: parte chiuso
    await p.locator('#cmpBox [data-cmgo="todo"]').click(); await p.waitForTimeout(400);
    ok(await p.locator('#cmpBox .cm-flash').count() === 1, w + ': «' + (r && r.pill) + '» porta alla prima voce');
    await p.locator('#cmpBox .cm-now [data-cmh="messaggi"]').click(); await p.waitForTimeout(600);
    ok(await p.evaluate(() => location.hash) === '#messaggi', w + ': toccando il messaggio si apre la chat');
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
