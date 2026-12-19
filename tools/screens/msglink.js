// r223 — Tasto «Apri» dentro i messaggi che annunciano piani, questionari, screening, profili (msglink.js, Davide 19/12).
// node tools/screens/msglink.js [cartella]
// 1) regole: ogni messaggio automatico dell'app (testi veri, anche vecchi) ha il suo tasto; i messaggi del cliente e quelli
//    qualunque del coach no; il testo della bolla non cambia.
// 2) cliente 390 e 1440: in Messaggi i tasti ci sono e aprono Nutrizione, il programma inviato, il questionario, il Profilo.
// 3) coach 1440 e 390: lo stesso messaggio apre la scheda del cliente sulla tab giusta.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const ago = m => new Date(Date.now() - m * 60000).toISOString();
const C = (id, body, extra) => Object.assign({ id, client_id: CL(0), pro_id: PRO, sender: PRO, kind: 'text', body, created_at: ago(200 - id), read_at: ago(1) }, extra || {});
const MSGS = [
  C(101, 'Ciao Alessandra, eccoti il nuovo blocco: **4 sedute**, tieni 2 ripetizioni di margine.', { file_type: 'plan/wk,meal', file_name: JSON.stringify({ wk: 'Forza 4x', meal: 'Ricomposizione', ids: [10] }) }),
  C(102, 'Ho preparato il tuo nuovo piano alimentare: lo trovi in Nutrizione.'),
  C(103, 'Ti ho inviato «Check settimanale». Lo trovi nella sezione Questionari.'),
  C(104, 'Ho analizzato il tuo screening circadiano: il profilo del tuo ritmo sonno-veglia è pronto nel tuo Profilo. Da lì vedrai anche come cambia con i dati di anello o orologio.'),
  C(105, 'Ok, ci sentiamo domani per il check.'),
  Object.assign(C(106, 'Ho visto il piano, lo trovi in Nutrizione anche tu?'), { sender: CL(0) })
];
(async () => {
  const srv = await serve(8900 + Math.floor(Math.random() * 90)); const port = srv.address().port; const b = await chromium.launch();
  const extra = () => ({ messages: MSGS, form_assign: [{ id: 7, form_id: 1, client_id: CL(0), pro_id: PRO, title: 'Check settimanale', kind: 'check', status: 'sent', created_at: ago(120), questions: [{ id: 'q1', type: 'text', label: 'Come va?' }] }] });

  // ---- 1) regole sui testi veri dei messaggi automatici ----
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra });
    await p.goto(`http://localhost:${port}/#oggi`); await p.waitForFunction(() => window.MSGLINK && window.DC && window.DC.me, null, { timeout: 15000 });
    const R = await p.evaluate(({ PRO, cid }) => {
      const k = (body, x) => MSGLINK.of(Object.assign({ id: 1, client_id: cid, pro_id: PRO, sender: PRO, kind: 'text', body }, x || {})).map(z => z.k + (z.v ? ':' + z.v : '')).join(' ');
      return {
        plan: k('Ecco il programma', { file_type: 'plan/wk,meal,supp', file_name: '{"wk":"Forza"}' }),
        meal1: k('Ho preparato il tuo nuovo piano alimentare: lo trovi in Nutrizione.'),
        meal2: k('Ti ho aggiornato il piano alimentare: 1815 kcal, 140 g proteine, 190 g carboidrati, 50 g grassi. Lo trovi in Nutrizione.'),
        meal3: k('Ho aggiornato il tuo piano alimentare (programma di 8 settimane, le calorie cambiano in automatico ogni settimana): 2000 kcal. Lo trovi in Nutrizione.'),
        supp1: k('Ti ho aggiornato il protocollo di integrazione (8 settimane): Creatina. Lo trovi nella sezione Integrazione, con i link ai prodotti.'),
        supp2: k('Ho preparato il tuo nuovo protocollo di integrazione: lo trovi nella sezione Integrazione, con i link ai prodotti.'),
        wk1: k('Ti ho assegnato la scheda «Upper 1»: la trovi in Allenamento.'),
        wk2: k('Ti ho preparato 5 nuove schede: Upper A, Lower A, Push, Pull, Legs. Le trovi in Allenamento.'),
        wk3: k('Ti ho preparato il programma «Ipertrofia»: 3 fasi (Accumulo, Intensificazione, Picco), dal 1 gennaio. Lo trovi in Allenamento, diviso in settimane.'),
        form1: k('Ti ho inviato «Anamnesi». Lo trovi nella sezione Questionari.'),
        form2: k('Ti ho inviato «Check». Lo trovi nella sezione Questionari, da compilare entro il 20 dicembre.'),
        fcirc: k('Ti ho mandato lo screening circadiano: lo trovi in Anamnesi e questionari. Un quarto d\'ora.'),
        fcircR: k('Promemoria: ti aspetta lo screening circadiano in Anamnesi e questionari. Appena lo invii lo analizzo e ti mando il tuo profilo del ritmo sonno-veglia.'),
        ffood: k('Ti ho mandato lo screening del profilo alimentare: lo trovi in Anamnesi e questionari. Una ventina di minuti.'),
        ffoodR: k('Promemoria: ti aspetta lo screening del profilo alimentare in Anamnesi e questionari. Appena lo invii lo analizzo e ti mando il tuo profilo.'),
        circ1: k('Ho analizzato il tuo screening circadiano: il profilo del tuo ritmo sonno-veglia è pronto nel tuo Profilo. Da lì vedrai anche come cambia con i dati di anello o orologio.'),
        circ2: k('Ho aggiornato il profilo del tuo ritmo circadiano: lo trovi nel tuo Profilo.'),
        food1: k('Ho analizzato il tuo screening: il tuo profilo alimentare è pronto e lo trovi nel tuo Profilo. Da qui costruiamo il piano su misura.'),
        food2: k('Ho aggiornato il tuo profilo alimentare: lo trovi nel tuo Profilo.'),
        rcirc: k('Ti ho mandato 12 domande sul tuo ritmo sonno-veglia (2 minuti): le trovi in Progressi → Ritmo circadiano.'),
        comm: k('Ti ho dato l\'accesso a «Percorso» nella community.'),
        welcome: k('Ciao Andrea! Un\'altra cosa importante: collega il tuo orologio.\n1) Apri la sezione "Dispositivi" dal menu.\n2) Tocca "Collega".\n3) Poi apri la sezione "Profilo" e controlla che compaiano i tuoi dati.'),
        cal: k('Ciao Andrea! Nell\'app adesso puoi collegare il tuo calendario. Vai in Appuntamenti, tocca "Collega il calendario del telefono".'),
        plain: k('Ok, ci sentiamo domani per il check del piano alimentare.'),
        client: k('Lo trovi in Nutrizione?', { sender: cid }),
        audio: k('lo trovi in Nutrizione', { kind: 'audio' })
      };
    }, { PRO, cid: CL(0) });
    const want = { plan: 'wk:«Forza» meal supp', meal1: 'meal', meal2: 'meal', meal3: 'meal', supp1: 'supp', supp2: 'supp', wk1: 'wk:«Upper 1»', wk2: 'wk', wk3: 'wk:«Ipertrofia»', form1: 'form:Anamnesi', form2: 'form:Check',
      fcirc: 'fcirc', fcircR: 'fcirc', ffood: 'ffood', ffoodR: 'ffood', circ1: 'circ', circ2: 'circ', food1: 'food', food2: 'food', rcirc: 'rcirc', comm: 'community', welcome: 'dev profilo', cal: 'agenda', plain: '', client: '', audio: '' };
    Object.keys(want).forEach(n => chk('regola ' + n, R[n] === want[n], R[n]));
    await p.context().close(); }

  // ---- 2) cliente: Messaggi, telefono e computer ----
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const open = async () => { const p = await page(b, { role: 'client', w, h, mobile: mob, extra });
      await p.goto(`http://localhost:${port}/#messaggi`); await p.waitForFunction(() => window.MSGLINK && window.DC && window.DC.me, null, { timeout: 15000 });
      await p.addStyleTag({ content: '.upd,.pmC{display:none!important}' });
      // se la lista contatti è davanti (telefono), entro nella chat col coach
      for (let i = 0; i < 20 && !(await p.locator('.ch-m').count()); i++) { const r = p.locator('.ch-list button[data-p]').first(); if (await r.count()) { try { await r.click({ timeout: 1500 }); } catch (e) {} } await p.waitForTimeout(400); }
      await p.waitForSelector('.mlkB', { timeout: 10000 }).catch(() => {}); return p; };
    let p = await open();
    const S = await p.evaluate(() => [...document.querySelectorAll('.ch-m')].map(m => ({ t: m.innerText.slice(0, 400), b: [...m.querySelectorAll('.mlkB')].map(x => x.dataset.mlk + '|' + x.textContent.trim()) })));
    const by = s => (S.find(x => x.t.includes(s)) || { b: null }).b;
    chk(w + ' cliente: messaggio dei piani con due tasti', JSON.stringify(by('eccoti il nuovo')) === JSON.stringify(['wk|🏋️ Apri «Forza 4x»', 'meal|🍽️ Apri «Ricomposizione»']), by('eccoti il nuovo'));
    chk(w + ' cliente: piano alimentare', JSON.stringify(by('Ho preparato il tuo nuovo piano')) === JSON.stringify(['meal|🍽️ Apri il piano alimentare']), by('Ho preparato il tuo nuovo piano'));
    chk(w + ' cliente: questionario', (by('Check settimanale') || []).join() === 'form|📝 Apri il questionario', by('Check settimanale'));
    chk(w + ' cliente: profilo circadiano', (by('screening circadiano') || []).join() === 'circ|🌙 Apri il profilo circadiano', by('screening circadiano'));
    chk(w + ' cliente: messaggio qualunque senza tasto', (by('ci sentiamo domani') || ['x']).length === 0, by('ci sentiamo domani'));
    chk(w + ' cliente: suo messaggio senza tasto', (by('anche tu') || ['x']).length === 0, by('anche tu'));
    chk(w + ' cliente: testo della bolla invariato', S.some(x => x.t.startsWith('Ho preparato il tuo nuovo piano alimentare: lo')));
    const bub = p.locator('.ch-m', { hasText: 'screening circadiano' }).first(); if (await bub.count()) { await bub.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/msglink-cliente-${w}.png` }); }
    // copia del messaggio: il tasto non finisce nel testo copiato
    if (await p.evaluate(() => !!window.COPYMSG)) { const t = await p.evaluate(() => { const m = [...document.querySelectorAll('.ch-m')].find(x => /nuovo piano alimentare/.test(x.innerText)); const c = m.cloneNode(true); c.querySelectorAll('button,small,[data-nocopy]').forEach(x => x.remove()); return c.innerText.trim(); }); chk(w + ' cliente: il tasto non entra nella copia', !/Apri/.test(t), t); }
    // tocco: piano alimentare → Nutrizione
    await p.locator('.ch-m', { hasText: 'Ho preparato il tuo nuovo piano' }).locator('.mlkB').click(); await p.waitForTimeout(700);
    chk(w + ' cliente: apre Nutrizione', await p.evaluate(() => location.hash) === '#nutrizione', await p.evaluate(() => location.hash));
    await p.context().close();
    // tocco: programma del messaggio unico → Allenamento con il programma inviato
    p = await open(); await p.evaluate(() => { const f = Storage.prototype.setItem; window.__ss = []; Storage.prototype.setItem = function (k, v) { window.__ss.push(k + '=' + v); return f.call(this, k, v); }; }); await p.locator('.ch-m', { hasText: 'eccoti il nuovo' }).locator('.mlkB[data-mlk="wk"]').click(); await p.waitForTimeout(900);
    chk(w + ' cliente: apre Allenamento', await p.evaluate(() => location.hash) === '#allenamento', await p.evaluate(() => location.hash));
    chk(w + ' cliente: punta il programma appena inviato', await p.evaluate(() => (window.__ss || []).includes('trFocusWk=[10]')), await p.evaluate(() => window.__ss));
    await p.context().close();
    // tocco: questionario → si apre la compilazione
    p = await open(); await p.locator('.ch-m', { hasText: 'Check settimanale' }).locator('.mlkB').click(); await p.waitForTimeout(1500);
    const xo = await p.evaluate(() => { const o = document.querySelector('.xo'); return o ? o.innerText.slice(0, 120) : location.hash; });
    chk(w + ' cliente: apre il questionario', /Check settimanale|Come va/.test(xo), xo);
    await p.context().close();
    // tocco: profilo circadiano → Profilo
    p = await open(); await p.locator('.ch-m', { hasText: 'screening circadiano' }).locator('.mlkB').click(); await p.waitForTimeout(900);
    chk(w + ' cliente: apre il Profilo', await p.evaluate(() => location.hash) === '#profilo', await p.evaluate(() => location.hash));
    await p.context().close();
  }

  // ---- 3) coach: stessa chat, apre la scheda del cliente ----
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra });
    await p.goto(`http://localhost:${port}/#messaggi`); await p.waitForFunction(() => window.MSGLINK && window.DC && window.DC.me && window.chatOpen, null, { timeout: 15000 });
    await p.addStyleTag({ content: '.upd{display:none!important}' });
    await p.evaluate(c => window.chatOpen(c), CL(0)); await p.waitForSelector('.mlkB', { timeout: 10000 }).catch(() => {});
    const t = await p.evaluate(() => [...document.querySelectorAll('.ch-m .mlkB')].map(x => x.dataset.mlk + '|' + x.textContent.trim()));
    chk(w + ' coach: tasti nella chat col cliente', t.includes('meal|🍽️ Piano alimentare del cliente') && t.includes('circ|🌙 Apri l\'esito circadiano'), t);
    const bub = p.locator('.ch-m', { hasText: 'screening circadiano' }).first(); if (await bub.count()) { await bub.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/msglink-coach-${w}.png` }); }
    await p.locator('.ch-m', { hasText: 'Ho preparato il tuo nuovo piano' }).locator('.mlkB').click(); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => ({ h: location.hash, tab: (document.querySelector('.caClientTabs .on') || {}).textContent || '' }));
    chk(w + ' coach: apre la scheda del cliente su Alimentazione', /^#clienti/.test(st.h) && st.tab === 'Alimentazione', st);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0);
})();
