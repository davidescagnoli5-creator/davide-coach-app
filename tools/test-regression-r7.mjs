// Test regressione r7 + gate anti-regressione permanente.
// Boot completo in jsdom con sessioni mockate (professionista e cliente):
// - zero errori di caricamento script, zero 404 di moduli referenziati da index.html
// - sweep di leggibilità: ogni sezione di navigazione rende contenuto non vuoto
// - funzioni ripristinate: sfondo, badge (incl. totali gruppo), Bacheca, immagini alimenti reali,
//   atterraggio Dashboard (pro/cliente, #oggi legacy, #messaggi esplicito), questionari QX,
//   ricerca findall, colori per elemento, La tua AI, assistente, segnali, Dispositivi, Statistiche,
//   Vedi come cliente, Dati salute; guardia fail-soft senza forms2.js.
// Esegui: node tools/test-regression-r7.mjs   (gate: tools/deploy-gate.mjs lo richiama prima di ogni deploy)
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = await import('jsdom')); }
catch { ({ JSDOM, VirtualConsole } = require_('/tmp/repro/node_modules/jsdom')); }
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert';

const WEB = new URL('../web/', import.meta.url);
const R = p => readFileSync(new URL(p, WEB), 'utf8');
let html = R('index.html');
const scriptSrcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1].split('?')[0].replace(/^\//, ''));
html = html.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, '');

// Gate statico: ogni modulo referenziato da index.html deve esistere nel set di deploy.
const missingFiles = scriptSrcs.filter(s => !existsSync(new URL(s, WEB)));
assert(missingFiles.length === 0, 'moduli referenziati da index.html mancanti dal deploy: ' + missingFiles.join(', '));
console.log('  ok - gate statico: tutti i', scriptSrcs.length, 'script di index.html esistono nel set di deploy');

const THEME = { mode: 'dark', blu: '#7b4dff', blk: '#120d1f', ice: '#efe9ff', bg: '#ffffff', txGreet: '', txHero: '', txHead: '', txBody: '', txMut: '', txAcc: '', txOnacc: '', txErr: '', txOk: '', txWarn: '', img: { path: 'pro1/bg.webp', x: 0, y: 0, z: 1, t: 0.6 } };
const PRO = { id: 'pro1', role: 'pro', name: 'Davide Scagnoli', pro_id: null, prefs: { theme: THEME, navMode: 'gruppi', push: true, pushCats: { piani: true, checkin: true, messaggi: true, promemoria: true, community: true } } };
const CLIENT = { id: 'client1', role: 'client', name: 'Cliente Uno', pro_id: 'pro1', prefs: {} };
const POSTS = [
  { id: 2, pro_id: 'pro1', title: 'Briefing di dicembre', body: 'Novita del mese', files: [], groups: null, pinned: true, created_at: '2026-12-09T10:00:00Z' },
  { id: 1, pro_id: 'pro1', title: 'Comunicazione importante', body: 'Testo', files: [], groups: null, pinned: false, created_at: '2026-12-01T10:00:00Z' },
];
const HD = { client_id: 'client1', day: '2026-12-09', data: { sleepMin: 482, remMin: 133, deepMin: 69, lightMin: 279, awakeMin: 51, inBedMin: 533, sleepEff: 90, bedStart: '02:08', bedEnd: '11:02', readiness: 93, hrv: 78, restingHr: 40, minHr: 40, respRate: 14.2, tempDev: -0.2, spo2: 97, steps: 7049, totalKcal: 2891, activeKcal: 512, latencyMin: 24, fromOura: 1, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 25, 'a'], [25, 60, 'l'], [85, 30, 'd'], [115, 40, 'r'], [155, 289, 'l']] } }, updated_at: '2026-12-10T10:00:00Z' };
const TABLES = {
  profiles: [PRO, CLIENT], posts: POSTS,
  client_groups: [{ id: 1, name: 'Gruppo A', parent_id: null }], group_members: [],
  messages: [{ id: 1, client_id: 'client1', pro_id: 'pro1', sender: 'client1', body: 'ciao', created_at: '2026-12-10T09:00:00Z', read_at: null }],
  notifications: [{ id: 1, user_id: 'pro1', category: 'messaggi', title: 'Nuovo messaggio', body: '', url: '/#messaggi', read_at: null, created_at: '2026-12-10T09:00:00Z' }],
  form_assign: [{ id: 1, client_id: 'client1', pro_id: 'pro1', title: 'Anamnesi', status: 'done', seen_at: null, done_at: '2026-12-10T08:00:00Z', created_at: '2026-12-09T08:00:00Z' }],
  health_days: [HD], wearable_daily: [], push_subs: [], push_cfg: [],
  custom_foods: [{ id: 'f1', owner: 'pro1', name: 'Mela', img: 'https://cdn.example/mela.jpg', kcal: 52, protein: 0.3, carbs: 14, fat: 0.2 }],
};
function rowsFor(t, f) { let rows = (TABLES[t] || []).slice(); for (const [k, v] of Object.entries(f)) rows = rows.filter(r => String(r[k]) === String(v)); return rows; }
function builder(t) {
  const f = {};
  const base = { _f: f,
    eq: (k, v) => { f[k] = v; return b; },
    maybeSingle: async () => { const rows = rowsFor(t, f); return { data: rows[0] || null, error: null }; },
    single: async () => { const rows = rowsFor(t, f); return { data: rows[0] || null, error: rows[0] ? null : { message: 'not found' } }; },
    then: (res, rej) => Promise.resolve({ data: rowsFor(t, f), error: null, count: rowsFor(t, f).length }).then(res, rej) };
  const b = new Proxy(base, { get: (o, k) => k in o ? o[k] : (() => b) });
  return b;
}
function mockSb(meId) {
  return { from: builder, rpc: async (name) => name === 'ai_my_connection' ? { data: { byok_ok: true, free: true, role: 'pro', addon: { price_month: 9.9, price_year: 99 } }, error: null } : { data: null, error: null },
    auth: { getSession: async () => ({ data: { session: meId ? { user: { id: meId, email: 'dsmultiverse26@gmail.com' }, access_token: 'tok', expires_at: Math.floor(Date.now() / 1000) + 3600 } : null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      refreshSession: async () => ({ data: { session: { access_token: 'tok2' } } }), signOut: async () => ({}) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel: () => {},
    storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: 'https://x/y' } }), download: async () => ({ data: new Blob(['x'], { type: 'image/webp' }), error: null }), upload: async () => ({ error: null }), remove: async () => ({}) }) } };
}
const tick = (ms = 400) => new Promise(r => setTimeout(r, ms));

async function boot({ url, meId, skip = [] }) {
  const errors = [];
  const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push('jsdomError: ' + (e.detail && e.detail.message || e.message)));
  const dom = new JSDOM(html, { url, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.addEventListener('error', e => errors.push('window.onerror: ' + e.message));
  w.console = { ...console, error: (...a) => errors.push('console.error: ' + a.join(' ')), log() {}, warn() {} };
  w.localStorage.setItem('dcTheme', JSON.stringify(THEME));
  w.URL.createObjectURL = () => 'blob:mock-bg';
  w.URL.revokeObjectURL = () => {};
  w.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } };
  w.fetch = async (u) => { const s = String(u); const J = (j, st = 200) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
    if (s.includes('/api/config')) return J({ url: '', key: '' });
    if (s.includes('functions/v1/wearables')) return J({ providers: [{ provider: 'oura', name: 'Oura Ring', configured: true, oauth: true, connection: null, connected: false }] });
    if (s.includes('/api/wear')) return J({ oura: { configured: true, connected: false } });
    return J({}); };
  w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  if (w.HTMLCanvasElement) w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === 'canvas' ? {} : (() => {}), set: () => true });
  const loadErrors = [];
  for (const s of scriptSrcs) {
    if (skip.includes(s)) continue;
    try { w.eval(R(s)); } catch (e) { loadErrors.push(s + ': ' + e.message); }
    // i split di supabase-js installano il client reale: reimposta il mock per i test
    if (s === 'supabase.js') w.supabase = { createClient: () => mockSb(meId) };
  }
  await tick(2500);
  for (let i = 0; i < 30 && !(w.DC && w.DC.me) && meId; i++) await tick(400);
  return { w, d: w.document, errors, loadErrors, close: () => dom.window.close() };
}
async function go(w, hash) { w.location.hash = hash; w.dispatchEvent(new w.Event('hashchange')); await tick(800); }
const viewText = (d, id) => { const el = d.getElementById('v-' + id); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };

let passed = 0;
function ok(cond, name, extra = '') { assert(cond, name + (extra ? ' — ' + extra : '')); passed++; console.log('  ok -', name); }

// ---------- Scenario A: professionista, boot completo ----------
console.log('Scenario A: boot professionista completo');
{
  const { w, d, errors, loadErrors, close } = await boot({ url: 'https://app-salute-davide.vercel.app/?ruolo=pro', meId: 'pro1' });
  ok(loadErrors.length === 0, 'zero errori di caricamento script', loadErrors.join(' | '));
  ok(w.DC && w.DC.me && w.DC.me.id === 'pro1', 'sessione professionista attiva (DC.me)');
  const on = d.querySelector('.view.on');
  ok(on && on.id === 'v-dashboard', 'pro: apertura senza hash atterra sulla Dashboard gestionale (non Messaggi)', on && on.id);
  const themeStyle = d.getElementById('dcThemeVars');
  ok(themeStyle && themeStyle.textContent.includes('#7b4dff'), 'tema personalizzato applicato (dcThemeVars)');
  ok(w.BGIMG && typeof w.BGIMG.show === 'function', 'BGIMG presente (bgimg.js)');
  await tick(800);
  const bg = d.getElementById('dcBgL');
  ok(bg && !bg.hidden && d.documentElement.classList.contains('dcBgOn'), 'sfondo personalizzato visibile (#dcBgL)', bg ? 'hidden=' + bg.hidden : 'layer assente');
  const badges = [...d.querySelectorAll('.ch-badge')].filter(b => b.textContent.trim() !== '' && b.textContent.trim() !== '0');
  ok(badges.length > 0, 'badge numerici in barra laterale/tab', badges.map(b => b.textContent).join(','));
  const grpBadges = [...d.querySelectorAll('.cpGH .n')].filter(b => b.textContent.trim() !== '');
  ok(grpBadges.length > 0, 'totali badge sui gruppi della barra laterale', grpBadges.map(b => b.textContent).join(','));
  ok(w.QX && !w.QX.__missing && typeof w.QX.conds === 'function' && Object.keys(w.QX.TYPES).length > 5, 'questionari: QX reale con tipi e logica condizionale (forms2.js)');
  ok(w.FOODS && w.FOODS.pic({ name: 'Mela', img: 'https://cdn.example/mela.jpg' }).includes('<img src="https://cdn.example/mela.jpg"'), 'immagini alimenti reali: pic() rende la foto vera');
  ok(w.FOODS && !w.FOODS.pic({ name: 'Mela', img: 'https://cdn.example/mela.jpg' }).includes('<span class="dyIc">'), 'immagini alimenti reali: nessuna iconcina primaria se img presente (solo fallback onerror)');
  ok(w.FOODS && w.FOODS.pic({ name: 'Mela', img: 'pro1/mela.webp' }).includes('data-rimg'), 'immagini alimenti reali: path storage risolto via data-rimg');
  await go(w, '#bacheca');
  const board = d.getElementById('xBoard');
  ok(board && board.innerHTML.includes('Briefing di dicembre'), 'Bacheca: post visibili');
  ok(board && /Nuovo aggiornamento|Scrivi|textarea/i.test(board.innerHTML), 'Bacheca: composer presente');
  await go(w, '#dispositivi');
  const devs = d.getElementById('devs');
  ok(devs && devs.textContent.includes('Collega con Oura Ring'), 'Dispositivi: pulsante Collega con Oura Ring');
  const cards = devs ? [...devs.children].map(c => c.textContent) : [];
  const prov = cards.filter(t => /Oura Ring|Salute —|Fitbit|Whoop|Withings|Polar|Garmin/.test(t) && !(/Oura Ring/.test(t) && /Salute —/.test(t)));
  ok(prov.length >= 2 && /Oura Ring/.test(prov[0]) && /Salute/.test(prov[1]), 'Dispositivi: Salute seconda scheda provider (dopo Oura)', prov.map(c => c.slice(0, 30)).join(' || '));
  await go(w, '#progressi'); await tick(600);
  const st1 = viewText(d, 'progressi').length;
  await go(w, '#bacheca'); await go(w, '#progressi'); await tick(600);
  const st2 = viewText(d, 'progressi').length;
  ok(st1 > 200 && st2 > 200, 'Statistiche: contenuto al primo ingresso e al rientro', st1 + '/' + st2);
  ok(typeof w.CLIENTPREVIEW === 'function', 'Vedi come cliente: CLIENTPREVIEW presente');
  ok(w.FINDALL && typeof w.FINDALL.scan === 'function' && typeof w.FINDALL.audit === 'function', 'ricerca globale: FINDALL presente (findall.js)');
  let findallOk = true; try { w.FINDALL.audit(); } catch (e) { findallOk = false; }
  ok(findallOk, 'ricerca globale: FINDALL.audit() esegue senza errori');
  ok(w.TH && typeof w.TH.setEl === 'function' && typeof w.TH.els === 'function', 'colori per elemento: TH.setEl/els presenti (theme.js+elcolor.js)');
  w.TH.setEl('r7test', { fg: '#123456' });
  ok(w.TH.els().r7test && w.TH.els().r7test.fg === '#123456' && (w.localStorage.getItem('dcTheme') || '').includes('#123456'), 'colori per elemento: scelta salvata e persistente');
  ok(w.BYOK && typeof w.BYOK.mount === 'function', 'La tua AI: BYOK presente (byok.js)');
  const bk = d.createElement('div'); d.body.appendChild(bk); await w.BYOK.mount(bk); await tick(300);
  ok(/intelligenza artificiale|chiave|La tua AI/i.test(bk.textContent), 'La tua AI: sezione rende il collegamento AI', bk.textContent.slice(0, 80));
  ok(w.ASSIST && typeof w.ASSIST.open === 'function', 'assistente: ASSIST presente (assist.js)');
  w.ASSIST.open(); await tick(500);
  ok(/Assistente|assistente/.test(d.body.textContent), 'assistente: pannello si apre');
  w.ASSIST.close && w.ASSIST.close();
  ok(w.SIGNALS && typeof w.SIGNALS.compute === 'function' && w.SIGNALS.CATS.length > 0, 'segnali: catalogo SIGNALS presente (signals.js)');
  ok(w.NOTIF && typeof w.NOTIF.draw === 'function', 'centro notifiche: NOTIF presente (notif.js)');
  ok(!!d.querySelector('[data-k="notifiche"]'), 'centro notifiche: voce Notifiche in navigazione');
  ok(!!d.querySelector('[data-k="segnali"]'), 'segnali: voce Segnali in navigazione');
  await go(w, '#segnali'); await tick(600);
  ok(/Segnali/.test(d.body.textContent), 'segnali: vista rende i segnali del coach');
  w.CLIENTPREVIEW(); await tick(1200);
  const pv = d.body.textContent;
  ok(/Sonno/.test(pv) && /Attività/.test(pv) && /Corpo/.test(pv), 'Vedi come cliente: Dati salute per categoria');
  ok(errors.filter(e => !/Could not load|not implemented/i.test(e)).length === 0, 'zero errori console rilevanti', errors.slice(0, 5).join(' | '));

  // Sweep di leggibilità: ogni sezione pro
  console.log('  sweep leggibilità sezioni professionista:');
  const proSections = ['dashboard', 'messaggi', 'bacheca', 'community', 'anamnesi', 'mappa', 'allenamento', 'nutrizione', 'integrazione', 'progressi', 'checkin', 'coach', 'dispositivi', 'clienti', 'piani', 'abbonamento', 'idee'];
  for (const s of proSections) {
    await go(w, '#' + s); await tick(500);
    const t = viewText(d, s);
    ok(t.length > 40, `sezione #${s} leggibile (${t.length} caratteri)`, t.slice(0, 80));
  }
  close();
}

// ---------- Scenario B: guardia QX senza forms2.js ----------
console.log('Scenario B: fail-soft senza forms2.js');
{
  const { w, d, loadErrors, close } = await boot({ url: 'https://app-salute-davide.vercel.app/?ruolo=pro#bacheca', meId: 'pro1', skip: ['forms2.js'] });
  ok(!loadErrors.some(e => e.includes('TYPES')), 'extra.js non muore senza QX', loadErrors.join(' | '));
  const board = d.getElementById('xBoard');
  ok(board && board.innerHTML.includes('Briefing di dicembre'), 'Bacheca rende anche senza forms2.js');
  ok(typeof w.openProfile === 'function', 'profilo (openProfile) disponibile senza QX');
  close();
}

// ---------- Scenario C: cliente, Dashboard di default + link legacy + deep link ----------
console.log('Scenario C: cliente su Dashboard');
{
  const { w, d, loadErrors, close } = await boot({ url: 'https://app-salute-davide.vercel.app/?ruolo=cliente', meId: 'client1' });
  ok(loadErrors.length === 0, 'boot cliente: zero errori script', loadErrors.join(' | '));
  const on = d.querySelector('.view.on');
  ok(on && on.id === 'v-oggi', 'cliente: apertura senza hash atterra sulla Dashboard (non Messaggi)', on && on.id);
  const navTxt = (d.getElementById('side') || d.body).textContent + (d.getElementById('tabs') || d.body).textContent;
  ok(navTxt.includes('Dashboard'), 'etichetta Dashboard in navigazione cliente');
  await go(w, '#oggi');
  const on2 = d.querySelector('.view.on');
  ok(on2 && on2.id === 'v-oggi', 'link legacy #oggi porta alla Dashboard', on2 && on2.id);
  await go(w, '#messaggi');
  const on3 = d.querySelector('.view.on');
  ok(on3 && on3.id === 'v-messaggi', 'deep link esplicito #messaggi rispettato', on3 && on3.id);
  console.log('  sweep leggibilità sezioni cliente:');
  const cliSections = ['oggi', 'messaggi', 'bacheca', 'community', 'anamnesi', 'mappa', 'allenamento', 'nutrizione', 'integrazione', 'progressi', 'checkin', 'coach', 'dispositivi'];
  for (const s of cliSections) {
    await go(w, '#' + s); await tick(500);
    const t = viewText(d, s);
    ok(t.length > 40, `sezione cliente #${s} leggibile (${t.length} caratteri)`, t.slice(0, 80));
  }
  close();
}

// ---------- Scenario D: senza sessione con ?ruolo=pro → accesso in Messaggi ----------
console.log('Scenario D: senza sessione, ?ruolo=pro va al modulo di accesso');
{
  const { w, d, close } = await boot({ url: 'https://app-salute-davide.vercel.app/?ruolo=pro', meId: null });
  await tick(800);
  const on = d.querySelector('.view.on');
  ok(on && on.id === 'v-messaggi', 'senza sessione con ?ruolo=pro: modulo di accesso in Messaggi', on && on.id);
  ok(/Accedi|Registrati/.test(d.body.textContent), 'modulo di accesso visibile');
  close();
}

console.log(`\ntest-regression-r7: ${passed} asserzioni OK`);
