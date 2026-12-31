// Video clienti Davide: scoping solo profilo professionale owner + suoi clienti collegati.
import assert from 'node:assert';
import { davideVideoEligible, requestedVideos, appendRequestedVideos, VIDEO_CLIENTI } from '../web/api/_videoclienti.mjs';

assert.equal(VIDEO_CLIENTI.length, 5);
assert.equal(requestedVideos('mandami il video respirazione')[0].titolo, 'Respirazione');
assert.equal(requestedVideos('come prendo le circonferenze?')[0].titolo, 'Circonferenze - come prenderle');
assert.equal(requestedVideos('mandami i video per i clienti').length, 5);
assert.equal(requestedVideos('quante proteine devo mangiare?').length, 0);
assert.ok(appendRequestedVideos('Ecco.', 'video respirazione').includes(VIDEO_CLIENTI[0].url));

const mock = rows => async () => ({ ok: true, json: async () => rows.shift() });
global.fetch = mock([[{ role: 'pro', pro_id: null, is_owner: true }]]);
assert.equal(await davideVideoEligible('t', { id: '1', email: 'dsmultiverse26@gmail.com' }), true, 'Davide pro owner');
global.fetch = mock([[{ role: 'pro', pro_id: null, is_owner: false }]]);
assert.equal(await davideVideoEligible('t', { id: '2', email: 'altro@coach.it' }), false, 'altro professionista escluso');
global.fetch = mock([[{ role: 'client', pro_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', is_owner: false }], [], [], [{ role: 'pro', is_owner: true }]]);
assert.equal(await davideVideoEligible('t', { id: '3', email: 'cliente@x.it' }), true, 'cliente collegato a Davide');
global.fetch = mock([[{ role: 'client', pro_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', is_owner: false }], [], [], [{ role: 'pro', is_owner: false }]]);
assert.equal(await davideVideoEligible('t', { id: '4', email: 'cliente2@x.it' }), false, 'cliente di altro coach escluso');
global.fetch = mock([[{ role: 'client', pro_id: null, is_owner: false }], [], []]);
assert.equal(await davideVideoEligible('t', { id: '5', email: 'autonomo@x.it' }), false, 'utente autonomo escluso');
console.log('test-video-clienti-davide: OK');
