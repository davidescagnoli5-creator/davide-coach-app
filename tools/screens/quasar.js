// Sezione Quasar in Meridian con Supabase finto: node tools/screens/quasar.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch();
  for (const [role, w, owner] of [['pro', 1440, true], ['client', 390, false], ['pro', 820, false]]) {
    const mob = w < 600; const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob }); const calls = [];
    let st = owner ? { titolare: true, ruolo: 'pro', mio: null, richieste: [{ user_id: 'u1', nome: 'Marco Rossi', ruolo: 'client', livello: 'pulsar', stato: 'pending', richiesto: '2026-12-12T10:00:00Z' }] } : { titolare: false, ruolo: role, mio: null };
    await p.route(/\/rest\/v1\/rpc\/quasar_/, async r => { const fn = r.request().url().split('/').pop(); const body = JSON.parse(r.request().postData() || '{}'); calls.push([fn, body]);
      if (fn === 'quasar_request') st = { ...st, mio: { livello: body.p_level, stato: 'pending', richiesto: '2026-12-12T20:00:00Z' } };
      if (fn === 'quasar_activate') st = { ...st, richieste: [{ ...st.richieste[0], stato: 'active', scade: '2027-01-11T20:00:00Z' }] };
      return r.fulfill({ json: st }); });
    const tag = `${role}-${w}${owner ? '-tit' : ''}`;
    await p.goto(`http://localhost:${port}/#quasar`); await p.waitForTimeout(3500);
    ok(await p.locator('#v-quasar.on').count() === 1, tag + ' sezione aperta da #quasar');
    ok(await p.locator('a[data-k="quasar"]').count() >= 1, tag + ' voce Quasar nel menu');
    ok(await p.locator('.qzHero h1').isVisible(), tag + ' intestazione visibile');
    if (owner) {
      ok(await p.locator('[data-qz="open"]').getAttribute('href') === 'https://quasar-ai-chi.vercel.app', tag + ' Apri Quasar per il titolare');
      ok(/Marco Rossi/.test(await p.textContent('.qzReq')), tag + ' richiesta visibile al titolare');
      await p.click('[data-qz-act="on"]'); await p.waitForTimeout(300);
      ok(calls.some(c => c[0] === 'quasar_activate' && c[1].p_user === 'u1' && c[1].p_level === 'pulsar' && c[1].p_on === true), tag + ' attivazione inviata');
      ok(/attivo fino al/.test(await p.textContent('.qzReq')), tag + ' richiesta diventa attiva');
    } else {
      ok(await p.locator('[data-qz="open"]').count() === 0, tag + ' senza livello niente Apri Quasar');
      await p.click('[data-qz-req="pulsar"]'); await p.waitForTimeout(300);
      ok(calls.some(c => c[0] === 'quasar_request' && c[1].p_level === 'pulsar'), tag + ' richiesta Pulsar inviata');
      ok(/in attesa/.test(await p.textContent('#qzLiv')), tag + ' stato in attesa mostrato');
    }
    await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${__dirname}/out/quasar-${tag}.png` });
    await p.evaluate(() => location.hash = '#oggi'); await p.waitForTimeout(500);
    ok(await p.locator('#v-quasar.on').count() === 0, tag + ' altre sezioni funzionano ancora');
    const errs = [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)); ok(!errs.some(e => /quasar|qz/i.test(e)), tag + ' nessun errore della sezione ' + errs.slice(0, 2).join(' | '));
    await p.close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' FALLITI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
