/* Tutto ciò che il cliente segna o scrive resta sempre (Davide 27/12, segnalazione di Alessandro Tavella).
   Prima serie, integratori, scelte dei pasti e moduli a metà stavano solo nel telefono (localStorage) o solo nella pagina aperta.
   Ora ogni modifica va subito nel telefono e, entro un secondo, anche sul server (tabella client_live, la legge solo il cliente).
   Al rientro, o su un altro dispositivo, ciò che manca si riprende da lì; se due dispositivi hanno scritto cose diverse si uniscono.
   Una bozza si chiude solo quando qualcuno lo dice (SAVE.done): registrata, inviata o svuotata dal cliente. Una chiave che manca
   nel telefono (memoria svuotata, uscita dall'account) non viene mai letta come cancellazione.
   Solo per il profilo cliente; in «Vedi come il cliente» non scrive nulla. Senza la tabella funziona tutto come prima, dal telefono. */
(() => {
  const nop = { done() {}, flush: async () => {}, unsynced: () => false, get: () => null, put() {}, find: () => [], keys: [], hold() {}, formDone() {}, drop() {}, pull: async () => {}, restore() {}, mergeDraft: null, state: () => ({}) };
  if (window.VIEWAS && VIEWAS.frame) { window.SAVE = nop; return; }
  const LS = window.localStorage, SP = Storage.prototype, set0 = SP.setItem, get0 = SP.getItem, rem0 = SP.removeItem;
  const TAB = 'client_live', AUTH = 'sb-cprxonxsgbtfdvszyais-auth-token';
  const uid = () => { const d = window.DC || {}; return d.me && d.prof && d.prof.role === 'client' ? d.me.id : ''; };
  const WATCH = /^(trDraft:|trOld:|trCorrAck:|suppTk:|plSel:|waterQ:|live:|wuDone:|diaryMeals:)/, LOOSE = /^(wuDone:|diaryMeals:)/;
  const own = (k, u) => WATCH.test(k) && (LOOSE.test(k) || k.split(':')[1] === u);
  const J = s => { try { return JSON.parse(s); } catch (e) { return undefined; } };
  const enc = s => { if (s == null) return null; const o = J(s); return o !== undefined && JSON.stringify(o) === s ? o : { __s: s }; };
  const dec = v => v && typeof v === 'object' && typeof v.__s === 'string' ? v.__s : JSON.stringify(v);

  /* ---------- memoria del telefono ---------- */
  const mem = new Map(); // valori che il telefono non è riuscito a scrivere (memoria piena): valgono finché l'app è aperta, il server li tiene
  const raw = k => mem.has(k) ? mem.get(k) : get0.call(LS, k);
  function room() { try { Object.keys(LS).filter(k => /^(dc-snap:|dc-rest-|dc-cache-|dc-train:)/.test(k)).forEach(k => rem0.call(LS, k)); } catch (e) {} } // sono copie di dati già sul server
  function write(k, v) { try { set0.call(LS, k, v); } catch (e) { room(); try { set0.call(LS, k, v); } catch (x) { if (/^trOld:/.test(k)) throw x; mem.set(k, v); return; } } mem.delete(k); }
  SP.setItem = function (k, v) {
    k = String(k); if (this !== LS || !WATCH.test(k)) return set0.call(this, k, v);
    v = String(v); const old = raw(k); write(k, v); if (old !== v) touch(k);
  };
  SP.getItem = function (k) { return this === LS && mem.size && mem.has(String(k)) ? mem.get(String(k)) : get0.call(this, k); };
  SP.removeItem = function (k) { if (this === LS) mem.delete(String(k)); return rem0.call(this, k); };

  /* ---------- registro: per ogni chiave t = ultima modifica qui, s = versione confermata dal server, p = versioni inviate, g = chiusa ---------- */
  let M = {}, Mu = '';
  const meta = () => { const u = uid(); if (u !== Mu) { Mu = u; M = u ? J(get0.call(LS, 'liveT:' + u) || '{}') || {} : {}; since = ''; } return M; };
  const saveM = () => { if (Mu) try { set0.call(LS, 'liveT:' + Mu, JSON.stringify(M)); } catch (e) { room(); try { set0.call(LS, 'liveT:' + Mu, JSON.stringify(M)); } catch (x) {} } };
  const next = m => Math.max(Date.now(), (m.t || 0) + 1, (m.s || 0) + 1);
  const dirty = () => { const m = meta(); return Object.keys(m).filter(k => m[k].t !== m[k].s); };
  function touch(k) { const u = uid(); if (!u || !own(k, u)) return; const m = meta(), e = m[k] || (m[k] = {}); e.t = next(e); delete e.g; delete e.x; saveM(); sched(); }
  function done(k) { // da chiamare prima di togliere la chiave: l'ultima copia resta sul server come sicurezza
    const u = uid(); if (!u || !own(k, u)) return; const m = meta(), v = raw(k), e = m[k]; if (v == null && !e) return;
    if (!/^trDraft:/.test(k) && !(e && (e.s || (e.p || []).length))) { delete m[k]; saveM(); return; } // mai arrivata al server: non c'è nulla da chiudere
    const n = m[k] = Object.assign({}, e); n.t = next(n); n.g = 1; if (v != null && v.length < 60000 && !/^live:/.test(k)) n.x = v; saveM(); sched();
  }

  /* ---------- invio ---------- */
  let off = false, tm = 0, first = 0, sending = null, fails = 0, since = '', lastPull = 0;
  function sched(ms) { if (off) return; const n = Date.now(); if (!first) first = n; clearTimeout(tm); tm = setTimeout(() => { first = 0; push(); }, ms != null ? ms : Math.max(0, Math.min(700, first + 4000 - n))); }
  const missing = e => !!e && (/^(42P01|PGRST205)$/.test(e.code || '') || (/client_live/.test(e.message || '') && /does not exist|schema cache/.test(e.message || '')));
  function rowOf(k, u) { const e = M[k], v = e.g ? (e.x == null ? null : enc(e.x)) : enc(raw(k)); if (!e.g && v == null) return null;
    return { user_id: u, k, v, t: e.t, b: e.s || 0, gone: !!e.g }; }
  const sentT = (k, t) => { const e = M[k]; if (!e) return; e.p = (e.p || []).filter(x => x !== t).concat(t).slice(-8); };
  function push() { if (!sending) sending = run().catch(() => { fails++; }).then(() => { sending = null; if (!off && dirty().length) sched(fails ? Math.min(60000, 4000 * 2 ** Math.min(fails, 4)) : 300); }); return sending; }
  async function run() {
    const u = uid(), sb = (window.DC || {}).sb; if (!u || !sb || off) return; meta();
    for (let g = 0; g < 6; g++) {
      const rows = []; let sz = 0;
      for (const k of dirty()) { const r = rowOf(k, u); if (!r) { delete M[k]; continue; } const n = JSON.stringify(r.v || '').length; if (n > 380000) { M[k].s = M[k].t; continue; } if (rows.length && (sz + n > 400000 || rows.length >= 25)) break; sz += n; rows.push(r); sentT(k, r.t); }
      if (!rows.length) { saveM(); fails = 0; return; } saveM();
      const r = await sb.from(TAB).upsert(rows, { onConflict: 'user_id,k' }).select('k,t,gone');
      if (uid() !== u) return;
      if (r.error) { if (missing(r.error)) { off = true; return; } throw r.error; }
      const back = {}; (Array.isArray(r.data) ? r.data : []).forEach(x => { back[x.k] = x; }); const bad = [];
      rows.forEach(x => { const e = M[x.k]; if (!e) return; const s = back[x.k]; if (!s || +s.t === x.t) { e.s = x.t; if (e.t === x.t) delete e.x; } else bad.push(x.k); });
      saveM();
      if (bad.length) { const q = await sb.from(TAB).select('k,v,t,gone').eq('user_id', u).in('k', bad); if (q.error) throw q.error; if (uid() !== u) return; const ch = []; (q.data || []).filter(x => bad.includes(x.k)).forEach(x => clash(x, ch)); tell(ch); }
    }
  }
  /* uscita dalla pagina: la richiesta parte lo stesso anche se l'app si chiude (al massimo 64 KB, il resto al rientro) */
  function leave() {
    const u = uid(), sb = (window.DC || {}).sb; if (!u || !sb || off) return; meta(); const D = dirty(); if (!D.length) return;
    const tok = (J(get0.call(LS, AUTH) || 'null') || {}).access_token; if (!tok) return;
    const rows = []; let sz = 0; D.sort((a, b) => M[b].t - M[a].t).forEach(k => { const r = rowOf(k, u); if (!r) return; const n = new Blob([JSON.stringify(r)]).size + 2; if (sz + n > 55000) return; sz += n; rows.push(r); sentT(k, r.t); }); if (!rows.length) return; saveM();
    try { fetch(sb.supabaseUrl + '/rest/v1/' + TAB + '?on_conflict=user_id,k', { method: 'POST', keepalive: true, headers: { apikey: sb.supabaseKey, Authorization: 'Bearer ' + tok, 'content-type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) }).catch(() => {}); } catch (e) {}
  }

  /* ---------- unione di due versioni: a = l'altra, b = questa ---------- */
  const uniq = L => [...new Set(L)];
  const txt = (a, b) => { a = a || ''; b = b || ''; return !a || b.includes(a) ? b : !b || a.includes(b) ? a : a + '\n' + b; };
  function mergeDraft(a, b) {
    if (!a || !Array.isArray(a.items)) return b; if (!b || !Array.isArray(b.items)) return a;
    const min = f => { const L = [a[f], b[f]].filter(Boolean); return L.length ? Math.min(...L) : null; }, o = Object.assign({}, a, b);
    o.items = Array.from({ length: Math.max(a.items.length, b.items.length) }, (_, i) => { const x = a.items[i], y = b.items[i]; if (!x) return y; if (!y) return x;
      const dn = z => (z.sets || []).some(s => s.done); if (x.ex !== y.ex) return dn(y) || !dn(x) ? y : x;
      const sets = Array.from({ length: Math.max((x.sets || []).length, (y.sets || []).length) }, (_, j) => { const p = (x.sets || [])[j], q = (y.sets || [])[j]; if (!p) return q; if (!q) return p; if (q.done) return q; if (p.done) return p;
        const z = Object.assign({}, p, q); ['load', 'reps'].forEach(f => { if (z[f] === '' || z[f] == null) z[f] = p[f] ?? ''; }); return z; });
      const f = (y.files || []).concat((x.files || []).filter(z => !(y.files || []).some(w => (w.path || w.id) === (z.path || z.id)))); return Object.assign({}, x, y, { sets, note: txt(x.note, y.note) }, f.length ? { files: f } : {}); });
    o.note = txt(a.note, b.note); o.feeling = b.feeling || a.feeling || 0; if (a.feelings || b.feelings) o.feelings = uniq([].concat(a.feelings || [], b.feelings || []));
    ['t0', 'firstStartedAt'].forEach(f => { const v = min(f); if (v) o[f] = v; }); ['startedAt', 'pausedAt', 'lastResumedAt'].forEach(f => { if (!b.startedAt && a.startedAt) o[f] = a[f]; }); o.elapsedBase = Math.max(a.elapsedBase || 0, b.elapsedBase || 0); o.guided = !!(a.guided || b.guided);
    if (a.t || b.t) o.t = Math.max(a.t || 0, b.t || 0); return o;
  }
  function merge(k, sa, sb) { // stringhe
    if (sa === sb) return sb; const a = J(sa), b = J(sb); if (a === undefined || a === null) return sb; if (b === undefined || b === null) return sa;
    if (/^tr(Draft|Old):/.test(k)) return JSON.stringify(mergeDraft(a, b));
    if (/^suppTk:/.test(k)) return a.d === b.d ? JSON.stringify({ d: b.d, L: uniq((a.L || []).concat(b.L || [])) }) : String(a.d) > String(b.d) ? sa : sb;
    if (/^waterQ:/.test(k) && Array.isArray(a) && Array.isArray(b)) return JSON.stringify(a.filter(x => !b.some(y => y.slot === x.slot && y.day === x.day)).concat(b));
    if (/^plSel:/.test(k)) return JSON.stringify(Object.assign({}, a, b));
    if (/^wuDone:/.test(k) && Array.isArray(a) && Array.isArray(b)) return JSON.stringify(uniq(a.concat(b)));
    if (/^diaryMeals:/.test(k) && Array.isArray(a) && Array.isArray(b)) return JSON.stringify(a.concat(b.filter(y => !a.some(x => x.n === y.n))));
    if (/^live:/.test(k) && a.f && b.f) return JSON.stringify(Object.assign({}, a, b, { f: Object.assign({}, a.f, b.f) }));
    return sb;
  }
  function clash(r, ch) { // il server ha una versione che questo dispositivo non conosceva
    const k = r.k, e = M[k], t = +r.t; if (!e) return; const v = raw(k);
    if (t === e.t || (e.p || []).includes(t)) { if (t > (e.s || 0) || t === e.t) e.s = t; saveM(); return; } // è una nostra, la risposta si era persa
    if (r.gone) { e.s = t; if (e.g) { e.t = t; delete e.x; } else e.t = next(e); saveM(); return; }
    if (e.g || v == null) { M[k] = { t, s: t }; try { write(k, dec(r.v)); } catch (x) {} saveM(); ch.push(k); return; } // chiusa qui ma continuata altrove: non si perde
    const sv = dec(r.v), nv = merge(k, sv, v); if (nv !== v) { try { write(k, nv); ch.push(k); } catch (x) {} } e.s = t; e.t = nv === sv ? t : next(e); saveM();
  }

  /* ---------- ripresa dal server ---------- */
  const old = k => { const m = /^wuDone:.*:(\d{4}-\d\d-\d\d)$/.exec(k) || /^diaryMeals:(\d{4}-\d\d-\d\d)$/.exec(k); return !!m && new Date(m[1]) < Date.now() - (/^wu/.test(k) ? 3 : 45) * 864e5; };
  let pulling = null;
  function pull(force) { if (off || (!force && Date.now() - lastPull < 5000)) return Promise.resolve(); if (!pulling) { lastPull = Date.now(); pulling = pull1().catch(() => {}).then(() => { pulling = null; }); } return pulling; }
  async function pull1() {
    const u = uid(), sb = (window.DC || {}).sb; if (!u || !sb) return; meta(); let q = sb.from(TAB).select('k,v,t,gone,updated_at').eq('user_id', u);
    q = since ? q.gt('updated_at', since) : q.or('gone.eq.false,updated_at.gt.' + new Date(Date.now() - 14 * 864e5).toISOString());
    const r = await q.order('updated_at', { ascending: false }).limit(500); if (uid() !== u) return;
    if (r.error) { if (missing(r.error)) off = true; return; }
    const L = Array.isArray(r.data) ? r.data.filter(x => x && x.k && own(x.k, u) && !old(x.k)) : [], ch = [];
    if (r.data && r.data[0] && r.data[0].updated_at) since = new Date(new Date(r.data[0].updated_at).getTime() - 10000).toISOString();
    L.forEach(x => { const k = x.k, t = +x.t, v = raw(k); let e = M[k];
      if (!e || (v == null && !e.g)) {
        if (v == null) { if (x.gone) return; try { write(k, dec(x.v)); } catch (y) { return; } M[k] = { t, s: t }; ch.push(k); return; }
        if (!x.gone && dec(x.v) === v) { M[k] = { t, s: t }; return; } e = M[k] = { t: Date.now() }; return clash(x, ch);
      }
      if (e.t === e.s) { if (t === e.s) return; if (x.gone) { if (v != null) { rem0.call(LS, k); mem.delete(k); ch.push(k); } M[k] = { t, s: t, g: 1 }; return; } if (dec(x.v) !== v) { try { write(k, dec(x.v)); } catch (y) { return; } ch.push(k); } M[k] = { t, s: t }; return; }
      if (t !== e.s) clash(x, ch);
    });
    // bozze già nel telefono da prima di questa versione: partono adesso
    Object.keys(LS).forEach(k => { if (!M[k] && !LOOSE.test(k) && own(k, u)) M[k] = { t: Date.now() }; });
    Object.keys(M).forEach(k => { const e = M[k]; if (e.t === e.s && (e.g || old(k)) && e.t < Date.now() - 30 * 864e5) delete M[k]; });
    saveM(); tell(ch); if (dirty().length) push();
  }
  function tell(ch) { if (!ch.length) return; try { dispatchEvent(new CustomEvent('dc-live', { detail: { keys: ch } })); } catch (e) {} const has = re => ch.some(k => re.test(k));
    setTimeout(() => { try {
      if (has(/^suppTk:/) && window.__suppView) __suppView(); if (has(/^plSel:/) && window.__planView) __planView();
      if (has(/^tr(Draft|Old):/) && window.HOMEDRAW && /^#?(oggi)?$/.test(location.hash)) HOMEDRAW(); if (has(/^diaryMeals:/) && window.DIARY && DIARY.refresh) DIARY.refresh();
      if (has(/^live:/)) { seen = new WeakSet(); scan(); }
    } catch (e) {} }, 30); }
  const wake = () => { if (!uid()) return; pull().then(() => { if (dirty().length) sched(200); }); };
  addEventListener('dc-auth', () => setTimeout(() => { if (uid() !== Mu) { off = false; lastPull = 0; } wake(); }, 0));
  addEventListener('online', () => { fails = 0; wake(); sched(300); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else { fails = 0; wake(); } });
  addEventListener('pagehide', leave);
  try { if (navigator.storage && navigator.storage.persist && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) navigator.storage.persist().catch(() => {}); } catch (e) {} // iPhone: chiede di non svuotare i dati dell'app installata

  /* ---------- moduli aperti a metà: ogni campo toccato si conserva e si ritrova riaprendo ---------- */
  const h = s => { let n = 5381; s = String(s); for (let i = 0; i < s.length; i++) n = (n * 33 ^ s.charCodeAt(i)) >>> 0; return n.toString(36); };
  // s = contenitore, k = nome, t = tabella dove finisce, any = basta una scrittura lì per dirlo salvato, mute = nessun avviso
  const RULES = [
    { s: '[data-live]', k: c => c.dataset.live, t: c => c.dataset.livet, any: c => c.dataset.liveany != null, mute: c => c.dataset.livemute != null },
    { s: '#pgForm', k: () => 'pg' + (window.PROGRESSI && PROGRESSI.editing && PROGRESSI.editing() ? ':' + PROGRESSI.editing() : ''), t: () => 'progress_entries', any: () => true },
    { s: '#amBox', k: () => 'am', t: () => 'food_diary' },
    { s: '.mtkF', k: c => { const i = c.querySelector('[data-mtki]'); return i && 'mtk:' + i.dataset.mtki + (i.defaultValue ? ':' + h(i.defaultValue) : ''); }, t: () => 'food_diary' },
    { s: '.fbO', k: () => 'fb', t: () => 'feedback' }
  ];
  const SKIP = '#xFF,.atvF,.tr-ex,#trSN,[data-nolive]', FIELD = 'input,textarea,select';
  const ok = x => x.matches && x.matches(FIELD) && !/^(file|password|hidden|button|submit|search|email)$/.test(x.type) && !x.disabled && !x.readOnly && !(x.closest && x.closest(SKIP));
  const ctxOf = x => { const b = x.closest('[data-p],[data-id],[role=dialog],.xo,.plO,.view,section') || document.body, q = b.querySelector('h1,h2,h3'); return [(location.hash || '#oggi').split(/[?&/]/)[0], b.dataset.p || b.dataset.id || '', q ? q.textContent.trim().slice(0, 60) : ''].join('|'); };
  function ruleOf(x) {
    for (const R of RULES) { const c = x.closest(R.s); if (c) { const n = R.k(c); return n ? { c, n: 'f:' + n, t: R.t(c), any: !!(R.any && R.any(c)), mute: !!(R.mute && R.mute(c)) } : null; } }
    if (x.tagName !== 'TEXTAREA' || x.closest('[data-qid]')) return null; // ogni altro testo lungo
    return { c: null, n: 'g:' + h(ctxOf(x) + '|' + (x.id || x.name || x.placeholder || '')), any: false, mute: false, gen: 1 };
  }
  const sig = (x, c) => { const d = Object.keys(x.dataset).filter(a => !/^(noic|elc|hist)/.test(a)).sort().map(a => a + '=' + x.dataset[a]).join(','); const b = x.type === 'radio' ? 'r:' + (x.name || '').replace(/\d{4,}/g, '') : x.id || x.name || d || x.placeholder || x.tagName; if (!c || x.id) return b;
    const L = [...c.querySelectorAll(FIELD)].filter(y => y.type === x.type && (y.type === 'radio' ? false : (y.name || '') === (x.name || '') && JSON.stringify(y.dataset) === JSON.stringify(x.dataset))); const i = L.indexOf(x); return i > 0 ? b + '#' + i : b; };
  const key = n => 'live:' + uid() + ':' + n;
  const radios = (x, c) => [...(c || document).querySelectorAll('input[type=radio]')].filter(y => y.name === x.name);
  const val = (x, c) => x.type === 'checkbox' ? !!x.checked : x.type === 'radio' ? (radios(x, c).find(y => y.checked) || {}).value ?? '' : x.value;
  const deflt = x => x.type === 'checkbox' ? !!x.defaultChecked : x.type === 'radio' ? null : x.tagName === 'SELECT' ? ([...x.options].find(o => o.defaultSelected) || x.options[0] || {}).value : x.defaultValue;
  const held = new Set(); // messaggi in viaggio: non si rimettono nella casella finché non si sa com'è andata
  let seen = new WeakSet(), quiet = false; const act = new Map(); // moduli toccati in questa apertura
  function onField(e) {
    const x = e.target; if (quiet || !uid() || !x || !ok(x)) return; const r = ruleOf(x); if (!r) return; seen.add(x);
    const k = key(r.n), o = J(raw(k) || 'null') || { f: {} }, s = sig(x, r.c), v = val(x, r.c); o.f = o.f || {};
    if (v === '' || v === deflt(x)) delete o.f[s]; else o.f[s] = v;
    if (!Object.keys(o.f).length) return clear(k, r.c); o.at = Date.now(); act.set(k, { t: r.t, any: r.any, c: r.c, x, s }); SP.setItem.call(LS, k, JSON.stringify(o));
  }
  document.addEventListener('input', onField, true); document.addEventListener('change', onField, true);
  function clear(k, c) { act.delete(k); held.delete(k); if (raw(k) != null) { done(k); SP.removeItem.call(LS, k); } if (c) c.querySelectorAll('.svN').forEach(n => n.remove()); }
  const when = t => { const d = new Date(t), n = new Date(), hm = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? 'oggi alle ' + hm : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) + ' alle ' + hm; };
  function setVal(x, v, c) { quiet = true; try {
    if (x.type === 'radio') { const y = radios(x, c).find(z => z.value === String(v)); if (y && !y.checked) { y.checked = true; y.dispatchEvent(new Event('change', { bubbles: true })); } }
    else if (x.type === 'checkbox') { if (x.checked !== !!v) { x.checked = !!v; x.dispatchEvent(new Event('change', { bubbles: true })); } }
    else if (x.value !== String(v)) { x.value = v; x.dispatchEvent(new Event(x.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); } } catch (e) {} quiet = false; }
  function fillC(R, c, force) {
    const n = R.k(c); if (!n) return; const k = key('f:' + n), o = J(raw(k) || 'null'); if (!o || !o.f || held.has(k)) return; let did = 0;
    [...c.querySelectorAll(FIELD)].forEach(x => { if (!ok(x) || (seen.has(x) && !force)) return; seen.add(x); const s = sig(x, c); if (!(s in o.f)) return; if (val(x, c) !== o.f[s]) setVal(x, o.f[s], c); did++; act.set(k, { t: R.t(c), any: !!(R.any && R.any(c)), c, x, s }); });
    if (did && !(R.mute && R.mute(c)) && !c.querySelector('.svN')) { const d = document.createElement('div'); d.className = 'svN'; d.dataset.ptKeep = ''; d.innerHTML = `<span>Ripreso da dove eri rimasto (${when(o.at || Date.now())})</span><button type="button">Svuota</button>`;
      d.querySelector('button').onclick = ev => { ev.preventDefault(); ev.stopPropagation(); [...c.querySelectorAll(FIELD)].forEach(x => { if (ok(x) && sig(x, c) in o.f) { if (x.type === 'radio') { x.checked = x.defaultChecked; } else setVal(x, deflt(x) ?? '', c); } }); clear(k, c); }; c.prepend(d); }
  }
  function scan() {
    const u = uid(); if (!u) return; const pre = 'live:' + u + ':', K = Object.keys(LS).concat([...mem.keys()]); if (!K.some(k => k.startsWith(pre + 'f:') || k.startsWith(pre + 'g:'))) return;
    RULES.forEach(R => document.querySelectorAll(R.s).forEach(c => fillC(R, c)));
    if (!K.some(k => k.startsWith(pre + 'g:'))) return; const G = {};
    document.querySelectorAll('textarea').forEach(x => { if (seen.has(x) || !ok(x) || !x.getClientRects().length) return; const r = ruleOf(x); if (!r || !r.gen) return; (G[r.n] = G[r.n] || []).push(x); });
    Object.keys(G).forEach(n => { if (G[n].length !== 1) return; const x = G[n][0], k = key(n), o = J(raw(k) || 'null'); seen.add(x); if (!o || !o.f || x.value) return; const s = sig(x, null); if (o.f[s]) { setVal(x, o.f[s], null); act.set(k, { any: false, c: null, x, s }); } });
  }
  let sq = 0; const soon = () => { if (!sq) sq = setTimeout(() => { sq = 0; try { scan(); } catch (e) {} }, 60); };
  const watch = () => new MutationObserver(L => { if (uid() && L.some(m => m.addedNodes.length)) soon(); }).observe(document.body, { childList: true, subtree: true });
  if (document.body) watch(); else addEventListener('DOMContentLoaded', watch);
  // inviato: la scrittura riuscita contiene il testo scritto (o la tabella è solo di quel modulo)
  addEventListener('dc-rest-written', e => {
    const d = e.detail || {}; if (d.table === TAB || d.method === 'DELETE' || !act.size) return; const body = String(d.body || '');
    [...act].forEach(([k, a]) => { const o = J(raw(k) || 'null'); if (!o || !o.f) return act.delete(k); if (a.t && a.t !== d.table) return; if (a.any && a.t) { if (!/^\s*\[/.test(body)) clear(k, a.c); return; } // le liste sono sincronizzazioni automatiche
      const T = Object.values(o.f).filter(v => typeof v === 'string' && v.trim()).sort((p, q) => q.length - p.length)[0]; if (T && body.includes(JSON.stringify(T.trim()).slice(1, -1))) clear(k, a.c); });
  });
  // campo svuotato dall'app dopo l'invio (chat, assistente): la bozza non deve tornare
  const emptied = () => setTimeout(() => act.forEach((a, k) => { if (held.has(k)) return; const o = J(raw(k) || 'null'); if (o && o.f && Object.keys(o.f).length === 1 && a.x.isConnected && a.x.value === '' && a.x.type !== 'checkbox' && a.x.type !== 'radio') clear(k, a.c); }), 1200);
  document.addEventListener('click', e => { if (act.size && e.target.closest && e.target.closest('button')) emptied(); }, true); document.addEventListener('keydown', e => { if (act.size && e.key === 'Enter') emptied(); }, true);

  const st = document.createElement('style'); st.textContent = '.svN{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;width:100%;box-sizing:border-box;margin:0 0 10px;padding:8px 12px;border-radius:12px;border:1px solid var(--line,#d6e2f0);background:var(--ice,#eef5ff);color:var(--ink,#0b1b33);font-size:13px;line-height:1.35;grid-column:1/-1}.svN span{flex:1 1 180px}.svN button{border:1px solid var(--line,#d6e2f0);background:var(--card,#fff);color:inherit;border-radius:99px;padding:6px 14px;font:inherit;font-size:13px;font-weight:700;min-height:36px;cursor:pointer}';
  (document.head || document.documentElement).appendChild(st);

  window.SAVE = {
    done, mergeDraft, note: when,
    flush: () => Promise.race([push().then(() => dirty().length && !off ? push() : 0), new Promise(r => setTimeout(r, 4000))]),
    unsynced: k => !off && !!uid() && own(k, uid()) && dirty().includes(k), // uscita senza rete: ciò che il server non ha ancora resta nel telefono, legato al suo account
    get: n => uid() ? J(raw(key(n)) || 'null') : null, put: (n, v) => { if (uid()) SP.setItem.call(LS, key(n), JSON.stringify(v)); }, drop: n => { if (uid()) clear(key(n)); },
    find: p => { const u = uid(); if (!u) return []; const pre = key(p); return Object.keys(LS).concat([...mem.keys()]).filter((k, i, L) => k.startsWith(pre) && L.indexOf(k) === i).map(k => ({ n: k.slice(('live:' + u + ':').length), v: J(raw(k) || 'null') })).filter(x => x.v); },
    hold: (n, on) => { if (uid()) held[on ? 'add' : 'delete'](key('f:' + n)); },
    formDone: n => { if (uid()) clear(key('f:' + n)); }, restore: c => { const R = RULES.find(r => c && c.matches(r.s)); if (R && uid()) { c.querySelectorAll('.svN').forEach(n => n.remove()); fillC(R, c, true); } },
    pull: () => pull(true), state: () => ({ off, dirty: dirty(), M })
  };
  if (uid()) wake();
})();
