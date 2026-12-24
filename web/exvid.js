/* Esercizi con video prima di tutto (window.EXVID), Davide 16/12.
   Regola per professionista, attiva solo se profiles.prefs.exVideoOnly === true (oggi solo il profilo di Davide):
   - nella libreria e in "Cambia esercizio" non si vede nessun esercizio senza video (Davide 24/12: "leva gli esercizi che
     non hanno video e lasciami solo quelli miei"; prima restavano quelli senza variante e i "(Libero)").
   - il generatore (Genera piani e Dave) riceve solo esercizi con video e, se l'AI ne mette uno senza, lo sostituisce
     con la variante con video più vicina.
   Niente viene cancellato: è solo visibilità/scelta, e "Mostra anche quelli senza video" li riporta. */
(function () {
  if (typeof window === 'undefined' || window.EXVID) return;
  const has = e => !!(e && (String(e.video_url || '').trim() || String(e.video_path || '').trim() || (Array.isArray(e.videos) && e.videos.some(Boolean))));
  const on = () => { const p = window.DC && DC.prof && DC.prof.prefs; return !!(p && p.exVideoOnly === true); };
  const STOP = new Set(['con', 'alla', 'allo', 'alle', 'agli', 'dal', 'dalla', 'dalle', 'della', 'delle', 'dello', 'dei', 'degli', 'del', 'sul', 'sulla', 'sulle', 'per', 'tra', 'fra', 'una', 'uno', 'gli', 'the', 'and', 'nel', 'nella', 'dai', 'sui', 'livello']);
  const clean = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/а/g, 'a');
  const base = s => clean(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim();
  const stem = w => w.length > 4 ? w.replace(/[aeiou]+$/, '') : w;
  const toks = s => base(s).split(' ').filter(w => w.length >= 3 && !STOP.has(w)).map(stem);
  // segnaposto (varianti a scelta del cliente): se un nome li chiede apposta non si sostituiscono
  const KEEP = /^variante\b|\(libero\)|^esercizio base/i;
  function score(e, c) {
    const be = base(e.name), bc = base(c.name);
    if (be && be.length >= 5 && (be === bc || bc.startsWith(be + ' ') || be.startsWith(bc + ' '))) return 100;
    const A = toks(e.name), B = toks(c.name); if (!A.length || !B.length) return 0;
    const SA = new Set(A), SB = new Set(B); let n = 0; SA.forEach(t => { if (SB.has(t)) n++; });
    if (!n) return 0;
    const J = n / (SA.size + SB.size - n);
    return J * 60 + (e.cat_id && +e.cat_id === +c.cat_id ? 15 : 0) + (e.muscle && clean(e.muscle) === clean(c.muscle) ? 5 : 0) + (A[0] === B[0] ? 15 : 0);
  }
  const MIN = 45;
  // la variante con video più vicina (null se non ce n'è una abbastanza simile)
  function alt(e, list) {
    let b = null, bs = 0;
    (list || []).forEach(c => { if (!c || c === e || +c.id === +e.id || !has(c)) return; const s = score(e, c); if (s > bs) { b = c; bs = s; } });
    return bs >= MIN ? b : null;
  }
  // per nome libero (esercizio "nuovo" proposto dall'AI)
  const byName = (name, list, extra) => alt({ id: -1, name, muscle: (extra && extra.muscle) || '', cat_id: null }, list);
  const hidden = e => !!e && !has(e);
  window.EXVID = { has, on, alt, byName, hidden, score, base, keep: e => KEEP.test(String((e && e.name) || '')) };
})();
