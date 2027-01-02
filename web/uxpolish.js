/* P1.H + P2: Rifinitura contrasto AA dark mode (Roadmap/Mappa Federica Dominizi),
   menu 3 puntini video ancorato nella viewport telefono (Carlo Regnicoli),
   assistente mai sopra la barra in basso, pulsanti nutrizione sempre cliccabili, apertura stabile. */
(() => {
  if (document.getElementById('uxPolishCss')) return;
  const st = document.createElement('style');
  st.id = 'uxPolishCss';
  st.textContent = `
/* Fix universale dark mode (Federica Dominizi): --card non era definita in theme.js,
   quindi var(--card, #fff) diventava bianco su testo bianco in Bilancia, Ritmo sonno-veglia, Roadmap, ecc. */
:root {
  --card: var(--bg);
}
/* P1.H Federica Dominizi: contrasto AA in tema scuro su Roadmap/Mappa, Bilancia e Ritmo sonno-veglia */
.bzDet { background: var(--bg) !important; color: var(--ink) !important; }
.bzWin .chip { background: var(--ice); color: var(--ink); border-color: var(--line); }
.bzWin .chip.on { background: var(--blu) !important; color: #fff !important; border-color: var(--blu) !important; }
.crQ > div { background: var(--bg) !important; color: var(--ink) !important; }
.crQ label, .crQ h2, .crQ h3, .crQ p, .crQ b { color: var(--ink); }
.crQ .crO, .crQ button.chip { background: var(--ice); color: var(--ink); border-color: var(--line); }
.crQ .crO.on, .crQ input:checked + span { color: var(--ink); }
html[data-theme="dark"] .mv3, html[data-theme="dark"] .mvCard, html[data-theme="dark"] .mvPhase,
html[data-theme="dark"] .mvLeg, html[data-theme="dark"] .mvTip {
  color: #f1f5f9 !important;
  border-color: rgba(148,163,184,.35) !important;
}
html[data-theme="dark"] .mvCard small, html[data-theme="dark"] .mvPhase small, html[data-theme="dark"] .mvLeg small {
  color: #cbd5e1 !important;
}
/* P1.H Federica: pulsanti nutrizione sempre cliccabili, mai coperti */
.pvG, .pvN, .mtkQ button, [data-pvg], [data-pvg0], [data-pvgr] {
  position: relative;
  z-index: 2;
  pointer-events: auto !important;
}
/* P1.E: assistente mai sopra la barra inferiore fissa su telefono */
@media (max-width: 900px) {
  #asFab {
    bottom: calc(var(--sab, 0px) + 86px) !important;
  }
}
/* P1.H Carlo Regnicoli: menu contestuali / 3 puntini video sempre dentro viewport telefono */
.tr-vid, .xvM, .tr-ex video {
  max-width: 100%;
  box-sizing: border-box;
}
.tr-menu, .xvMenu, [role="menu"] {
  max-width: calc(100vw - 16px) !important;
  box-sizing: border-box;
}
/* P0.B: transizione pulita senza salti di layout all'apertura */
.dcSnap {
  transition: opacity .15s ease-out;
}
`;
  document.head.appendChild(st);
  // Linkifier sicuro globale per Coach AI, Dave e superfici testuali (r379)
  if (!document.getElementById('dcLinkCss')) {
    const ls = document.createElement('style'); ls.id = 'dcLinkCss';
    ls.textContent = `.dcLink{color:var(--blu,#1572e8);text-decoration:underline;overflow-wrap:anywhere;word-break:break-word;cursor:pointer}.m.u .dcLink,.asMs.u .dcLink,.ch-m.out .dcLink{color:inherit}`;
    document.head.appendChild(ls);
  }
  const _escL = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.LINKIFY = function (raw) {
    const s = String(raw ?? '');
    const tokens = [];
    const put = html => { const i = tokens.length; tokens.push(html); return `\u0000L${i}\u0000`; };
    // 1. Markdown links [testo](https://...)
    let tmp = s.replace(/\[([^\]]{1,160})\]\((https?:\/\/[^\s)<>"]+)\)/gi, (m, lbl, url) => {
      const cleanUrl = url.replace(/[.,;:!?]+$/, '');
      const tail = url.slice(cleanUrl.length);
      return put(`<a class="dcLink" href="${_escL(cleanUrl)}" target="_blank" rel="noopener noreferrer" title="${_escL(cleanUrl)}">${_escL(lbl)}</a>`) + tail;
    });
    // 2. Plain https:// URLs
    tmp = tmp.replace(/https?:\/\/[^\s<>"']+/gi, url => {
      let cleanUrl = url, tail = '';
      while (/[.,;:!?)}\]]$/.test(cleanUrl)) {
        const ch = cleanUrl.slice(-1);
        if (ch === ')' && (cleanUrl.match(/\(/g) || []).length >= (cleanUrl.match(/\)/g) || []).length) break;
        tail = ch + tail; cleanUrl = cleanUrl.slice(0, -1);
      }
      if (!/^https?:\/\/\S+/i.test(cleanUrl)) return url;
      return put(`<a class="dcLink" href="${_escL(cleanUrl)}" target="_blank" rel="noopener noreferrer" title="${_escL(cleanUrl)}">${_escL(cleanUrl)}</a>`) + tail;
    });
    // 3. Escape remaining text and restore links + newlines
    return _escL(tmp).replace(/\u0000L(\d+)\u0000/g, (_, i) => tokens[+i]).replace(/\n/g, '<br>');
  };
})();
