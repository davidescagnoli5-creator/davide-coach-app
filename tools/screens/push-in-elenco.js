// Davide 25/12 (r329): push del pranzo compilato da un cliente arrivata sul telefono, ma nessuna riga in Notifiche.
// Regola: ogni push ha la sua riga in Notifiche, col suo tipo, e aprendola si arriva all'elemento.
// node tools/screens/push-in-elenco.js   (ROWS=file.json per provarlo con righe vere, SHOT=cartella per le schermate)
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const ago = h => new Date(Date.now() - h * 36e5).toISOString(), C = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0');
const IERI = new Date(Date.now() - 30 * 36e5).toISOString().slice(0, 10), SHOT = process.env.SHOT;
async function stateful(p, rows) {
  await p.route(/\/rest\/v1\/notifications/, async r => { const q = new URL(r.request().url()).searchParams; let R = rows.slice();
    for (const [k, v] of q) { let m;
      if (['select', 'order', 'limit', 'columns'].includes(k)) continue;
      if (v === 'is.null') R = R.filter(x => x[k] == null);
      else if ((m = /^eq\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) === m[1]);
      else if ((m = /^neq\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) !== m[1]);
      else if ((m = /^gte?\.(.*)$/.exec(v))) R = R.filter(x => Date.parse(x[k]) >= Date.parse(m[1]));
      else if ((m = /^in\.\((.*)\)$/.exec(v))) R = R.filter(x => m[1].split(',').includes(String(x[k])));
      else if ((m = /^like\.(.*)$/.exec(v))) { const re = new RegExp('^' + m[1].split('%').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'); R = R.filter(x => re.test(x[k])); } }
    if (r.request().method() === 'PATCH') { const b = r.request().postDataJSON(); R.forEach(x => Object.assign(x, b)); return r.fulfill({ status: 200, json: R }); }
    R.sort((a, b) => a.created_at < b.created_at ? 1 : -1); if (q.get('limit')) R = R.slice(0, +q.get('limit'));
    return r.fulfill({ status: 200, json: r.request().method() === 'HEAD' ? undefined : R, headers: { 'content-range': `0-${R.length}/${R.length}`, 'access-control-expose-headers': 'content-range' } }); });
}
const mk = (id, type, title, body, url, ref, h, read) => ({ id, user_id: PRO, category: 'risposte', type, title, body, url, ref, created_at: ago(h), read_at: read ? ago(h - .1) : null });
const base = () => [
  mk(1, 'diary', 'Mario Prova · diario compilato: Pranzo', 'Ravioli 200 g · 220 kcal', `/#clienti?n=fd-${C(1)}-${IERI}`, 'fd:86', 1.2),
  mk(2, 'diary', 'Mario Prova · diario compilato: Pranzo', 'Ravioli 200 g, Zuppa 100 g · 363 kcal', `/#clienti?n=fd-${C(1)}-${IERI}`, 'fd:87', 1.1),
  mk(3, 'diary', 'Mario Prova · diario compilato: Pranzo', 'Ravioli 200 g, Zuppa 100 g, Pandoro 100 g · 827 kcal', `/#clienti?n=fd-${C(1)}-${IERI}`, 'fd:89', 1),
  mk(4, 'diary', 'Mario Prova · diario compilato: Colazione', 'Yogurt 125 g · 90 kcal', `/#clienti?n=fd-${C(1)}-${IERI}`, 'fd:80', 4),
  mk(5, 'progress', 'Gina Prova · peso e misure aggiornati', 'Peso 62,4 kg · Vita 75 cm', `/#clienti?n=pe-${C(2)}`, `pe:${C(9)}:x`, 5),
  mk(6, 'photos', 'Gina Prova · 3 foto dei progressi', 'Foto: fronte, lato, retro', `/#foto?n=ph-${C(2)}`, 'ph:407', 6),
  mk(7, 'com_comment', 'Tina Prova · 1 nuovo commento in community', 'Tina: buona idea', '/#community?n=comc-4', 'comc:6', 7),
  mk(8, 'feedback_msg', 'Diego Prova · 1 nuovo commento su una segnalazione', 'Ora funziona', '/#idee?n=fb-9', 'fbc:18', 8),
  mk(9, 'plan_schedule_reminder', 'Coach · Invio piano programmato', '«Fase 2» parte domani', '/#piani', 'plan-schedule-remind:x:1', 9),
  mk(10, 'day_report', 'Coach · Report del giorno pronto', '41 clienti da guardare', '/#dave-report', 'dayrep:1', 10),
  mk(11, 'payment', 'Ugo Prova · abbonamento aggiornato', 'Apri Abbonamento per i dettagli.', '/#abbonamento?n=sub-1', 'sub:1:x', 11),
  mk(12, 'ai_done', 'Coach · automazione completata', 'Apri Automazioni', '/#automazioni?n=air-3', 'air:3', 12),
  mk(13, 'wearable', 'Ugo Prova · nuovi dati dal dispositivo', 'Sonno e recupero', `/#progressi?n=wr-${C(3)}`, `wr:${C(3)}:x`, 13),
  mk(14, 'activity', 'Ugo Prova · Camminata', '34 min · 136 kcal · da Oura', '/#clienti?n=act-77', 'act:77', 14),
  mk(15, 'tipo_futuro', 'Ugo Prova · evento mai visto', 'Un tipo aggiunto domani', '/#clienti?n=nc-' + C(3), 'zz:1', 15),
  mk(16, 'message', 'Ugo Prova · 1 nuovo messaggio', 'Ciao', '/#messaggi?n=chat-' + C(3), 'msg:5', 16),
  mk(17, 'pain_signal', 'Ugo Prova · 1 segnalazione di disagio', 'fastidio al ginocchio', '/#allenamento?n=wl-501', 'wl:501', 17)];
const extra = () => ({ exercise_notes: [41, 42].map(id => ({ id, client_id: C(3), pro_id: PRO, exercise_id: 1, workout_id: 10, sender: C(3), body: '', file_type: 'video/mp4', created_at: ago(id / 10), read_at: null })),
  workout_logs: [{ id: 501, client_id: C(3), pro_id: PRO, workout_id: 10, name: 'Seduta 501', done_at: ago(17), seen_at: null, feeling: 2, note: '', data: [] }] });
const list = p => p.evaluate(() => [...document.querySelectorAll('#cp-notifiche .ntRow')].map(r => ({ type: r.querySelector('.ntType').textContent, tx: r.querySelector('.tx').textContent, rd: r.classList.contains('rd') })));
(async () => { const srv = await serve(9300 + Math.floor(Math.random() * 60)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const go = async v => { const T = v.mobile ? 'telefono' : 'computer', real = process.env.ROWS && JSON.parse(fs.readFileSync(process.env.ROWS, 'utf8')).map(x => Object.assign(x, { user_id: PRO }));
    const rows = real || base(); const p = await page(b, Object.assign({ role: 'pro', extra }, v)); await stateful(p, rows);
    // prima Clienti: passare dall'elenco non deve spegnere gli avvisi di un cliente mai aperti
    await p.goto(origin + '/#dashboard'); await p.waitForTimeout(6000); await p.evaluate(() => { location.hash = '#clienti'; }); await p.waitForTimeout(2500);
    if (!real) ok(rows.filter(x => x.type === 'diary' || x.type === 'progress').every(x => !x.read_at), T + ': aprire Clienti non segna visti pasti e misure mai aperti');
    const n0 = await p.evaluate(() => ({ c: NB.centerUnread(), big: NB.pair('notifiche').big }));
    if (!real) ok(n0.c === 8 && n0.big >= 8, T + ': pasti (uno per pasto), misure, foto, report, abbonamento, automazione e dispositivo contano nel segnalino', n0);
    await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => NB.pair('notifiche').big) === 0, T + ': aperte le Notifiche il numero si azzera');
    let L = await list(p);
    const miss = rows.filter(x => !['message', 'activity', 'workout_done', 'pain_signal', 'form_done', 'appt_request', 'new_client', 'feedback'].includes(x.type) && !L.some(l => l.tx.startsWith(x.title))).map(x => x.type + ' ' + x.title);
    ok(!miss.length, T + ': ogni avviso salvato ha la sua riga', miss);
    if (SHOT) await p.screenshot({ path: `${SHOT}/${T}.png` });
    if (real) { console.log(L.slice(0, 14).map(l => '   ' + l.type + ' | ' + l.tx.slice(0, 150)).join('\n')); await p.context().close(); return; }
    const pr = L.filter(l => /compilato: Pranzo/.test(l.tx)); ok(pr.length === 1 && pr[0].type === 'Pasto nel diario' && /827 kcal/.test(pr[0].tx) && /aggiornato 3 volte/.test(pr[0].tx) && !pr[0].rd, T + ': pranzo scritto in tre volte = una riga con l\'ultima versione, da vedere', pr);
    ok(L.some(l => l.type === 'Avviso' && /mai visto/.test(l.tx)), T + ': anche un tipo di avviso futuro compare');
    ok(L.filter(l => /Camminata/.test(l.tx)).length === 1, T + ': le attività non raddoppiano'); ok(!L.some(l => /1 nuovo messaggio$/.test(l.tx) && l.type === 'Avviso'), T + ': i messaggi restano per conversazione');
    ok(L.filter(l => /Seduta 501/.test(l.tx)).length === 1 && L.some(l => l.type === 'Segnalazione di disagio' && /Seduta 501/.test(l.tx)) && !L.some(l => /fastidio al ginocchio/.test(l.tx)), T + ': allenamento con disagio, una riga sola e col suo tipo');
    ok(L.some(l => l.type === 'Video e note esercizi' && /2 video/.test(l.tx)), T + ': i video lasciati su un esercizio hanno la loro riga', L.filter(l => /Video/.test(l.type)));
    // apertura: il pasto porta al diario di quel cliente, in quel giorno
    await p.locator('#cp-notifiche .ntRow', { hasText: 'compilato: Pranzo' }).click(); await p.waitForTimeout(4000);
    const d = await p.evaluate(() => ({ who: DIARY.who(), day: DIARY.day(), tab: (document.querySelector('.caClientTabs .on') || {}).dataset, see: !!(document.querySelector('#nDia') || {}).offsetWidth }));
    ok(d.who === C(1) && d.day === IERI && d.tab && d.tab.t === 'dia' && d.see, T + ': toccandola si apre il Diario di quel cliente nel giorno del pasto', d);
    if (SHOT) await p.screenshot({ path: `${SHOT}/${T}-diario.png` });
    ok(rows.slice(0, 3).every(x => x.read_at) && !rows[4].read_at, T + ': il pranzo risulta visto, le misure no');
    await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(3000); L = await list(p);
    ok(L.find(l => /Pranzo/.test(l.tx)).rd && !L.find(l => /peso e misure/.test(l.tx)).rd, T + ': la riga resta in elenco come «Vista»');
    await p.locator('#cp-notifiche .ntRow', { hasText: 'peso e misure' }).click(); await p.waitForTimeout(3000);
    ok(await p.evaluate(() => (document.querySelector('.caClientTabs .on') || { dataset: {} }).dataset.t) === 'prog', T + ': le misure aprono i Progressi del cliente');
    await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(3000);
    await p.selectOption('#cp-notifiche [data-nfilter]', 'Pasto nel diario'); await p.waitForTimeout(500); L = await list(p); ok(L.length === 2 && L.every(l => /diario compilato/.test(l.tx)), T + ': il filtro mostra solo i pasti', L.length);
    // arriva una push mentre l'elenco è aperto
    await p.selectOption('#cp-notifiche [data-nfilter]', 'all'); await p.evaluate(() => document.activeElement && document.activeElement.blur());
    rows.push(mk(50, 'diary', 'Mario Prova · diario compilato: Cena', 'Zuppa 300 g', `/#clienti?n=fd-${C(1)}-${IERI}`, 'fd:99', 0)); await p.evaluate(() => NB.notifySync()); await p.waitForTimeout(2500);
    ok((await list(p)).some(l => /compilato: Cena/.test(l.tx)), T + ': un pasto nuovo compare senza ricaricare');
    const errs = (p._errs || []).filter(e => !/postgres_changes/.test(e)); ok(!errs.length, T + ': nessun errore JavaScript', errs); await p.context().close(); };
  // soglia salvata prima dell'aggiornamento: gli avvisi vecchi mai letti compaiono in elenco ma non gonfiano il numero
  const soglia = async () => { const rows = [mk(1, 'day_report', 'Coach · Report del giorno pronto', '41 clienti', '/#dave-report', 'dayrep:1', 30), mk(2, 'day_report', 'Coach · Report del giorno pronto', '40 clienti', '/#dave-report', 'dayrep:2', 54), mk(3, 'diary', 'Mario Prova · diario compilato: Cena', 'Riso', `/#clienti?n=fd-${C(1)}-${IERI}`, 'fd:9', 1)];
    const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true, extra: () => ({ messages: [], form_assign: [], workout_logs: [] }) }); await stateful(p, rows);
    await p.addInitScript(([id, at]) => { if (!localStorage.getItem('nbBellSeen:' + id)) localStorage.setItem('nbBellSeen:' + id, JSON.stringify({ at, base: 0, snap: 3, restored: false })); }, [PRO, Date.now() - 3 * 36e5]);
    await p.goto(origin + '/#dashboard'); await p.waitForTimeout(8000);
    const n = await p.evaluate(() => ({ all: NB.centerUnread(), diff: NB.rawBig() - NB.effBig(NB.rawBig()) })); ok(n.all === 3 && n.diff === 2, 'dopo l\'aggiornamento: solo il pasto nuovo conta, i 2 report vecchi no', n); await p.context().close(); };
  await go({ w: 390, h: 844, mobile: true }); await go({ w: 1440, h: 900 }); if (!process.env.ROWS) await soglia();
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.stack); process.exit(1); });
