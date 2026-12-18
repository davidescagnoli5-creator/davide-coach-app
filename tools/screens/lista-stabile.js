// Liste che non spariscono (Davide 18/12, lista Clienti vuota sul PC), Supabase finto: node tools/screens/lista-stabile.js
// Causa vista nei log: richieste dell'app senza utente (mentre la sessione si rinnova) rispondono [] e cancellavano liste vere.
// Controlla, per professionista e cliente: 1) richiesta senza token utente -> parte col token della sessione;
// 2) un rinfresco vuoto non cancella una lista piena alla prima volta;
// 3) la lista Clienti resta piena anche se il database risponde vuoto alle richieste senza utente.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const U = 'https://cprxonxsgbtfdvszyais.supabase.co/rest/v1/zz_prova?select=id';
(async () => { const srv = await serve(8400 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const role of ['pro', 'client']) {
    const p = await page(b, { role, w: 1440, h: 900, mobile: false });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    const seen = []; let mode = 'full';
    const userAuth = h => { const a = String(h['authorization'] || '').replace(/^Bearer\s+/i, ''); return a.split('.').length === 3 && a !== 'sb_publishable_x'; };
    await p.context().route(/zz_prova/, route => { const h = route.request().headers(); const u = userAuth(h); seen.push(u);
      if (!u) return route.fulfill({ json: [] }); // regole di accesso: senza utente nessuna riga
      return route.fulfill({ json: mode === 'full' ? [{ id: 1 }, { id: 2 }] : [] }); });
    // per la lista Clienti: senza utente il database risponde vuoto
    await p.context().route(/\/rest\/v1\/profiles/, route => { const h = route.request().headers(); if (!userAuth(h)) return route.fulfill({ json: [] }); return route.fallback(); });
    await p.goto(`${origin}/#${role === 'pro' ? 'clienti' : 'oggi'}`); await p.waitForTimeout(2500);
    const get = () => p.evaluate(u => fetch(u, { headers: { apikey: 'sb_publishable_x', Authorization: 'Bearer sb_publishable_x' } }).then(r => r.json()).then(j => j.length), U);
    const n1 = await get();
    ok(seen[seen.length - 1] === true && n1 === 2, `${role}: richiesta partita senza utente riceve il token della sessione (${n1} righe)`);
    // rinfresco in sottofondo che torna vuoto: la cache non perde la lista alla prima volta
    mode = 'empty';
    const age = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('dc-rest-') && k.includes('zz_prova')) { const o = JSON.parse(localStorage.getItem(k)); o.t = 0; localStorage.setItem(k, JSON.stringify(o)); } } });
    await age(); await p.reload(); await p.waitForTimeout(1500);
    await get(); await p.waitForTimeout(800); // risposta dalla cache + rinfresco vuoto in sottofondo
    const n2 = await get();
    ok(n2 === 2, `${role}: primo rinfresco vuoto non cancella la lista piena (${n2} righe)`);
    await age(); await p.reload(); await p.waitForTimeout(1500); await get(); await p.waitForTimeout(800);
    const n3 = await get(); ok(n3 === 0, `${role}: vuoto confermato una seconda volta = lista davvero vuota (${n3})`);
    if (role === 'pro') {
      await p.evaluate(() => { location.hash = '#dashboard'; }); await p.waitForTimeout(800); await p.evaluate(() => { location.hash = '#clienti'; }); await p.waitForTimeout(3000);
      const nc = await p.locator('#caCl .caL .caI').count(); if (process.env.DBG) console.log(await p.evaluate(() => location.hash + ' ' + ((document.getElementById('caCl') || {}).innerText || 'NO caCl').slice(0, 300)));
      ok(nc > 0, `pro: lista Clienti piena anche se il database risponde vuoto senza utente (${nc} clienti)`);
    }
    const bad = errs.filter(m => !/realtime|postgres_changes/.test(m)); ok(!bad.length, role + ': nessun errore JS ' + bad.join(' | '));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTUTTO OK'); process.exit(fail ? 1 : 0);
})();
