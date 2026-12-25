/* Guard statico r319cs (niente browser: verifica sorgente).
   Ricerca clienti professionista fluida: digitazione mai bloccata.
   - findall.js: filtro in debounce 90ms + requestAnimationFrame, niente
     scansione intera pagina a ogni lettera, voci/testi in cache, scan
     completo rinviato mentre si scrive, composizione IME rispettata.
   - navsearch.js: render in debounce+frame, indice sezioni e icone in
     cache, ricerca universale dopo 350ms di pausa.
   - fchat.js: picker Cerca cliente in debounce+frame, nomi normalizzati
     una volta, massimo 40 righe renderizzate.
   - Popup news r319cs proBoth: professionista entrambe le sezioni
     etichettate, cliente solo punti cliente senza intestazione.
   node tools/screens/ricerca-fluida.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const web = p => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8');
const fd = web('findall.js'), ns = web('navsearch.js'), fc = web('fchat.js'), pm = web('planmsg.js');
const ix = web('index.html'), nw = web('news.js'), sw = web('sw.js'), ver = web('app-version.json');
const gt = fs.readFileSync(path.join(__dirname, '../guard-tests.txt'), 'utf8');

// findall: input non chiama più apply sincrono
assert.ok(!fd.includes("inp.addEventListener('input', () => { st.q = inp.value; apply(st); });"), 'findall: niente apply sincrono a ogni lettera');
assert.ok(fd.includes('requestAnimationFrame(() => apply(st))') && fd.includes('}, 90);'), 'findall: debounce 90ms + frame');
assert.ok(fd.includes('compositionend'), 'findall: composizione IME rispettata');
assert.ok(!fd.includes('const groups = st.scope ? groupsIn(st.scope)'), 'findall: niente groupsIn(documento) in apply');
assert.ok(fd.includes('itemsOf(g)') && fd.includes('const IC = new WeakMap()'), 'findall: voci elenco in cache');
assert.ok(fd.includes("classList.contains('fdQ')") && fd.includes('typing ? 800 : 180'), 'findall: scan rinviato mentre si scrive');
// navsearch
assert.ok(ns.includes('function renderNow(q)') && ns.includes('requestAnimationFrame(() => renderNow(q))'), 'navsearch: render debounce+frame');
assert.ok(ns.includes('entriesCached') && ns.includes('iconCache'), 'navsearch: indice e icone in cache');
assert.ok(ns.includes('}), 350);'), 'navsearch: universale dopo pausa 350ms');
// fchat picker
assert.ok(fc.includes('c._low') && fc.includes('requestAnimationFrame(paint)') && fc.includes('slice(0, 40)'), 'fchat: picker debounce, nomi cache, 40 righe');
// popup ruoli + build
assert.ok(nw.includes("id:'r319cs'") && nw.includes('proBoth:1'), 'news r319cs proBoth');
assert.ok(nw.includes("{a:'pro',t:'Ricerca clienti fluida") && nw.includes("{a:'client',t:'Ricerca più fluida"), 'news: punti pro/client separati');
assert.ok(sw.includes('20261225r330rn') && ver.includes('20261225r330rn'), 'build r330rn sw+app-version');
['findall.js?v=20261225r325fx', 'navsearch.js?v=20261224r319cs', 'fchat.js?v=20261225r330rn', 'news.js?v=20261225r330rn'].forEach(s => assert.ok(ix.includes(s), 'index cache ' + s));
assert.ok(gt.split(/\s+/).includes('ricerca-fluida'), 'guard registrato');
assert.ok(pm.includes("k: 'roadmap'") && pm.includes("url: '#mappa'") && pm.includes('Apri la Roadmap (Percorso 3D)'), 'planmsg: tipo roadmap link #mappa 3D');
assert.ok(pm.includes('async function sendUpdate(cid, kinds, body)') && pm.includes("file_type: 'plan/' + L.join(',')"), 'planmsg: sendUpdate messaggio Davide');
assert.ok(pm.includes('https://app-salute-davide.vercel.app/'), 'planmsg: link diretto nel messaggio');
assert.ok(pm.indexOf("update({ read_at:") < pm.indexOf('planMsgSeen: m.id'), 'planmsg: read_at prima di prefs');
assert.ok(pm.includes('NB.msgSync()') && pm.includes('dc-msg-read'), 'planmsg: badge sincronizzato');
// r325: ordine invertito su richiesta esplicita di Davide del 25/12 (prima l'aggiornamento, appena chiuso il messaggio del coach); prova vera in pop-messaggi.js
assert.ok(nw.includes("document.querySelector('.pmC,.mpuO')") && pm.includes('DCNEWS.busy()'), 'news: prima l\'aggiornamento, poi il messaggio');
assert.ok(ix.includes('planmsg.js?v=20261225r327pm'), 'index cache planmsg');
assert.ok(nw.includes('dcNewsBx') && nw.includes('overflow-y:auto') && nw.includes('dcNewsX'), 'news: popup scorrevole, chiusura sempre visibile');
assert.ok(nw.includes('safeImg') && nw.includes('safeHref') && nw.includes('data-news-link'), 'news: immagini e link sezione supportati e sicuri');
assert.ok(nw.includes('@media(min-width:700px)'), 'news: desktop centrato, telefono foglio basso');
assert.ok(fd.includes('dcNdel') && fd.includes('Annulla') && fd.includes('Conferma') && fd.includes('stopImmediatePropagation'), 'note: dialogo in-app Annulla/Conferma, niente confirm nativo');
console.log('ricerca-fluida: ok');
