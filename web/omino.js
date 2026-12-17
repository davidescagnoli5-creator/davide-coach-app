/* Mini video esecuzione "omino" (Davide 2026-12-17): sostituisce i video YouTube esterni
   in libreria esercizi con un'animazione stick-figure in loop che mostra il movimento.
   Nessun terzo, nessuna persona a caso, caricamento istantaneo (SVG+CSS, zero rete).
   Vale per QUALSIASI link YouTube presente in un esercizio (anche non ancora scansionato)
   e per video_url "omino:<pattern>" dopo la pulizia DB (supabase/omino-video.sql). */
(function () {
  if (typeof window === 'undefined' || window.OMINO) return;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const isYT = u => /(?:youtube\.com|youtu\.be)/i.test(String(u || ''));
  const isOm = u => /^omino:/i.test(String(u || ''));
  const urls = e => [e && e.video_url, ...((e && e.videos) || [])].filter(Boolean);
  const has = e => !!e && urls(e).some(u => isYT(u) || isOm(u)) && !e.video_path;

  /* nome esercizio (normalizzato) -> pattern movimento */
  const EXACT = {
    'arrampicata': 'arrampicata', 'bicicletta': 'bici', 'camminata': 'camminata',
    'cardio a bassa intensita (liss)': 'camminata', 'circuito hit base': 'circuito',
    'corsa': 'corsa', 'corsa o bici': 'corsa', 'scale': 'scale', 'vogatore': 'vogatore',
    'automassaggio pallina estensori di polso': 'polso', 'automassaggio pallina flessori di polso': 'polso',
    'opposizione digitale e spaghetti rolling': 'dita',
    "flessione monopodalica controllata dell'anca": 'anca',
    'detensionamento miofasciale colonna toracica foam roller': 'foam',
    'estensione dorsale passiva su bolster/rullo': 'bolster',
    'automobilizzazioni + stretching gastrocnemio': 'gastro',
    'rullata tacco-punta': 'taccopunta', 'dorso': 'dorso', 'rana': 'rana',
    'stile libero': 'libero', 'false grip hangs – wrist roller': 'hang',
    'false grip hangs - wrist roller': 'hang'
  };
  function patternFor(e) {
    const n = norm(e && e.name).trim();
    if (EXACT[n]) return EXACT[n];
    const u = urls(e).find(isOm); if (u) return u.slice(6).split(/[^a-z]/)[0] || 'generico';
    const rules = [
      [/bici|cicl|spin/, 'bici'], [/corsa|run|jog/, 'corsa'], [/cammin|walk|liss/, 'camminata'],
      [/scal|step|gradin/, 'scale'], [/vogat|rower|remoerg/, 'vogatore'], [/arramp|climb/, 'arrampicata'],
      [/circuito|hit|hiit/, 'circuito'], [/rana/, 'rana'], [/dorso/, 'dorso'], [/nuoto|stile libero|swim/, 'libero'],
      [/polso|wrist/, 'polso'], [/dita|digitale|spaghetti/, 'dita'], [/foam|miofasciale|rullo/, 'foam'],
      [/bolster|estensione dorsale/, 'bolster'], [/gastrocnemio|polpacc/, 'gastro'], [/tacco|punta/, 'taccopunta'],
      [/hang|presa|false grip/, 'hang'], [/anca|monopodalica|equilibrio/, 'anca'],
      [/squat|affond|leg press|pressa/, 'squat'], [/panca|push|spinte|distension/, 'spinta'],
      [/trazion|lat |remator|pull/, 'trazione'], [/stretch|allung|mobilita/, 'stretch']
    ];
    for (const [re, p] of rules) if (re.test(n)) return p;
    return 'generico';
  }

  const st = document.createElement('style');
  st.textContent = `
.omBox{position:relative;width:100%;height:100%;display:block;background:linear-gradient(160deg,#0b1e3a,#123a6e 60%,#0e5aa8);overflow:hidden}
.omBox svg{width:100%;height:100%;display:block}
.omBox .omNm{position:absolute;left:0;right:0;bottom:0;padding:3px 8px;font-size:11px;font-weight:700;color:#dff2ff;background:linear-gradient(transparent,rgba(4,18,38,.75));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.omBig{aspect-ratio:16/9;border-radius:12px;margin:8px 0}
.omFig{stroke:#7fd4ff;stroke-width:5;stroke-linecap:round;fill:none}
.omHead{fill:#dff2ff;stroke:none}
.omProp{stroke:#ffd166;stroke-width:3.5;stroke-linecap:round;fill:none}
.omGnd{stroke:rgba(223,242,255,.45);stroke-width:2.5;stroke-linecap:round}
@keyframes omBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes omLegA{0%,100%{transform:rotate(28deg)}50%{transform:rotate(-28deg)}}
@keyframes omLegB{0%,100%{transform:rotate(-28deg)}50%{transform:rotate(28deg)}}
@keyframes omArmA{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}
@keyframes omArmB{0%,100%{transform:rotate(24deg)}50%{transform:rotate(-24deg)}}
@keyframes omPedal{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes omRow{0%,100%{transform:translateX(0) rotate(0)}50%{transform:translateX(-7px) rotate(-7deg)}}
@keyframes omClimb{0%,100%{transform:translateY(3px)}50%{transform:translateY(-5px)}}
@keyframes omSwim{0%,100%{transform:rotate(0)}50%{transform:rotate(-38deg)}}
@keyframes omKick{0%,100%{transform:rotate(9deg)}50%{transform:rotate(-9deg)}}
@keyframes omSquat{0%,100%{transform:translateY(0)}50%{transform:translateY(9px)}}
@keyframes omPush{0%,100%{transform:translateX(0)}50%{transform:translateX(8px)}}
@keyframes omRoll{0%,100%{transform:translateX(-6px)}50%{transform:translateX(6px)}}
@keyframes omTilt{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(8deg)}}
@keyframes omJump{0%,100%{transform:translateY(0)}30%{transform:translateY(-13px)}55%{transform:translateY(0)}}
.omBob{animation:omBob 1.1s ease-in-out infinite}.omLegA{animation:omLegA .9s ease-in-out infinite;transform-origin:80px 52px}
.omLegB{animation:omLegB .9s ease-in-out infinite;transform-origin:80px 52px}
.omArmA{animation:omArmA .9s ease-in-out infinite;transform-origin:80px 34px}
.omArmB{animation:omArmB .9s ease-in-out infinite;transform-origin:80px 34px}
.omPedal{animation:omPedal 1.2s linear infinite;transform-origin:78px 68px}
.omRow{animation:omRow 1.6s ease-in-out infinite;transform-origin:74px 56px}
.omClimb{animation:omClimb 1.4s ease-in-out infinite}.omSwim{animation:omSwim 1.3s ease-in-out infinite;transform-origin:56px 44px}
.omKick{animation:omKick .7s ease-in-out infinite;transform-origin:92px 48px}
.omSquat{animation:omSquat 1.8s ease-in-out infinite}.omPush{animation:omPush 1.5s ease-in-out infinite}
.omRoll{animation:omRoll 1.8s ease-in-out infinite}.omTilt{animation:omTilt 1.6s ease-in-out infinite;transform-origin:80px 56px}
.omJump{animation:omJump 1.2s ease-in-out infinite}
@media(prefers-reduced-motion:reduce){.omBox *{animation:none!important}}`;
  document.head.appendChild(st);

  /* omino base in piedi: testa, tronco, braccia/gambe animate a pendolo */
  const stand = (armCls, legCls, extra) => `
    <g class="omBob"><circle class="omHead" cx="80" cy="24" r="8"/>
    <path class="omFig" d="M80 32 L80 52"/>
    <g class="${armCls || 'omArmA'}"><path class="omFig" d="M80 36 L66 50"/></g>
    <g class="${armCls === 'omArmB' ? 'omArmA' : 'omArmB'}"><path class="omFig" d="M80 36 L94 50"/></g>
    <g class="${legCls || 'omLegA'}"><path class="omFig" d="M80 52 L70 74"/></g>
    <g class="${legCls === 'omLegB' ? 'omLegA' : 'omLegB'}"><path class="omFig" d="M80 52 L90 74"/></g>${extra || ''}</g>`;
  const ground = '<path class="omGnd" d="M18 78 L142 78"/>';
  const ART = {
    bici: ground + `<circle class="omProp" cx="52" cy="68" r="11"/><circle class="omProp" cx="106" cy="68" r="11"/>
      <path class="omProp" d="M52 68 L78 68 L70 48 M78 68 L100 50 L106 68 M64 46 L76 46 M98 44 L104 44"/>
      <g class="omBob"><circle class="omHead" cx="76" cy="20" r="8"/><path class="omFig" d="M76 28 L70 46 M76 32 L100 44"/>
      <g class="omPedal"><path class="omFig" d="M70 46 L78 68 M70 46 L62 60"/></g></g>`,
    corsa: ground + stand(), camminata: ground + stand(), generico: ground + stand(),
    scale: `<path class="omGnd" d="M24 78 L64 78 L64 62 L104 62 L104 46 L140 46"/>` + stand(),
    vogatore: `<path class="omGnd" d="M20 74 L140 74"/><path class="omProp" d="M118 74 L128 52 L138 74 M40 66 L118 66"/>
      <g class="omRow"><circle class="omHead" cx="66" cy="34" r="8"/><path class="omFig" d="M66 42 L74 58 L104 62 M68 46 L96 54 M74 58 L52 66"/></g>`,
    arrampicata: `<path class="omProp" d="M52 84 L76 8 M108 84 L84 8 M60 62 L100 62 M66 40 L94 40"/>
      <g class="omClimb"><circle class="omHead" cx="80" cy="26" r="8"/><path class="omFig" d="M80 34 L80 52"/>
      <g class="omArmA"><path class="omFig" d="M80 38 L64 26"/></g><g class="omArmB"><path class="omFig" d="M80 38 L96 26"/></g>
      <g class="omLegA"><path class="omFig" d="M80 52 L66 68"/></g><g class="omLegB"><path class="omFig" d="M80 52 L94 68"/></g></g>`,
    circuito: ground + `<g class="omJump"><circle class="omHead" cx="80" cy="24" r="8"/><path class="omFig" d="M80 32 L80 52 M80 36 L62 24 M80 36 L98 24 M80 52 L68 74 M80 52 L92 74"/></g>`,
    libero: `<path class="omProp" d="M14 62 q12-7 24 0 t24 0 t24 0 t24 0 t24 0"/>
      <circle class="omHead" cx="48" cy="42" r="8"/><path class="omFig" d="M54 46 L94 50"/>
      <g class="omSwim"><path class="omFig" d="M56 44 L38 30"/></g>
      <g class="omKick"><path class="omFig" d="M94 50 L118 44 M94 50 L118 56"/></g>`,
    dorso: `<path class="omProp" d="M14 62 q12-7 24 0 t24 0 t24 0 t24 0 t24 0"/>
      <circle class="omHead" cx="48" cy="48" r="8"/><path class="omFig" d="M54 50 L94 52"/>
      <g class="omSwim"><path class="omFig" d="M56 48 L42 32"/></g>
      <g class="omKick"><path class="omFig" d="M94 52 L118 46 M94 52 L118 58"/></g>`,
    rana: `<path class="omProp" d="M14 64 q12-7 24 0 t24 0 t24 0 t24 0 t24 0"/>
      <circle class="omHead" cx="52" cy="40" r="8"/><path class="omFig" d="M58 44 L92 50 M58 46 L40 54"/>
      <g class="omKick"><path class="omFig" d="M92 50 L108 40 L122 50 M92 50 L108 60 L122 54"/></g>`,
    polso: ground + `<circle class="omHead" cx="64" cy="24" r="8"/><path class="omFig" d="M64 32 L64 52 M64 52 L54 74 M64 52 L74 74"/>
      <g class="omRoll"><path class="omFig" d="M64 38 L96 52"/><circle class="omProp" cx="102" cy="56" r="7"/></g>`,
    dita: ground + `<circle class="omHead" cx="64" cy="24" r="8"/><path class="omFig" d="M64 32 L64 52 M64 52 L54 74 M64 52 L74 74"/>
      <g class="omTilt"><path class="omFig" d="M64 38 L94 44 M94 44 L102 36 M94 44 L104 46 M94 44 L100 54"/></g>`,
    anca: ground + `<circle class="omHead" cx="72" cy="24" r="8"/>
      <g class="omTilt"><path class="omFig" d="M72 32 L78 52 M72 36 L56 48 M72 36 L90 44"/></g>
      <path class="omFig" d="M78 52 L76 76"/><g class="omLegA"><path class="omFig" d="M78 52 L98 64"/></g>`,
    foam: `<path class="omGnd" d="M16 76 L144 76"/><ellipse class="omProp" cx="82" cy="68" rx="26" ry="8"/>
      <g class="omRoll"><circle class="omHead" cx="46" cy="52" r="8"/><path class="omFig" d="M52 56 L88 62 L118 70 M56 58 L44 72"/></g>`,
    bolster: `<path class="omGnd" d="M16 76 L144 76"/><ellipse class="omProp" cx="86" cy="66" rx="30" ry="10"/>
      <circle class="omHead" cx="42" cy="58" r="8"/><path class="omFig" d="M48 60 L92 58 L124 70 M50 62 L34 50"/></g>`,
    gastro: `<path class="omProp" d="M104 78 L104 22"/><circle class="omHead" cx="78" cy="24" r="8"/>
      <path class="omFig" d="M78 32 L80 52 M78 38 L102 34"/><g class="omTilt"><path class="omFig" d="M80 52 L64 76"/></g>
      <path class="omFig" d="M80 52 L92 74"/>` + ground,
    taccopunta: ground + `<g class="omBob"><circle class="omHead" cx="80" cy="24" r="8"/><path class="omFig" d="M80 32 L80 52 M80 36 L66 50 M80 36 L94 50 M80 52 L72 74 M80 52 L90 70 L98 76"/></g>`,
    hang: `<path class="omProp" d="M34 16 L126 16"/><g class="omClimb"><circle class="omHead" cx="80" cy="38" r="8"/>
      <path class="omFig" d="M80 46 L80 64 M80 48 L66 18 M80 48 L94 18 M80 64 L72 82 M80 64 L88 82"/></g>`,
    squat: ground + `<g class="omSquat"><circle class="omHead" cx="80" cy="24" r="8"/><path class="omFig" d="M80 32 L80 52 M80 38 L98 44 M80 38 L62 44 M80 52 L66 66 L64 76 M80 52 L94 66 L96 76"/></g>`,
    spinta: ground + `<g class="omPush"><circle class="omHead" cx="62" cy="26" r="8"/><path class="omFig" d="M62 34 L70 52 M70 52 L58 74 M70 52 L82 74 M64 38 L92 38"/></g>`,
    trazione: `<path class="omProp" d="M34 14 L126 14"/><g class="omClimb"><circle class="omHead" cx="80" cy="34" r="8"/>
      <path class="omFig" d="M80 42 L80 60 M80 44 L64 16 M80 44 L96 16 M80 60 L72 80 M80 60 L88 80"/></g>`,
    stretch: ground + `<circle class="omHead" cx="80" cy="26" r="8"/><g class="omTilt"><path class="omFig" d="M80 34 L86 52 M80 38 L62 30 M80 38 L98 46"/></g>
      <path class="omFig" d="M86 52 L72 74 M86 52 L96 74"/>`
  };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function html(e, big) {
    const p = patternFor(e);
    return `<span class="omBox${big ? ' omBig' : ''}" role="img" aria-label="Mini video esecuzione: ${esc(e && e.name)}">` +
      `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[p] || ART.generico}</svg>` +
      (big ? `<span class="omNm">${esc(e && e.name)}</span>` : '') + `</span>`;
  }
  window.OMINO = { has, html, patternFor, isYT, isOm };
})();
