// Agenda cliente + residui r199 (r201): node tools/screens/agenda-cliente.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 80)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1280, h: 900 });
  await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000);
  await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0); await p.waitForTimeout(2000);
  await p.waitForSelector('[data-t="ccal"]', { timeout: 8000 }).catch(() => {});
  const hasAgenda = await p.evaluate(() => { const x = document.querySelector('[data-t="ccal"]'); if (x) x.click(); return !!x && /Agenda/.test(x.textContent); });
  ok(hasAgenda, 'scheda cliente: sezione Agenda presente');
  if (hasAgenda) { await p.waitForTimeout(3500);
    const txt = await p.evaluate(() => document.body.innerText);
    ok(/Agenda del cliente/.test(txt), 'Agenda: titolo Agenda del cliente');
    ok(/Calendario non collegato|Calendario collegato, ma non condiviso|Condivisione:|Manca l'aggiornamento del database/.test(txt), 'Agenda: stato collegamento chiaro', txt.slice(0, 300)); }
  // Allenamento: Esercizi resta dopo ricarica
  await p.goto(origin + '/#allenamento'); await p.waitForTimeout(3000);
  const exTab = p.locator('.tr-tabs button[data-tab="ex"]').first();
  if (await exTab.count()) { await exTab.click(); await p.waitForTimeout(1500); await p.reload(); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => { const x = document.querySelector('.tr-tabs button[data-tab="ex"]'); return !!(x && x.classList.contains('on')); }), 'Allenamento ricarica: resta Esercizi'); }
  else ok(false, 'Allenamento: scheda Esercizi presente');
  // Idee: una sola Nuova dopo ricarica
  await p.goto(origin + '/#idee'); await p.waitForTimeout(3000); await p.reload(); await p.waitForTimeout(3500);
  const nuove = await p.evaluate(() => [...document.querySelectorAll('button')].filter(x => /Nuova richiesta/.test(x.textContent) && x.offsetParent).length);
  ok(nuove <= 1, 'Idee ricarica: Nuova richiesta non duplicata', nuove);
  // Libreria: player con video + descrizione tecnica
  const lib = await p.evaluate(() => { if (!window.EXLIB || !EXLIB.openPlayer) return null;
    EXLIB.openPlayer({ name: 'Leg curl', notes: 'Fletti le ginocchia lentamente.', video_url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view' });
    const o = document.querySelector('.xvOv'); return o ? { txt: o.innerText, vid: !!o.querySelector('video.xdv, iframe') } : null; });
  ok(!!lib && /Descrizione tecnica/.test(lib.txt) && /Fletti le ginocchia/.test(lib.txt), 'Libreria Leg curl: descrizione tecnica nel player', lib);
  ok(!!lib && lib.vid, 'Libreria Leg curl: video nel player', lib);
  await p.context().close(); await b.close(); srv.close();
  console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
