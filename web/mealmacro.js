/* Adattamento proporzionale degli alimenti di un pasto a calorie/macro richiesti (editor piano, lato professionista).
   Logica pura e testabile: non tocca DOM né dati salvati. Le quantità sono fattori di scala per alimento;
   l'arrotondamento segue le convenzioni dell'editor (grammi a 5 g, quantità piccole a 1 g, unità a mezzo pezzo). */
(function (root) {
  'use strict';
  const MAC = ['kcal', 'p', 'c', 'f'];
  const KCAL_PER = { p: 4, c: 4, f: 9 };
  const kcalFromMacros = (p, c, f) => (+p || 0) * 4 + (+c || 0) * 4 + (+f || 0) * 9;
  const isU = x => x && x.u && !/^(g|ml)$/i.test(x.u) && x.q != null && x.q !== '';
  const hasVal = x => x && (isU(x) ? x.kcal_u != null && x.kcal_u !== '' && isFinite(+x.kcal_u) : x.kcal != null && x.kcal !== '' && isFinite(+x.kcal));
  const qtyOf = x => isU(x) ? (+x.q || 0) : (+x.g || 0);
  // valori per 1 unità di quantità (per grammo o per pezzo)
  const perQty = x => isU(x)
    ? { kcal: +x.kcal_u || 0, p: +x.p_u || 0, c: +x.c_u || 0, f: +x.f_u || 0 }
    : { kcal: (+x.kcal || 0) / 100, p: (+x.p || 0) / 100, c: (+x.c || 0) / 100, f: (+x.f || 0) / 100 };
  const valOf = (x, q) => { const d = perQty(x); return { kcal: d.kcal * q, p: d.p * q, c: d.c * q, f: d.f * q }; };
  const totals = (foods, qtys) => foods.reduce((a, x, i) => { const v = valOf(x, qtys ? qtys[i] : qtyOf(x)); MAC.forEach(k => a[k] += v[k]); return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
  // arrotondamento quantità: grammi a 5 g (sotto i 20 g a 1 g per non stravolgere le piccole quantità), unità a mezzo
  function roundQty(x, q) {
    if (!(q > 0)) return 0;
    if (isU(x)) return Math.max(0.5, Math.round(q * 2) / 2);
    if (q < 20) return Math.max(1, Math.round(q));
    return Math.max(5, Math.round(q / 5) * 5);
  }
  const MIN_Q = x => isU(x) ? 0.5 : 1; // quantità minima sensata: sotto, l'alimento resta al minimo e lo scostamento si dichiara
  /*
    adapt(foods, targets)
    foods: alimenti con valori (hasVal), quantità correnti g/q.
    targets: sottoinsieme di {kcal,p,c,f} con i valori richiesti (>=0).
    Ritorna { ok, qtys:[nuove quantità], achieved:{kcal,p,c,f}, residuals:{k: ottenuto-richiesto per i target}, exact, note }
    - Solo kcal: fattore uniforme (proporzioni tra alimenti mantenute).
    - Un macro: scalano in proporzione gli alimenti che contribuiscono a quel macro; gli altri restano.
    - Più macro (con o senza kcal): iterazione moltiplicativa smorzata sugli alimenti contribuenti a ciascun target.
  */
  function adapt(foods, targets) {
    const F = (foods || []).filter(Boolean);
    const T = {}; MAC.forEach(k => { if (targets && targets[k] != null && isFinite(+targets[k]) && +targets[k] >= 0) T[k] = +targets[k]; });
    if (!F.length || !Object.keys(T).length) return { ok: false, qtys: F.map(qtyOf), achieved: totals(F), residuals: {}, exact: false, note: 'Nessun alimento o nessun valore richiesto' };
    if (!F.every(hasVal)) return { ok: false, qtys: F.map(qtyOf), achieved: totals(F), residuals: {}, exact: false, note: 'Alcuni alimenti non hanno i valori nutrizionali: completati quelli, l\'adattamento diventa possibile' };
    const base = F.map(qtyOf), dens = F.map(perQty);
    const cur = totals(F);
    const keys = Object.keys(T);
    let factors = F.map(() => 1);
    if (keys.length === 1 && keys[0] === 'kcal') {
      const f = cur.kcal > 0 ? T.kcal / cur.kcal : 0;
      factors = F.map(() => f);
    } else {
      // iterazione: per ogni target, i contribuenti scalano verso il rapporto richiesto/ottenuto (smorzato)
      const contrib = {}; keys.forEach(k => contrib[k] = dens.map(d => d[k] > 0));
      for (let it = 0; it < 80; it++) {
        let maxErr = 0;
        for (const k of keys) {
          const now = F.reduce((a, x, i) => a + dens[i][k] * base[i] * factors[i], 0);
          if (!(now > 0)) continue;
          const ratio = T[k] / now, err = Math.abs(ratio - 1); if (err > maxErr) maxErr = err;
          if (err < 0.002) continue;
          const step = Math.pow(ratio, 0.6);
          F.forEach((x, i) => { if (contrib[k][i]) factors[i] *= step; });
        }
        factors = factors.map(f => Math.min(20, Math.max(0, f)));
        if (maxErr < 0.002) break;
      }
    }
    const qtys = F.map((x, i) => {
      const q = base[i] * factors[i];
      if (!(q > 0)) return base[i] > 0 ? MIN_Q(x) : 0;
      return roundQty(x, q);
    });
    const achieved = totals(F, qtys);
    const residuals = {}; keys.forEach(k => residuals[k] = Math.round((achieved[k] - T[k]) * 10) / 10);
    const exact = keys.every(k => Math.abs(achieved[k] - T[k]) <= (k === 'kcal' ? Math.max(5, T[k] * 0.02) : Math.max(1, T[k] * 0.03)));
    return { ok: true, qtys, achieved, residuals, exact, note: exact ? '' : 'Valori esatti non raggiungibili con questi alimenti e gli arrotondamenti: ecco gli scostamenti' };
  }
  const api = { MAC, KCAL_PER, kcalFromMacros, isU, hasVal, qtyOf, perQty, totals, roundQty, adapt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MEALMACRO = api;
})(typeof window !== 'undefined' ? window : globalThis);
