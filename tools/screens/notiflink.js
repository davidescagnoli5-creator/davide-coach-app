// r213 (Davide 19/12): ogni notifica porta dentro quello che rappresenta; Completati dall'ultimo in alto; tasti vivi dopo una ricarica.
// node tools/screens/notiflink.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const day = d => new Date(Date.now() - d * 864e5).toISOString();
const extra = (role, { PRO, CL }) => {
  const logs = Array.from({ length: 34 }, (_, i) => ({ id: 500 + i, client_id: CL(i % 4), pro_id: PRO, workout_id: 10, name: 'Seduta ' + (500 + i), done_at: day(1 + i * 2), seen_at: day(0), feeling: 4, note: '', data: [{ ex: 1, name: 'Panca piana con bilanciere', note: 'Video seconda', sets: [{ load: 60, reps: 8, done: true }] }] }));
  logs.push({ id: 9001, client_id: CL(2), pro_id: PRO, workout_id: 10, name: 'Allenamento vecchio Alessio', done_at: day(200), seen_at: null, feeling: 3, note: '', data: [{ ex: 2, name: 'Squat', sets: [{ load: 80, reps: 5, done: true }] }] });
  // ordine mescolato come può arrivare da cache/realtime: l'ultimo completato (oggi) è in mezzo
  logs.splice(7, 0, { id: 777, client_id: CL(1), pro_id: PRO, workout_id: 10, name: 'Seduta di oggi', done_at: day(0.01), seen_at: null, feeling: 5, note: '', data: [] });
  return { workout_logs: logs, exercise_notes: [{ id: 41, client_id: CL(3), pro_id: PRO, exercise_id: 1, workout_id: 10, sender: CL(3), body: 'Ecco il video della seconda serie', file_path: 'a/b/v.mp4', file_name: 'v.mp4', file_type: 'video/mp4', created_at: day(0.1), read_at: null }],
    notifications: [{ id: 91, user_id: PRO, category: 'allenamenti', type: 'workout_done', title: 'Alessio ha completato un allenamento', body: 'Apri', url: '/#allenamento', ref: 'wl:9001', created_at: day(0.02), read_at: null }] };
};
const logOpen = p => p.evaluate(() => { const o = [...document.querySelectorAll('.tr-ov')].pop(); return o ? (o.innerText || '').slice(0, 120) : ''; });
(async () => { const srv = await serve(8500 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) { const tag = w + 'px';
    const mk = () => page(b, { role: 'pro', w, h, mobile: mob, extra });
    // 1. push/app Android: #allenamento?n=wl-ID con un allenamento più vecchio degli ultimi 30
    { const p = await mk(); await p.goto(origin + '/#dashboard'); await p.waitForTimeout(4000);
      await p.evaluate(() => { location.hash = '#allenamento?n=wl-9001'; }); await p.waitForTimeout(4500);
      const t = await logOpen(p); ok(/Allenamento vecchio Alessio/.test(t), tag + ' push n=wl-ID apre quell\'allenamento', t);
      ok(/#allenamento$/.test(p.url()), tag + ' indirizzo ripulito', p.url());
      // 2. Completati: ordine dall'ultimo completato in alto
      await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(o => o.remove()));
      await p.evaluate(() => { const b = document.querySelector('#trBody [data-df="all"]'); if (b) b.click(); }); await p.waitForTimeout(600);
      const ids = await p.evaluate(() => [...document.querySelectorAll('#trBody .tr-list [data-log]')].map(x => +x.dataset.log));
      ok(ids[0] === 777, tag + ' Completati: il più recente è il primo', ids.slice(0, 5));
      ok(ids.length > 3 && ids.every((x, i) => i === 0 || x !== 777), tag + ' Completati: lista piena', ids.length);
      await p.context().close(); }
    // 3. apertura a freddo dalla push
    { const p = await mk(); await p.goto(origin + '/#allenamento?n=wl-512'); await p.waitForTimeout(6500);
      ok(/Seduta 512/.test(await logOpen(p)), tag + ' a freddo #allenamento?n=wl-512 apre l\'allenamento', await logOpen(p)); await p.context().close(); }
    // 4. campanella con notifica salvata prima di r213 (url generico + ref wl:ID)
    { const p = await mk(); await p.goto(origin + '/#dashboard'); await p.waitForTimeout(4000);
      await p.evaluate(() => NLINK.open('/#allenamento', 'wl:9001')); await p.waitForTimeout(4000);
      ok(/Allenamento vecchio Alessio/.test(await logOpen(p)), tag + ' campanella (ref vecchio wl:ID) apre l\'allenamento', await logOpen(p));
      // 5. nota esercizio → note di quell'esercizio del cliente
      await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(o => o.remove()));
      await p.evaluate(() => { location.hash = '#allenamento?n=en-41'; }); await p.waitForTimeout(4500);
      const t5 = await logOpen(p); ok(/Panca piana/.test(t5) && /Note e domande di/.test(t5), tag + ' n=en-ID apre le note di quell\'esercizio', t5);
      // 6. messaggio → la conversazione con quel cliente
      await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(o => o.remove()));
      await p.evaluate(() => { location.hash = '#messaggi?n=chat-00000000-0000-4000-8000-000000000103'; }); await p.waitForTimeout(4000);
      const c = await p.evaluate(() => (document.querySelector('#v-messaggi') || document.body).innerText);
      ok(/Alhena Albertini/.test(c) && /#messaggi$/.test(p.url()), tag + ' n=chat-ID apre la chat di quel cliente', c.slice(0, 120));
      // 7. nuovo cliente → scheda del cliente
      await p.evaluate(() => { location.hash = '#clienti?n=nc-00000000-0000-4000-8000-000000000104'; }); await p.waitForTimeout(3500);
      const s = await p.evaluate(() => (document.querySelector('.caClientHead') || {}).innerText || '');
      ok(/Andrea Bianchini/.test(s), tag + ' n=nc-ID apre la scheda del cliente', s.slice(0, 80));
      await p.context().close(); }
    // 8. Notifiche (in app): riga «Allenamento completato» apre quell'allenamento
    { const p = await mk(); await p.goto(origin + '/#notifiche'); await p.waitForTimeout(5000);
      const row = p.locator('#cp-notifiche [data-nopen]', { hasText: 'Seduta di oggi' }).first();
      ok(await row.count() > 0, tag + ' Notifiche: riga dell\'allenamento presente');
      if (await row.count()) { await row.click(); await p.waitForTimeout(3500); ok(/Seduta di oggi/.test(await logOpen(p)), tag + ' Notifiche → finestra di quell\'allenamento', await logOpen(p)); }
      await p.context().close(); }
    // 9. tasti vivi dopo una ricarica con la copia salvata della pagina (id doppi rubavano la sezione vera)
    { const p = await mk(); await p.goto(origin + '/#clienti'); await p.waitForTimeout(4500); await p.evaluate(() => { location.hash = '#dashboard'; }); await p.waitForTimeout(3000);
      await p.reload(); await p.waitForTimeout(4500); await p.evaluate(() => { location.hash = '#clienti'; }); await p.waitForTimeout(3500);
      const st = await p.evaluate(() => ({ snap: !!document.querySelector('.view.on[data-snap="1"]'), dup: [...document.querySelectorAll('.dcSnap [id]')].length, real: !!document.querySelector('#v-clienti .caL .caI:not(.dcSnap *)') }));
      ok(!st.snap && st.dup === 0 && st.real, tag + ' dopo ricarica la lista Clienti vera è a schermo (niente copia morta)', st);
      const it = p.locator('#v-clienti .caL .caI').first(); if (await it.count()) { await it.click(); await p.waitForTimeout(1500); ok(await p.locator('.caClientHead').count() > 0, tag + ' clic su un cliente apre la scheda'); }
      await p.reload(); await p.waitForTimeout(5500);
      const d = await p.evaluate(() => ({ snap: !!document.querySelector('.view.on[data-snap="1"]'), t: (document.querySelector('#v-clienti') || {}).innerText || '' }));
      ok(!d.snap && !/Carico…/.test(d.t.slice(0, 200)), tag + ' ricarica diretta: sezione vera, non «Carico…» sotto una copia', d.t.slice(0, 100));
      await p.context().close(); }
  }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
