/* Ricerca intelligente comune a tutta l'app: parole in qualsiasi ordine, parole vuote ignorate (su, di, con…),
   singolare/plurale e maschile/femminile, accenti, piccoli errori di battitura. window.SMART */
(function () {
  const STOP = new Set('a ad al alla alle allo ai agli all c col con coi d da dal dalla dalle dai dagli dall de del della delle dello dei degli dell di e ed i il in la le lo l gli nel nella nelle nello nei negli nell o od per su sul sulla sulle sullo sui sugli sull tra fra un una uno un\' the of and with on'.split(' '));
  const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%.,]+/g, ' ').replace(/(\D)[.,]|[.,](\D)/g, '$1 $2').trim();
  // radice semplice per l'italiano: distensioni/distensione → distension, manubri/manubrio → manubr
  const stem = w => w.length <= 3 || /^\d/.test(w) ? w : w.replace(/(zion[ei]|sion[ei])$/, m => m.slice(0, 4)).replace(/(ism[oi]|ist[aei]|ich[ei]|gh[ei])$/, m => m.slice(0, m.length - 1)).replace(/[aeiouy]$/, '');
  const words = s => norm(s).split(' ').filter(Boolean);
  const qWords = q => { const w = words(q); const k = w.filter(x => !STOP.has(x)); return (k.length ? k : w).map(x => ({ w: x, s: stem(x) })); };
  function lev(a, b, max) { // distanza di modifica con scambio di lettere vicine, si ferma oltre max
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let lo = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v; if (v < lo) lo = v;
      }
      if (lo > max) return max + 1; p2 = p; p = c;
    }
    return p[b.length];
  }
  // qualità del riscontro di una parola cercata dentro un elenco di parole: 0 = assente
  function hit(q, H) {
    let best = 0;
    for (const h of H) {
      let v = 0;
      if (h.w === q.w) v = 10;
      else if (h.w.startsWith(q.w)) v = 8;
      else if (h.s === q.s || (q.s.length >= 3 && h.s.startsWith(q.s))) v = 7;
      else if (q.w.length >= 4 && h.w.includes(q.w)) v = 5;
      else if (q.s.length >= 4) { const max = q.s.length >= 8 ? 2 : 1; const t = h.s.slice(0, q.s.length + 1); if (lev(q.s, h.s, max) <= max || lev(q.s, t.slice(0, q.s.length), max) <= max) v = 3; }
      if (v > best) { best = v; if (v === 10) break; }
    }
    return best;
  }
  const prep = text => words(text).map(w => ({ w, s: stem(w) }));
  // punteggio di un testo per la ricerca q (0 = non corrisponde). Tutte le parole devono esserci, in qualunque ordine.
  function score(q, text, name) {
    const Q = typeof q === 'string' ? qWords(q) : q; if (!Q.length) return 1;
    const H = Array.isArray(text) ? text : prep(text); let tot = 0;
    for (const x of Q) { const v = hit(x, H); if (!v) return 0; tot += v; }
    if (name != null) { const n = norm(name), qq = Q.map(x => x.w).join(' '); if (n.startsWith(qq)) tot += 6; else if (n.includes(qq)) tot += 3; }
    return tot;
  }
  // filtra e ordina per pertinenza; get(x) = testo in cui cercare, nameOf(x) = nome principale (facoltativo)
  function filter(list, q, get, nameOf) {
    const Q = qWords(q); if (!Q.length) return list.slice();
    const out = [];
    list.forEach((x, i) => { const s = score(Q, get(x), nameOf ? nameOf(x) : null); if (s) out.push([s, i, x]); });
    return out.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(r => r[2]);
  }
  const match = (q, text) => score(q, text) > 0;
  window.SMART = { norm, stem, words, qWords, prep, score, filter, match, lev };
})();
