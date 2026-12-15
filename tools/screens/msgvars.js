// Foto chat + segnaposto, Supabase finto: node tools/screens/msgvars.js
// Impostazioni chat (upload nella cartella giusta, anteprima), chip dei segnaposto in tutti gli editor,
// invio in chat con {nome} sostituito, lato cliente chi scrive (coach con foto e nome / Coach AI).
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEJMDKgCgAAPm4C/kC4O4UAAAAASUVORK5CYII=', 'base64');
const AV = 'https://cprxonxsgbtfdvszyais.supabase.co/storage/v1/object/public/showcase/' + PRO + '/chat-coach-1.jpg';
const AI = 'https://cprxonxsgbtfdvszyais.supabase.co/storage/v1/object/public/showcase/' + PRO + '/chat-ai-1.jpg';
(async () => { const srv = await serve(9100 + Math.floor(Math.random() * 300)); const port = srv.address().port, origin = `http://localhost:${port}`; const b = await chromium.launch();
  const tmpImg = path.join(OUT, 'foto.png'); fs.writeFileSync(tmpImg, PNG);
  for (const w of [1440, 390]) {
    const mob = w < 600, tag = 'pro-' + w;
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob });
    const ups = [], patches = [], posts = [];
    await p.route(/\/storage\/v1\/object\//, r => { if (r.request().method() === 'POST' || r.request().method() === 'PUT') ups.push(new URL(r.request().url()).pathname); return r.fulfill({ json: { Key: 'x' } }); });
    await p.route(/\/rest\/v1\/(profiles|messages)/, r => { const m = r.request().method(); if (m === 'GET') return r.fallback();
      const body = JSON.parse(r.request().postData() || '{}'); if (/profiles/.test(r.request().url())) patches.push(body); else posts.push(body);
      return r.fulfill({ status: 201, json: /messages/.test(r.request().url()) ? Object.assign({ id: 999, created_at: new Date().toISOString() }, Array.isArray(body) ? body[0] : body) : [] }); });
    await p.goto(origin + '/'); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => !!window.MVARS), tag + ' msgvars caricato');
    // 1. Impostazioni → Chat con i clienti
    await p.evaluate(() => window.openTheme('chat')); await p.waitForTimeout(800);
    await p.setInputFiles('#thAvCoach', tmpImg); await p.waitForTimeout(1500);
    ok(ups.some(u => new RegExp('/showcase/' + '00000000-0000-4000-8000-000000000001' + '/chat-coach-').test(u)), tag + ' foto personale caricata nella cartella del coach (' + (ups[0] || 'nessun upload') + ')');
    ok(patches.some(x => /\/showcase\/.*chat-coach-/.test(x.avatar_url || '')), tag + ' profilo aggiornato con avatar_url');
    ok(await p.evaluate(() => { const i = document.querySelector('#thAvCoach').closest('div').querySelector('img'); return !!(i && /chat-coach-/.test(i.src)); }), tag + ' anteprima della foto visibile dopo il salvataggio');
    await p.setInputFiles('#thAvAi', tmpImg); await p.waitForTimeout(1500);
    ok(ups.some(u => /\/chat-ai-/.test(u)) && patches.some(x => /chat-ai-/.test(x.avatar_ai_url || '')), tag + ' immagine del Coach AI caricata e salvata');
    ok(await p.evaluate(() => /Salvata/.test(document.querySelector('#thAvAi').closest('label').textContent)), tag + ' scritta "Salvata" sotto l\'immagine AI');
    const wb = p.locator('#thWelcome + .mvBar, #thWelcome ~ .mvBar').first();
    ok(await wb.count() === 1, tag + ' chip dei segnaposto sotto il messaggio iniziale AI');
    await p.fill('#thWelcome', 'Ciao , benvenuto!'); await p.evaluate(() => { const t = document.querySelector('#thWelcome'); t.focus(); t.setSelectionRange(5, 5); });
    await wb.locator('[data-mv="nome"]').click(); await p.waitForTimeout(100);
    ok(await p.inputValue('#thWelcome') === 'Ciao {nome}, benvenuto!', tag + ' clic su Nome inserisce {nome} dove c\'è il cursore');
    await p.locator('#thWelcome').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, `msgvars-impostazioni-${w}.png`) });
    await p.evaluate(() => document.querySelectorAll('.thO').forEach(x => x.remove()));
    // 2. Chat: pulsante { } e invio con sostituzione
    await p.evaluate(() => window.chatOpen('00000000-0000-4000-8000-000000000100')); await p.waitForTimeout(2500);
    const tb = p.locator('#chS .mvT');
    ok(await tb.count() === 1 && await tb.isVisible(), tag + ' chat: pulsante { } accanto alla casella');
    await p.fill('#chT', 'Ciao  come va?'); await p.evaluate(() => { const t = document.querySelector('#chT'); t.focus(); t.setSelectionRange(5, 5); });
    await tb.click(); await p.waitForTimeout(200);
    ok(await p.locator('.mvP [data-mv]').count() === 11, tag + ' chat: menu con 11 segnaposto');
    await p.screenshot({ path: path.join(OUT, `msgvars-chat-${w}.png`) });
    await p.locator('.mvP [data-mv="nome"]').click(); await p.waitForTimeout(100);
    ok(await p.inputValue('#chT') === 'Ciao {nome} come va?', tag + ' chat: {nome} inserito');
    await p.evaluate(() => document.querySelector('#chS').requestSubmit()); await p.waitForTimeout(1500);
    const sent = posts.find(x => /come va/.test(x.body || ''));
    ok(sent && sent.body === 'Ciao Alessandra come va?', tag + ' chat: inviato "' + (sent && sent.body) + '"');
    // 3. Automazioni pronte e flussi
    await p.evaluate(() => location.hash = '#automazioni'); await p.waitForTimeout(2500);
    const near = "t => { const L = t.closest('label') || t.parentElement; return !!(L && (L.querySelector('.mvBar') || (L.nextElementSibling && L.nextElementSibling.classList.contains('mvBar')))); }";
    const nA = await p.evaluate(f => [...document.querySelectorAll('textarea[data-f="message"]')].filter(eval(f)).length, near);
    const tA = await p.evaluate(() => document.querySelectorAll('textarea[data-f="message"]').length);
    ok(tA > 0 && nA === tA, tag + ` automazioni pronte: chip sotto ${nA}/${tA} messaggi`);
    const fo = await p.evaluate(() => { const s = document.querySelector('[data-fl-ex]'); if (!s) return 'esempi assenti'; s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); return 'esempio aperto'; }); await p.waitForTimeout(1200);
    const addMsg = await p.evaluate(() => { const n = [...document.querySelectorAll('.flN[data-nd]')].find(x => x.dataset.nd !== '"trig"' && /messaggio|ciao/i.test(x.textContent)); if (n) n.click(); return !!n; }); await p.waitForTimeout(600);
    const fl = await p.evaluate(f => [...document.querySelectorAll('textarea[data-nf]')].map(t => t.dataset.nf + ':' + eval(f)(t)), near);
    ok(fl.length > 0 && fl.every(x => /:true$/.test(x)), tag + ` flussi: chip sotto i testi (${fo}, passo aggiunto ${addMsg}, ${fl.join(' ') || 'nessun testo'})`);
    if (fl.length) { await p.locator('textarea[data-nf]').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, `msgvars-flussi-${w}.png`) }); }
    ok(!(p._errs || []).filter(e => !/postgres_changes|realtime/i.test(e)).length, tag + ' nessun errore JS ' + JSON.stringify((p._errs || []).slice(0, 2)));
    await p.context().close();
  }
  // 4. Lato cliente: chi scrive
  const extra = (role, { PRO, CL }) => ({ profiles: [Object.assign({ id: CL(0), role: 'client', name: 'Alessandra Pilloni', pro_id: PRO, created_at: new Date().toISOString(), info: {} }), { id: PRO, role: 'pro', name: 'Davide Scagnoli', avatar_url: AV, avatar_ai_url: AI, ai: { nome: 'Dave' }, prefs: {} }],
    messages: [{ id: 1, client_id: CL(0), pro_id: PRO, sender: PRO, sender_type: 'ai', kind: 'welcome', body: 'Ciao Alessandra, benvenuta!', created_at: new Date(Date.now() - 7200e3).toISOString() },
      { id: 2, client_id: CL(0), pro_id: PRO, sender: CL(0), body: 'Grazie!', created_at: new Date(Date.now() - 3600e3).toISOString() },
      { id: 3, client_id: CL(0), pro_id: PRO, sender: PRO, sender_type: 'coach', body: 'Ti preparo il piano entro domani.', created_at: new Date().toISOString() }] });
  for (const w of [1440, 390]) {
    const mob = w < 600, tag = 'cliente-' + w; const p = await page(b, { role: 'client', w, h: mob ? 844 : 900, mobile: mob, extra });
    await p.route(/\.supabase\.co\/storage\/v1\/object\/public\//, r => r.fulfill({ body: PNG, contentType: 'image/png' }));
    await p.goto(origin + '/#messaggi'); await p.waitForTimeout(3500);
    await p.evaluate(() => { const r = document.querySelector('#chL [data-p]'); if (r) r.click(); }); await p.waitForTimeout(1500);
    const ids = await p.evaluate(() => [...document.querySelectorAll('.ch-id')].map(d => ({ t: d.textContent.trim(), img: (d.querySelector('img') || {}).src || '' })));
    ok(ids.length === 2, tag + ' due cambi di mittente mostrati: ' + JSON.stringify(ids.map(x => x.t)));
    const ia = ids.find(x => /Coach AI/.test(x.t)), ic = ids.find(x => /Davide Scagnoli/.test(x.t));
    ok(ia && /chat-ai-1/.test(ia.img), tag + ' messaggio AI: immagine del Coach AI ed etichetta (' + (ia && ia.t + ' ' + ia.img) + ')');
    ok(ic && /chat-coach-1/.test(ic.img), tag + ' messaggio del coach: sua foto e suo nome (' + (ic && ic.img) + ')');
    ok(await p.locator('.mvT, .mvBar').count() === 0, tag + ' il cliente non vede i segnaposto');
    await p.screenshot({ path: path.join(OUT, `msgvars-cliente-${w}.png`) });
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTutto OK'); process.exit(fail ? 1 : 0); })();
