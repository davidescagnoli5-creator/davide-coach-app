/* P1.H + P2: Rifinitura contrasto AA dark mode (Roadmap/Mappa Federica Dominizi),
   menu 3 puntini video ancorato nella viewport telefono (Carlo Regnicoli),
   assistente mai sopra la barra in basso, pulsanti nutrizione sempre cliccabili, apertura stabile. */
(() => {
  if (document.getElementById('uxPolishCss')) return;
  const st = document.createElement('style');
  st.id = 'uxPolishCss';
  st.textContent = `
/* P1.H Federica Dominizi: contrasto AA in tema scuro su Roadmap/Mappa e card */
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
})();
