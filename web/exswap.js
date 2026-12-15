/* Sostituzione di un esercizio solo in alcuni microcicli (window.EXSWAP).
   Dati: items[].ex = esercizio di base (tutti i microcicli); items[].exw = {"k": id} = esercizio diverso nel microciclo k (0 = primo).
   Modalità: 'all' = cambia in tutti i microcicli (predefinito, come prima), 'ask' = chiede ogni volta, 'one' = solo nel microciclo aperto.
   Dove si sceglie: impostazioni generali (profiles.prefs.swapEx) e singola scheda (workouts.cycle.swap, prevale). */
(function () {
  if (typeof window === 'undefined' || window.EXSWAP) return;
  const MODES = [['all', 'In tutti i microcicli'], ['ask', 'Chiedi ogni volta'], ['one', 'Solo nel microciclo aperto']];
  const ok = v => v === 'all' || v === 'ask' || v === 'one';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // esercizio del microciclo k
  const at = (i, k) => { if (!i) return null; const v = i.exw && k != null ? i.exw[k] : null; return v ? +v : +i.ex; };
  const has = i => !!(i && i.exw && Object.keys(i.exw).length);
  // microcicli con un esercizio diverso dalla base, numerati da 1
  const diffList = i => has(i) ? Object.keys(i.exw).map(Number).filter(k => +i.exw[k] && +i.exw[k] !== +i.ex).sort((a, b) => a - b) : [];
  const general = () => { const p = window.DC && DC.prof && DC.prof.prefs; if (p && ok(p.swapEx)) return p.swapEx; try { const v = localStorage.getItem('swapExPro'); return ok(v) ? v : 'all'; } catch (e) { return 'all'; } };
  const own = W => { const c = W && W.cycle && typeof W.cycle === 'object' ? W.cycle : null; return c && ok(c.swap) ? c.swap : ''; };
  const mode = W => own(W) || general();
  const label = m => (MODES.find(x => x[0] === m) || MODES[0])[1];
  // applica: ks = null → tutti i microcicli; altrimenti indici dei microcicli
  function apply(i, nid, ks, nW) {
    nid = +nid; if (!i || !nid) return;
    if (!ks) { i.ex = nid; delete i.exw; delete i.swapped; return; }
    const m = { ...(i.exw || {}) }; ks.forEach(k => { m[k] = nid; });
    const out = {}; Object.keys(m).forEach(k => { if (+k >= 0 && (!nW || +k < nW) && +m[k] && +m[k] !== +i.ex) out[k] = +m[k]; });
    const keys = Object.keys(out);
    if (nW > 1 && keys.length === nW && keys.every(k => out[k] === out[keys[0]])) { i.ex = out[keys[0]]; delete i.exw; } // cambiato ovunque: diventa la base
    else if (keys.length) i.exw = out; else delete i.exw;
    delete i.swapped;
  }
  // tiene solo i microcicli che esistono ancora (numero di microcicli cambiato)
  function trim(i, nW) { if (!has(i)) return; Object.keys(i.exw).forEach(k => { if (+k >= nW) delete i.exw[k]; }); if (!Object.keys(i.exw).length) delete i.exw; }
  /* Dove applicare la sostituzione. Risolve: null = tutti, [k...] = solo quelli, undefined = annullato.
     o: { W, i, nid, k (microciclo aperto), nW, overlay, name(id) } */
  function where(o) {
    const nW = Math.max(1, +o.nW || 1), k = Math.max(0, Math.min(nW - 1, +o.k || 0));
    if (nW < 2) return Promise.resolve(null);
    const m = mode(o.W);
    if (m === 'one') return Promise.resolve([k]);
    if (m === 'all' && !has(o.i)) return Promise.resolve(null);
    return new Promise(res => {
      const ov = o.overlay(''), b = ov.querySelector('.tr-bx') || ov; let done = false;
      const fin = v => { if (done) return; done = true; ov.remove(); res(v); };
      const nm = id => esc((o.name && o.name(id)) || 'Esercizio'), cur = at(o.i, k), dl = diffList(o.i);
      b.innerHTML = `<h2>Dove lo cambio?</h2><p class="note">«${nm(cur)}» → «${nm(o.nid)}»${dl.length ? `. Ora c'è un esercizio diverso nei microcicli ${dl.map(x => x + 1).join(', ')}.` : ''}</p>
        <div class="exswB" style="display:flex;flex-direction:column;gap:8px;margin:10px 0">
          <button type="button" class="btn" data-esw="all">In tutti i ${nW} microcicli</button>
          <button type="button" class="btn ghost" data-esw="one">Solo nel microciclo ${k + 1}</button>
          <button type="button" class="btn ghost" data-esw="from">Dal microciclo ${k + 1} in poi</button>
          <button type="button" class="chip" data-esw="pick">Scelgo i microcicli…</button></div>
        <div id="exswP" hidden><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px;margin:6px 0">${[...Array(nW).keys()].map(j => `<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" value="${j}" ${j === k ? 'checked' : ''} style="width:auto;min-height:0"> Microciclo ${j + 1}${at(o.i, j) !== +o.i.ex ? ' *' : ''}</label>`).join('')}</div>
          <div class="tr-row"><button type="button" class="btn" data-esw="ok">Cambia in quelli scelti</button></div></div>
        <p class="note" style="margin-top:8px">Puoi decidere cosa succede di solito: nelle impostazioni di questa scheda (vicino al numero di microcicli) o in Aspetto › Programmi di allenamento.</p>
        <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-esw="x">Annulla</button></div>`;
      ov.addEventListener('click', e => { const t = e.target.closest('[data-esw]'); if (!t) { if (e.target === ov) fin(undefined); return; } e.stopPropagation(); const a = t.dataset.esw;
        if (a === 'x') return fin(undefined);
        if (a === 'all') return fin(null);
        if (a === 'one') return fin([k]);
        if (a === 'from') return fin([...Array(nW).keys()].filter(j => j >= k));
        if (a === 'pick') { b.querySelector('#exswP').hidden = false; return; }
        if (a === 'ok') { const L = [...b.querySelectorAll('#exswP input:checked')].map(c => +c.value); if (!L.length) return; return fin(L.length === nW ? null : L); } }, true);
      new MutationObserver((_, mo) => { if (!ov.isConnected) { mo.disconnect(); fin(undefined); } }).observe(document.body, { childList: true });
    });
  }
  // select per le impostazioni della scheda
  const selHtml = (W, id) => `<select id="${id}" title="Cosa succede quando sostituisci un esercizio">${[['', 'Come impostazioni generali (' + label(general()).toLowerCase() + ')'], ...MODES].map(([v, l]) => `<option value="${v}" ${own(W) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  function setOwn(W, v) { const c = { ...(W.cycle && typeof W.cycle === 'object' ? W.cycle : {}) }; if (ok(v)) c.swap = v; else delete c.swap; W.cycle = Object.keys(c).length ? c : null; }
  // impostazione generale del coach (Aspetto)
  async function setGeneral(v) {
    v = ok(v) ? v : 'all'; try { localStorage.setItem('swapExPro', v); } catch (e) {}
    const dc = window.DC; if (!(dc && dc.sb && dc.me && dc.prof)) return { local: true };
    const prefs = Object.assign({}, dc.prof.prefs || {}, { swapEx: v }); dc.prof.prefs = prefs;
    const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); return { error: r.error };
  }
  window.EXSWAP = { MODES, at, has, diffList, mode, own, general, label, apply, trim, where, selHtml, setOwn, setGeneral };
})();
