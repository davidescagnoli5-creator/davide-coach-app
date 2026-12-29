/* Vista semplice per i clienti (consigli di Mirko, 17/12): meno testo al primo impatto, foto piccola, riquadri principali in alto.
   Attiva di default per i clienti; si spegne con "Mostra tutto" in Oggi e la scelta resta (localStorage dc-simple + prefs.simple).
   Non toglie niente: nasconde con il CSS solo testi lunghi ripetuti altrove e la foto grande; tutto torna con un tocco.
   - Oggi: niente foto grande (resta l'iconcina in alto), "La tua situazione" con i riquadri sale in cima (solo se l'utente non ha
     un ordine suo in Personalizza), "Dati salute" parte chiuso (si apre toccando il titolo, la scelta resta).
   - Allenamento: niente paragrafo introduttivo; nella lista delle sedute solo nome esercizio e serie×ripetizioni (le note del coach
     restano dentro l'esercizio) e il riscaldamento come una riga sola. */
(() => {
  const K = 'dc-simple';
  const st = document.createElement('style');
  st.textContent = `body.vsOn #v-oggi #stage{display:none!important}
body.vsOn #v-oggi .hero.hmIn{grid-template-columns:1fr}
body.vsOn #v-oggi .hero.hmIn #hmBox{order:0;margin:0 0 6px}
body.vsOrd #v-oggi.on{display:flex;flex-direction:column}
body.vsOrd #v-oggi>*{order:0}
body.vsOrd #v-oggi>.layBtn,body.vsOrd #v-oggi>#oDemo,body.vsOrd #v-oggi>h1,body.vsOrd #v-oggi>p.sub,body.vsOrd #v-oggi>.vsT{order:-3}
body.vsOrd #v-oggi>.hero{order:-2}
body.vsOn .trIntro{display:none}
body.vsOn .cyS .cyN{display:none}
body.vsOn .cyS .wuT{font-size:0}
body.vsOn .cyS .wuT::before{content:'🔥 Riscaldamento incluso';font-size:13px}
.vsT{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:2px 0 12px;font-size:13px;color:var(--mut,#5b6b80)}
.vsT button{border:1.5px solid var(--line,#d6e2f0);background:var(--bg,#fff);color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-weight:700;cursor:pointer;min-height:34px}
body:not(.vsOn) .vsT{margin:2px 0 12px}
@media(max-width:600px){
body.vsOn #v-oggi h1{font-size:24px;margin:2px 0 2px}
body.vsOn #v-oggi p.sub{font-size:14px;margin:0 0 8px}
body.vsOn #v-oggi .hero{gap:8px;margin:0}
body.vsOn #v-oggi #ring{max-width:150px;margin:0 auto}
body.vsOn #v-oggi .kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px!important}
body.vsOn #v-oggi .kpi{padding:8px 10px}
body.vsOn #hmBox h2{font-size:16px;margin-bottom:8px}
body.vsOn #hmBox .hm-g{gap:8px}
body.vsOn #hmBox .hm-t{flex-direction:row;flex-wrap:wrap;align-items:center;column-gap:6px;row-gap:1px;min-height:64px;padding:9px 10px;border-radius:14px}
body.vsOn #hmBox .hm-t:has(.n){padding-right:38px}
body.vsOn #hmBox .hm-t .i{font-size:17px;line-height:1}
body.vsOn #hmBox .hm-t b{font-size:14px;line-height:1.15;margin-top:0}
body.vsOn #hmBox .hm-t small{flex-basis:100%;font-size:12.5px;line-height:1.25}
body.vsOn #v-oggi .c{padding:12px}
body.vsOn #v-oggi .grid{gap:10px}
}`;
  document.head.appendChild(st);

  /* r285 (Diego #35): chi è entrato con il suo account non vede più i contenuti dimostrativi di Oggi («Da fare oggi» con la Spinta A,
     «Nota del coach» con gli 82,5 kg, anello e valori di esempio se non c'è un dispositivo collegato). Le sezioni vere restano tutte. */
  st.textContent += `body.oggiVero #v-oggi [data-lay="oggiG"]>[data-sec="todo"],body.oggiVero #v-oggi [data-lay="oggiG"]>[data-sec="nota"],body.oggiVero #v-oggi #oDemo,
body.oggiVero #v-oggi:has(#oDemo:not([hidden])) [data-lay="oggiK"]{display:none!important}`;
  /* r358: la copia della pagina mostrata all'apertura (.dcSnap, perf.js) non ha gli id: stesse regole anche per lei, così ha già la forma giusta */
  window.SNAPCSS = css => css.replace(/#v-oggi\.on\{/g, '#v-oggi.on>.dcSnap{').replace(/#v-oggi>/g, '#v-oggi>.dcSnap>').replace(/#(hmBox|stage|ring|oDemo|oH)\b/g, '[data-snap-id="$1"]');
  st.textContent += SNAPCSS(st.textContent);
  const isCli = () => { const d = window.DC; return !!(d && d.prof && d.prof.role === 'client'); };
  function wanted() {
    if (!isCli()) return false;
    const ls = localStorage.getItem(K); if (ls != null) return ls === '1';
    const p = (window.DC.prof.prefs || {}); return p.simple !== false;
  }
  function customOrder() { try { const L = JSON.parse(localStorage.getItem('dcLay') || '{}'); return !!((L.oggi || {}).o || []).length; } catch (e) { return false; } }
  // Dati salute chiuso di default solo in vista semplice: se l'utente lo apre o chiude, vale la sua scelta (fold.js)
  window.FOLD_DEF = key => document.body.classList.contains('vsOn') && key === 'v-oggi::sec-salute';
  function chip() {
    const v = document.getElementById('v-oggi'); if (!v) return;
    let t = v.querySelector(':scope > .vsT');
    if (!isCli()) { if (t) t.remove(); return; }
    if (!t) { t = document.createElement('div'); t.className = 'vsT'; v.prepend(t); /* r285 (Federica #22): in alto anche in vista completa, prima era in fondo alla pagina */ }
    const on = document.body.classList.contains('vsOn');
    const html = on ? '<span>Vista semplice</span><button type="button" data-vs="0">Mostra tutto</button>' : '<span>Vista completa</span><button type="button" data-vs="1">Torna alla vista semplice</button>';
    if (t.innerHTML !== html) t.innerHTML = html;
  }
  function apply() {
    if (document.body.classList.contains('dcBoot')) return; // r358: finché l'accesso è in corso resta la vista dell'ultima visita
    document.body.classList.toggle('oggiVero', isCli());
    const on = wanted(), b = document.body.classList;
    if (b.contains('vsOn') !== on) b.toggle('vsOn', on);
    const ord = on && !customOrder(); if (b.contains('vsOrd') !== ord) b.toggle('vsOrd', ord);
    chip(); if (window.FOLD) FOLD.scan();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('.layO')) setTimeout(apply, 60); // Personalizza: un ordine scelto dall'utente vince su quello della vista semplice
    const x = e.target.closest('[data-vs]'); if (!x) return;
    const on = x.dataset.vs === '1'; localStorage.setItem(K, on ? '1' : '0');
    if (window.PREFS_PUT) Promise.resolve().then(() => PREFS_PUT('simple', on)).catch(() => {});
    // chi riapre un riquadro chiuso di default lo ritrova come l'aveva lasciato: qui si aggiorna solo il default
    apply(); if (on) scrollTo({ top: 0, behavior: 'smooth' });
  });
  addEventListener('dc-auth', apply); addEventListener('dc-prof', apply);
  addEventListener('storage', e => { if (e.key === K || e.key === 'dcLay') apply(); });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', apply); else apply();
  setTimeout(apply, 1500); addEventListener('dc-shell-off', apply);
  window.SIMPLE = { apply, on: () => document.body.classList.contains('vsOn') };
})();
