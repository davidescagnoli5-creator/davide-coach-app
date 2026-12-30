/* r371 (segnalazioni di Diego, 30/12/2026):
   1) campo note dell'allenamento più grande: la nota del singolo esercizio era un
      input a riga singola, si perdeva il punto della frase. Diventa una textarea
      alta, che cresce col testo (fino a un massimo, poi scorre dentro), con il
      cursore ben visibile. Stessi data-i/data-f: il salvataggio di train.js non cambia.
      Anche nota di sessione, nota nel thread e note in modifica allenamento crescono.
   2) superserie evidenti: l'indicazione sta nella nota di prescrizione («Superserie A»)
      e arrivava solo come chip testuale nelle specifiche. Qui gli esercizi consecutivi
      con la stessa etichetta prendono bordo, etichetta sui riquadri e una riga nel
      dettaglio che dice con chi va alternato. Nessun dato inventato: senza indicazione
      nella nota non compare niente.
   Il taglio del video prima del caricamento NON è in questa release: vedi report. */
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  document.head.insertAdjacentHTML('beforeend', `<style>
.dgNote{width:100%;box-sizing:border-box;min-height:96px;max-height:40vh;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:inherit;font:inherit;font-size:16px;line-height:1.45;caret-color:var(--blu,#1a73e8);resize:vertical;overflow-y:auto}
.dgNote:focus{outline:3px solid color-mix(in srgb,var(--blu,#1a73e8) 45%,transparent);outline-offset:1px;border-color:var(--blu,#1a73e8)}
#tr .tr-ex .dgNote{margin-top:8px}
textarea.dgNote::selection{background:color-mix(in srgb,var(--blu,#1a73e8) 35%,transparent)}
.dgSuper{border-left:6px solid var(--blu,#1a73e8)!important}
.dgSuperTag{display:inline-block;border-radius:999px;padding:2px 10px;background:var(--blu,#1a73e8);color:var(--tx-onacc,#fff);font-weight:800;font-size:12.5px;line-height:1.5;vertical-align:middle}
.tr-tile .dgSuperTag{margin-top:4px}
.dgSuperBar{display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;border:2px solid var(--blu,#1a73e8);background:var(--ice);border-radius:14px;padding:10px 12px;margin:8px 0;line-height:1.45}
.dgSuperBar b{font-size:15px}
@media(max-width:600px){.dgNote{min-height:104px}}
</style>`);

  const grow = t => {
    if (!t || t._dgGrow) return; t._dgGrow = 1;
    const fit = () => { const y = t.scrollTop; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, Math.round(innerHeight * 0.4)) + 'px'; t.scrollTop = y; };
    t.addEventListener('input', fit); fit();
  };

  function notes(root) {
    // nota del singolo esercizio: da riga singola a textarea, valore e cursore conservati
    root.querySelectorAll('#tr .tr-ex input[type="text"][data-f="note"]').forEach(inp => {
      const ta = document.createElement('textarea');
      ta.className = 'dgNote'; ta.rows = 4;
      ta.dataset.i = inp.dataset.i; ta.dataset.f = 'note';
      ta.placeholder = inp.placeholder || 'Nota per il coach su questo esercizio (facoltativa)';
      ta.setAttribute('aria-label', 'Nota per il coach su questo esercizio');
      ta.value = inp.value || '';
      const focused = document.activeElement === inp, a = inp.selectionStart, b = inp.selectionEnd;
      inp.replaceWith(ta); grow(ta);
      if (focused) { ta.focus(); try { ta.setSelectionRange(a, b); } catch (e) {} }
    });
    // nota di sessione, thread note esercizio, modifica allenamento già svolto
    root.querySelectorAll('#trSN, #trTx, .trLg textarea[data-f="note"], .trLg textarea[data-ladd-note]').forEach(t => {
      if (!t.classList.contains('dgNote')) { t.classList.add('dgNote'); if ((t.rows || 0) < 4) t.rows = 4; }
      grow(t);
    });
  }

  // etichetta superserie dal testo già a schermo (specifiche / nota prescrizione)
  // null = nessuna superserie, '' = superserie senza lettera. «A1»/«A2» sono la stessa superserie A; «Superserie con panca» non ha lettera
  const labelOf = text => {
    const s = String(text || ''), m = s.match(/(^|[^\p{L}])superserie(?!\p{L})\s*[:·-]?\s*/iu);
    if (!m || /\b(senza|no|non in)\s*$/i.test(s.slice(0, m.index + m[1].length))) return null;
    const l = s.slice(m.index + m[0].length).match(/^(?:([A-Z])\d?|(\d))(?![\p{L}\d]|\s*[x×])/u);
    return l ? l[1] || l[2] : '';
  };
  // si legge un testo alla volta: unendo i riquadri «Superserie A» e «90 s» diventerebbe «A90»
  const labelIn = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { if (n.parentElement.closest('.dgSuperTag,.dgSuperBar')) continue; const l = labelOf(n.data); if (l !== null) return l; } return null; };

  function supers(root) {
    // --- sessione cliente: schede .tr-ex[data-k] + riquadri .tr-tile[data-ek] ---
    const cards = [...root.querySelectorAll('#tr .tr-ex[data-k]')].sort((a, b) => (+a.dataset.k) - (+b.dataset.k));
    if (cards.length) {
      const info = cards.map(c => {
        const specs = c.querySelector('.tr-specs');
        const lab = specs ? labelIn(specs) : null;
        const h = c.querySelector('h3');
        return { c, k: +c.dataset.k, lab, bk: c.dataset.bk || '', name: h ? h.textContent.replace(/^\s*\d+\.\s*/, '').replace(/\s*alternativa\s*$/, '').trim() : '' };
      });
      // gruppi di consecutivi con la stessa etichetta (etichetta vuota = solo «Superserie»: conta solo se consecutiva)
      const groups = [];
      info.forEach((x, i) => {
        if (x.lab === null) return;
        const prev = groups[groups.length - 1];
        if (prev && prev.lab === x.lab && prev.bk === x.bk && prev.items[prev.items.length - 1].k === x.k - 1) prev.items.push(x);
        else groups.push({ lab: x.lab, bk: x.bk, items: [x] });
      });
      groups.forEach(g => {
        const tag = 'Superserie' + (g.lab ? ' ' + g.lab : '');
        g.items.forEach((x, idx) => {
          x.c.classList.add('dgSuper');
          if (!x.c.querySelector(':scope > .dgSuperBar')) {
            const others = g.items.filter(y => y !== x).map(y => '«' + y.name + '»').join(', ');
            const bar = document.createElement('div');
            bar.className = 'dgSuperBar'; bar.setAttribute('data-pt-keep', '');
            bar.innerHTML = `<span class="dgSuperTag">🔗 ${esc(tag)}</span><span><b>${g.items.length > 1 ? `Esercizio ${idx + 1} di ${g.items.length} in superserie` : 'In superserie'}</b>${others ? ` — alterna con ${esc(others)} senza recupero tra un esercizio e l'altro.` : ' — esegui in alternanza con l\u2019esercizio abbinato, senza recupero tra i due.'}</span>`;
            const h = x.c.querySelector('h3'); if (h) h.after(bar); else x.c.prepend(bar);
          }
          const tile = root.querySelector(`#tr .tr-tile[data-ek="${x.k}"]`);
          if (tile) {
            tile.classList.add('dgSuper');
            const tx = tile.querySelector('.ttx');
            if (tx && !tx.querySelector('.dgSuperTag')) {
              const s = document.createElement('span');
              s.className = 'dgSuperTag'; s.textContent = '🔗 ' + tag + (g.items.length > 1 ? ` · ${idx + 1}/${g.items.length}` : '');
              tx.appendChild(s);
            }
          }
        });
      });
    }
    // --- coach: righe scheda/programma con l'indicazione nel testo ---
    root.querySelectorAll('.trAcc, .pgvR').forEach(row => {
      if (row.dataset.dgSuper) return;
      const lab = labelIn(row);
      if (lab === null) return;
      row.dataset.dgSuper = '1'; row.classList.add('dgSuper');
      const host = row.querySelector('.trNm, .nm, .trAh .g, div') || row;
      if (!host.querySelector('.dgSuperTag')) {
        const s = document.createElement('span');
        s.className = 'dgSuperTag'; s.textContent = '🔗 Superserie' + (lab ? ' ' + lab : '');
        s.style.marginLeft = '6px'; host.appendChild(s);
      }
    });
  }

  let queued = false;
  const enhance = () => { try { notes(document); supers(document); } catch (e) { /* mai rompere l'allenamento per un'etichetta */ } };
  const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; enhance(); }); };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  enhance();
  window.DIEGO3012 = { enhance, labelOf };
})();
