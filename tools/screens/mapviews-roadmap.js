/* Guard statico integrazione mappa r303 (niente browser: verifica sorgente). */
const assert = require('assert'), fs = require('fs'), path = require('path');
const web = p => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8');
const mv = web('mapviews.js'), ix = web('index.html'), nw = web('news.js');
assert.ok(mv.indexOf("ROADMAP.resolveView") > -1 && mv.includes('mapView2'), 'default 3D chiave nuova');
assert.ok(!mv.includes("localStorage.getItem('mapView')"), 'vecchia scelta non letta');
assert.ok(mv.includes('ROADMAP.VIEW_ORDER'), 'tab da VIEW_ORDER 3d/tl/bd');
assert.ok(mv.includes('ROADMAP.fromMap(D.M)') && mv.includes('ROADMAP.loadPlans(sb, cid, { coach: isProU() })'), 'stratificazione da mappa+piani reali');
assert.ok(mv.includes('coach: isProU()'), 'whitelist cliente / dettaglio coach');
assert.ok(mv.includes('rmButtons(i)') && mv.includes('data-rm-state'), 'tasto piano nel pannello fase 3D');
assert.ok(mv.includes("addEventListener('dc-plan'"), 'tasto si aggiorna a piano assegnato');
assert.ok(ix.indexOf('/roadmap.js?v=20261224r303rm') > -1 && ix.indexOf('/roadmap.js') < ix.indexOf('/mapviews.js'), 'roadmap prima di mapviews');
assert.ok(nw.includes("id:'r303rm'") && nw.includes("audience:'both'") && nw.includes("{a:'pro'") && nw.includes("{a:'client'"), 'popup r303rm separato per ruolo');
console.log('mapviews-roadmap guard OK');
