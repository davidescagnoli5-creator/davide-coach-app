// Mirko 23/12 (Coach Plus, Pixel): barra a sinistra/destra/in basso/nascosta senza coprire la pagina, etichette e riquadri interi anche
// su schermi stretti, tasti in alto tutti uguali con i numeri dentro la barra, «Scarica l'app Meridian» nel menu ☰ del browser.
// node tools/screens/mirko-2312.js [cartella]
const { serve, page, fx } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const SEC = ['oggi', 'integrazione', 'nutrizione', 'allenamento', 'progressi', 'messaggi', 'agenda', 'idee', 'profilo'];
// un tema con barra blu acceso e testo nero sui pulsanti: il testo della barra deve restare leggibile
const PREFS = { theme: { mode: 'light', bg: '#ffffff', blk: '#0000ff', blu: '#1572e8', ice: '#e7f1fd', txOnacc: '#000000', el: {}, txW: {} }, navMode: 'gruppi',
  navEdit: { side: { vis: {}, items: [], order: [] }, tabs: { vis: {}, items: [], order: ['oggi', 'idee', 'nutrizione', 'integrazione', 'messaggi', 'allenamento', 'profilo', 'mappa'].map(k => 'k:' + k).concat('more', 'bell', 'nvCfg') } } };
const measure = () => {
  const B = document.body.classList, T = document.getElementById('tabs').getBoundingClientRect(), M = document.getElementById('mobTop').getBoundingClientRect(), hid = B.contains('nv-h');
  const L = B.contains('nv-l') && !hid ? T.right : 0, R = B.contains('nv-r') && !hid ? T.left : innerWidth;
  const scr = e => { for (let a = e.parentElement; a && a.tagName !== 'MAIN'; a = a.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(a).overflowX)) return true; return false; };
  const nm = e => (e.id ? '#' + e.id : e.tagName + '.' + String(e.className).slice(0, 24)) + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right);
  const cov = [...document.querySelectorAll('main .view.on *')].filter(e => { if (!e.offsetParent || e instanceof SVGElement || scr(e) || getComputedStyle(e).position === 'fixed') return false; const q = e.getBoundingClientRect(); return q.width > 1 && q.height > 1 && (q.left < L - 1 || q.right > R + 1); }).map(nm);
  const out = [...document.querySelectorAll('.hm-t *')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), t = e.closest('.hm-t').getBoundingClientRect(); return e.offsetParent && q.width && q.right > t.right + 1; }).map(e => e.textContent.slice(0, 20));
  return { cov: cov.slice(0, 4), out, wide: document.documentElement.scrollWidth - innerWidth, gap: hid || B.contains('nv-b') ? 0 : Math.round(T.top - M.bottom) };
};
(async () => {
  const srv = await serve(9300 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const mk = async (pos, w, prefs, hid) => { const p = await page(b, { role: 'client', w, h: 915, mobile: true, extra: () => ({ messages: [], ...(prefs ? { profiles: fx('client').profiles.map((x, i) => i ? x : { ...x, prefs: { ...(x.prefs || {}), ...prefs } }) } : {}) }) });
    await p.addInitScript(v => localStorage.setItem('dcNav', v), JSON.stringify({ pos, hid: !!hid })); await p.goto(O + '/#oggi'); await p.waitForSelector('.hm-t'); await p.waitForTimeout(1200); return p; };
  const walk = async (pos, w, prefs, hid) => { const p = await mk(pos, w, prefs, hid), tag = `barra ${hid ? 'nascosta ' : ''}${pos} a ${w}px${prefs ? ' (tema blu)' : ''}`, err = [];
    for (const s of SEC) { await p.evaluate(s => { location.hash = s; }, s); await p.waitForTimeout(700); const r = await p.evaluate(measure); if (r.cov.length || r.out.length || r.wide > 0 || r.gap < -1) err.push([s, r]);
      if (s === 'integrazione' || s === 'oggi') await p.screenshot({ path: `${OUT}/mirko2312-${pos}${hid ? 'h' : ''}-${w}${prefs ? 'b' : ''}-${s}.png` }); }
    ok(!err.length, tag + ': niente coperto, tagliato o fuori schermo in ' + SEC.length + ' sezioni', err);
    if (prefs) { const c = await p.evaluate(() => { const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        return [...document.querySelectorAll('#tabs>a')].filter(a => a.offsetParent).map(a => { const l = a.querySelector('.tabL') || a, bg = getComputedStyle(a).backgroundColor, f = lum(getComputedStyle(l).color), k = lum(/, 0\)$/.test(bg) ? getComputedStyle(document.getElementById('tabs')).backgroundColor : bg); return [a.textContent.trim(), +((Math.max(f, k) + .05) / (Math.min(f, k) + .05)).toFixed(1)]; }).filter(x => x[1] < 3); });
      ok(!c.length, tag + ': scritte della barra leggibili', c); }
    await p.context().close(); };
  await Promise.all([walk('l', 412, PREFS), walk('r', 412, PREFS), walk('b', 412, PREFS), walk('l', 320), walk('r', 320), walk('l', 412, null, true),
    (async () => { const p = await mk('b', 412);
      const r = await p.evaluate(() => { const q = [...document.querySelectorAll('#mobTop button')], n = document.createElement('span'); n.className = 'mtB'; n.textContent = '12'; document.querySelector('#mobTop [data-mt=notifiche]').append(n);
        const t = n.getBoundingClientRect(), av = document.querySelector('.mtAv'); av.classList.add('mtPic'); const pic = getComputedStyle(av).borderRadius; av.classList.remove('mtPic'); const o = { form: [...new Set(q.map(x => getComputedStyle(x).borderRadius + '/' + x.offsetWidth + 'x' + x.offsetHeight))], bg: [...new Set(q.map(x => getComputedStyle(x).backgroundColor))], pic, top: t.top }; n.remove(); return o; });
      ok(r.form.length === 1 && r.bg.length === 1 && r.form[0].startsWith(r.pic), 'tasti in alto: stessa forma e stesso fondo, anche con la foto', r); ok(r.top >= 2, 'numero degli avvisi dentro la barra', r);
      await p.evaluate(() => { document.querySelectorAll('.pmC,.instO').forEach(x => x.remove()); document.querySelector('#mobTop [data-mt=menu]').click(); }); const v = p.locator('#mobMenu [data-mm=inst]');
      ok(await v.count() === 1, 'menu ☰: voce «Scarica l\'app Meridian» nel browser'); if (await v.count()) { await v.click(); await p.waitForTimeout(200); } ok(await p.locator('.instO a[data-inst=apk],.instO [data-inst]').count() > 0, 'la voce apre la finestra per riscaricare l\'app');
      await p.evaluate(() => { INSTALLA.close(); window.__NATIVE_APP = { os: 'android' }; document.querySelector('#mobTop [data-mt=menu]').click(); }); ok(await p.locator('#mobMenu [data-mm=inst]').count() === 0, 'dentro l\'app la voce non c\'è'); await p.context().close(); })()]);
  await b.close(); srv.close(); console.log(bad ? bad + ' ERRORI' : 'TUTTO OK'); process.exit(bad ? 1 : 0);
})();
