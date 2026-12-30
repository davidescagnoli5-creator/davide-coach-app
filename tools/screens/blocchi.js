// Blocchi con nome negli allenamenti (Davide 30/12, idea di Coach Plus), Supabase finto: node tools/screens/blocchi.js  (IMG=1 rifà le schermate delle novità)
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', IMG = process.env.IMG && __dirname + '/../../web/img/novita/', OUT = __dirname + '/out/'; fs.mkdirSync(OUT, { recursive: true });
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const EXS = ['Marcia sul posto', 'Mobilità anche 90/90', 'Squat', 'Stacco rumeno', 'Affondi in camminata', 'Plank', 'Stretching quadricipiti', 'Panca piana'].map((name, k) => ({ id: k + 1, name, muscle: 'Quadricipiti', pro_id: PRO }));
const wk = (sets, reps, load) => ({ sets, reps, load, rpe: 8, rest: '', deload: false, man: true });
const it = (ex, sets, reps, load, o) => ({ ex, sets, reps, rest: 60, load, rpe: '', step: 2.5, note: '', prog: null, pm: ['load'], weeks: [wk(sets, reps, load), wk(sets, reps, load === '' ? '' : load + 5)], ...o });
const now = new Date().toISOString(), row = (id, name, items, o) => ({ id, client_id: CL0, pro_id: PRO, name, note: '', pos: id, weeks: 2, start_date: mon, archived: false, created_at: now, updated_at: now, cycle: { prog: 'Forza gambe' }, items, ...o });
const R = b => ({ blk: b }), RIS = { id: 'r', n: 'Riscaldamento', d: '2 giri senza pausa' }, FOR = { id: 'f', n: 'Forza' }, DEF = { id: 'd', n: 'Defaticamento' };
const plain = () => row(50, 'A · Gambe', [it(1, 1, "5'", ''), it(2, 2, '10', ''), it(3, 4, '6', 80), it(4, 3, '8', 70), it(5, 3, '12', 12), it(7, 1, "2'", '')]);
const blocks = () => row(60, 'B · Gambe a blocchi', [it(1, 1, "5'", '', R(RIS)), it(2, 2, '10', '', R(RIS)), it(3, 4, '6', 80, R(FOR)), it(4, 3, '8', 70, R(FOR)), it(5, 3, '12', 12, { ...R(FOR), note: 'Passo lungo' }), it(7, 1, "2'", '', R(DEF))]);
const L = s => s.map(x => (x.b ? x.b.n : '-') + ':' + x.L.join(',')).join(' | ');
async function mk(b, role, mob, rows, tpl) {
  const p = await page(b, { role, w: mob ? 390 : 1440, h: mob ? 844 : 900, mobile: mob, extra: () => ({ exercises: EXS, workouts: rows, workout_logs: [], messages: [], workout_templates: tpl || [] }) });
  p.setDefaultTimeout(8000); p.errs = []; p.sent = []; p.on('pageerror', e => p.errs.push(String(e.message || e)));
  await p.context().route(/\/rest\/v1\/(workouts|workout_templates)/, async r => { const q = r.request(), m = q.method(); if (m !== 'PATCH' && m !== 'POST') return r.fallback(); const body = JSON.parse(q.postData() || '{}'); p.sent.push({ t: q.url().split('/v1/')[1].split('?')[0], m, body }); const base = rows.find(x => q.url().includes('id=eq.' + x.id)) || { id: 999 }; Object.assign(base, m === 'PATCH' ? body : {}); const one = /vnd\.pgrst\.object/.test(q.headers().accept || ''); const res = { ...base, ...body }; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(one ? res : [res]) }); });
  return p;
}
const shot = async (p, name, img) => { await p.screenshot({ path: OUT + name + '.png' }); if (IMG && img) await p.screenshot({ path: IMG + img, type: 'jpeg', quality: 80 }); };

(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const mob of process.argv[2] ? [process.argv[2] === 'tel'] : [false, true]) { const tag = mob ? 'tel' : 'pc';
    /* ---------- coach ---------- */
    const rows = [plain()], tpl = [{ id: 7, pro_id: PRO, kind: 'workout', name: 'Attivazione core', folder: 'Blocchi', data: { items: [{ ...it(6, 3, "40''", ''), blk: { id: 'old', n: 'Attivazione core' } }], block: { n: 'Attivazione core', d: 'Respira' } } }];
    const p = await mk(b, 'pro', mob, rows, tpl);
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2300);
    // dati puri
    const U = await p.evaluate(() => { const B = window.BLK, x = (e, b) => ({ ex: e, ...(b ? { blk: b } : {}) }), a = { id: 'a', n: 'A' }, c = { id: 'c', n: 'C' }, S = W => B.segs(W).map(s => (s.b ? s.b.n : '-') + s.L.map(i => i.ex).join('')).join('|');
      const W = { items: [x(1), x(2, a), x(3, a), x(4, c), x(5, a)] }, o = {}; o.segs = S(W); o.ids = new Set(B.segs(W).filter(s => s.b).map(s => s.b.id)).size;
      const flat = { items: [x(1), x(2)] }; B.put(flat, B.segs(flat)); o.flat = JSON.stringify(flat);
      const E = { items: [x(1, a)] }; B.remove(E, 0); o.empty = S(E); B.add(E, [x(9)]); o.keptEmpty = S(E); o.round = S(JSON.parse(JSON.stringify(E)));
      const M = { items: [x(1, a), x(2, a), x(3, c)] }; B.step(M, 1, 1); o.step = S(M); B.step(M, 2, 1); o.out = (B.step(M, 2, 1), S(M));
      const f = B.fresh([x(1, { id: 'z', n: 'Z' })]); o.fresh = f[0].blk.id !== 'z'; o.named = S({ items: B.named([x(1), x(2), x(3)], ['Su', 'Su', '']) }); return o; });
    ok(U.segs === '-1|A23|C4|A5' && U.ids === 3, tag + ' stesso id in due punti staccati = due blocchi distinti ' + JSON.stringify(U));
    ok(U.flat === '{"items":[{"ex":1},{"ex":2}]}', tag + ' scheda senza blocchi: dati identici a prima');
    ok(U.empty === 'A' && U.keptEmpty === 'A|-9' && U.round === 'A|-9', tag + ' blocco rimasto vuoto conservato anche dopo salvataggio');
    ok(U.step === 'A1|C23' && U.fresh && U.named === 'Su12|-3', tag + ' ↓ al bordo entra nel blocco dopo; copie con id nuovo; nomi da Dave raggruppati');
    await p.evaluate(() => document.querySelector('.tr-tabs [data-tab=plans]').click()); await p.waitForTimeout(300);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(700); await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(500);
    ok(await p.locator('.blkR').count() === 0, tag + ' vista programma senza blocchi: nessuna intestazione in più');
    await p.locator('[data-pvopen="50"]').click(); await p.waitForTimeout(600);
    const ed = p.locator('.tr-ov:not(.pgvOv)').last(), top = () => p.locator('.tr-ov').last();
    if (mob) { const rb = ed.getByText('Riduci barra'); if (await rb.count()) await rb.first().click(); }
    const struct = () => p.evaluate(() => { const bx = [...document.querySelectorAll('.tr-ov:not(.pgvOv)')].pop(), nm = r => +r.querySelector('.trNm').textContent.match(/^(\d+)/)[1]; return [...bx.querySelectorAll('.blkS,.blkLo')].map(s => ({ n: s.matches('.blkS') ? s.querySelector('.blkH b').textContent : '-', L: [...s.querySelectorAll('.trNm')].map(x => x.textContent.replace(/^\d+\. | ⇄.*$/g, '').trim().split(' ')[0]).join(',') })).map(x => x.n + ':' + x.L).join(' | '); });
    ok(await ed.locator('.blkS').count() === 0 && await ed.locator('.trAcc').count() === 6, tag + ' editor di una scheda senza blocchi come prima');
    // «Blocco da qui»
    const openEx = async k => { if (await ed.locator(`[data-etog="${k}"]`).getAttribute('aria-expanded') !== 'true') { await ed.locator(`[data-etog="${k}"] .ch`).click(); await p.waitForTimeout(120); } };
    const here = async (k, name, chip) => { await openEx(k); await ed.locator(`[data-blkq="${k}"]`).click(); await top().locator('[data-m=here]').click(); await p.waitForTimeout(100); if (chip) await top().locator(`[data-n="${name}"]`).click(); else await top().locator('#blkI').fill(name); if (k === 0) await top().locator('#blkJ').fill('2 giri senza pausa'); await top().locator('#blkOk').click(); await p.waitForTimeout(200); };
    await here(0, 'Riscaldamento', true); await here(2, 'Forza', true); await here(5, 'Defaticamento');
    ok(await struct() === 'Riscaldamento:Marcia,Mobilità | Forza:Squat,Stacco,Affondi | Defaticamento:Stretching', tag + ' «Blocco da qui» ×3 → ' + await struct());
    ok(/2 esercizi · 3 serie/.test(await ed.locator('.blkS small').first().textContent()), tag + ' intestazione con esercizi e serie → ' + await ed.locator('.blkS small').first().textContent());
    await ed.locator('.blkS').first().scrollIntoViewIfNeeded(); await shot(p, `blk-${tag}-editor-aperto`);
    // apri/chiudi con un clic
    for (const k of [0, 1, 2]) { await ed.locator('.blkH .g').nth(k).click(); await p.waitForTimeout(80); }
    ok(await ed.locator('.blkB').count() === 0 && await ed.locator('.trAcc').count() === 0, tag + ' blocchi chiusi con un clic');
    await ed.locator('.blkS').first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(IMG ? 3500 : 0); await shot(p, `blk-${tag}-editor-chiuso`, mob && 'blocchi-coach.jpg');
    // trascina un blocco intero dall'intestazione
    const drag = async (from, toY) => { await p.waitForTimeout(350); const r = await from.boundingBox(), x = r.x + 60, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(460); const y1 = await toY(); for (let q = 1; q <= 8; q++) { await p.mouse.move(x, y + (y1 - y) * q / 8); await p.waitForTimeout(25); } if (process.env.DBG) await p.screenshot({ path: OUT + 'blk-drag.png' }); await p.mouse.up(); await p.waitForTimeout(420); };
    await ed.locator('.blkH').nth(2).evaluate(e => e.scrollIntoView({ block: 'center' }));
    const mid = l => async () => { const r = await l.boundingBox(); return r.y + r.height / 2; }, low = l => async () => { const r = await l.boundingBox(); return r.y + r.height - 6; };
    await drag(ed.locator('.blkH').nth(2), async () => (await ed.locator('.blkS').nth(0).boundingBox()).y + 4);
    ok(/^Defaticamento: \| Riscaldamento: \| Forza:/.test(await struct()), tag + ' blocco trascinato in cima → ' + await struct());
    if (await ed.locator('[data-ph=undo]').count()) { await ed.locator('[data-ph=undo]').first().click(); await p.waitForTimeout(200); ok(/^Riscaldamento: \| Forza: \| Defaticamento:/.test(await struct()), tag + ' «Annulla» rimette l\'ordine → ' + await struct()); }
    // riapri e trascina un esercizio in un altro blocco
    for (const k of [0, 1, 2]) { await ed.locator('.blkH .g').nth(k).click(); await p.waitForTimeout(80); } if (await ed.locator('#wAll').textContent() === 'Chiudi tutti gli esercizi') { await ed.locator('#wAll').click(); await p.waitForTimeout(150); }
    await ed.locator('.blkS').nth(2).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150);
    await drag(ed.locator('.trAcc').nth(4), low(ed.locator('.trAcc').nth(5)));
    ok(await struct() === 'Riscaldamento:Marcia,Mobilità | Forza:Squat,Stacco | Defaticamento:Stretching,Affondi', tag + ' esercizio trascinato in un altro blocco → ' + await struct());
    // frecce, menu del blocco, blocco vuoto, carica salvato
    await openEx(5); await ed.locator('[data-up="5"]').click(); await p.waitForTimeout(100); await ed.locator('[data-up="4"]').click(); await p.waitForTimeout(100);
    ok(await struct() === 'Riscaldamento:Marcia,Mobilità | Forza:Squat,Stacco,Affondi | Defaticamento:Stretching', tag + ' ↑ ↑ lo riporta in Forza → ' + await struct());
    await ed.locator('[data-blknew]').click(); await p.waitForTimeout(100); await shot(p, `blk-${tag}-nuovo`); await top().locator('[data-m=load]').click(); await p.waitForTimeout(400);
    ok(/Attivazione core/.test(await top().textContent()) && /Plank/.test(await top().textContent()), tag + ' blocchi salvati elencati con i loro esercizi'); await top().locator('[data-t="7"]').click(); await p.waitForTimeout(250);
    ok(/Attivazione core:Plank$/.test(await struct()), tag + ' blocco salvato caricato → ' + await struct());
    await ed.locator('[data-blknew]').click(); await top().locator('[data-m=new]').click(); await top().locator('#blkI').fill('Cardio'); await top().locator('#blkOk').click(); await p.waitForTimeout(200);
    ok(/Cardio:$/.test(await struct()) && /il cliente non lo vede/.test(await ed.locator('.blkV').textContent()), tag + ' blocco vuoto creato in fondo');
    const menu = async (k, m) => { await ed.locator('[data-blkm]').nth(k).click(); await p.waitForTimeout(80); await top().locator(`[data-m=${m}]`).click(); await p.waitForTimeout(150); };
    await drag(ed.locator('.trAcc').last(), mid(ed.locator('.blkS').last())); ok(/Attivazione core: \| Cardio:Plank$/.test(await struct()), tag + ' trascinato in un blocco vuoto → ' + await struct());
    await menu(3, 'del'); await menu(1, 'dup'); ok(/Forza \(copia\):Squat,Stacco,Affondi/.test(await struct()), tag + ' duplica → ' + await struct()); await menu(2, 'del');
    await menu(1, 'save'); await top().locator('#blkOk').click(); await p.waitForTimeout(300); const T = p.sent.filter(x => x.t === 'workout_templates').pop();
    ok(T && T.body.folder === 'Blocchi' && T.body.kind === 'workout' && T.body.data.block.n === 'Forza' && T.body.data.items.length === 3 && T.body.data.items.every(i => i.blk.n === 'Forza'), tag + ' «Salva come modello» scrive il blocco tra i modelli');
    await menu(3, 'free'); ok(/-:Plank$/.test(await struct()) , tag + ' «Sciogli il blocco» lascia l\'esercizio → ' + await struct());
    const n0 = p.sent.length; await ed.locator('#wS').click(); await p.waitForTimeout(600); const W = p.sent.slice(n0).filter(x => x.t === 'workouts').pop();
    ok(W && L(await p.evaluate(i => BLK.segs({ items: i }).map(s => ({ b: s.b, L: s.L.map(y => y.ex) })), W.body.items)) === 'Riscaldamento:1,2 | Forza:3,4,5 | Defaticamento:7 | -:6', tag + ' salvataggio con i blocchi giusti');
    ok(W && W.body.items[2].weeks.length === 2 && W.body.items[2].weeks[1].load === 85 && W.body.items[0].blk.d === '2 giri senza pausa', tag + ' settimane, carichi e nota intatti');
    await p.waitForTimeout(400); ok(await p.locator('.pgvOv .blkR').count() >= 3 && /Forza\s*3 esercizi/.test(await p.locator('.pgvOv').textContent()), tag + ' vista programma con i blocchi'); await p.waitForTimeout(IMG ? 3500 : 0); await shot(p, `blk-${tag}-programma`, mob && 'blocchi-pdf.jpg');
    // PDF vero
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('[data-pv=pdf]').click()]); const f = OUT + `blk-${tag}.pdf`; await dl.saveAs(f); const pdf = fs.readFileSync(f, 'latin1');
    ok(/\.pdf$/.test(dl.suggestedFilename()) && pdf.startsWith('%PDF-1.4') && /\(Riscaldamento\)/.test(pdf) && /\(3 esercizi\)/.test(pdf) && /85 kg/.test(pdf), tag + ' PDF scaricato con blocchi, numero di esercizi e carichi: ' + dl.suggestedFilename());
    // tabella del programma e modelli
    await p.evaluate(c => PLANTAB.open(c, 'Prova', 'wk'), CL0); await p.waitForTimeout(900); const pt = p.locator('.ptW').last();
    ok(await p.locator('.ptW .blkRow').count() === 3 && await p.locator('[data-ptpdf]').count() === 1, tag + ' tabella «Settimane a confronto» con le righe dei blocchi e il PDF');
    await p.locator('[data-ptm=week]').click(); await p.waitForTimeout(150); ok(await p.locator('.ptBk').count() === 3 && /Forza · 3 esercizi/.test(await pt.textContent()), tag + ' tabella «Una settimana» con i blocchi'); await shot(p, `blk-${tag}-tabella`);
    const tx = await p.evaluate(async () => { const d = document.createElement('div'); document.body.appendChild(d); await WTPL.draw(d, {}); const a = d.textContent; const s = d.querySelector('#wtK'); s.value = 'block'; s.onchange({ target: s }); await new Promise(r => setTimeout(r, 400)); const b = d.textContent; d.remove(); return [a, b]; });
    ok(/Blocco · 1 esercizio/.test(tx[0]) && /Attivazione core/.test(tx[1]), tag + ' Modelli: blocchi salvati con il loro filtro');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + ' nessuno sbordo laterale'); ok(!p.errs.length, tag + ' coach: nessun errore ' + p.errs.join(' | ')); await p.context().close();

    /* ---------- cliente ---------- */
    const c = await mk(b, 'client', mob, [plain(), blocks()]); await c.goto(`${origin}/#allenamento`); await c.waitForTimeout(2300);
    const openWk = async id => { await c.evaluate(i => { sessionStorage.setItem('trOpen', JSON.stringify({ w: i, y: 0 })); }, id); await c.reload(); await c.waitForTimeout(2300); };
    await openWk(50); ok(await c.locator('.tr-tile').count() === 6 && await c.locator('.blkC').count() === 0 && await c.locator('.tr-tiles').count() === 1, tag + ' cliente, scheda senza blocchi come prima');
    await openWk(60); ok(await c.locator('.blkC').count() === 3 && await c.locator('.tr-tile').count() === 6, tag + ' cliente: 3 blocchi, 6 esercizi');
    ok(/Riscaldamento\s*2 esercizi · 0\/3 serie/.test(await c.locator('.blkC').first().textContent()) && /2 giri senza pausa/.test(await c.locator('.blkC').first().textContent()), tag + ' cliente: nome, numero di esercizi, serie e nota');
    await c.locator('.blkC').first().evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 90)); await c.waitForTimeout(200); await shot(c, `blk-${tag}-cliente`, mob && 'blocchi-cliente.jpg');
    await c.locator('[data-blko]').first().click(); ok(!await c.locator('[data-ek="0"]').isVisible() && await c.locator('[data-ek="2"]').isVisible(), tag + ' cliente: blocco chiuso con un tocco'); await openWk(60); ok(!await c.locator('[data-ek="0"]').isVisible(), tag + ' cliente: resta chiuso alla riapertura'); await c.locator('[data-blko]').first().click();
    await c.locator('[data-ek="3"] .ttx').click(); await c.waitForTimeout(400); ok(/Forza · esercizio 2 di 3/.test(await c.locator('.blkT').textContent()) && /Esercizio 4 di 6/.test(await c.locator('.tr-nav').textContent()), tag + ' cliente: dentro l\'esercizio si legge il blocco'); await shot(c, `blk-${tag}-cliente-es`);
    ok(await c.evaluate(() => { const s = document.createElement('div'); s.innerHTML = BLK.cliTiles({ id: 1, items: [{ ex: 1, blk: { id: 'a', n: 'A' } }] }, ['<i></i>'], () => ({ n: 2, d: 2 })); return s.querySelector('.blkC').classList.contains('done') && s.querySelector('.blkN').textContent === '✓'; }), tag + ' cliente: blocco finito con la spunta');
    ok(await c.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + ' cliente: nessuno sbordo laterale'); ok(!c.errs.length, tag + ' cliente: nessun errore ' + c.errs.join(' | ')); await c.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
