// Test bug "caselle Cerca sovrapposte nel pannello assistente" (screenshot Davide 2026-12-10 17:14 CET).
// Causa: findall.js inseriva la casella nel GENITORE dell'elemento scope (per il pannello Dave lo scope era
// .asM e la casella finiva in #asPn), ma il dedupe la cercava DENTRO lo scope: mai trovata, quindi ogni
// scan (MutationObserver a ogni ridisegno del pannello) ne aggiungeva una nuova, impilandole sui messaggi.
// Correzione: dedupe per identità (WeakMap byScope/byGroup) + rimozione caselle orfane in findall.js;
// pannello assistente marcato data-nosearch in assist.js (niente caselle iniettate nella chat).
// Esegui: node tools/test-findall-assistente.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const fd = readFileSync(new URL('../web/findall.js', import.meta.url), 'utf8');
const as = readFileSync(new URL('../web/assist.js', import.meta.url), 'utf8');

// 1) dedupe per identità, non solo ricerca nel DOM dentro lo scope
assert(fd.includes('const byScope = new WeakMap(), byGroup = new WeakMap();'), 'WeakMap di dedupe assenti');
assert(fd.includes('if (scope) byScope.set(scope, st); else groups.forEach(g => byGroup.set(g, st));'), 'registrazione casella nelle WeakMap assente');
assert(fd.includes('const ex = byScope.get(dlg); if (ex && ex.box.isConnected) continue;'), 'dedupe finestra per identità assente');
assert(fd.includes('const exg = byGroup.get(g); if (exg && exg.box.isConnected) continue;'), 'dedupe elenco pagina per identità assente');

// 2) caselle orfane rimosse quando scope/elenco sparisce (sezione ridisegnata)
assert(fd.includes('const alive = st.scope ? st.scope.isConnected : st.groups.some(g => g.isConnected);'), 'controllo orfane assente');
assert(fd.includes('if (!st.box.isConnected || !alive) { st.box.remove(); st.note.remove(); BOX.delete(st); }'), 'rimozione orfane assente');

// 3) pannello assistente escluso dall'iniezione (chat: nessuna casella Cerca sopra i messaggi)
assert(as.includes("pn.setAttribute('data-nosearch', '')"), '#asPn senza data-nosearch: findall inietterebbe caselle nella chat');
assert(fd.includes('[data-nosearch]'), 'findall non rispetta più data-nosearch');

// 4) simulazione DOM (se jsdom disponibile): aperture/scan ripetuti e ridisegni non duplicano mai
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* jsdom opzionale */ }
if (JSDOM) {
  const build = attrs => {
    const msgs = Array.from({ length: 8 }, (_, i) => `<div class="asMs ${i % 2 ? 'u' : 'a'}">Messaggio numero ${i + 1} con testo abbastanza lungo</div>`).join('');
    const rows = Array.from({ length: 9 }, (_, i) => `<div class="row"><b>Cliente ${i + 1}</b><span>percorso attivo</span></div>`).join('');
    const dom = new JSDOM(`<!doctype html><html><head></head><body>
      <div class="view on" id="v-clienti"><h1>Clienti</h1><div class="list">${rows}</div></div>
      <aside id="asPn" ${attrs} style="position:fixed;top:0;right:0;bottom:0;display:flex;flex-direction:column">
        <div class="asH"><b>Dave</b><small>Vede: Notifiche › La mia AI</small></div>
        <div class="asT"><button type="button">Compito uno</button><button type="button">+ Nuovo</button></div>
        <div class="asM" style="overflow-y:auto;flex:1;display:flex;flex-direction:column">${msgs}</div>
        <form class="asF"><textarea placeholder="Chiedi o ordina qualcosa…"></textarea></form>
      </aside></body></html>`, { url: 'https://app.example/#notifiche', runScripts: 'outside-only', pretendToBeVisual: true });
    const w = dom.window;
    Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return 200; } });
    Object.defineProperty(w.HTMLElement.prototype, 'offsetHeight', { get() { return 40; } });
    w.HTMLElement.prototype.getClientRects = function () { return [{ width: 200, height: 40, top: 0, left: 0, bottom: 40, right: 200 }]; };
    w.eval(fd);
    return w;
  };
  const paint = w => { w.document.querySelector('.asM').innerHTML = Array.from({ length: 8 }, (_, i) => `<div class="asMs ${i % 2 ? 'u' : 'a'}">Messaggio ridisegnato ${i + 1} con testo abbastanza lungo</div>`).join(''); };

  // pannello con data-nosearch (come assist.js corretto): mai caselle, anche dopo ridisegni
  let w = build('data-nosearch');
  for (let i = 0; i < 5; i++) w.FINDALL.scan();
  paint(w); w.FINDALL.scan(); paint(w); w.FINDALL.scan();
  assert.equal(w.document.querySelectorAll('#asPn .fdBox').length, 0, 'caselle iniettate nel pannello assistente');
  // elenco di pagina legittimo: esattamente una casella, stabile a scan ripetuti
  assert.equal(w.document.querySelectorAll('.view .fdBox').length, 1, 'elenco pagina senza casella o con doppioni');
  w.FINDALL.scan(); w.FINDALL.scan();
  assert.equal(w.document.querySelectorAll('.view .fdBox').length, 1, 'doppioni nell\'elenco pagina dopo scan ripetuti');

  // anche senza data-nosearch il dedupe deve tenere: al massimo una casella per finestra
  w = build('');
  for (let i = 0; i < 6; i++) w.FINDALL.scan();
  paint(w); w.FINDALL.scan(); w.FINDALL.scan();
  assert.equal(w.document.querySelectorAll('#asPn .fdBox').length, 1, 'dedupe finestra non idempotente: caselle impilate');
  const au = w.FINDALL.audit().find(x => x.sig.includes('asM'));
  assert(au && au.search === true, 'audit non vede la casella già inserita');
  console.log('simulazione DOM: ok');
} else {
  console.log('jsdom non disponibile: solo asserzioni statiche eseguite');
}

console.log('test-findall-assistente: ok');
