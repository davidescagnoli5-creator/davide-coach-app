/* Test AE: operatori condizionali, anteprima, barra dinamica, assegnatari */
import { readFileSync } from 'node:fs';
globalThis.window = globalThis;
globalThis.document = { addEventListener() {}, createElement() { return {}; }, head: { appendChild() {} } };
await import('./web/forms2.js');
const QX = globalThis.QX;
let pass = 0, fail = 0;
const T = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const ids = (qs, ans) => QX.active(qs, ans).map(x => x.id).join(',');

/* --- esempio Davide: scala 1-10, condizione ≥6 --- */
const r = { id: 'r', t: 'rating', q: 'Quanto consiglieresti questo percorso da 1 a 10?', min: 1, max: 10 };
const y = { id: 'y', t: 'yesno', q: 'Hai dolori?' };
const t = { id: 't', t: 'text', q: 'Racconta' };
QX.setConds(t, [{ qid: 'r', op: 'gte', val: '6' }]);
T('≥6: 7 mostra', ids([r, t], { r: '7' }) === 'r,t');
T('≥6: 6 mostra (confine)', ids([r, t], { r: '6' }) === 'r,t');
T('≥6: 5 nasconde', ids([r, t], { r: '5' }) === 'r');
T('≥6: senza risposta nasconde', ids([r, t], {}) === 'r');
QX.setConds(t, [{ qid: 'r', op: 'gt', val: '6' }]);
T('>6: 6 nasconde (confine)', ids([r, t], { r: '6' }) === 'r');
T('>6: 7 mostra', ids([r, t], { r: '7' }) === 'r,t');
QX.setConds(t, [{ qid: 'r', op: 'lt', val: '6' }]);
T('<6: 6 nasconde (confine)', ids([r, t], { r: '6' }) === 'r');
T('<6: 5 mostra', ids([r, t], { r: '5' }) === 'r,t');
QX.setConds(t, [{ qid: 'r', op: 'lte', val: '6' }]);
T('≤6: 6 mostra (confine)', ids([r, t], { r: '6' }) === 'r,t');
T('≤6: 7 nasconde', ids([r, t], { r: '7' }) === 'r');
QX.setConds(t, [{ qid: 'r', op: 'eq', val: '6' }]);
T('=6: 6 mostra', ids([r, t], { r: '6' }) === 'r,t');
T('=6: 7 nasconde', ids([r, t], { r: '7' }) === 'r');
QX.setConds(t, [{ qid: 'r', op: 'neq', val: '6' }]);
T('≠6: 7 mostra', ids([r, t], { r: '7' }) === 'r,t');
T('≠6: 6 nasconde', ids([r, t], { r: '6' }) === 'r');
T('≠ su numerico sopravvive a cleanConds', QX.cleanConds([r, t]) === 0 && QX.conds(t).length === 1);

/* --- campo numerico libero --- */
const n = { id: 'n', t: 'number', q: 'Sigarette al giorno' };
QX.setConds(t, [{ qid: 'n', op: 'gte', val: '10' }]);
T('numerico ≥10: 12 mostra', ids([n, t], { n: '12' }) === 'n,t');
T('numerico ≥10: 9,5 nasconde', ids([n, t], { n: '9,5' }) === 'n');
T('numerico ≥10: 10,5 mostra', ids([n, t], { n: '10,5' }) === 'n,t');

/* --- due condizioni insieme (caso anteprima Davide) --- */
QX.setConds(t, [{ qid: 'r', op: 'gte', val: '6' }, { qid: 'y', op: 'eq', val: 'Sì' }]);
T('due cond. all: entrambe vere → mostra', ids([r, y, t], { r: '7', y: 'Sì' }) === 'r,y,t');
T('due cond. all: una falsa → nasconde', ids([r, y, t], { r: '7', y: 'No' }) === 'r,y');
T('due cond. all: altra falsa → nasconde', ids([r, y, t], { r: '5', y: 'Sì' }) === 'r,y');
t.logic = 'any';
T('due cond. any: una vera → mostra', ids([r, y, t], { r: '7', y: 'No' }) === 'r,y,t');
T('due cond. any: nessuna → nasconde', ids([r, y, t], { r: '5', y: 'No' }) === 'r,y');
delete t.logic;
T('due cond. sopravvivono a cleanConds (anteprima)', QX.cleanConds([r, y, t]) === 0 && QX.conds(t).length === 2);

/* --- condState per l'anteprima (diagnosi visibile) --- */
const byId = QX.byIdOf([r, y, t]);
let st = QX.condState(t, { r: '7', y: 'No' }, byId);
T('condState: esito falso con una condizione falsa', st.ok === false);
T('condState: dettaglio per condizione', st.list.length === 2 && st.list[0].ok === true && st.list[1].ok === false);
T('condState: mostra valore corrente', /ora: No/.test(st.list[1].txt));
st = QX.condState(t, { r: '7', y: 'Sì' }, byId);
T('condState: esito vero con entrambe vere', st.ok === true);

/* --- barra dinamica: totale e percentuale si riaggiustano --- */
const qs4 = [r, y, t, { id: 'z', t: 'text', q: 'Altro' }];
let pr = QX.progress(qs4, { r: '5', y: 'No', z: 'x' });
T('barra: condizionale nascosta → totale 3', pr.tot === 3 && pr.done === 3 && pr.pct === 100);
pr = QX.progress(qs4, { r: '7', y: 'Sì', z: 'x' });
T('barra: condizionale compare → totale 4, percentuale scende', pr.tot === 4 && pr.done === 3 && pr.pct === 75);
pr = QX.progress(qs4, { r: '7', y: 'Sì', t: 'ok', z: 'x' });
T('barra: risposta alla nuova → 100%', pr.tot === 4 && pr.done === 4 && pr.pct === 100);
pr = QX.progress(qs4, { r: '5', y: 'No', t: 'ok', z: 'x' });
T('barra: si richiude → totale 3, risposta nascosta non conta', pr.tot === 3 && pr.done === 3 && pr.pct === 100);
T('payload esclude risposte nascoste', !('t' in QX.payload(qs4, { r: '5', y: 'No', t: 'ok' })));

/* --- soglie fuori scala e avvisi --- */
QX.setConds(t, [{ qid: 'r', op: 'gte', val: '6' }, { qid: 'r', op: 'lte', val: '4' }]);
T('avviso soglie che si escludono', /si escludono/.test(QX.condWarn(t, [r, t])));
QX.setConds(t, [{ qid: 'r', op: 'eq', val: '12' }]);
T('avviso valore fuori scala', /fuori dalla scala/.test(QX.condWarn(t, [r, t])));
T('=12 fuori scala non viene rimosso in silenzio da cleanConds? eq resta (avviso builder)', QX.conds(t).length === 1);
QX.setConds(t, [{ qid: 'r', op: 'gte', val: '6' }]);
T('nessun avviso per ≥6', QX.condWarn(t, [r, t]) === '');

/* --- conteggi e altri tipi confrontabili --- */
const m = { id: 'm', t: 'multi', q: 'Dove ti alleni?', opts: ['Palestra', 'Casa', 'All\'aperto'] };
QX.setConds(t, [{ qid: 'm', op: 'gte', val: '2' }]);
T('multi conteggio ≥2: 2 scelte mostra', ids([m, t], { m: ['Palestra', 'Casa'] }) === 'm,t');
T('multi conteggio ≥2: 1 scelta nasconde', ids([m, t], { m: ['Casa'] }) === 'm');
QX.setConds(t, [{ qid: 'm', op: 'has', val: 'Casa' }]);
T('multi has invariato', ids([m, t], { m: ['Casa'] }) === 'm,t' && ids([m, t], { m: ['Palestra'] }) === 'm');
QX.setConds(t, [{ qid: 'm', op: 'neq', val: 'Casa' }]);
T('multi neq: senza Casa mostra', ids([m, t], { m: ['Palestra'] }) === 'm,t');
const al = { id: 'al', t: 'alloc', q: 'Ripartisci', opts: ['A', 'B'] };
QX.setConds(t, [{ qid: 'al', op: 'eq', val: '100' }]);
T('torta =100 mostra', ids([al, t], { al: { A: 60, B: 40 } }) === 'al,t');
T('torta =100 nasconde a 90', ids([al, t], { al: { A: 60, B: 30 } }) === 'al');
const d = { id: 'd', t: 'date', q: 'Data' };
QX.setConds(t, [{ qid: 'd', op: 'gte', val: '2026-01-01' }]);
T('data ≥: dopo mostra', ids([d, t], { d: '2026-06-01' }) === 'd,t');
T('data ≥: prima nasconde', ids([d, t], { d: '2025-06-01' }) === 'd');
T('data ≥ sopravvive a cleanConds', QX.cleanConds([d, t]) === 0);

/* --- regressione Contatto (AD) --- */
const ct = { id: 'ct', t: 'contact', q: 'Contatti' };
QX.setConds(t, [{ qid: 'ct', op: 'gte', val: '2' }]);
T('contatto conteggio ≥2', ids([ct, t], { ct: [{ n: 'A' }, { e: 'a@b.it' }] }) === 'ct,t');
T('contatto conteggio ≥2: 1 nasconde', ids([ct, t], { ct: [{ n: 'A' }] }) === 'ct');
QX.setConds(t, [{ qid: 'ct', op: 'eq', val: 'Mario' }]);
T('contatto eq testo invariato', ids([ct, t], { ct: [{ n: 'Mario' }] }) === 'ct,t');
QX.setConds(t, [{ qid: 'ct', op: 'txt', val: 'rossi' }]);
T('contatto txt invariato', ids([ct, t], { ct: [{ n: 'Mario Rossi' }] }) === 'ct,t');
T('contatto answered invariato', QX.answered(ct, [{ n: 'A' }]) === true && QX.answered(ct, [{}]) === false);
T('contatto payload invariato', JSON.stringify(QX.payload([ct], { ct: [{ n: 'A' }, {}] })) === JSON.stringify({ ct: [{ n: 'A' }] }));

/* --- regressione condizioni esistenti --- */
const c1 = { id: 'c1', t: 'choice', q: 'Alcol', opts: ['Mai', 'Ogni settimana'] };
QX.setConds(t, [{ qid: 'c1', op: 'neq', val: 'Mai' }]);
T('choice neq invariato', ids([c1, t], { c1: 'Ogni settimana' }) === 'c1,t' && ids([c1, t], { c1: 'Mai' }) === 'c1');
QX.setConds(t, [{ qid: 'y', op: 'filled', val: '' }]);
T('filled invariato', ids([y, t], { y: 'No' }) === 'y,t' && ids([y, t], {}) === 'y');
const ch = { id: 'ch', t: 'choice', q: 'Voto', opts: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] };
QX.setConds(t, [{ qid: 'ch', op: 'gte', val: '6' }]);
T('choice numerica importata ≥6', ids([ch, t], { ch: '7' }) === 'ch,t' && ids([ch, t], { ch: '5' }) === 'ch');

/* --- assegnatari (funzioni pure estratte da extra.js) --- */
const src = readFileSync('./web/extra.js', 'utf8');
const block = src.match(/\/\* --- assegnatari \(AE\)[\s\S]*?\/\* --- fine assegnatari --- \*\//)[0];
const asg = eval(block.replace(/const asg/g, 'globalThis.asg') + '; ({ asgClients, asgLabel, asgFilter, asgGroups })');
const asgData = [
  { id: 1, form_id: 10, client_id: 'c1' }, { id: 2, form_id: 10, client_id: 'c2' }, { id: 3, form_id: 10, client_id: 'c1' },
  { id: 4, form_id: 11, client_id: 'c1' }
];
const forms = [{ id: 10, title: 'Anamnesi' }, { id: 11, title: 'Check' }, { id: 12, title: 'Libero' }];
const nm = id => ({ c1: 'Mario Rossi', c2: 'Anna Bianchi' })[id] || 'Cliente';
T('assegnatari unici per questionario', asg.asgClients(asgData, 10).length === 2);
T('etichetta multi-assegnatario', asg.asgLabel(asgData, 10, nm) === 'Assegnato a: Mario Rossi, Anna Bianchi');
T('etichetta non assegnato', asg.asgLabel(asgData, 12, nm) === 'Non assegnato');
T('filtro per assegnatario', asg.asgFilter(forms, asgData, 'c2').map(f => f.id).join(',') === '10');
T('filtro non assegnati', asg.asgFilter(forms, asgData, 'none').map(f => f.id).join(',') === '12');
T('filtro tutti', asg.asgFilter(forms, asgData, 'all').length === 3);
const gr = asg.asgGroups(forms, asgData, nm);
T('raggruppamento per assegnatario', gr.length === 3 && gr.find(g => g.id === '').name === 'Non assegnato' && gr.find(g => g.id === 'c1').items.length === 2);

/* --- anteprima = compilazione: stesso motore su copia pulita --- */
const F = [r, y, { id: 't2', t: 'text', q: 'Racconta' }];
QX.setConds(F[2], [{ qid: 'r', op: 'gte', val: '6' }, { qid: 'y', op: 'eq', val: 'Sì' }]);
const copy = JSON.parse(JSON.stringify(F));
T('anteprima: cleanConds su copia non rimuove nulla', QX.cleanConds(copy) === 0);
T('anteprima: apre con entrambe le condizioni', QX.active(copy, { r: '7', y: 'Sì' }).length === 3);
T('anteprima: chiude cambiando risposta', QX.active(copy, { r: '3', y: 'Sì' }).length === 2);

console.log(`${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
