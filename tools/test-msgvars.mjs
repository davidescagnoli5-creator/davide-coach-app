// Segnaposto nei messaggi: stessa sostituzione in web/msgvars.js (app) e nella Edge Function flows.
// node --experimental-strip-types tools/test-msgvars.mjs
import fs from 'fs'; import vm from 'vm'; import os from 'os'; import path from 'path';
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
// app: carica msgvars.js con un DOM minimo
const stub = { createElement: () => ({ style: {}, set textContent(v) {} }), head: { appendChild() {} }, body: null, addEventListener() {}, querySelectorAll: () => [] };
const ctx = { window: {}, document: stub, MutationObserver: class { observe() {} }, requestAnimationFrame: f => f(), console };
ctx.window.window = ctx.window; vm.createContext(ctx); vm.runInContext(fs.readFileSync('web/msgvars.js', 'utf8'), ctx);
const M = ctx.window.MVARS;
// Edge: estrae fillVars dal file TypeScript
const ts = fs.readFileSync('supabase/functions/flows/index.ts', 'utf8');
const a = ts.indexOf('const MESI'), b = ts.indexOf('async function varsCtx');
const tmp = path.join(os.tmpdir(), 'fillvars-' + process.pid + '.ts'); fs.writeFileSync(tmp, ts.slice(a, b));
const { fillVars } = await import(tmp);

const c = { name: 'Maria Vittoria  Castellanos', info: { cp_eta: '34', cp_peso: 61.25, cp_altezza: '168.4' }, sub_end: '2027-01-31' }, coach = { name: 'Davide Scagnoli' };
const T = 'Ciao {nome} {cognome}! {nome_completo}, {eta} anni, {peso}, {altezza}. Scade il {scadenza}. {coach} ({coach_nome}) {giorno} {oggi} {sconosciuto} { Nome } {Età}';
const out = M.fill(T, c, coach);
console.log('  ' + out);
ok(out.startsWith('Ciao Maria Vittoria Castellanos!'), 'nome e cognome');
ok(out.includes('Maria Vittoria Castellanos, 34 anni, 61,3 kg, 168 cm'), 'nome completo, età, peso, altezza');
ok(out.includes('Scade il 31 gennaio 2027'), 'scadenza abbonamento');
ok(out.includes('Davide Scagnoli (Davide)'), 'coach e nome del coach');
ok(out.includes('{sconosciuto}'), 'segnaposto sconosciuto lasciato com\'è');
ok(/ Maria 34$/.test(out), 'maiuscole, spazi e accenti tollerati');
ok(/(domenica|lunedì|martedì|mercoledì|giovedì|venerdì|sabato) \d{1,2} [a-z]+/.test(out), 'giorno e data di oggi');
const tsOut = fillVars(T, c, coach);
ok(tsOut === out, 'Edge Function flows: stesso risultato dell\'app');
const empty = M.fill('Ciao {nome}, scade il {scadenza}.', { name: 'Luca' }, {});
ok(empty === 'Ciao Luca, scade il.', 'dati mancanti: niente segnaposto lasciati in giro (' + empty + ')');
ok(fillVars('Grazie {nome}!', { name: '' }, {}) === 'Grazie!', 'nome assente: niente spazio prima del punto esclamativo');
ok(M.fill('Ciao coach', c, coach) === 'Ciao coach', 'testo senza segnaposto invariato');
ok(M.has('Ciao {nome}') && !M.has('Ciao {xyz}') && !M.has('Ciao'), 'has() riconosce solo i segnaposto veri');
fs.unlinkSync(tmp);
console.log(fail ? `\n${fail} ERRORI` : '\nTutto OK'); process.exit(fail ? 1 : 0);
