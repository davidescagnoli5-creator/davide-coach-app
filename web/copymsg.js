/* copymsg.js: pulsante "Copia" con un clic su ogni messaggio delle chat, come nelle chat AI.
   Vale per tutti gli account (professionisti e clienti), nessuna impostazione.
   Chat coperte (selettori in data-sel dello script, se manca usa DEF):
   assistente Dave (.asMs), Genera piani con AI e Coach AI (#msgs > .m), Messaggi coach/cliente (.ch-m).
   Lo stesso file è usato da Quasar (quasar/copymsg.js, copia identica) con data-sel e data-skip propri.
   Copia: navigator.clipboard se c'è e funziona, altrimenti textarea + execCommand (WebView Android, http, iOS vecchi). */
(function () {
  if (window.COPYMSG) return;
  const me = document.currentScript;
  const DEF = '.asMs.u,.asMs.a,#msgs > .m.u,#msgs > .m.a,.ch-m';
  const SEL = (me && me.dataset.sel) || DEF;
  // parti del messaggio che non vanno copiate: pulsanti, nome di chi scrive, ora, etichette, valutazioni
  const SKIP = ((me && me.dataset.skip) ? me.dataset.skip + ',' : '') + 'button,.cpB,.who,.ch-id,small,.ch-tag,.ch-au>:not(.ch-tx),.fb,.meta,.tag,.vn,.est,audio,video,img,svg,[data-nocopy],.typing';
  const IC = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const OK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  const st = document.createElement('style');
  st.textContent = `.cpB{display:inline-flex;align-items:center;gap:4px;border:0;background:none;color:inherit;opacity:.55;font:inherit;font-size:12px;font-weight:600;line-height:1;padding:6px 6px;margin:2px -6px -6px auto;border-radius:8px;cursor:pointer;-webkit-tap-highlight-color:transparent;vertical-align:middle;white-space:nowrap}
.cpB:hover,.cpB:focus-visible{opacity:1;background:color-mix(in srgb,currentColor 12%,transparent)}
.cpB.ok{opacity:1}
.cpB span{display:none}.cpB.ok span{display:inline}
.cpW{display:flex;justify-content:flex-end;margin-top:2px;white-space:normal}
small>.cpB{margin:0 0 0 6px;padding:2px 4px;font-size:11px}
@media (hover:none){.cpB{opacity:.7;padding:8px}}`;
  document.head.appendChild(st);

  // testo da copiare: copia del messaggio senza le parti di servizio, letto come lo vede l'utente (a capo compresi)
  function textOf(el) {
    const c = el.cloneNode(true);
    c.querySelectorAll(SKIP).forEach(x => x.remove());
    c.removeAttribute('id');
    c.style.cssText = 'position:fixed;left:-99999px;top:0;max-width:600px;white-space:pre-wrap;opacity:0;pointer-events:none';
    document.body.appendChild(c);
    const t = (c.innerText || c.textContent || '').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    c.remove();
    return t;
  }

  const SEEN = new WeakMap();
  function hasText(el) { const c = el.cloneNode(true); c.querySelectorAll(SKIP).forEach(x => x.remove()); return !!c.textContent.trim(); }

  function legacyCopy(t) {
    const ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
    document.body.appendChild(ta);
    const sel = document.getSelection(), prev = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (prev && sel) { sel.removeAllRanges(); sel.addRange(prev); }
    return ok;
  }
  async function copy(t) {
    const wv = /; wv\)|ReactNative/i.test(navigator.userAgent) || !!window.ReactNativeWebView;
    // nella WebView dell'APK l'API asincrona può essere rifiutata: prima la via sincrona, che lì funziona sempre
    if (wv && legacyCopy(t)) return true;
    if (navigator.clipboard && window.isSecureContext) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* ripiego sotto */ } }
    return legacyCopy(t);
  }

  function add(el) {
    if (el.querySelector(':scope > .cpB, :scope > small > .cpB, :scope > .cpW')) return;
    if (el.classList.contains('typing') || el.classList.contains('s')) return;
    const tc = el.textContent; if (SEEN.get(el) === tc) return; SEEN.set(el, tc);
    if (!hasText(el)) return; // vocale senza testo, foto senza nota: niente da copiare (ricontrollo quando il testo cambia)
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cpB'; b.title = 'Copia'; b.setAttribute('aria-label', 'Copia il messaggio');
    b.innerHTML = IC + '<span>Copiato</span>';
    const sm = el.querySelector(':scope > small');
    if (sm) sm.appendChild(b); // Messaggi: accanto all'ora
    else { const w = document.createElement('div'); w.className = 'cpW'; w.appendChild(b); el.appendChild(w); }
  }

  let raf = 0;
  function scan() { raf = 0; document.querySelectorAll(SEL).forEach(add); }
  const later = () => { if (!raf) raf = requestAnimationFrame(scan); };

  // un solo ascoltatore per tutti i pulsanti, anche quelli ridisegnati dalle chat
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('.cpB'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const el = b.closest(SEL); if (!el) return;
    const ok = await copy(textOf(el));
    b.classList.toggle('ok', ok); b.innerHTML = (ok ? OK : IC) + `<span>${ok ? 'Copiato' : 'Non copiato'}</span>`;
    if (!ok) b.classList.add('ok');
    clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('ok'); b.innerHTML = IC + '<span>Copiato</span>'; }, 1600);
  }, true);

  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
  window.COPYMSG = { copy, textOf, scan };
})();
