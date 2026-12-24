// r295: import in bozza non pubblica, popup owner entrambi ruoli, vista cliente senza demo.
const fs = require('fs'), vm = require('vm'), path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + x : '')); if (!c) fail++; };
const root = path.join(__dirname, '..', '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const cycles = read('web/cycles.js'), viewas = read('web/viewas.js'), app = read('web/app.js'), push = read('supabase/functions/push/index.ts');
ok(/const hid =[\s\S]*?PSTATE\.hidden/.test(cycles) && cycles.includes("...(st ? { archived: true } : {})"), 'import mesociclo bozza: righe archived=true');
ok(cycles.includes("delete cycle.sentAt") && cycles.includes("st, by:"), 'import bozza: cycle.st esplicito, niente sentAt');
ok(cycles.includes('bozza non salvabile senza stato cycle'), 'insert bozza fail-closed senza cycle');
ok(push.includes("r.cycle.st === 'draft'") && push.includes('!r.cycle.sentAt'), 'push: bozza non notificata anche se archived mancante');
ok(app.includes('window.VIEWAS&&window.VIEWAS.frame'), 'vista cliente: demo mai');
const fb = read('web/feedback.js');
ok(fb.includes('stato Bacheca = stato Gestione') && fb.includes("stV = stF === 'verify'"), 'Gestione In programma: stato allineato a Bacheca, filtri residui azzerati');
ok(viewas.includes('VIEWAS_PREFETCH') && viewas.includes('pointerenter'), 'vista cliente: sessione pre-riscaldata sul pulsante');

function loadNews({ role, email, owner, frame, seen }) {
  const store = new Map(Object.entries(seen || {}));
  let popup = null, updates = [];
  const el = () => ({ id: '', className: '', style: {}, innerHTML: '', querySelector: () => ({ set onclick(f) { this._f = f; } }), remove() { popup = null; } });
  const sandbox = {
    console, setTimeout, addEventListener: () => {},
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) },
    document: { getElementById: () => popup, createElement: el, body: { appendChild: o => { popup = o; } } },
  };
  sandbox.window = sandbox;
  sandbox.DC = { me: { id: 'u1', email }, prof: { role, is_owner: owner, prefs: { newsSeen: [] } },
    sb: { from: () => ({ update: v => ({ eq: async () => { updates.push(v); return {}; } }) }) } };
  if (frame) sandbox.VIEWAS = { frame: true };
  vm.createContext(sandbox); vm.runInContext(read('web/news.js'), sandbox);
  return { sandbox, store, get popup() { return popup; }, updates };
}
(async () => {
  let t = loadNews({ role: 'pro', email: 'dsmultiverse26@gmail.com', owner: true });
  t.sandbox.DCNEWS.show();
  ok(t.popup && t.popup.innerHTML.includes('Professionista') && t.popup.innerHTML.includes('>Cliente<'), 'owner pro: sezioni Professionista e Cliente etichettate');
  ok(t.popup.innerHTML.includes('Importare sedute') && t.popup.innerHTML.includes('bozze del coach restano invisibili'), 'owner pro: punti pro e client insieme');
  t = loadNews({ role: 'client', email: 'back2bro25@gmail.com', owner: true });
  t.sandbox.DCNEWS.show();
  ok(t.popup && t.popup.innerHTML.includes('Professionista') && t.popup.innerHTML.includes('>Cliente<'), 'owner cliente: entrambi ruoli etichettati');
  t = loadNews({ role: 'pro', email: 'pro@example.com', owner: false });
  t.sandbox.DCNEWS.show();
  ok(t.popup && t.popup.innerHTML.includes('Importare sedute') && !t.popup.innerHTML.includes('bozze del coach restano invisibili'), 'pro non-owner: solo punti professionista');
  t = loadNews({ role: 'client', email: 'c@example.com', owner: false });
  t.sandbox.DCNEWS.show();
  ok(t.popup && t.popup.innerHTML.includes('bozze del coach restano invisibili') && !t.popup.innerHTML.includes('Importare sedute'), 'cliente non-owner: solo punti cliente');
  t = loadNews({ role: 'client', email: 'c@example.com', owner: false, frame: true });
  t.sandbox.DCNEWS.show();
  ok(!t.popup, 'vista cliente: nessun popup novità');
  console.log(fail ? fail + ' errori' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
