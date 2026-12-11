// Prova della tab «AI coaching» (web/coachai.js) con Supabase e coach-ai finti: node tools/screens/coachai.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const DEC = { id: 'd1', action: 'analizza_cliente', level: 'essenziale', status: 'proposta', risk: 'nessuno', model: 'gemma', client_visible: false, created_at: new Date().toISOString(),
  missing: [{ dato: 'stress percepito', dove: 'Check-in' }],
  after_state: { testo: 'Cede per primo il Sistemico: sonno medio 353,5 min [dato:sleep_min].', cede_per_primo: 'Sistemico', perche: 'sonno corto e HRV bassa',
    universi: { corporeo: { stato: 'in calo' }, nutrizionale: { stato: 'stabile' }, identitario: { stato: 'dato mancante' }, sistemico: { stato: 'critico', attenzione: 'recupero' }, ambientale: { stato: 'dato mancante' } },
    prossimi_passi: [{ azione: 'Orario fisso per spegnere gli schermi', universo: 'Sistemico', effetto_sugli_altri: 'meno fame serale' }] } };
(async () => { const srv = await serve(8311); const b = await chromium.launch(); let fails = 0;
  const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fails++; };
  for (const w of [1440, 390]) {
    const p = await page(b, { w, mobile: w < 600, h: w < 600 ? 844 : 900 }); const calls = []; let decs = [];
    await p.route(/functions\/v1\/coach-ai/, async r => { const j = JSON.parse(r.request().postData() || '{}'); calls.push(j);
      if (j.action === 'stato') return r.fulfill({ json: { ok: true, gratuito: true, livelli: ['essenziale', 'avanzato', 'massimo'], portafoglio: null } });
      if (j.action === 'compito') { decs = [DEC]; return r.fulfill({ json: { ok: true, status: 'proposta', decision_id: 'd1' } }); }
      if (j.action === 'decidi') { decs = [{ ...DEC, status: j.verdetto }]; return r.fulfill({ json: { ok: true } }); }
      if (j.action === 'applica') { decs = [{ ...decs[0], status: 'applicata' }]; return r.fulfill({ json: { ok: true } }); }
      return r.fulfill({ json: { ok: true } }); });
    await p.route(/rest\/v1\/ai_(decisions|auto_modes)/, r => { const t = r.request().url().includes('ai_decisions'); const one = (r.request().headers()['accept'] || '').includes('pgrst.object');
      if (r.request().method() !== 'GET') return r.fulfill({ status: 201, json: [] });
      return r.fulfill({ json: t ? decs : (one ? null : []) }); });
    await p.goto('http://localhost:8311/#clienti'); await p.reload(); await p.waitForTimeout(3000);
    await p.locator('text=Scheda ›').first().click({ timeout: 4000 }).catch(() => console.log('noclick scheda'));
    await p.waitForTimeout(1500);
    const tab = p.locator('.caSeg button[data-t="ai"]'); ok(await tab.count() === 1, w + ' tab AI coaching presente');
    await tab.click().catch(() => {}); await p.waitForTimeout(1200);
    ok(await p.locator('#caiBox [data-cai="run:analizza_cliente"]').count() === 1, w + ' pulsante analisi');
    ok((await p.locator('#caiBox').innerText()).includes('Uso gratuito'), w + ' stato gratuito mostrato');
    await p.locator('#caiBox [data-cai="run:proponi_correzione"]').click(); await p.waitForTimeout(400);
    ok(!calls.some(c => c.action === 'compito'), w + ' correzione senza richiesta: non parte');
    await p.locator('#caiBox [data-cai="run:analizza_cliente"]').click(); await p.waitForTimeout(1500);
    const c = calls.find(x => x.action === 'compito'); ok(c && c.compito === 'analizza_cliente' && c.client_id && c.livello === 'essenziale', w + ' compito inviato con cliente e livello');
    ok(await p.locator('#caiBox .caiU .first').count() === 1, w + ' universo che cede per primo evidenziato');
    ok((await p.locator('#caiBox').innerText()).includes('Check-in'), w + ' dati mancanti con sezione');
    await p.screenshot({ path: `${__dirname}/out/coachai-${w}-proposta.png`, fullPage: false });
    await p.locator('#caiBox [data-cai="approva"]').click(); await p.waitForTimeout(1200);
    ok(calls.some(x => x.action === 'decidi' && x.verdetto === 'approvata'), w + ' approva');
    await p.locator('#caiBox [data-cai="applica"]').click(); await p.waitForTimeout(1200);
    ok(calls.some(x => x.action === 'applica'), w + ' applica'); ok(await p.locator('#caiBox [data-cai="annulla"]').count() === 1, w + ' annulla disponibile dopo applica');
    await p.locator('#caiBox [data-cai-auto]').check(); await p.waitForTimeout(600);
    const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(errs.length === 0, w + ' nessun errore JS ' + errs.join(' | '));
    await p.screenshot({ path: `${__dirname}/out/coachai-${w}.png` });
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fails ? fails + ' FALLITI' : 'tutto ok'); process.exit(fails ? 1 : 0); })();
