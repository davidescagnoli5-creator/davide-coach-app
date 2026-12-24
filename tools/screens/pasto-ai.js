// r305 (Davide 24/12): foto e vocale nel pasto del Piano, nel Diario e negli extra. L'AI stima, il cliente corregge, poi si salva.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const SHOT = process.env.SHOT || '', IMG = path.join(__dirname, '../../web/img/prova-pasto.jpg'), CID = '00000000-0000-4000-8000-000000000100';
const EST = { ok: true, food: true, title: 'Pizza e birra', conf: 'media', min: 830, max: 1390, doubts: 'Il peso della pizza è stimato.', ask: 'La birra era media o piccola?', heard: 'In pizzeria ho mangiato una margherita e una birra medica', fix: [{ da: 'medica', a: 'media' }], model: 'x', tot: { kcal: 1111, p: 38, c: 187, f: 18 },
  items: [{ name: 'Pizza margherita', st: 'pronto', g: 350, per100: { kcal: 271, p: 10, c: 48, f: 5 }, src: 'crea', code: 'crea:1' }, { name: 'Birra media', st: 'pronto', g: 400, per100: { kcal: 41, p: .4, c: 3.5, f: 0 }, src: 'ai' }] };
(async () => {
  const srv = await serve(9021 + Math.floor(Math.random() * 9)), o = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const mk = async (w, opt = {}) => { // diario in memoria: insert, update e delete come PostgREST
    const DB = opt.db || [], log = { ai: [], up: [], rm: [], ins: [], del: [], patch: [] };
    const p = await page(b, { role: opt.role || 'client', w, h: 900, mobile: w < 500 }); await p.context().grantPermissions(['microphone'], { origin: o });
    const c = p.context();
    await c.route(/\/rest\/v1\/food_diary/, async r => { const q = r.request(), u = new URL(q.url()), g = k => u.searchParams.get(k), f = x => ['id', 'day', 'meal', 'kind', 'client_id'].every(k => { const v = g(k); if (!v) return true; if (v.startsWith('eq.')) return String(x[k]) === v.slice(3); if (v.startsWith('in.')) return v.slice(4, -1).split(',').map(z => z.replace(/"/g, '')).includes(String(x[k])); return true; }), one = (q.headers().accept || '').includes('pgrst.object');
      if (q.method() === 'POST') { if (opt.failIns && opt.failIns()) return r.fulfill({ status: 500, json: { message: 'rete' } }); const x = { id: 100 + DB.length, created_at: new Date().toISOString(), ...q.postDataJSON() }; DB.push(x); log.ins.push(x); return r.fulfill({ status: 201, json: one ? x : [x] }); }
      if (q.method() === 'DELETE') { const L = DB.filter(f); L.forEach(x => { log.del.push(x); DB.splice(DB.indexOf(x), 1); }); return r.fulfill({ json: L }); }
      if (q.method() === 'PATCH') { DB.filter(f).forEach(x => { Object.assign(x, q.postDataJSON()); log.patch.push(x); }); return r.fulfill({ json: one ? DB.filter(f)[0] : DB.filter(f) }); }
      return r.fulfill({ json: one ? DB.filter(f)[0] || null : DB.filter(f) }); });
    await c.route(/\/storage\/v1\//, async r => { const u = r.request().url(), m = r.request().method(); if (/\/object\/sign\/media/.test(u) && m === 'POST') return r.fulfill({ json: { signedURL: '/object/sign/media/x.jpg?token=1' } }); if (m === 'GET') return r.fulfill({ path: IMG, contentType: 'image/jpeg' }); if (m === 'DELETE') { log.rm.push(...(r.request().postDataJSON().prefixes || [])); return r.fulfill({ json: [] }); } log.up.push(decodeURIComponent(u.split('/object/media/')[1] || '')); return r.fulfill({ json: { Key: 'x', Id: '1' } }); });
    await c.route('**/api/coach', async r => { const j = r.request().postDataJSON() || {}; if (j.mode !== 'meal') return r.fulfill({ json: {} }); log.ai.push(j); await new Promise(z => setTimeout(z, 250)); const a = opt.ai ? opt.ai(log.ai.length) : null; return a ? r.fulfill(a) : r.fulfill({ json: { ...EST, heard: j.audio || j.heard ? EST.heard : '' } }); });
    await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove()));
    return { p, DB, log, close: () => c.close() };
  };
  const txt = p => p.evaluate(() => (document.querySelector('.pfvO') || {}).innerText || ''), tap = (p, s) => p.evaluate(s => { const x = document.querySelector(s); if (!x) throw new Error('manca ' + s); x.click(); }, s);
  const diario = p => p.evaluate(() => [...document.querySelectorAll('#nSeg button')].find(x => x.textContent.trim() === 'Diario').click()).then(() => p.waitForTimeout(900));
  const shot = async (p, n) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, n + '.png') }); };
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  const flow = async w => {
    const planRow = { id: 7, client_id: CID, day: today, meal: 'Pranzo', kind: 'plan', name: 'Come da piano', note: '', kcal: 650, p: 45, c: 70, f: 18, data: { src: 'pv', mi: 1 }, created_at: new Date().toISOString() };
    let failing = true; const t = await mk(w, { db: [planRow], failIns: () => failing }), { p, DB, log } = t;
    /* Piano */
    await p.evaluate(() => { const x = [...document.querySelectorAll('#meals *')].find(y => /^Pranzo/.test(y.textContent.trim()) && y.closest('summary,[data-open],button,h3')); if (!document.querySelector('.mtk[data-mtk="1"]') && x) x.closest('summary,[data-open],button,h3').click(); }); await p.waitForTimeout(500);
    ok(await p.evaluate(() => { const m = document.querySelector('.mtk[data-mtk="1"]'); return m && [...m.querySelectorAll('[data-mtkai]')].map(x => x.textContent).join('|'); }) === '📷 Foto|🎤 Vocale', w + ' Piano: Foto e Vocale nel pasto');
    await p.evaluate(() => document.querySelector('.mtk[data-mtk="1"]').scrollIntoView({ block: 'center' })); await shot(p, w + '-1-piano');
    await tap(p, '.mtk[data-mtk="1"] [data-mtkai="foto"]'); await p.waitForTimeout(500);
    await tap(p, '.pfvO [data-a="calc"]'); await p.waitForTimeout(200); ok(/Aggiungi una foto/.test(await txt(p)) && !log.ai.length, w + ' senza foto né voce non chiama l\'AI');
    await p.setInputFiles('.pfvO [data-gal]', [IMG, IMG]); await p.waitForTimeout(700);
    ok(await p.evaluate(() => document.querySelectorAll('.pfvO .ph').length) === 2, w + ' due foto dalla galleria'); await tap(p, '.pfvO [data-rm="1"]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.querySelectorAll('.pfvO .ph').length) === 1, w + ' una foto tolta');
    await p.click('.pfvO [data-vo]'); await p.waitForTimeout(1600); ok(/Ferma/.test(await txt(p)), w + ' il vocale registra a tocco singolo'); await p.waitForTimeout(400); await p.click('.pfvO [data-vo]'); await p.waitForTimeout(600);
    ok(await p.evaluate(() => !!document.querySelector('.pfvO .pfvA audio')), w + ' vocale riascoltabile'); await shot(p, w + '-2-foto-vocale');
    await tap(p, '.pfvO [data-a="calc"]'); await p.waitForTimeout(120); ok(/Ascolto il vocale/.test(await txt(p)), w + ' attesa dichiarata'); await p.waitForTimeout(1100);
    const a = log.ai[0] || {}; ok(a.images && a.images.length === 1 && a.images[0].length > 1000 && a.audio.length > 500 && /audio/.test(a.mime) && a.meal === 'Pranzo' && (a.plan || []).some(x => /Riso/.test(x.name)), w + ' all\'AI arrivano foto, vocale, pasto e piano', { ...a, images: (a.images || []).length, audio: (a.audio || '').length });
    let s = await txt(p); ok(/1113 kcal/.test(s) && /Ho sentito: «In pizzeria/.test(s) && /tra 830 e 1390/.test(s) && /birra era media/.test(s), w + ' stima con intervallo, trascrizione e domanda', s.slice(0, 900));
    ok(/Ho inteso «medica» come media\. Se non è così/.test(s), w + ' parola del vocale capita male: corretta e dichiarata', s.slice(0, 500));
    await p.fill('.pfvO [data-g="0"]', '175'); s = await txt(p); ok(/638 kcal/.test(s), w + ' grammi corretti, totale ricalcolato', s.slice(200, 500)); ok(!log.ins.length, w + ' niente salvato prima del tocco su Salva');
    await p.evaluate(() => document.querySelector('.pfvO [data-res]').scrollIntoView()); await shot(p, w + '-3-stima');
    await tap(p, '.pfvO [data-a="save"]'); await p.waitForTimeout(300); ok(/sostituisce quello del piano/.test(await txt(p)) && !log.ins.length, w + ' pasto già segnato: chiede se sostituirlo');
    await tap(p, '.pfvO input[name=pfvRp][value="1"]'); await tap(p, '.pfvO [data-a="save"]'); await p.waitForTimeout(700);
    ok(/Non salvato/.test(await txt(p)) && DB.some(x => x.id === 7), w + ' salvataggio fallito: tutto resta, pasto del piano compreso'); failing = false;
    await tap(p, '.pfvO [data-a="save"]'); await p.waitForTimeout(1200);
    const r = log.ins[0] || { data: {} }; ok(r.meal === 'Pranzo' && r.kind === 'food' && r.kcal === 638.3 && r.data.ingredients.length === 2 && r.data.ingredients[0].g === 175 && r.data.ai.heard && r.data.ai.fix[0].a === 'media' && r.data.media.length === 2 && r.client_id === CID && r.pro_id === PRO, w + ' una sola riga con valori, ingredienti, foto e vocale', r);
    ok(log.ins.length === 1 && log.up.length === 2 && log.up.every(x => x.startsWith(CID + '/diary/')), w + ' file nella cartella privata del cliente, senza doppioni dopo il nuovo tentativo', log.up);
    ok(!DB.some(x => x.id === 7) && r.data.repl && r.data.repl[0].kcal === 650, w + ' pasto del piano sostituito, con copia di quello che c\'era');
    ok(await p.evaluate(() => { const m = document.querySelector('.mtk[data-mtk="1"] .mtkA'); return !!m && /Pizza e birra/.test(m.textContent) && !!m.querySelector('img[data-pfi]') && !!m.querySelector('audio') && /Modifica/.test(m.textContent) && /Mangiato in questo pasto: 638 kcal/.test(m.textContent); }), w + ' nel Piano si vede subito cosa è stato segnato, senza sommare il piano'); await p.evaluate(() => document.querySelector('.mtk[data-mtk="1"]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await shot(p, w + '-4-segnato');
    /* Diario */
    await diario(p); ok(await p.evaluate(() => document.querySelectorAll('#nDia [data-pf="foto"]').length === document.querySelectorAll('#nDia [data-fo]').length && document.querySelectorAll('#nDia [data-pf="foto"]').length > 1), w + ' Diario: Foto e Vocale in ogni pasto');
    ok(await p.evaluate(() => /birra medica»\s*Inteso «medica» come media/.test(document.querySelector('#nDia .pfvS q').innerText)), w + ' Diario: trascrizione con la parola corretta');
    await p.evaluate(() => document.querySelector('#nDia .pfvS').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await shot(p, w + '-5-diario');
    await tap(p, '#nDia [data-pfed]'); await p.waitForTimeout(500); ok(/638 kcal/.test(await txt(p)) && await p.evaluate(() => document.querySelector('.pfvO [data-g="0"]').value === '175'), w + ' ✎ riapre stima e allegati salvati');
    await p.fill('.pfvO [data-g="1"]', '200'); await tap(p, '.pfvO [data-a="save"]'); await p.waitForTimeout(700); ok(log.patch.length === 1 && log.patch[0].kcal === 556.3 && log.patch[0].data.media.length === 2 && log.ins.length === 1, w + ' modifica sulla stessa riga', log.patch[0]);
    await tap(p, '#nDia [data-pfz]'); await p.waitForTimeout(300); ok(await p.evaluate(() => !!document.querySelector('.pfvZ img').src), w + ' foto grande'); await tap(p, '.pfvZ [data-x]');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(ov <= 1, w + ' nessuno scorrimento orizzontale', ov);
    const n0 = DB.length; await p.evaluate(() => document.querySelector('#nDia .pfvS').closest('.dyE').querySelector('[data-del]').click()); await p.waitForTimeout(500); ok(DB.length === n0 - 1 && log.rm.length === 2, w + ' eliminando il pasto spariscono anche i suoi file', log.rm);
    ok(!(p._errs || []).length, w + ' nessun errore JS', p._errs); await t.close();
  };
  const other = async () => {
    /* vocale diretto dal Diario, AI che non risponde, salvataggio senza stima; extra; consenso negato */
    const t = await mk(390, { ai: n => n === 1 ? { status: 502, json: { error: 'Stima non riuscita: AI occupata', heard: 'una mela' } } : null }), { p, log } = t;
    await diario(p); await p.click('#nDia [data-pf="voce"]'); await p.waitForTimeout(1500); ok(/Ferma/.test(await txt(p)), 'Vocale: registra subito, senza altri tocchi');
    await tap(p, '.pfvO [data-a="calc"]'); await p.waitForTimeout(1200); ok(/Stima non riuscita/.test(await txt(p)) && /Ho sentito: «una mela»/.test(await txt(p)), 'AI ferma: lo dice e tiene il vocale', (await txt(p)).slice(0, 500));
    await tap(p, '.pfvO [data-a="raw"]'); await p.waitForTimeout(800); ok(log.ins.length === 1 && log.ins[0].kcal === 0 && log.ins[0].data.media[0].k === 'aud' && !log.ins[0].data.ingredients, 'salvato senza stima, il vocale resta', log.ins[0]);
    await p.evaluate(() => { PRIVACY.aiOk = async () => false; PRIVACY.ensure = async () => false; }); await tap(p, '#nDia [data-pf="foto"]'); await p.waitForTimeout(200); await p.setInputFiles('.pfvO [data-cam]', IMG); await p.waitForTimeout(500); const n = log.ai.length;
    await tap(p, '.pfvO [data-a="calc"]'); await p.waitForTimeout(300); ok(log.ai.length === n && /Senza consenso/.test(await txt(p)), 'senza consenso niente parte verso l\'AI'); await p.evaluate(() => document.querySelector('.pfvO').remove());
    await p.evaluate(() => [...document.querySelectorAll('#nSeg button')].find(x => /Piano/.test(x.textContent)).click()); await p.waitForTimeout(700); await tap(p, '[data-am="open"]'); await p.waitForTimeout(300); await p.fill('[data-am-n]', 'Cena in pizzeria'); await tap(p, '#amBox [data-am="foto"]'); await p.waitForTimeout(300);
    ok(/Cena in pizzeria/.test(await txt(p)), 'pasto extra: stessa finestra con il nome scritto'); await p.setInputFiles('.pfvO [data-cam]', IMG); await p.waitForTimeout(400); await tap(p, '.pfvO [data-a="raw"]'); await p.waitForTimeout(800);
    ok(log.ins.length === 2 && log.ins[1].meal === 'Cena in pizzeria' && log.ins[1].data.extra === 1, 'pasto extra salvato', log.ins[1]); ok(!(p._errs || []).length, 'altri casi: nessun errore JS', p._errs); await t.close();
  };
  const coach = async () => { // il coach vede e non modifica
    const row = { id: 9, client_id: CID, day: today, meal: 'Pranzo', kind: 'food', name: 'Pizza e birra', note: 'Fuori piano', kcal: 638, p: 19, c: 98, f: 9, created_at: new Date().toISOString(), data: { ingredients: [{ name: 'Pizza margherita', g: 175 }], ai: { heard: 'una margherita', items: [] }, media: [{ k: 'img', p: CID + '/diary/1-a.jpg' }, { k: 'aud', p: CID + '/diary/1-b.webm' }, { k: 'img', p: '"><img src=x onerror=alert(1)>' }] } };
    const t = await mk(1440, { role: 'pro', db: [row] }), { p } = t; await p.evaluate(() => { location.hash = '#clienti'; }); await p.waitForTimeout(1500); await p.evaluate(id => COACHAPP.open(id, 'dia'), CID); await p.waitForTimeout(2500); await p.evaluate(() => { const x = document.querySelector('.caClientTabs [data-t="dia"]'); if (x && !x.classList.contains('on')) x.click(); }); await p.waitForTimeout(1200);
    const v = await p.evaluate(() => { const h = document.querySelector('#nDia'); return { img: h.querySelectorAll('.pfvS img').length, src: !!(h.querySelector('.pfvS img') || {}).src, aud: h.querySelectorAll('.pfvS audio').length, ed: h.querySelectorAll('[data-pfed],[data-pf]').length, t: h.innerText, vis: h.getClientRects().length > 0 }; });
    ok(v.vis && v.img === 1 && v.src && v.aud === 1 && /una margherita/.test(v.t), 'coach: foto, vocale e parole nel diario del cliente', v); ok(!v.ed, 'coach: sola lettura'); await p.evaluate(() => { const x = document.querySelector('#nDia .pfvS'); if (x) x.scrollIntoView({ block: 'center' }); }); await shot(p, '1440-6-coach'); await t.close();
  };
  const R = await Promise.allSettled([flow(390), flow(1440), other(), coach()]); R.forEach(r => { if (r.status === 'rejected') ok(false, 'eccezione', String(r.reason && r.reason.stack || r.reason).slice(0, 600)); });
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
