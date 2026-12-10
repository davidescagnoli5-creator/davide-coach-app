// Test della logica pura dei messaggi vocali nei flussi (step 29).
// Estrae le funzioni reali da supabase/functions/flows/index.ts e web/flows.js e le verifica.
// Uso: node tools/test-flows-voice.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fn = readFileSync(join(root, 'supabase/functions/flows/index.ts'), 'utf8');
const js = readFileSync(join(root, 'web/flows.js'), 'utf8');

function extract(src, name) {
  const i = src.indexOf('function ' + name);
  if (i < 0) throw new Error('funzione non trovata: ' + name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
  throw new Error('parentesi non chiuse: ' + name);
}
function extractConst(src, name) {
  const i = src.indexOf('const ' + name + ' =');
  if (i < 0) throw new Error('const non trovata: ' + name);
  return src.slice(i, src.indexOf(';', i) + 1).replace('const ' + name, 'globalThis.' + name);
}

// funzioni del motore (TypeScript: via le annotazioni di tipo)
const ts = [extract(fn, 'voiceExtOf'), extract(fn, 'voiceDest'), extract(fn, 'msgVoicePlan')].join('\n')
  .replace(/: string/g, '').replace(/: number/g, '').replace(/: Node/g, '').replace(/: 'voice' \| 'text' \| 'none'/g, '');
eval(ts.replace('function voiceExtOf', 'globalThis.voiceExtOf = function').replace('function voiceDest', 'globalThis.voiceDest = function').replace('function msgVoicePlan', 'globalThis.msgVoicePlan = function'));
eval(extractConst(js, 'msgMode'));
eval(extractConst(js, 'voiceExt'));

let fail = 0;
const eq = (got, want, label) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) { fail++; console.error(`FAIL ${label}: atteso ${JSON.stringify(want)}, ottenuto ${JSON.stringify(got)}`); } else console.log(`ok   ${label}`); };

// estensione dal percorso sorgente o dal mime
eq(voiceExtOf('flows/p1/abc.webm'), 'webm', 'ext da percorso webm');
eq(voiceExtOf('flows/p1/abc.m4a'), 'm4a', 'ext da percorso m4a');
eq(voiceExtOf('audio/mp4'), 'm4a', 'ext da mime mp4');
eq(voiceExtOf('audio/mpeg'), 'mp3', 'ext da mime mpeg');
eq(voiceExtOf('audio/ogg;codecs=opus'), 'ogg', 'ext da mime ogg con codec');
eq(voiceExtOf(''), 'webm', 'ext di riserva');
eq(voiceExt('audio/x-m4a'), 'm4a', 'builder: ext m4a');
eq(voiceExt('audio/wav'), 'wav', 'builder: ext wav');

// percorso di destinazione nella conversazione
eq(voiceDest('c1', 'p1', 'flows/p1/abc.webm', 1700000000000, 'xy42'), 'c1/p1/flow-1700000000000-xy42.webm', 'destinazione conversazione');
eq(voiceDest('c1', 'p1', 'flows/p1/abc.mp3', 1, 'r'), 'c1/p1/flow-1-r.mp3', 'destinazione conserva estensione');

// piano d'invio del nodo msg
eq(msgVoicePlan({ mode: 'voice', audio: 'flows/p1/a.webm' }, 'trascrizione'), 'voice', 'voice con audio e testo');
eq(msgVoicePlan({ mode: 'voice', audio: 'flows/p1/a.webm' }, ''), 'voice', 'voice con audio senza testo');
eq(msgVoicePlan({ mode: 'voice', audio: '' }, 'testo di riserva'), 'text', 'voice senza audio: fallback testo');
eq(msgVoicePlan({ mode: 'voice' }, ''), 'none', 'voice senza audio né testo: niente');
eq(msgVoicePlan({ text: 'ciao' }, 'ciao'), 'text', 'nodo legacy senza mode: testo');
eq(msgVoicePlan({}, ''), 'none', 'nodo legacy vuoto: niente');
eq(msgVoicePlan({ mode: 'text', audio: 'flows/p1/a.webm' }, 'ciao'), 'text', 'mode text ignora audio residuo');

// retrocompatibilità builder
eq(msgMode({}), 'text', 'builder: mode assente = text');
eq(msgMode({ mode: 'voice' }), 'voice', 'builder: mode voice');
eq(msgMode({ mode: 'altro' }), 'text', 'builder: mode ignoto = text');
eq(msgMode(null), 'text', 'builder: nodo nullo = text');

if (fail) { console.error(`\n${fail} test falliti`); process.exit(1); }
console.log('\nTutti i test flows-voice superati');
