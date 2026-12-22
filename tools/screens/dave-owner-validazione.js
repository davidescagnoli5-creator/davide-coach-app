// Dave owner: nessun gate quota/BYOK/gateway; bozze validate e idempotenti prima del successo.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const byok = read('web/api/_byok.mjs'), gen = read('web/api/generate.mjs'), coach = read('web/api/coach.mjs'), assist = read('web/api/_assist.mjs'), cg = read('web/coachgen.js'), ps = read('web/pstate.js'), ds = read('web/api/_dsmeal.mjs'), tr = read('web/api/transcribe.mjs');
const need = [
 [byok, "if (await isOwner(token).catch(() => false)) return { ok: true, via: 'owner' };"],
 [byok, 'if (quality && APP_MODEL() && !owner)'],
 [gen, 'nessun gateway a quota usato'], [coach, 'nessun gateway a quota usato'], [tr, 'nessun gateway a quota usato'],
 [assist, 'if (b.__model && !token)'],
 [cg, 'function validatePlan'], [cg, 'bozza incompleta, non dichiarata creata'], [cg, 'programma riletto incompleto'], [cg, 'piano salvato ma non riletto'], [cg, 'integrazione salvata ma non riletta'],
 [ps, 'd.plan.idem === o.idemKey'], [gen, 'wantBreakfast'], [ds, 'function fillBreakfast']
];
for (const [s, x] of need) if (!s.includes(x)) throw new Error('manca: ' + x);
if (/existingDraft[\s\S]{0,900}return \{ done:/.test(cg) && !cg.includes('scored.find(x => x.ok)')) throw new Error('bozza esistente dichiarata senza validazione');
console.log('dave-owner-validazione ok');
