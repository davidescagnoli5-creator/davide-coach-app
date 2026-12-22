// Federica 22/12 grafiche: doppia ricerca, dark/barre, icone menu, Esci unico,
// Impostazioni nel menu, tendina chiude fuori/sfondo fermo, anonime in Gestione.
const fs = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const read = f => fs.readFileSync(f, 'utf8');
const idx = read('web/index.html'), mob = read('web/mobtop.js'), diary = read('web/diary.js'),
  fb = read('web/feedback.js'), sel = read('web/selectclose.js'), theme = read('web/theme.js');
ok(/--bar:var\(--blk\)/.test(idx) && /nav\.side\{background:var\(--bar\)/.test(idx) && /\.tabs\{[^}]*background:var\(--bar\)/.test(idx), 'barre superiore/inferiore stesso background --bar');
ok(/--mut:light-dark\(#566173,#b8c7dc\)/.test(idx) && /--ink:light-dark\(#0b0d12,#f4f8ff\)/.test(idx), 'tema scuro contrasto testo/secondario leggibile');
ok(/--bar:light-dark/.test(theme) && /Impostazioni e Aspetto/.test(theme), 'tema personalizzato mantiene --bar e Impostazioni');
ok((mob.match(/data-mm="out">Esci/g) || []).length === 1, 'menu telefono un solo Esci');
ok(/data-mm="aspetto" aria-label="Impostazioni e Aspetto"/.test(mob) && />Impostazioni<\/span>/.test(mob), 'Impostazioni nel menu in alto a destra');
ok(!/🔍|💬|🔔|🎨|🤖/.test(mob) && (mob.match(/<svg viewBox/g) || []).length >= 6, 'icone menu stilizzate SVG, niente emoji');
ok(/data-food-picker/.test(diary) && /una sola ricerca/.test(diary) && /q2\.value=q\.value/.test(diary), 'ricerca alimenti singleton e alto/basso sincronizzate');
ok(/dcSelLock/.test(sel) && /pointerdown/.test(sel) && /touchmove/.test(sel) && /closeSel/.test(sel), 'tendina chiude fuori e sfondo fermo');
ok(/selectclose\.js\?v=20261222r282fd/.test(idx), 'selectclose caricato');
ok(/function managementRows/.test(fb) && /_pubOnly/.test(fb) && /anonima nuova: entra anche in Gestione/.test(fb), 'anonime Bacheca incluse in Gestione');
process.exit(fail ? 1 : 0);
