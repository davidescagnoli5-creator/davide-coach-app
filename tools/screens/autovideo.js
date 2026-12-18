// Video esercizi nella seduta del cliente (Supabase finto): node tools/screens/autovideo.js
// Riquadri: niente icona, video Drive a tutto riquadro che parte da solo; Prossimo esercizio: titolo in alto, video sotto che parte.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL = '00000000-0000-4000-8000-000000000100';
const VID = fs.readFileSync(process.env.VID || require('path').join(__dirname, 'fixtures/t.webm'));
const EXS = ['Planche Lean', 'Piegamenti sulle braccia a terra', 'Push-Up Spalle', 'Dips su sedia o panca', 'Push-Up Plus', 'Hollow Hold'].map((name, i) => ({ id: i + 1, name, cat: 'Petto', video_url: `https://drive.google.com/file/d/DRV${i + 1}aaaaaaaaaaaaaaaaaaaa/view`, notes: 'Tecnica: scendi controllato e risali spingendo.' }));
const it = ex => ({ ex, sets: 3, reps: '8-10', rest: 60, load: '', rpe: '', step: 2.5, note: 'Corpo rigido', prog: null });
const extra = () => () => ({ exercises: EXS, workouts: [{ id: 50, client_id: CL, pro_id: PRO, name: 'A · Upper', note: '', pos: 0, weeks: 1, start_date: null, archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), cycle: null, items: EXS.map(e => it(e.id)) }] });
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, tag] of [[390, 844, 'tel'], [820, 1180, 'tablet']]) {
    const p = await page(b, { role: 'client', w, h, mobile: true, extra: extra() });
    const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    let vreq = 0;
    await p.context().route(/\/v\/DRV/, r => { vreq++; r.fulfill({ status: 200, contentType: 'video/webm', body: VID }); });
    await p.context().route(/drive\.google\.com\/thumbnail/, r => r.fulfill({ status: 404, body: '' }));
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    for (let n = 0; n < 3 && await p.locator('.pmC [data-go=""]').count(); n++) { await p.locator('.pmC [data-go=""]').first().click(); await p.waitForTimeout(300); }
    const card = p.locator('[data-w="50"]').first();
    if (await card.count()) await card.click(); else await p.locator('#trTree button').first().click();
    await p.waitForTimeout(800);
    await p.locator('.tr-tile').first().scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);
    const T = await p.evaluate(() => [...document.querySelectorAll('.tr-tile .tim')].map(t => { const r = t.getBoundingClientRect(), v = t.querySelector('.xvD video'), vr = v && v.getBoundingClientRect(); return { emoji: t.textContent.includes('🏋'), vis: r.top < innerHeight && r.bottom > 0, play: !!(v && !v.paused && v.currentTime > 0), full: !!(vr && Math.abs(vr.height - r.height) < 2 && Math.abs(vr.width - r.width) < 2) }; }));
    ok(T.length === 6 && T.every(x => !x.emoji), tag + ' riquadri senza icona omino');
    const vis = T.filter(x => x.vis);
    ok(vis.length && vis.slice(0, 4).every(x => x.play && x.full), tag + ` video a tutto riquadro che partono da soli (${vis.filter(x => x.play).length}/${vis.length} visibili)`);
    ok(T.filter(x => !x.vis).every(x => !x.play), tag + ' i riquadri fuori schermo non scaricano/riproducono');
    await p.screenshot({ path: `${__dirname}/out/av-${tag}-riquadri.png` });
    // apro il primo e premo Prossimo esercizio
    await p.locator('.tr-tile').first().locator('.ttx').click(); await p.waitForTimeout(1200);
    let top = await p.evaluate(() => document.querySelector('.tr-ex[data-k="0"] h3').getBoundingClientRect().top);
    ok(top >= 0 && top < 130, tag + ' aprendo un esercizio il titolo è in alto (' + Math.round(top) + ' px)');
    await p.locator('.tr-ex[data-k="0"] [data-go="1"].btn').click(); await p.waitForTimeout(2500);
    const D = await p.evaluate(() => { const ex = document.querySelector('.tr-ex[data-k="1"]'), h = ex.querySelector('h3').getBoundingClientRect(), v = ex.querySelector('video.xdv'), vr = v.getBoundingClientRect(); return { top: h.top, vTop: vr.top, vBot: vr.bottom, ih: innerHeight, play: !v.paused && v.currentTime > 0, muted: v.muted, txt: ex.querySelector('h3').textContent }; });
    ok(D.txt.includes('Piegamenti') && D.top >= 0 && D.top < 130, tag + ' Prossimo esercizio: titolo «' + D.txt + '» in alto (' + Math.round(D.top) + ' px), non in cima alla pagina');
    ok(D.vTop > D.top && D.vBot <= D.ih, tag + ` video subito sotto e tutto a vista (${Math.round(D.vTop)}-${Math.round(D.vBot)} di ${D.ih})`);
    ok(D.play && D.muted, tag + ' video dell\'esercizio parte da solo, muto, senza toccarlo');
    await p.screenshot({ path: `${__dirname}/out/av-${tag}-prossimo.png` });
    // tutti gli esercizi: torna al riquadro
    await p.locator('.tr-ex[data-k="1"] [data-go="-1"]').click(); await p.waitForTimeout(600);
    ok(await p.locator('.tr-tiles').isVisible(), tag + ' Tutti gli esercizi torna ai riquadri');
    // tocco sul video del riquadro (r194, Davide 18/12): apre l'esercizio con il video che parte da solo e la descrizione tecnica
    await p.locator('.tr-tile .tim').first().click(); await p.waitForTimeout(2500);
    const T2 = await p.evaluate(() => { const ex = [...document.querySelectorAll('.tr-ex')].find(x => !x.hidden && x.offsetParent), v = ex && ex.querySelector('video.xdv'); return { play: !!(v && !v.paused && v.currentTime > 0), tech: !!(ex && ex.querySelector('.tr-tech')) }; });
    ok(T2.play && T2.tech, tag + ' tocco sul video del riquadro: esercizio aperto, video che parte da solo e descrizione tecnica');
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS ' + errs.slice(0, 2).join(' | '));
    console.log('    richieste video', vreq); await p.close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
