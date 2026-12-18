// Chat del cliente: la lista mostra il coach anche se il server rifiuta una colonna (protezione r207)
// node tools/screens/chatcliente.js
// Caso 1: profiles risponde 400 a colonne inesistenti (come PostgREST con «showcase»): la chat col coach deve comparire.
// Caso 2: la prima richiesta del profilo del coach fallisce comunque: si riprova con i campi minimi, mai «database lento».
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const COLS = 'id,name,created_at,avatar_url,avatar_path,avatar_ai_url,prefs,ai,read_receipts,role,pro_id,email,deleted_at,info,glb_path,avatar_ai,phone'.split(',');
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [tag, strict] of [['colonne-vere', 0], ['prima-richiesta-rifiutata', 1]]) {
    const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true });
    await p.context().route(/\/rest\/v1\/profiles\?/, r => { const sel = new URL(r.request().url()).searchParams.get('select') || '*';
      const bad = sel !== '*' && sel.split(',').some(c => !COLS.includes(c.split(':').pop().split('->')[0]));
      if (bad || (strict && /read_receipts/.test(sel))) return r.fulfill({ status: 400, json: { code: '42703', message: 'column does not exist' } });
      return r.fallback(); });
    await p.goto(origin + '/#messaggi'); await p.waitForTimeout(7000);
    const t = await p.evaluate(() => (document.querySelector('#v-messaggi') || {}).innerText || '');
    ok(!/rispondendo lentamente/.test(t), tag + ' niente «database lento»', t.slice(0, 160));
    ok(/coach|Coach|scrivi il primo messaggio/.test(t) && !/Carico le chat/.test(t), tag + ' la chat col coach compare', t.slice(0, 160));
    await p.context().close();
  }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
