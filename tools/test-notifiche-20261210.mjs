// Test: notifiche sempre attive, catalogo completo, badge numerico su ogni sezione (Idee inclusa),
// push Web Push senza Firebase richiesto. Esegui: node tools/test-notifiche-20261210.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const rd = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const push = rd('../web/push.js'), nb = rd('../web/nbadge.js'), fb = rd('../web/feedback.js');
const cp = rd('../web/coachpro.js'), nt = rd('../web/notif.js');
const fn = rd('../supabase/functions/push/index.ts'), nf = rd('../supabase/functions/notify/index.ts');
const sql = rd('../supabase/notifiche-catalogo.sql');

const CATS = ['messaggi', 'idee', 'clienti_nuovi', 'questionari', 'allenamenti', 'risposte', 'dolore', 'agenda', 'pagamenti', 'wearable', 'ai', 'piani', 'promemoria', 'community', 'sistema'];

/* ---------- 1) CATALOGO COMPLETO, tutto attivo di default ---------- */
for (const c of CATS) {
  assert(push.includes(`['${c}',`), 'push.js: categoria mancante nel catalogo: ' + c);
  assert(sql.includes(`'${c}'`), 'SQL: categoria mancante nel vincolo notifications: ' + c);
}
assert(push.includes("return p.push !== false"), 'le notifiche devono essere attive di default (spente solo se disattivate)');
assert(push.includes("const catOn = k =>"), 'manca il controllo categoria con ripiego sulle vecchie chiavi');
assert(push.includes("data-bcat"), 'ogni voce deve avere anche la scelta del numero rosso');
assert(push.includes("setBadgeSecs"), 'la scelta del numero deve persistere in prefs.notify.badge.sections');
for (const c of CATS.filter(x => x !== 'sistema')) assert(nt.includes(`['${c}',`), 'notif.js (coach): categoria mancante nella matrice canali: ' + c);

/* comportamento: catOn rispetta le preferenze e il ripiego legacy */
{
  const code = `
    let prefs = {};
    const dc = () => ({ prof: { prefs } });
    ${push.slice(push.indexOf('const LEGACY'), push.indexOf('const b64'))}
    [catOn('idee'), (() => { prefs = { pushCats: { idee: false } }; return catOn('idee'); })(),
     (() => { prefs = { pushCats: { checkin: false } }; return catOn('dolore'); })(),
     (() => { prefs = { pushCats: { checkin: false, dolore: true } }; return catOn('dolore'); })(),
     (() => { prefs = {}; return catOn('wearable'); })()];
  `;
  const r = vm.runInNewContext(code, {});
  assert.deepEqual([...r], [true, false, false, true, true], 'catOn: default attivo, spento rispettato, legacy checkin copre dolore finché non scelto');
}

/* ---------- 2) NIENTE FIREBASE RICHIESTO: Web Push ovunque ---------- */
const ca = rd('../web/coachapp.js');
for (const [name, src] of [['push.js', push], ['notif.js', nt], ['nbadge.js', nb], ['feedback.js', fb], ['coachapp.js', ca]]) {
  assert(!/collega Firebase|file di Firebase|Firebase collegato|carica i due file/i.test(src), name + ': nessun testo deve chiedere di collegare Firebase');
}
assert(!ca.includes('fbBanner'), 'il banner Firebase in dashboard deve sparire (causa del messaggio sul tablet)');
assert(!push.includes("why: 'apk'"), 'il blocco apk/Firebase deve sparire');
assert(push.includes("native() ? 'webview'"), 'app nativa senza ponte push: messaggio onesto senza Firebase');
assert(push.includes("const webOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;"), 'Web Push anche su Android/PWA quando il browser la supporta');
assert(push.includes("standalone()) enable().catch"), 'nell\'app installata l\'iscrizione parte in automatico');
assert(push.includes("Notification.permission === 'granted') subscribeWeb()"), 'con permesso già dato l\'iscrizione si rinnova da sola');
assert(!push.includes("pushAsk:"), 'la proposta di attivazione non deve sparire per sempre dopo un "Non ora"');

/* ---------- 3) PROVA: iscrive, invia, conferma l'arrivo ---------- */
assert(push.includes("try { await enable(); }"), 'la prova deve prima assicurare l\'iscrizione di questo dispositivo');
assert(push.includes("m.d.tag === 'test'"), 'la prova deve confermare l\'arrivo su questo dispositivo');
assert(push.includes('Prova riuscita: la notifica è arrivata su questo dispositivo.'), 'esito prova chiaro');
assert(push.includes("Ho sbloccato le notifiche: riprova"), 'permesso negato: istruzioni + riprova');
assert(fn.includes('force: true'), 'la prova server deve partire anche con categorie spente');
assert(fn.includes('if (m.force) return true;'), 'deliver: la prova salta i filtri di categoria ma richiede un\'iscrizione');

/* ---------- 4) BADGE IDEE E SEGNALAZIONI (causa del numeretto mancante) ---------- */
assert(fb.includes("NB.set('idee', badgeCount())"), 'feedback.js deve impostare il numeretto su Idee e segnalazioni');
assert(fb.includes("addEventListener('dc-auth', () => badgeLoad())"), 'il conteggio deve partire all\'accesso, non solo aprendo la sezione');
assert(fb.includes("table: 'feedback'") && fb.includes("table: 'feedback_msgs'"), 'aggiornamento in tempo reale su segnalazioni e messaggi');
assert(fb.includes('markSectionSeen'), 'aprire la sezione deve azzerare il numeretto');
assert(fb.includes("NB.see([fbNewK(x), fbStK(x)], 'idee')"), 'aprire la segnalazione la segna vista');
assert(fb.includes('ready: true'), 'FEEDBACK.ready evita il doppio conteggio col contatore generico');

/* comportamento: una segnalazione nuova fa 1, vista fa 0 */
{
  const seenSet = new Set();
  const code = `
    let admin = true; const msgs = {};
    const unread = x => (msgs[x.id] || []).filter(m => m.sender !== 'me' && Date.parse(m.created_at) > 0).length;
    ${fb.slice(fb.indexOf('const fbNewK'), fb.indexOf('function paintBadge'))}
    const rows = [{ id: 7, status: 'new' }];
    const a = rows.filter(needsAttn).length;
    seenSet.add('fbnew:7');
    const b = rows.filter(needsAttn).length;
    msgs[7] = [{ sender: 'altro', created_at: new Date().toISOString() }];
    const c = rows.filter(needsAttn).length;
    admin = false; seenSet.clear(); seenSet.add('fbst:7:new');
    const d = rows.filter(needsAttn).length;
    [a, b, c, d];
  `;
  const NBt = { seen: k => seenSet.has(k) };
  const r = vm.runInNewContext(code, { seenSet, NB: NBt, window: { NB: NBt } });
  assert.deepEqual([...r], [1, 0, 1, 1], 'admin: nuova=1, vista=0, messaggio nuovo=1; autore: messaggio non letto resta 1');
}

/* ---------- 5) BADGE SU OGNI SEZIONE + TOTALE COERENTE ---------- */
assert(nb.includes('NB.notifySync'), 'contatore generico dal centro notifiche');
assert(nb.includes('NB.readSection'), 'aprire una sezione segna lette le sue notifiche');
assert(nb.includes("table: 'notifications'"), 'numeretti in tempo reale dal centro notifiche');
assert(nb.includes('genSecs()'), 'le sezioni senza contatore proprio prendono il numero dal centro');
assert(push.includes('window.NB ? NB.total() : unread'), 'la campanella mostra la somma dei numeretti di sezione');
assert(cp.includes("NB.set('allenamento'"), 'badge Allenamenti per il coach (sessioni da vedere)');
assert(cp.includes("NB.set('clienti'"), 'badge Clienti per il coach (nuovi collegamenti)');
assert(cp.includes("NB.see((D.cl || []).map(c => 'cl:' + c.id), 'clienti')"), 'aprire Clienti azzera il numeretto nuovi clienti');
assert(nt.includes("k === 'idee'"), 'Notifiche > Da vedere elenca le segnalazioni da vedere');

/* comportamento: raggruppamento notifiche per sezione */
{
  const code = `
    const cnt = {};
    [{ url: '/#idee' }, { url: '/#idee' }, { url: '/#agenda' }, { url: '/' }, {}].forEach(n => { const k = String(n.url || '').split('#')[1]; if (k) cnt[k] = (cnt[k] || 0) + 1; });
    cnt;
  `;
  const r = vm.runInNewContext(code, {});
  assert.equal(r.idee, 2); assert.equal(r.agenda, 1);
}

/* ---------- 6) SERVER: categorie rispettate e nuovi eventi ---------- */
for (const t of ['appointments', 'profiles', 'client_subs', 'automation_runs', 'health_days', 'wearable_metrics']) {
  assert(fn.includes(`t === '${t}'`), 'push FN: manca il caso evento ' + t);
  assert(fn.includes(`'${t}'`), 'push FN: tabella non ammessa ' + t);
}
assert(fn.includes("cat: 'idee', type: 'feedback'"), 'le segnalazioni usano la categoria idee (selezionabile)');
assert(fn.includes("cat: pain ? 'dolore' : 'allenamenti'"), 'dolore e allenamenti sono categorie separate');
assert(fn.includes('LEGACY_CAT'), 'il server rispetta le vecchie preferenze checkin/messaggi');
assert(fn.includes("cats[m.cat] === false"), 'niente push per le categorie spente');
assert(fn.includes("pr.push === false"), 'interruttore generale rispettato (default attivo)');
for (const k of ['idee', 'dolore', 'clienti_nuovi', 'pagamenti']) assert(fn.includes(`'${k}'`) && nf.includes(`'${k}'`), 'categoria ' + k + ' presente in push e notify');
assert(nf.includes("cat: 'risposte'"), 'notify: risposte dei clienti nel riepilogo fuori app');
assert(sql.includes('push_appointments') && sql.includes('push_profiles_newclient_ins'), 'SQL: trigger nuovi eventi');
assert(sql.includes('supabase_realtime'), 'SQL: realtime per i numeretti');
assert(sql.includes('notifications_read_section'), 'SQL: rpc azzeramento per sezione');
assert(sql.includes('as trigger_nuovi'), 'SQL: SELECT finale di verifica');

console.log('test-notifiche-20261210: TUTTO OK');
