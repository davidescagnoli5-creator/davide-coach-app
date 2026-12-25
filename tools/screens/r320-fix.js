/* Guard statico r320fx: ricerca clienti senza perdere focus, marcatore
   correzione archiviata nascosto nel thread, invia-ora programmati/flussi.
   node tools/screens/r320-fix.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const web = p => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8');
const ca = web('coachapp.js'), tr = web('train.js'), fd = web('findall.js'), ps = web('plansched.js'), fl = web('flows.js');
const ix = web('index.html'), nw = web('news.js'), sw = web('sw.js'), ver = web('app-version.json');
const gt = fs.readFileSync(path.join(__dirname, '../guard-tests.txt'), 'utf8');
const B = '20261225r325fx', BUILD = '20261225r332fb', NEWS = '20261225r330rn'; // BUILD: numero dell'ultima pubblicazione

// ricerca: solo elenco aggiornato, input mai distrutto, niente drawClients per tasto
assert.ok(ca.includes('const renderList = () => {') && ca.includes('<div id="caClBody">${renderList()}</div>'), 'elenco in contenitore separato');
assert.ok(ca.includes("qn.oninput = () => { srch = qn.value; const b = $('caClBody'); if (b) b.innerHTML = renderList();"), 'input aggiorna solo elenco');
assert.ok(!ca.includes('drawClients().then(() => { const z ='), 'niente ridisegno pagina/refocus a ogni tasto');
assert.ok(ca.includes('qn._srchT = setTimeout(saveRoute, 250)'), 'route salvata in debounce');
assert.ok(ca.includes('.caSrch{display:block;width:100%') && ca.includes('@media(max-width:700px){.caSrch{max-width:none}}'), 'campo dentro schermo telefono');
assert.ok(ca.includes('<div data-pt-keep><input class="caSrch" id="caQ"'), 'campo fuori barra scorrevole, pagetop non lo sposta');
// marcatore: nascosto nel thread, resta nel database
assert.ok(fd.includes("querySelectorAll('#trTh .tr-msg')") && fd.includes('correzione archiviata'), 'marcatore non mostrato nel thread');
assert.ok(tr.includes("body:'[correzione archiviata]'"), 'archiviazione correzione invariata');
// invii programmati: invia ora + stato ritardo
assert.ok(ps.includes('async function sendNow(id)') && ps.includes("data-sched-now=") && ps.includes('Invia ora'), 'piani: invia ora in elenco');
assert.ok(ps.includes(".in('status', ['scheduled', 'failed'])"), 'invia ora solo da stati attivi, niente duplicati');
assert.ok(ps.includes('il server controlla ogni minuto'), 'stato in partenza spiegato');
assert.ok(fl.includes('data-now=') && fl.includes('Fai partire ora') && fl.includes("sb.functions.invoke('flows', { body: { action: 'run' } })"), 'flussi: fai partire ora');
// build/news/cache
assert.ok(nw.includes("id:'r325fx'") && nw.includes('proBoth:1'), 'news r320fx proBoth');
assert.ok(sw.includes(BUILD) && ver.includes(BUILD), 'build');
[['coachapp', '20261225r326at'], ['plansched', B], ['findall', B], ['flows', B], ['news', NEWS]].forEach(([f, v]) => assert.ok(ix.includes(`/${f}.js?v=${v}`), 'cache ' + f));
assert.ok(gt.split(/\s+/).includes('r320-fix'), 'guard registrato');
console.log('r320-fix: ok');
