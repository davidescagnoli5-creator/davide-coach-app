const { chromium } = require('playwright'); const assert = require('assert');
const B = 'http://localhost:8090/t?u=';
(async () => {
  const br = await chromium.launch(); const errs = [];
  const open = async (u, vp = { width: 1280, height: 860 }) => { const p = await br.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(u + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(B + u); await p.waitForSelector('#cmBox .cmS, #cmBox .cmC', { timeout: 8000 }); return p; };
  const toast = async p => { await p.waitForTimeout(400); return p.$eval('#toast', t => t.textContent); };
  const propose = async (p, name, descr, purpose, where) => {
    await p.click('[data-cm="props"]'); await p.waitForSelector('.cmE [data-f="name"]');
    await p.fill('.cmE [data-f="icon"]', '🏃'); await p.fill('.cmE [data-f="name"]', name); await p.fill('.cmE [data-f="descr"]', descr); await p.fill('.cmE [data-f="purpose"]', purpose);
    if (where !== undefined) await p.selectOption('.cmE [data-f="parent"]', where);
    await p.click('[data-pr="send"]'); const t = await toast(p); assert.match(t, /Proposta inviata/, 'invio: ' + t);
  };
  // 1) cliente A propone tre spazi
  let A = await open('a1');
  assert(await A.$('[data-cm="props"]'), 'il cliente vede "Proponi uno spazio"');
  await A.click('[data-cm="props"]'); await A.waitForSelector('.cmE');
  await A.fill('.cmE [data-f="name"]', 'Senza scopo'); await A.click('[data-pr="send"]'); assert.match(await toast(A), /perché/, 'lo scopo è obbligatorio');
  await A.click('.cmE [data-x="no"]');
  await propose(A, 'Corsa del weekend', 'Uscite di corsa insieme', 'Siamo in 5 a correre la domenica', undefined);
  await A.screenshot({ path: '/tmp/ui/1-cliente-proposta-inviata.png' });
  await A.click('.cmE [data-x="no"]');
  await propose(A, 'Mamme', 'Per mamme', 'Allenarsi col passeggino', '');
  await A.click('.cmE [data-x="no"]');
  await propose(A, 'Doppione', 'Ricette dolci', 'Vorrei più ricette', undefined);
  const lst = await A.$$eval('.cmE .rq', x => x.map(e => e.textContent.replace(/\s+/g, ' ')));
  assert.equal(lst.length, 3); assert(lst.every(t => /In attesa/.test(t)), 'tre in attesa');
  assert(await A.$('.cmE .cmInfo'), 'con 3 in attesa il modulo si blocca');
  await A.click('.cmE [data-x="no"]');
  // 2) coach C: numero, banner, approvazioni
  const C = await open('c1');
  assert.equal(await C.$eval('[data-k="community"] .cm-nb', b => b.textContent), '3', 'numero sulla voce Community');
  assert(await C.$('.cmInfo [data-cm="props"]'), 'banner Valuta');
  await C.click('.cmInfo [data-cm="props"]'); await C.waitForSelector('.cmE [data-pp^="ok:"]');
  await C.screenshot({ path: '/tmp/ui/2-coach-proposte.png' });
  const txt = await C.$eval('.cmE', e => e.textContent); assert(/Anna Rossi/.test(txt) && /Siamo in 5/.test(txt), 'il coach vede chi e lo scopo');
  // approva così com'è la prima (Corsa)
  const idOf = async n => C.$$eval('.cmE .rq', (rs, n) => { const r = rs.find(x => x.textContent.includes(n)); const b = r && r.querySelector('[data-pp^="ok:"]'); return b ? b.dataset.pp.split(':')[1] : null; }, n);
  const idC = await idOf('Corsa del weekend'), idM = await idOf('Mamme'), idD = await idOf('Doppione');
  await C.click(`[data-pp="ok:${idC}"]`); assert.match(await toast(C), /Spazio creato/);
  // approva con modifiche Mamme
  await C.click(`[data-pp="ed:${idM}"]`); await C.waitForSelector('.cmE [data-pp^="edok:"]');
  await C.fill('.cmE [data-f="name"]', 'Mamme in forma'); await C.fill('.cmE [data-f="reply"]', 'Ho cambiato il nome');
  await C.screenshot({ path: '/tmp/ui/3-coach-modifica.png' });
  await C.click(`[data-pp="edok:${idM}"]`); assert.match(await toast(C), /Spazio creato/);
  // rifiuta Doppione
  await C.click(`[data-pp="ko:${idD}"]`); await C.fill('.cmE [data-f="reply"]', 'Esiste già Ricette'); await C.click(`[data-pp="kook:${idD}"]`); assert.match(await toast(C), /rifiutata/);
  const dec = await C.$eval('.cmE', e => e.textContent.replace(/\s+/g, ' '));
  assert(/Nessuna proposta in attesa/.test(dec) && /approvata con modifiche/.test(dec) && /rifiutata/.test(dec), 'storico decisioni');
  await C.click('.cmE [data-x="no"]');
  const sp = await C.$$eval('#cmBox .cmS a[data-sp] b', x => x.map(e => e.textContent));
  assert(sp.includes('Corsa del weekend') && !await C.$('[data-k="community"] .cm-nb'), 'spazio nella lista del coach, numero sparito: ' + sp);
  const comm = await C.$$eval('#cmBox .cmCo button', x => x.map(e => e.textContent));
  assert(comm.some(t => /Mamme in forma/.test(t)), 'Mamme in forma nasce come community nuova: ' + comm);
  await C.screenshot({ path: '/tmp/ui/4-coach-spazio-creato.png' });
  // 3) cliente A rientra: vede esiti e spazi
  await A.close(); A = await open('a1', { width: 390, height: 800 });
  const spA = await A.$$eval('#cmBox a[data-sp] b, #cmBox .cmCo button', x => x.map(e => e.textContent));
  assert(spA.some(t => /Corsa del weekend/.test(t)) && spA.some(t => /Mamme in forma/.test(t)), 'il cliente vede i nuovi spazi: ' + spA);
  await A.click('[data-cm="props"]'); await A.waitForSelector('.cmE');
  const es = await A.$eval('.cmE', e => e.textContent.replace(/\s+/g, ' '));
  assert(/Approvato: lo spazio è attivo/.test(es) && /Approvato con modifiche/.test(es) && /Non approvato/.test(es) && /Esiste già Ricette/.test(es), 'esiti per il cliente');
  await A.screenshot({ path: '/tmp/ui/5-cliente-esiti-telefono.png' });
  await A.click('.cmE [data-pr^="open:"]'); await A.waitForTimeout(300); { const h = await A.$$eval('#cmBox .cmSH h2', x => x.map(e => e.textContent + '|' + e.offsetParent)); assert(h.some(t => /Mamme in forma/.test(t)), 'Apri porta allo spazio ' + h); }
  // 4) cliente B (community spenta) non vede il pulsante; Elena (altro coach) non vede nulla di C
  const Bp = await open('b1'); assert(!await Bp.$('[data-cm="props"]'), 'B senza community non propone');
  const E = await open('e1'); await E.waitForTimeout(300); assert(await E.$('[data-cm="props"]'), 'anche i clienti di altri coach possono proporre');
  console.log('errori pagina:', errs.length ? errs : 'nessuno'); await br.close(); console.log('E2E OK');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
