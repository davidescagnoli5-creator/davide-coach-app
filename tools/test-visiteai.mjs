import assert from 'node:assert';
import { parseExtraction, FIELDS } from '../web/api/visite.mjs';
const ok = parseExtraction(JSON.stringify({ fields: { obiettivi: { value: 'Energia, -6 kg', evidence: 'voglio più energia', timestamp: '00:42', confidence: 0.9 }, inventato: { value: 'x' } }, contradictions: ['sonno 6h vs 8h'], red_flags: ['fastidio spalla'], sources: ['studio inventato senza DOI', 'PMID: 12345678'] }));
assert.equal(ok.fields.obiettivi.status, 'da_confermare');
assert.equal(ok.fields.inventato, undefined);
assert.ok(ok.missing.includes('sintomi') && ok.missing.length === FIELDS.length - 1);
assert.deepEqual(ok.sources, ['PMID: 12345678']);
assert.equal(parseExtraction('non json'), null);
console.log('visiteai test OK');
// r228: nuovo giro guard (viewas verde da solo, fallimento sotto carico)
// terzo giro: 6 test rossi sotto carico tutti verdi singolarmente
