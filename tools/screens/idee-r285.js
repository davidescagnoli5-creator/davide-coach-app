// Idee e segnalazioni del 22/12 (Davide 23/12: «gestisci le richieste apportando le modifiche utili»):
// #36 Mirko barra a sinistra/destra sul telefono; #34 Diego programma Coach Plus spezzato; #35 Diego niente dati finti in Oggi;
// #13 Mirko acqua in alto e promemoria; #22 Federica scelta vista semplice/completa in alto. node tools/screens/idee-r285.js [cartella]
const { serve, page, fx, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const day = d => { const x = new Date(Date.now() + d * 864e5); return x.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }); };
const EXS = [1, 2, 3, 4].map(id => ({ id, name: ['Squat', 'Panca piana', 'Trazioni', 'Military press'][id - 1], cat: 'Petto' }));
const P = 'Blocco di Accumulo (Volume) - UOMO - Principiante 3 | Novembre';
const it = (ex, weeks) => ({ ex, sets: 3, reps: '8-12', rest: 90, load: '', rpe: '', note: '', prog: null, pm: ['load'], ...(weeks ? { weeks } : {}) });
const wk = (id, n, start, weeks, items) => ({ id, client_id: CL0, pro_id: PRO, name: P + ' · ' + n, note: '', pos: id, weeks, start_date: start, created_at: day(-40), updated_at: day(-10), items, archived: false, src: 'coachplus', cycle: null });
// come nei dati veri: ogni seduta ha la sua settimana d'inizio e la sua durata
const prog = s => [wk(22, 'Push e Braccia', day(s), 1, [it(1)]), wk(23, 'Gambe e Spalle', day(s), 4, [it(1), it(2)]), wk(24, 'Upper', day(s), 4, [it(2)]), wk(26, 'Flexibility Day', day(s), 5, [it(3)]),
  wk(51, 'Petto e Braccia', day(s + 7), 3, [it(2, [{ sets: 3, reps: '8' }, { sets: 4, reps: '7' }, { sets: 5, reps: '6' }]), it(4)]), wk(52, 'Libero', day(s + 28), 1, [])];
const cli = prefs => ({ profiles: fx('client').profiles.map((x, i) => i ? x : { ...x, prefs }) });
(async () => {
  const srv = await serve(9000 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const mk = (extra, o = {}) => page(b, { role: 'client', w: 412, h: 900, mobile: true, extra: () => ({ messages: [], exercises: EXS, ...extra }), ...o });
  await Promise.all([
    // barra laterale sul telefono
    ...['l', 'r'].map(async pos => { const p = await mk({}, { w: 493 }); await p.goto(O + '/#oggi'); await p.waitForTimeout(3500);
      await p.evaluate(x => NAVPOS.set(x), pos); await p.waitForTimeout(400);
      for (const s of ['oggi', 'nutrizione', 'messaggi', 'allenamento']) { await p.evaluate(s => location.hash = s, s); await p.waitForTimeout(900);
        const r = await p.evaluate(() => { const T = document.querySelector('#tabs').getBoundingClientRect(), M = document.querySelector('#mobTop').getBoundingClientRect(), left = document.body.classList.contains('nv-l');
          const scr = e => { for (let a = e.parentElement; a && a.tagName !== 'MAIN'; a = a.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(a).overflowX)) return true; return false; }; // righe che scorrono da sole: conta il contenitore
          const cov = [...document.querySelectorAll('main .view.on *')].filter(e => { const q = e.getBoundingClientRect(); return e.offsetParent && !scr(e) && q.width > 1 && q.height > 1 && getComputedStyle(e).position !== 'fixed' && (left ? q.left < T.right - 1 && q.right > 0 : q.right > T.left + 1 && q.left < innerWidth); }).map(e => e.tagName + '.' + e.className).slice(0, 4);
          const first = [...document.querySelectorAll('#tabs>a')].filter(a => a.offsetParent).map(a => a.getBoundingClientRect()).sort((a, b) => a.top - b.top)[0];
          const B = document.querySelector('.nvEdB.on'), Q = B && B.getBoundingClientRect();
          return { btn: !Q || Q.left < T.left || Q.right > T.right + 1, gear: [...document.querySelectorAll('.layBtn')].some(x => x.offsetParent), cov, top: Math.round(T.top - M.bottom), first: Math.round(first.top - M.bottom), fh: Math.round(first.height), sw: document.documentElement.scrollWidth - innerWidth }; });
        ok(!r.cov.length && r.sw <= 0, `barra ${pos} ${s}: la barra non copre il contenuto`, r); ok(!r.btn, `barra ${pos} ${s}: il pulsante per modificarla non sta sopra la pagina`, r); ok(!r.gear, `barra ${pos} ${s}: nessun ingranaggio in mezzo alla pagina`); ok(r.top >= -1 && r.first >= 0 && r.fh < 100, `barra ${pos} ${s}: voci tutte sotto la barra in alto`, r);
        await p.screenshot({ path: `${OUT}/r285-barra-${pos}-${s}.png` }); }
      await p.context().close(); }),
    // programma Coach Plus in corso: settimana 2, 4 sedute insieme
    (async () => { const p = await mk({ workouts: prog(-8), workout_logs: [{ id: 1, client_id: CL0, pro_id: PRO, workout_id: 24, name: 'Upper', done_at: new Date().toISOString(), data: [] }] }); await p.goto(O + '/#allenamento'); await p.waitForSelector('.cyNow'); await p.waitForTimeout(700);
      const t = await p.locator('.cyNow > .in > .cyNs').allInnerTexts(), h = await p.locator('.cyNow > summary').innerText();
      ok(t.length === 4 && ['Gambe', 'Upper', 'Flexibility', 'Petto'].every(x => t.some(y => y.includes(x))), 'Coach Plus in corso: tutte le sedute della settimana in una scheda sola', t); ok(/Settimana 2 di 5/.test(h), 'settimana del programma intero', h);
      ok(t.filter(x => /Fatto/.test(x)).length === 1, 'seduta fatta segnata', t); ok(!await p.locator('.trArch').count(), 'nessun pezzo del programma in corso finisce in archivio');
      ok(await p.locator('.cyNs', { hasText: 'Petto' }).getAttribute('data-ok') === '0', 'Petto (dalla settimana 2) si apre sulla sua prima settimana');
      await p.screenshot({ path: `${OUT}/r285-cp-corso.png` });
      await p.locator('.cyOth > summary').click(); await p.waitForTimeout(500); const mi = await p.locator('.cyOth .cyMi').allTextContents();
      ok(mi.length === 5 && /Push/.test(mi[0]) && !/Petto/.test(mi[0]) && /Petto/.test(mi[3]) && /4[×x ]*7|5[×x ]*6/.test(mi[3]) && !/Upper/.test(mi[4]) && !/Libero/.test(mi[4]), 'tutte le settimane: ogni seduta solo nelle sue', mi);
      await p.locator('.cyNow > .in > .cyNs', { hasText: 'Petto' }).click(); await p.waitForTimeout(800); ok(await p.locator('.tr-tile').count() === 2, 'la seduta si apre con i suoi esercizi'); await p.context().close(); })(),
    // concluso (il caso di Diego): prima si vedeva solo «Libero» senza esercizi
    (async () => { const p = await mk({ workouts: prog(-40), workout_logs: [] }); const ur = []; p.on('request', r => /rest\/v1\/workouts/.test(r.url()) && ur.push(r.url())); await p.goto(O + '/#allenamento'); await p.waitForSelector('.cyNow'); await p.waitForTimeout(700); const t = await p.locator('.cyNow').innerText();
      ok(/Programma concluso il/.test(t) && /Gambe/.test(t) && /Petto/.test(t) && !/Libero|sta preparando/.test(t), 'Coach Plus concluso: sedute vere, non un giorno vuoto', t); ok(ur.some(u => /updated_at%2Ccycle%2Csrc|updated_at,cycle,src/.test(u)), 'le schede si leggono con la loro provenienza (src)', ur); await p.screenshot({ path: `${OUT}/r285-cp-concluso.png` });
      await p.locator('.cyNs', { hasText: 'Gambe' }).click(); await p.waitForTimeout(800); ok(await p.locator('.tr-tile').count() === 2, 'seduta di un programma concluso ancora apribile'); await p.context().close(); })(),
    // Federica #25: Personalizza nel menu ☰ e contenuti mai schiacciati nella riga a scorrimento
    (async () => { const p = await mk({ workouts: prog(-8), workout_logs: [{ id: 1, client_id: CL0, pro_id: PRO, workout_id: 24, name: P + ' · Upper', done_at: new Date().toISOString(), data: [] }] });
      for (const s of ['nutrizione', 'allenamento']) { await p.goto(O + '/#' + s); await p.waitForTimeout(3000); ok(await p.evaluate(() => !document.querySelector('.view.on .ptLine .tr-it,.view.on .ptLine .mtk,.view.on .ptLine [id^=mtk]')), s + ': storico e pasti di oggi non finiscono nella riga che scorre di lato', await p.evaluate(() => [...document.querySelectorAll('.view.on .ptLine>*')].map(x => x.className + ':' + x.textContent.slice(0, 60)))); await p.screenshot({ path: `${OUT}/r285-righe-${s}.png` }); }
      await p.click('[data-mt="menu"]'); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/r285-menu.png` }); ok(await p.evaluate(() => [...document.querySelectorAll('#mobMenu .mmFoot button')].every(b => b.scrollWidth <= b.clientWidth + 1)), 'menu ☰: le scritte in fondo stanno nei loro pulsanti'); await p.click('[data-mm="lay"]'); await p.waitForTimeout(500); ok(await p.locator('.layO').isVisible(), 'menu ☰: Personalizza questa pagina apre il pannello'); await p.context().close(); })(),
    // Genera piani con AI: niente dati di Marco, né a schermo né nella domanda mandata all'AI
    (async () => { const p = await mk({}); let sent = ''; await p.route('**/api/coach', r => { sent = r.request().postData() || ''; r.fulfill({ json: { text: 'ok' } }); }); await p.goto(O + '/#coach'); await p.waitForTimeout(3500);
      const t = await p.locator('#msgs').innerText(); ok(/Ciao/.test(t) && !/Marco|recupero 78/.test(t) && !await p.locator('.ptLine .m').count(), 'Genera piani: saluto senza dati di esempio, dentro la chat', t); await p.screenshot({ path: `${OUT}/r285-ai.png` });
      await p.evaluate(() => { if (window.PRIVACY) PRIVACY.aiOk = async () => true; }); await p.fill('#ci', 'Quante proteine?'); await p.locator('#cf').evaluate(f => f.requestSubmit()); await p.waitForTimeout(1500); ok(sent && !/Marco|82,5|78\/100/.test(sent), 'la domanda all\'AI non porta i dati di esempio', sent.slice(0, 300)); await p.context().close(); })(),
    // Oggi senza dati finti
    ...[0, 1].map(async no => { const p = await mk(no ? { health_days: [], weigh_ins: [] } : {}); await p.goto(O + '/#oggi'); await p.waitForTimeout(4500);
      const t = await p.locator('#v-oggi').innerText(); ok(!/Spinta A|82,5 kg|Creatina 5 g/.test(t), `Oggi ${no ? 'senza' : 'con'} dispositivo: niente contenuti di esempio`);
      const ring = await p.locator('#ring').isVisible(); ok(no ? !ring && !/14,2|9\.870/.test(t) : ring, no ? 'senza dispositivo: nessun valore di salute inventato' : 'con dispositivo: anello e valori veri restano');
      ok(await p.locator('#hmBox').isVisible(), 'La tua situazione resta');
      if (no) { const y = async () => p.evaluate(() => [document.querySelector('.vsT').getBoundingClientRect().top + scrollY, document.querySelector('.vsT').innerText]); const a = await y(); await p.click('[data-vs="0"]'); await p.waitForTimeout(600); const c = await y(); ok(a[0] < 90 && c[0] < 90 && /completa/.test(c[1]), 'vista semplice/completa sempre in alto', [a, c]); await p.screenshot({ path: `${OUT}/r285-oggi-completa.png` }); await p.click('[data-vs="1"]'); }
      await p.screenshot({ path: `${OUT}/r285-oggi-${no}.png` }); await p.context().close(); }),
    // acqua
    (async () => { const rem = { id: 4, user_id: CL0, kind: 'water', label: '', times: ['09:00'], days: [1, 2, 3, 4, 5, 6, 7], goal_ml: 2000, active: true };
      const log = [{ id: 1, reminder_id: 4, user_id: CL0, day: day(0), slot: 'man:1', status: 'done', amount_ml: 750, at: new Date().toISOString() }, { id: 2, reminder_id: 4, user_id: CL0, day: day(0), slot: '09:00', status: 'sent', amount_ml: null, at: new Date(Date.now() - 3 * 60e3).toISOString() }];
      const p = await mk({ client_reminders: [rem], client_reminder_log: log }); await p.goto(O + '/#oggi'); await p.waitForTimeout(5000); const t = p.locator('[data-rmtile]');
      ok(await t.isVisible() && /0,75 l di 2,0 l/.test(await t.innerText()), 'acqua di oggi tra i riquadri in alto', await t.innerText().catch(() => '')); await p.screenshot({ path: `${OUT}/r285-acqua.png` });
      ok(!await p.locator('.rmS').count(), 'nel browser nessuna finestrella da sola'); await t.click(); ok(await p.locator('.rmS').isVisible() && !await p.locator('.rmS [data-snz]').count(), 'tocco sul riquadro: quanto hai bevuto?'); await p.screenshot({ path: `${OUT}/r285-acqua-tocco.png` });
      await p.evaluate(() => HOMEDRAW()); await p.waitForTimeout(500); ok(await t.count() === 1, 'il riquadro resta uno solo dopo il ridisegno'); await p.context().close();
      const q = await mk({ client_reminders: [rem], client_reminder_log: log }, { sab: 1 }); await q.goto(O + '/#oggi'); await q.waitForSelector('.rmS', { timeout: 15000 }).catch(() => {});
      ok(/Acqua · 09:00/.test(await q.locator('.rmS').innerText().catch(() => '')), 'app Android aperta dal promemoria senza indirizzo: si apre comunque la sua finestrella');
      await q.reload(); await q.waitForTimeout(8000); ok(!await q.locator('.rmS').count(), 'una volta sola per orario'); await q.context().close(); })()
  ]);
  await b.close(); srv.close(); console.log(bad ? bad + ' errori' : 'Tutto ok'); process.exit(bad ? 1 : 0);
})();
