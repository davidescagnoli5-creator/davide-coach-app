/* Preset varianti/pasti del professionista + ricerca rapida alimenti.
   Logica pura (ordinamento, chiavi, applicazione preset) separata dalla UI di plans.js:
   - preset varianti per alimento: all'inserimento nel piano le varianti si associano da sole
   - preset pasto: pasto completo (alimenti, varianti, opzioni, macro) riusabile
   - ricerca: preferiti del professionista, poi più usati/recenti, poi pertinenza testuale
   Dati personali del professionista in profiles.prefs.foodPre (meccanismo esistente, nessuna
   nuova tabella) con copia locale su questo dispositivo come ripiego. */
(() => {
  const clone = o => JSON.parse(JSON.stringify(o));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = s => norm(s).split(' ').filter(Boolean);

  // chiave stabile di un alimento del database/piano: id personalizzato, codice a barre, o nome+marca
  function foodKey(x) {
    if (!x) return '';
    if (x.cf) return 'cf' + x.cf;
    if (x.id && x.kind) return 'cf' + x.id;
    const code = x.code || x.barcode;
    if (code) return 'code' + String(code).replace(/\D/g, '');
    return 'n:' + norm(x.name) + '|' + norm(x.brand);
  }

  // distanza di modifica limitata: tolleranza ai refusi leggeri (1 errore per parole da 4+ lettere)
  function lev1(a, b) {
    if (a === b) return 0;
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return 2;
    let i = 0, j = 0, d = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return 2;
      if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
    }
    return d + (la - i) + (lb - j);
  }
  // punteggio testuale di una parola cercata contro le parole del nome: prefisso > inizio parola > contiene > refuso
  function wordScore(qw, ws) {
    let best = 0;
    ws.forEach((w, wi) => {
      // parola intera uguale alla ricerca: punteggio pieno solo se è la parola principale
      // (prima parola o nome di una parola); un token breve in mezzo (es. «POL» in «MI POL GEL»)
      // vale meno del prefisso di una parola alimentare vera (es. «pollo» per «pol»)
      if (w === qw) best = Math.max(best, wi === 0 || ws.length === 1 ? 100 : 52); // token esatto in mezzo al nome (es. POL in MI POL GEL): vale meno di un prefisso alimentare
      else if (w.startsWith(qw)) best = Math.max(best, 90 - Math.min(12, w.length - qw.length) + (wi === 0 ? 5 : 0));
      else if (qw.length >= 3 && w.startsWith(qw.slice(0, -1)) && lev1(qw, w.slice(0, qw.length)) <= 1) best = Math.max(best, 55);
      else if (w.includes(qw)) best = Math.max(best, 60);
      else if (qw.length >= 4 && lev1(qw, w) <= 1) best = Math.max(best, 45);
      else if (qw.length >= 3 && w.length >= 3 && qw.startsWith(w)) best = Math.max(best, 50);
    });
    return best;
  }
  // pertinenza testuale: ogni parola cercata deve trovare riscontro (come la ricerca esistente), punteggio medio
  function textScore(q, name, brand) {
    const Q = words(q); if (!Q.length) return 0;
    const W = words((name || '') + ' ' + (brand || ''));
    let tot = 0;
    for (const qw of Q) { const s = wordScore(qw, W); if (!s) return 0; tot += s; }
    return tot / Q.length;
  }
  // uso recente: conteggio con decadimento (usato ieri vale più di usato un mese fa), tetto per non schiacciare il resto
  function recentScore(rec, now) {
    if (!rec) return 0;
    const age = Math.max(0, (now - (rec.ts || 0)) / 864e5);
    return Math.min(30, (rec.n || 0) * 3) * Math.exp(-age / 30);
  }
  // prodotto confezionato (database prodotti in commercio): marcato da plans.js (_pack) o con codice a barre
  const isPack = x => !!(x && (x._pack || x.code || x.barcode || x.src === 'off' || x.kind === 'off'));
  // ordinamento ricerca: alimenti generici pertinenti prima, confezionati dopo;
  // dentro ogni gruppo: preferiti → pertinenza testuale → più usati/recenti → nome.
  // Così «pol» mette Pollo/Petto di pollo davanti a MI POL GEL e Invio inserisce il generico.
  function rank(list, q, store, now) {
    now = now || Date.now();
    const fav = new Set((store && store.fav) || []), rec = (store && store.recent) || {};
    return (list || []).map(x => {
      const k = foodKey(x), ts = textScore(q, x.name, x.brand);
      return { x, k, ts, fav: fav.has(k) ? 1 : 0, rs: recentScore(rec[k], now), pk: isPack(x) ? 1 : 0 };
    }).filter(r => r.ts > 0)
      .sort((a, b) => (a.pk - b.pk) || (b.fav - a.fav) || (b.ts - a.ts) || (b.rs - a.rs) || String(a.x.name).localeCompare(String(b.x.name), 'it'))
      .map(r => r.x);
  }
  // primo risultato da inserire con Invio: il primo generico pertinente, se esiste
  const firstPick = (list, q, store, now) => { const r = rank(list, q, store, now); return r.find(x => !isPack(x)) || r[0] || null; };

  /* ---------- store personale del professionista ---------- */
  const blank = () => ({ fav: [], recent: {}, food: {}, meals: [] });
  let cache = null;
  function fromPrefs() {
    try { const p = window.DC && DC.prof && DC.prof.prefs && DC.prof.prefs.foodPre; if (p && typeof p === 'object') return Object.assign(blank(), clone(p)); } catch (e) {}
    return null;
  }
  function fromLocal() {
    try { const s = localStorage.getItem('foodPreV1'); if (s) return Object.assign(blank(), JSON.parse(s)); } catch (e) {}
    return null;
  }
  function store() { if (!cache) cache = fromPrefs() || fromLocal() || blank(); return cache; }
  function persist() {
    const s = store();
    try { localStorage.setItem('foodPreV1', JSON.stringify(s)); } catch (e) {}
    try {
      const dc = window.DC;
      if (dc && dc.sb && dc.me && dc.prof) {
        const prefs = Object.assign({}, dc.prof.prefs || {}, { foodPre: s }); dc.prof.prefs = prefs;
        dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id).then(() => {}, () => {});
      }
    } catch (e) {}
  }
  const isFav = x => store().fav.includes(foodKey(x));
  function toggleFav(x) {
    const s = store(), k = foodKey(x), i = s.fav.indexOf(k);
    if (i >= 0) s.fav.splice(i, 1); else s.fav.push(k);
    persist(); return i < 0;
  }
  function noteUse(x) {
    const s = store(), k = foodKey(x); if (!k) return;
    const r = s.recent[k] || { n: 0, ts: 0 }; r.n = (r.n || 0) + 1; r.ts = Date.now(); s.recent[k] = r;
    const ks = Object.keys(s.recent);
    if (ks.length > 300) ks.sort((a, b) => (s.recent[a].ts || 0) - (s.recent[b].ts || 0)).slice(0, ks.length - 300).forEach(k2 => delete s.recent[k2]);
    persist();
  }

  /* ---------- preset varianti per alimento ---------- */
  const getFoodPreset = x => { const p = store().food[foodKey(x)]; return p && Array.isArray(p.alts) && p.alts.length ? p : null; };
  function saveFoodPreset(item) { // fotografa le varianti attuali dell'alimento nel piano
    const s = store(), k = foodKey(item); if (!k) return false;
    if (!(item.alts || []).length) { delete s.food[k]; persist(); return false; }
    s.food[k] = { name: item.name || '', altRef: item.altRef || '', alts: clone(item.alts) };
    persist(); return true;
  }
  function clearFoodPreset(x) { const s = store(); delete s.food[foodKey(x)]; persist(); }
  // associa le varianti preset a un alimento appena inserito; eqAlt/effRef sono quelli dell'editor (cascata invariata)
  function applyFoodPreset(item, eqAlt, effRef) {
    const p = getFoodPreset(item); if (!p) return 0;
    item.alts = clone(p.alts);
    if (p.altRef) item.altRef = p.altRef; else delete item.altRef;
    if (eqAlt) item.alts.forEach(y => eqAlt(item, y, effRef ? effRef(item, y) : 'kcal'));
    return item.alts.length;
  }

  /* ---------- preset pasto ---------- */
  const mealPresets = () => store().meals || [];
  function saveMealPreset(meal, name) {
    const s = store();
    const m = clone(meal); delete m._note;
    const id = 'mp' + Date.now().toString(36);
    s.meals = (s.meals || []).concat([{ id, name: name || m.n || 'Pasto preset', meal: m }]);
    persist(); return id;
  }
  function updateMealPreset(id, meal, name) {
    const s = store(), p = (s.meals || []).find(x => x.id === id); if (!p) return false;
    p.meal = clone(meal); if (name) p.name = name; persist(); return true;
  }
  function deleteMealPreset(id) { const s = store(); s.meals = (s.meals || []).filter(x => x.id !== id); persist(); }
  const instantiateMealPreset = p => { const m = clone(p.meal); if (!m.n) m.n = p.name; return m; };

  const api = { norm, foodKey, textScore, rank, isPack, firstPick, store, persist, isFav, toggleFav, noteUse, getFoodPreset, saveFoodPreset, clearFoodPreset, applyFoodPreset, mealPresets, saveMealPreset, updateMealPreset, deleteMealPreset, instantiateMealPreset };
  if (typeof window !== 'undefined') window.FOODPRE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
