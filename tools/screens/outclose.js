// Tocco fuori = chiudi: apre tutte le finestre raggiungibili dai pulsanti di ogni sezione e controlla che
// un clic sullo sfondo le chiuda. Uso: node tools/screens/outclose.js pro 1440 [sezioni] [maxPulsanti]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const [role = 'pro', W = '1440', only = '', MAXB = '30'] = process.argv.slice(2); const w = +W, mob = w < 600;
const findOv = () => { // finestra in primo piano: fixed, quasi a schermo intero, con sfondo velato e un punto "fuori" cliccabile
  const KEEP = '[data-keep-open],.fcW,.fcBub,#fcBtn,.fcPk,.cnMn,.fsx,#dcBgL,#toast,.bnBack,.tabs,.side,#side,#tabs';
  const L = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width >= innerWidth * .9 && r.height >= innerHeight * .8 && !e.closest(KEEP); });
  if (!L.length) return null;
  const o = L.sort((a, b) => (+getComputedStyle(b).zIndex || 0) - (+getComputedStyle(a).zIndex || 0))[0];
  let pt = null; const R = o.getBoundingClientRect();
  for (let gy = 1; gy < 40 && !pt; gy++) for (let gx = 1; gx < 20 && !pt; gx++) { const x = R.left + R.width * gx / 20, y = R.top + R.height * gy / 40; const t = document.elementFromPoint(x, y); if (!t || !(t === o || o.contains(t))) continue; const r = t.getBoundingClientRect(); if (r.width * r.height < R.width * R.height * .8) continue; if ([...t.children].some(c => [...c.getClientRects()].some(q => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1))) continue; pt = { x: Math.round(x), y: Math.round(y) }; }
  o.setAttribute('data-oct', '1');
  const bg = getComputedStyle(o).backgroundColor;
  return { cls: (o.className && o.className.baseVal === undefined ? o.className : o.tagName) + (o.id ? '#' + o.id : ''), pt, bg, txt: (o.innerText || '').trim().slice(0, 50).replace(/\s+/g, ' ') };
};
(async () => { const srv = await serve(9000 + Math.floor(Math.random() * 900)); const port = srv.address().port; const b = await chromium.launch();
  const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, sab: mob ? 48 : 0 });
  if (process.env.NOOC) await p.route(/outclose\.js/, r => r.fulfill({ body: '', contentType: 'text/javascript' })); // confronto: app senza la regola
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.goto(`http://localhost:${port}/#${role === 'pro' ? 'dashboard' : 'oggi'}`); await p.waitForTimeout(3500);
  let secs = await p.evaluate(() => [...new Set([...document.querySelectorAll('#side a[data-k], #tabs a[data-k], nav a[data-k]')].map(a => a.dataset.k))]);
  if (only) secs = only.split(',');
  const PRE = { clienti: 'text=Scheda ›' };
  const res = {}; let fails = 0, opened = 0;
  const cleanup = async sec => { for (let k = 0; k < 4; k++) { const n = await p.evaluate(() => { const o = [...document.querySelectorAll('[data-oct],[data-oct1],.ocC')].filter(e => e.isConnected); o.forEach(e => e.remove()); return o.length; }); if (!n) break; } if (!(await p.evaluate(s => location.hash === '#' + s, sec))) { await p.goto(`http://localhost:${port}/#${sec}`); await p.waitForTimeout(1500); } };
  for (const sec of secs) {
    await p.goto(`http://localhost:${port}/#${sec}`); await p.waitForTimeout(2200);
    if (PRE[sec]) { await p.locator(PRE[sec]).first().click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(1200); }
    const n = Math.min(+MAXB, await p.evaluate(() => { const v = document.querySelector('main') || document.body; const B = [...v.querySelectorAll('button,[role=button],a.btn,.chip')].filter(e => e.offsetParent && !e.closest('#side,#tabs,nav,[data-keep-open]')); B.forEach((e, i) => e.setAttribute('data-ocb', i)); return B.length; }));
    for (let i = 0; i < n; i++) {
      const lab = await p.evaluate(i => { const e = document.querySelector(`[data-ocb="${i}"]`); return e && e.offsetParent ? (e.textContent || e.title || '').trim().slice(0, 30) : null; }, i);
      if (lab === null || /Esci|Elimina|Cancella|Logout|Disconnetti/i.test(lab)) continue;
      await p.locator(`[data-ocb="${i}"]`).click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(700);
      const ov = await p.evaluate(findOv);
      if (ov) {
        opened++;
        let closed = false;
        if (ov.pt) { await p.mouse.click(ov.pt.x, ov.pt.y); await p.waitForTimeout(500); closed = await p.evaluate(() => { const o = document.querySelector('[data-oct]'); return !o || !o.isConnected || !o.getClientRects().length; }); }
        const key = sec + ' | ' + ov.cls;
        if (!res[key]) res[key] = { btn: lab, outside: !!ov.pt, closed, bg: ov.bg, txt: ov.txt };
        if (ov.pt && !closed) { fails++; await p.screenshot({ path: `${__dirname}/out/oc-${role}-${w}-${sec}-${i}.png` }); }
        if (process.env.DEEP && closed) { // secondo livello: finestra aperta da dentro un'altra; il tocco fuori chiude solo quella sopra
          for (let j = 0; j < 14; j++) {
            await cleanup(sec); if (PRE[sec]) await p.locator(PRE[sec]).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(400);
            await p.evaluate(() => { const v = document.querySelector('main') || document.body; [...v.querySelectorAll('button,[role=button],a.btn,.chip')].filter(e => e.offsetParent && !e.closest('#side,#tabs,nav,[data-keep-open]')).forEach((e, i) => e.setAttribute('data-ocb', i)); });
            await p.locator(`[data-ocb="${i}"]`).click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(700);
            const o1 = await p.evaluate(findOv); if (!o1) break;
            const lab2 = await p.evaluate(j => { const o = document.querySelector('[data-oct]'); const B = [...o.querySelectorAll('button,[role=button],a.btn,.chip')].filter(e => e.offsetParent && !/^(×|✕|Chiudi|Annulla)$/.test(e.textContent.trim()) && !/Elimina|Salva|Invia|Assegna|Esci/i.test(e.textContent)); const e = B[j]; if (!e) return null; e.setAttribute('data-ocb2', '1'); return (e.textContent || e.title || '').trim().slice(0, 30); }, j);
            if (lab2 === null) break;
            await p.locator('[data-ocb2]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(700);
            const still = await p.evaluate(() => { const a = document.querySelector('[data-oct]'); if (!a || !a.isConnected) return 0; a.setAttribute('data-oct1', '1'); a.removeAttribute('data-oct'); return 1; });
            if (!still) continue; // il pulsante ha chiuso la finestra (es. apre una sezione)
            const o2 = await p.evaluate(findOv);
            if (!o2 || await p.evaluate(() => !!document.querySelector('[data-oct][data-oct1]'))) { await p.evaluate(() => document.querySelectorAll('[data-oct1]').forEach(e => e.setAttribute('data-oct', '1'))); continue; }
            opened++; let c2 = false, c1 = false;
            if (o2.pt) { await p.mouse.click(o2.pt.x, o2.pt.y); await p.waitForTimeout(500); [c2, c1] = await p.evaluate(() => { const g = s => { const o = document.querySelector(s); return !o || !o.isConnected || !o.getClientRects().length; }; return [g('[data-oct]'), g('[data-oct1]')]; }); }
            const k2 = sec + ' | ' + ov.cls + ' > ' + o2.cls + ' <' + lab2 + '>';
            if (!res[k2]) res[k2] = { btn: lab, outside: !!o2.pt, closed: c2 && !c1, bg: o2.bg, txt: o2.txt };
            if (o2.pt && !(c2 && !c1)) { fails++; await p.screenshot({ path: `${__dirname}/out/oc2-${role}-${w}-${sec}-${i}-${j}.png` }); }
            await p.evaluate(() => document.querySelectorAll('[data-oct1]').forEach(e => e.setAttribute('data-oct', '1')));
          }
        }
      }
      await cleanup(sec);
      if (!(await p.evaluate(() => document.querySelector('[data-ocb]')))) { await p.goto(`http://localhost:${port}/#${sec}`); await p.waitForTimeout(1500); await p.evaluate(() => { const v = document.querySelector('main') || document.body; [...v.querySelectorAll('button,[role=button],a.btn,.chip')].filter(e => e.offsetParent && !e.closest('#side,#tabs,nav,[data-keep-open]')).forEach((e, i) => e.setAttribute('data-ocb', i)); }); }
    }
  }
  for (const [k, v] of Object.entries(res)) console.log((v.outside ? (v.closed ? 'OK  ' : 'KO  ') : 'NOPT') + ' ' + k + ' <' + v.btn + '> bg=' + v.bg + ' «' + v.txt + '»');
  console.log(`${role} ${w}: finestre aperte ${opened}, tipi ${Object.keys(res).length}, non chiuse ${fails}`);
  await b.close(); srv.close(); process.exit(0); })();
