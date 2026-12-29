// Mirko 29/12 (screenshot «Percorso con Davide»): nella Community la descrizione dello spazio andava a capo lettera per lettera tra «Spazi» e «Segna non letto».
// Ogni tipo di conversazione (Generale, spazio, spazio riservato, gruppo), cliente e professionista, telefono, tablet, PC, barra di lato, testo ingrandito.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
const SHOT = process.env.SHOT || '', CL = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0'), at = m => new Date(Date.now() - m * 6e4).toISOString();
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 500) : '')); if (!c) fail++; };
const sp = (id, name, descr, o) => ({ id, pro_id: PRO, name, icon: '💬', descr, parent_id: null, mode: 'open', sort: id, visible: true, comments: true, ...o });
const SP = [sp(18, 'Percorso con Davide', 'Il gruppo di chi segue il percorso: domande, richieste e aggiornamenti'), sp(19, 'Ricette', ''), sp(20, 'Alimentazione e integrazione nella vita di tutti i giorni', 'Uno spazio con una descrizione lunga, scritta per intero, che deve restare leggibile anche sul telefono più stretto'), sp(21, 'Masterclass', 'Lezioni dal vivo riservate a chi le ha acquistate', { access: 'request', lock_preview: true, locked: true })];
const post = (id, o) => ({ id, author_name: 'Luca Neri', author: CL(1), body: 'Messaggio ' + id, created_at: at(60 - id), pro_id: PRO, space_id: null, group_id: null, media: null, media_path: null, media_type: null, pinned: false, ...o });
const G = [{ id: 17, pro_id: PRO, name: 'Percorso con Davide', parent_id: null, visible: true }];
(async () => { const srv = await serve(9100 + Math.floor(Math.random() * 90)), o = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const Q = [['client', 411, 890, '', 1], ['client', 360, 740, '', 1.3], ['client', 390, 844, 'nv-l', 1], ['client', 320, 640, 'nv-l', 1], ['client', 820, 1180, '', 1], ['client', 1440, 900, '', 1], ['pro', 390, 844, '', 1], ['pro', 360, 740, 'nv-l', 1], ['pro', 820, 1180, '', 1], ['pro', 1024, 768, '', 1], ['pro', 1440, 900, '', 1]];
  const one = async ([role, w, h, nav, z]) => {
    const T = `${role} ${w}${nav ? ' barra a sinistra' : ''}${z > 1 ? ' testo ' + z * 100 + '%' : ''} `, mob = w < 900;
    const P = [post(1), ...SP.map((s, i) => post(10 + i, { space_id: s.id })), post(30, { group_id: 17 })];
    const p = await page(b, { role, w, h, mobile: mob, extra: () => ({ com_spaces: SP, com_posts: P, com_comments: [], com_reactions: [], client_groups: G, ...(role === 'client' ? { profiles: [{ id: CL(0), role: 'client', name: 'Alessandra Pallini', pro_id: PRO, prefs: { community: true }, created_at: at(9e4) }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }] } : {}) }) }); p.setDefaultTimeout(12000);
    if (z > 1) await p.addInitScript(z => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{-webkit-text-size-adjust:${z * 100}%!important;text-size-adjust:${z * 100}%!important}`; document.head.appendChild(s); }), z);
    try {
      await p.route(/rest\/v1\/rpc\/(my_spaces|my_groups)/, r => r.fulfill({ json: /my_spaces/.test(r.request().url()) ? SP.map(s => ({ ...s, can_write: !s.locked, can_comment: !s.locked })) : G }));
      await p.goto(o + '/#community'); await p.waitForSelector('#cmBox [data-co]', { state: 'attached' }); await p.waitForTimeout(1200); if (nav) await p.evaluate(n => { document.body.classList.remove('nv-b'); document.body.classList.add(n); }, nav);
      const views = await p.evaluate(() => [...document.querySelectorAll('#cmBox .cmCo [data-co],#cmBox .cmCo [data-cg]')].map(a => a.dataset.cg ? `[data-cg="${a.dataset.cg}"]` : `[data-co="${a.dataset.co}"]`));
      ok(views.length >= 5, T + 'tutte le conversazioni in elenco', views);
      for (const v of views) {
        await p.evaluate(v => { document.querySelectorAll('.pmC,.mpuO').forEach(x => x.remove()); document.querySelector('#cmBox .cmCo ' + v).click(); const a = document.querySelector('#cmBox .cmW.list .cmS a[data-sp]'); if (a) a.click(); }, v); await p.waitForTimeout(350);
        const g = await p.evaluate(() => { const H = document.querySelector('#cmBox .cmF .cmSH'), R = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, hr = R(H);
          const kids = [...H.children].filter(e => e.offsetWidth).map(e => ({ t: e.textContent.slice(0, 24), ...R(e) })), hit = []; kids.forEach((a, i) => kids.slice(i + 1).forEach(c => { if (a.x < c.r - 1 && c.x < a.r - 1 && a.y < c.b - 1 && c.y < a.b - 1) hit.push([a.t, c.t]); }));
          /* parole spezzate: una parola senza spazi non deve stare su più righe */
          const broken = []; H.querySelectorAll('h2,p,button').forEach(e => { const n = document.createTreeWalker(e, 4); let t; while ((t = n.nextNode())) for (const m of t.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); if (new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) broken.push(m[0]); } });
          return { name: H.querySelector('h2').textContent, h: hr.h, hit, broken, out: kids.filter(k => k.r > hr.r + 1 || k.x < hr.x - 1).map(k => k.t), btn2: [...H.querySelectorAll('button')].filter(e => e.offsetWidth && e.offsetHeight > 58).map(e => e.textContent), tw: R(H.querySelector('h2').parentElement).w, cut: [...H.querySelectorAll('h2,p')].some(e => e.scrollWidth > e.clientWidth + 1), back: !!(H.querySelector('.cmBack') || {}).offsetWidth, unr: !!H.querySelector('[data-cm="unr"]'), ov: document.documentElement.scrollWidth - innerWidth }; });
        ok(!g.broken.length && !g.hit.length && !g.out.length && !g.btn2.length && !g.cut && g.tw >= 130 && g.h <= (/^Alim/.test(g.name) ? 340 : 230) && g.ov <= 1 && (!mob || g.back), T + `«${g.name}» ${v} testata leggibile, tasti interi`, g);
        if (v === '[data-co="18"]') ok(g.unr, T + '«Segna non letto» resta', g);
        if (SHOT && /18|"20"|21|cg/.test(v)) await p.screenshot({ path: path.join(SHOT, `testata-${role}-${w}${nav}-${v.replace(/\W/g, '')}.png`) });
      }
      ok(!p._errs, T + 'nessun errore', p._errs);
    } catch (e) { ok(false, T + String(e.message || e).split('\n')[0]); } await p.context().close(); };
  await Promise.all([0, 1, 2].map(async () => { while (Q.length) await one(Q.shift()); }));
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
