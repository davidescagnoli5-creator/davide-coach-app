// Genera i moduli condivisi della funzione "dayreport" dai file dell'app, così il motore resta uno solo:
//  - engine.mjs: motore del calendario (web/calclient.js, parte MOTORE, la stessa che usa l'app in Oggi e nella scheda cliente)
//  - ics.mjs: lettura dei calendari iCal (web/api/ical.mjs, stessa funzione dell'import in Appuntamenti)
// Uso: node tools/dayreport/build.mjs  (il test controlla che i file generati siano aggiornati)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../../', import.meta.url));
const cc = readFileSync(R + 'web/calclient.js', 'utf8');
const a = cc.indexOf('  const DAY = 864e5;'), b = cc.indexOf('  const ENGINE = {');
if (a < 0 || b < 0) throw new Error('calclient.js: marcatori del motore non trovati');
const engine = `// GENERATO da tools/dayreport/build.mjs da web/calclient.js: non modificare a mano.\n${cc.slice(a, b)}\nexport { plan, week, aiView, blocks, gaps, toMin, fmt };\n`;
const ic = readFileSync(R + 'web/api/ical.mjs', 'utf8');
const i0 = ic.indexOf('function unfold('), i1 = ic.indexOf('/* stessi eventi del feed');
if (i0 < 0 || i1 < 0) throw new Error('ical.mjs: marcatori non trovati');
const ics = `// GENERATO da tools/dayreport/build.mjs da web/api/ical.mjs: non modificare a mano.\nconst TZ = 'Europe/Rome';\nconst BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];\n${ic.slice(i0, i1)}\nexport { parseIcs, okUrl, tzOff };\n`;
const out = { 'supabase/functions/dayreport/engine.mjs': engine, 'supabase/functions/dayreport/ics.mjs': ics };
if (process.argv.includes('--check')) { let bad = 0; for (const [f, s] of Object.entries(out)) { let cur = ''; try { cur = readFileSync(R + f, 'utf8'); } catch (e) {} if (cur !== s) { console.error('DA RIGENERARE: ' + f); bad++; } } process.exit(bad ? 1 : 0); }
for (const [f, s] of Object.entries(out)) writeFileSync(R + f, s);
console.log('ok', Object.keys(out).join(', '));
