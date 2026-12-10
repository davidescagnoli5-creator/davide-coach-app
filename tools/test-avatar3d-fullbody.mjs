// Test logica foto a figura intera (avatar 3D): prompt per outfit e gestione errori.
// Nessun dato personale, nessuna GPU: gli Space sono sostituiti da uno inesistente.
process.env.AVATAR_NORM_SPACES = 'utente-inesistente/space-inesistente';
const { normPrompt, fullbody } = await import('../web/api/avatar3d.mjs');

let fail = 0;
const ok = (name, cond) => { console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name); if (!cond) fail++; };

const pv = normPrompt('vestiti', 80.2);
ok('prompt vestiti: canotta blu e pantaloncini', /royal blue sleeveless/.test(pv) && /black athletic shorts/.test(pv));
ok('prompt: figura intera testa-piedi', /head to bare feet fully visible/.test(pv));
ok('prompt: peso coerente', /about 80 kg/.test(pv));
const pi = normPrompt('intimo', null);
ok('prompt intimo: briefs, nessun peso inventato', /athletic briefs/.test(pi) && !/\bkg\b/.test(pi));
ok('prompt default = vestiti', /royal blue/.test(normPrompt(undefined, null)));

// Fallimento totale degli Space: errore utente pulito in italiano, dettaglio tecnico separato,
// e nessuna immagine restituita (il client non crea mai il 3D dalla foto originale).
try {
  await fullbody(new Blob(['x'], { type: 'image/jpeg' }), 'vestiti', 80);
  ok('fullbody fallisce con Space inesistente', false);
} catch (e) {
  ok('fullbody fallisce con Space inesistente', true);
  ok('messaggio utente in italiano, senza TypeError grezzo', /Non sono riuscito|generatori gratuiti/.test(e.message) && !/TypeError|Failed to fetch/.test(e.message));
  ok('dettaglio tecnico separato per i log', typeof e.detail === 'string' && e.detail.length > 0);
}

console.log(fail ? `\n${fail} test falliti` : '\nTutti i test superati');
process.exit(fail ? 1 : 0);
