// Report del giorno (report.js): riquadro in Dashboard, chat di Dave con tasti "Sì, manda", impostazioni, riquadro cliente in Oggi. node tools/screens/report.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const PRO = '00000000-0000-4000-8000-000000000001', CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const RID = '11111111-2222-4333-8444-555555555555';
const today = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
const TXT = 'Report del giorno, martedì 15 dicembre\n\nHo guardato 8 clienti: 2 con qualcosa da segnalare.\n\n1. Mario Rossi\nCosa vedo: ha dormito 5 h 10, sotto la sua media.\nDa mandare oggi:\n• Allenamento più leggero: togli una serie per esercizio.\n\nRispondi "sì" e mando le indicazioni di oggi a 1 cliente.';
const now = new Date().toISOString();
const extra = role => ({
  day_reports: [{ id: RID, pro_id: PRO, day: today, status: 'ready', sent: 0, created_at: now, data: {} }],
  day_report_cfg: [{ pro_id: PRO, enabled: true, at_hour: 7, excluded: [CL(1)], rules: 'tono diretto' }],
  assist_chats: role === 'pro' ? [{ id: 'rep-' + RID, pro_id: PRO, client_id: null, title: 'Report mar 15 dic', msgs: [{ r: 'a', x: TXT, rep: RID }], created_at: now, updated_at: now }] : [],
  coach_clients: [0, 1, 2].map(i => ({ pro_id: PRO, client_id: CL(i), active: true })),
  day_adjust: [{ id: 900, report_id: RID, pro_id: PRO, client_id: CL(0), day: today, status: 'sent', sent_at: now, items: [{ titolo: 'Allenamento più leggero', testo: 'Stanotte hai dormito poco: togli una serie per esercizio.' }], seen_at: null, reply: null }]
});
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra }); const rpc = [];
    await p.route(/\/rest\/v1\/rpc\/day_report_decide/, r => { rpc.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ json: { ok: true, status: 'approved', sent: 1 } }); });
    await p.goto(`http://localhost:${port}/#dashboard`); await p.waitForSelector('#drDash .drD', { timeout: 15000 }).catch(() => {});
    await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(500);
    const dash = await p.evaluate(() => document.querySelector('#drDash')?.innerText.replace(/\s+/g, ' '));
    chk(`coach ${w}: riquadro Dashboard`, /Report del giorno/.test(dash || '') && /Pronto/.test(dash || ''), dash);
    await p.screenshot({ path: `${OUT}/report-dash-${w}.png` });
    await p.click('[data-drd="open"]'); await p.waitForSelector('[data-dr="yes"]', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
    const has = await p.locator('[data-dr="yes"]').count(); chk(`coach ${w}: chat del report con tasto Sì, manda`, has === 1);
    const txt = await p.evaluate(() => document.body.innerText.includes('Ho guardato 8 clienti')); chk(`coach ${w}: testo del report nella chat`, txt);
    await p.screenshot({ path: `${OUT}/report-chat-${w}.png` });
    if (has) { await p.click('[data-dr="yes"]'); await p.waitForTimeout(800); }
    chk(`coach ${w}: "sì" chiama day_report_decide`, rpc.length === 1 && rpc[0].p_ok === true && rpc[0].p_report === RID, JSON.stringify(rpc));
    const done = await p.evaluate(() => document.body.innerText.includes('indicazioni inviate a 1 cliente')); chk(`coach ${w}: conferma invio`, done);
    await p.screenshot({ path: `${OUT}/report-chat-ok-${w}.png` });
    // impostazioni
    await p.evaluate(() => DAYREP.settings()); await p.waitForSelector('.drSh', { timeout: 8000 }).catch(() => {});
    const set = await p.evaluate(() => ({ on: document.getElementById('drOn')?.checked, h: document.getElementById('drH')?.value, ru: document.getElementById('drRu')?.value, n: document.querySelectorAll('[data-drc]').length, off: [...document.querySelectorAll('[data-drc]')].filter(i => !i.checked).length }));
    chk(`coach ${w}: impostazioni lette`, set.on === true && set.h === '7' && set.ru === 'tono diretto' && set.n > 1 && set.off === 1, JSON.stringify(set));
    await p.screenshot({ path: `${OUT}/report-impostazioni-${w}.png` });
    { const e = (p._errs || []).filter(x => !/postgres_changes/.test(x)); if (e.length) { console.log('errori', e); bad++; } }
    await p.close();
  }
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra }); const rpc = [];
    await p.route(/\/rest\/v1\/rpc\/day_adjust_seen/, r => { rpc.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ json: { ok: true } }); });
    await p.goto(`http://localhost:${port}/#oggi`); await p.waitForSelector('#drOggi .drI', { timeout: 15000 }).catch(() => {});
    await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(500);
    const t = await p.evaluate(() => document.querySelector('#drOggi')?.innerText.replace(/\s+/g, ' '));
    chk(`cliente ${w}: indicazioni in Oggi`, /Indicazioni del coach per oggi/.test(t || '') && /togli una serie/.test(t || ''), (t || '').slice(0, 120));
    await p.evaluate(() => document.getElementById('drOggi')?.scrollIntoView()); await p.screenshot({ path: `${OUT}/report-oggi-${w}.png` });
    if (t) { await p.fill('#drRp', 'Ok, oggi leggero'); await p.click('[data-dro="ok"]'); await p.waitForTimeout(600); }
    chk(`cliente ${w}: risposta salvata`, rpc.length === 1 && rpc[0].p_id === 900 && rpc[0].p_reply === 'Ok, oggi leggero', JSON.stringify(rpc));
    { const e = (p._errs || []).filter(x => !/postgres_changes/.test(x)); if (e.length) { console.log('errori', e); bad++; } }
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0); })();
