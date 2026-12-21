// r252 (segnalazione Carlo 21/12): il video caricato nell'allenamento deve stare
// a tutta larghezza, non nel riquadro piccolo delle foto: il menu dei 3 puntini
// del player nativo è più largo del riquadro e si apriva tagliato fuori dal
// bordo sinistro del telefono.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => {
  const srv = await serve(8996 + Math.floor(Math.random() * 9)); const o = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const w of [369, 1440]) {
    const p = await page(b, { role: 'client', w, h: 900, mobile: w < 500 });
    await p.goto(o + '/#allenamento'); await p.waitForTimeout(3200);
    // medHtml deve dare al video la classe a tutta larghezza (e non alle foto)
    const src = await p.evaluate(async () => await (await fetch('/train.js')).text());
    ok(/trm\$\{\/\^video/.test(src) && src.includes("' trm-v'"), w + ' medHtml: video caricato con classe trm-v');
    ok(/\.tr-med \.trm-v\{grid-column:1\/-1/.test(src), w + ' CSS: trm-v a tutta riga');
    // misura reale con le classi dell'app: video largo, dentro lo schermo; foto piccola come prima
    const m = await p.evaluate(() => {
      const host = document.querySelector('#tr') || document.body;
      const d = document.createElement('div');
      d.innerHTML = '<div class="tr-med"><div class="trm trm-v"><video controls playsinline></video></div><div class="trm"><img alt=""></div></div>';
      host.appendChild(d);
      const v = d.querySelector('.trm-v').getBoundingClientRect(), f = d.querySelectorAll('.trm')[1].getBoundingClientRect();
      const r = { vw: Math.round(v.width), vl: Math.round(v.left), vr: Math.round(v.right), fw: Math.round(f.width), iw: innerWidth };
      d.remove(); return r;
    });
    ok(m.vw >= Math.min(300, w - 80), w + ' video caricato largo (menu 3 puntini ci sta)', m);
    ok(m.vl >= 0 && m.vr <= m.iw, w + ' video caricato tutto dentro lo schermo', m);
    ok(m.fw < 200, w + ' foto caricata resta riquadro piccolo', m);
    // video nelle note esercizio (bolla messaggio): non deve sbordare dalla bolla/schermo
    const t = await p.evaluate(() => {
      const host = document.querySelector('#tr') || document.body;
      const d = document.createElement('div');
      d.innerHTML = '<div class="tr-msg me"><video class="tr-img" controls playsinline></video></div>';
      host.appendChild(d);
      const v = d.querySelector('video').getBoundingClientRect(), bb = d.querySelector('.tr-msg').getBoundingClientRect();
      const r = { vw: Math.round(v.width), vr: Math.round(v.right), br: Math.round(bb.right), iw: innerWidth };
      d.remove(); return r;
    });
    ok(t.vr <= t.br + 1 && t.vr <= t.iw, w + ' video nelle note dentro bolla e schermo', t);
    ok(!(p._errs || []).length, w + ' nessun errore JS', p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
