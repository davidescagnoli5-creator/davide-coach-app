// Mirko 28/12: aprendo la notifica di un messaggio, la barra per rispondere copriva il messaggio. Ora sta sotto l'elenco e il messaggio si legge intero.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 600) : '')); if (!c) fail++; };
const SHOT = process.env.SHOT || '', CL0 = '00000000-0000-4000-8000-000000000100', ago = s => new Date(Date.now() - s * 1000).toISOString();
const LONG = 'Ciao! Ho guardato la settimana. ' + 'Domani tieni la colazione come da piano e sposta il riso a cena. '.repeat(4) + 'Fine del messaggio.';
const Q = { tok: 'T2', k: 'msg', emo: ['👍', '❤️', '💪', '😂', '🙏'], fra: ['Ok, grazie!', 'Va bene', 'Ti scrivo più tardi'] };
(async () => {
  const srv = await serve(9700 + Math.floor(Math.random() * 90)), o = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const [role, w, h] of [['client', 390, 844], ['client', 360, 640], ['client', 1440, 900], ['pro', 390, 844]]) { const T = `${role} ${w}x${h} `;
    const other = role === 'client' ? PRO : CL0, M = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, client_id: CL0, pro_id: PRO, sender: i % 2 ? CL0 : PRO, kind: 'text', body: 'Messaggio di prima ' + i, created_at: ago(9000 - i * 300), read_at: ago(100) })); M.push({ id: 20, client_id: CL0, pro_id: PRO, sender: other, kind: 'text', body: LONG, created_at: ago(30), read_at: null });
    const p = await page(b, { role, w, h, mobile: w < 700, extra: () => ({ messages: M.slice().reverse() }) }); p.setDefaultTimeout(9000); const rpc = [];
    try {
      await p.route(/rpc\/push_reply/, r => { rpc.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); });
      let plan = []; await p.route(/rest\/v1\/messages.*file_type=like/, r => r.fulfill({ json: plan })); // il server vero filtra solo i messaggi dei piani
      await p.goto(o + '/#oggi'); await p.waitForFunction(() => window.DC && DC.me && DC.prof && window.QUICKREPLY && window.chatOpen); await p.waitForTimeout(1200);
      await p.evaluate(id => chatOpen(id), other); await p.waitForSelector('#chMs'); await p.waitForTimeout(700);
      await p.evaluate(q => QUICKREPLY.show({ q, title: 'Marco Conti', body: 'Ciao! Ho guardato la settimana.' }), Q); await p.waitForSelector('.qrB'); await p.waitForTimeout(700);
      const see = () => p.evaluate(() => { const B = document.querySelector('.qrB'), m = [...document.querySelectorAll('#chMs .ch-m')].pop(), r = m.getBoundingClientRect(), l = document.querySelector('#chMs').getBoundingClientRect(), i = document.querySelector('#chS').getBoundingClientRect(), q = B && B.getBoundingClientRect(); const w = document.createTreeWalker(m, 4); let last = null; while (w.nextNode()) if (/Fine del messaggio/.test(w.currentNode.data)) last = w.currentNode; let e = null; if (last) { const g = document.createRange(); g.selectNodeContents(last); const rs = [...g.getClientRects()].pop(); e = document.elementFromPoint(rs.left + 3, rs.top + 5); } return { bar: !!q, msgBottom: r.bottom, msgTop: r.top, listTop: l.top, barTop: q && q.top, barBottom: q && q.bottom, inTop: i.top, inBottom: i.bottom, vh: innerHeight, seen: !!e && m.contains(e), n: document.querySelectorAll('.qrB').length }; });
      const good = g => g.bar && g.n === 1 && g.seen && g.msgBottom <= g.barTop + 1 && g.barBottom <= g.inTop + 1 && g.inBottom <= g.vh + 1;
      let g = await see(); ok(good(g), T + 'il messaggio si legge fino in fondo, sotto c\'è la barra e poi la riga per scrivere', g); if (h > 700) ok(g.msgTop >= g.listTop - 1, T + 'si vede anche l\'inizio', g);
      if (SHOT) await p.screenshot({ path: path.join(SHOT, `risposta-${role}-${w}.png`) });
      await p.evaluate(id => window.chatOpen(id), other); await p.waitForTimeout(900); g = await see(); ok(good(g), T + 'la chat si ridisegna: la barra resta al suo posto, una sola', g);
      ok(await p.evaluate(() => document.querySelectorAll('.qrE button').length === 5 && document.querySelectorAll('.qrB [data-s]').length === 8 && !!document.querySelector('#chT')), T + 'emoji, frasi pronte e risposta libera ci sono tutte'); ok(!rpc.length, T + 'non parte niente da solo');
      await p.click('.qrE button >> nth=1'); await p.waitForFunction(() => /Inviato/.test((document.querySelector('.qrM') || {}).textContent || '')); ok(rpc.length === 1 && rpc[0].p_text === '❤️', T + 'un tocco manda la risposta', rpc); await p.waitForSelector('.qrB', { state: 'detached' });
      await p.evaluate(q => QUICKREPLY.show({ q, title: 'x', body: '' }), Q); await p.click('.qrB [data-x]'); await p.waitForTimeout(400); ok(!await p.locator('.qrB').count(), T + 'la ✕ la chiude e non torna');
      await p.evaluate(q => QUICKREPLY.show({ q, title: 'x', body: '' }), Q); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = 'nutrizione'; }); await p.waitForTimeout(900); g = await p.evaluate(() => { const q = document.querySelector('.qrB'); return !q || (r => r.bottom <= innerHeight && r.top >= 0 && r.width > 200)(q.getBoundingClientRect()); }); ok(g, T + 'cambiando sezione la barra resta tutta nello schermo');
      if (role === 'client') { // messaggio dei piani a schermo intero: prima si legge, poi compare la barra
        await p.evaluate(id => chatOpen(id), other); await p.waitForSelector('#chS'); plan = [{ id: 21, body: LONG, created_at: ago(5), file_type: 'plan/meal', read_at: null }]; await p.evaluate(q => { document.querySelectorAll('.qrB').forEach(x => x.remove()); QUICKREPLY.show({ q, title: 'x', body: '' }); PLANMSG.check(); }, Q); await p.waitForSelector('.pmC'); await p.waitForTimeout(400);
        ok(await p.evaluate(() => { const x = document.querySelector('.pmC .pmTx'), r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, Math.min(r.bottom, innerHeight - 30) - 8); return x.contains(e) && !document.querySelector('.qrB').offsetHeight; }), T + 'messaggio a schermo intero: niente lo copre'); if (SHOT) await p.screenshot({ path: path.join(SHOT, `risposta-piano-${w}.png`) });
        await p.click('.pmC [data-close]'); await p.waitForTimeout(400); ok(await p.evaluate(() => document.querySelector('.qrB').offsetHeight > 100), T + 'chiuso il messaggio, la barra per rispondere c\'è'); }
      ok(!p._errs, T + 'nessun errore', p._errs);
    } catch (e) { ok(false, T + String(e.message || e).split('\n').slice(0, 3).join(' ')); if (SHOT) await p.screenshot({ path: path.join(SHOT, `risposta-err-${role}-${w}.png`) }); }
    await p.context().close(); }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
