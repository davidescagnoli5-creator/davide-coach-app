// Toccando la notifica di un messaggio la chat si apre subito e il messaggio nuovo c'è, senza ricliccare (Davide 27/12, r341): node tools/screens/notifica-chat.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) bad++; };
const OUT = __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
let T0 = Date.now() - 9e6, ID = 100;
async function setup(b, role, w) {
  const S = { delay: 0, off: false, msgs: [] }, other = role === 'pro' ? CL(2) : CL(0), from = role === 'pro' ? other : PRO; // other = cliente della conversazione, S.chat = con chi si parla
  S.add = (body, cid = other, sender = from) => S.msgs.push({ id: ++ID, client_id: cid, pro_id: PRO, sender, sender_type: sender === PRO ? 'coach' : 'client', body, kind: 'text', created_at: new Date(T0 += 1000).toISOString(), read_at: null, delivered_at: null });
  for (let i = 0; i < 12; i++) S.add('Messaggio vecchio ' + i, other, i % 2 ? PRO : other); if (role === 'pro') S.add('Ciao da un altro', CL(1), CL(1));
  const p = await page(b, { role, w, h: w < 700 ? 844 : 900, mobile: w < 700 });
  await p.context().route(/\/rest\/v1\/messages/, async r => { // come PostgREST: filtri, ordine e limite; nessun tempo reale (perso in sottofondo)
    const q = new URL(r.request().url()).searchParams; if (S.off) return r.abort(); if (S.delay) await new Promise(x => setTimeout(x, S.delay));
    if (r.request().method() === 'PATCH') { const ids = ((q.get('id') || '').match(/\d+/g) || []).map(Number); S.msgs.forEach(m => { if (ids.includes(m.id)) m.read_at = new Date().toISOString(); }); return r.fulfill({ status: 204, body: '' }); }
    let L = S.msgs.slice(); for (const [k, v] of q) { const m = /^(eq|neq|lt|gt)\.(.*)$/.exec(v); if (m) L = L.filter(x => m[1] === 'eq' ? String(x[k]) === m[2] : m[1] === 'neq' ? String(x[k]) !== m[2] : m[1] === 'lt' ? x[k] < m[2] : +x[k] > +m[2]); if (v === 'is.null') L = L.filter(x => x[k] == null); }
    if (/desc/.test(q.get('order') || '')) L.reverse(); if (q.get('limit')) L = L.slice(0, +q.get('limit')); return r.fulfill({ json: L }).catch(() => {}); });
  S.p = p; S.chat = from; S.tag = (role === 'pro' ? 'coach ' : 'cliente ') + w; return S;
}
const clean = p => p.evaluate(() => document.querySelectorAll('.pmC,.mpuO,#dcNews,.upd,.instO').forEach(x => x.remove()));
const seen = (p, t, ms = 6000) => p.waitForFunction(t => { const m = document.querySelector('#chMs'); return m && m.offsetParent && m.innerText.includes(t); }, t, { timeout: ms, polling: 20 }).then(() => true, () => false);
// tocco come fa l'app Android: cambia l'indirizzo; si registra a ogni fotogramma che cosa c'è a schermo
const tap = (p, id, first, fresh) => p.evaluate(([id, first, fresh]) => new Promise(ok => { const t0 = performance.now(), R = { list: 0 }; location.hash = '#messaggi?n=chat-' + id;
  const f = () => { const t = performance.now() - t0, m = document.querySelector('#chMs'), x = m && m.offsetParent ? m.innerText : ''; if (t > 60 && document.querySelector('#v-messaggi.on') && !x) R.list++;
    if (!R.first && x.includes(first)) R.first = Math.round(t); if (!R.fresh && x.includes(fresh)) { R.fresh = Math.round(t); const e = [...m.querySelectorAll('.ch-m')].pop().getBoundingClientRect(), b = m.getBoundingClientRect(); R.inView = e.bottom <= b.bottom + 8 && e.top >= b.top - 8; }
    if (R.fresh || t > 6000) return ok(R); requestAnimationFrame(f); }; requestAnimationFrame(f); }), [id, first, fresh]);
const back = p => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
async function one(b, O, role, w) {
  let p;
  const S = await setup(b, role, w), { tag } = S, sec = role === 'pro' ? '#dashboard' : '#oggi'; p = S.p;
  await p.goto(O + '/' + sec); await p.waitForFunction(() => window.DC && DC.prof && window.chatOpen, null, { timeout: 20000 }); await p.waitForTimeout(2500); await clean(p);
  await p.evaluate(id => chatOpen(id), S.chat); chk(tag + ' prima apertura della chat', await seen(p, 'Messaggio vecchio 11'));
  // riaperta senza niente da leggere: è così che resta sul telefono una copia salvata della conversazione
  await p.evaluate(s => { location.hash = s; }, sec); await p.waitForTimeout(800); await p.evaluate(id => chatOpen(id), S.chat); await seen(p, 'Messaggio vecchio 11'); await p.waitForTimeout(800);
  // app in sottofondo con la chat aperta: arriva un messaggio, si tocca la notifica
  S.add('NUOVO-1 sottofondo'); S.delay = 300; let r = await tap(p, S.chat, 'Messaggio vecchio 11', 'NUOVO-1');
  chk(tag + ' chat già aperta: il messaggio nuovo compare da solo', r.fresh > 0 && r.fresh < 1500, r); chk(tag + ' senza passare dall\'elenco', !r.list, r); chk(tag + ' e si vede in fondo, senza scorrere', r.inView, r);
  // da un'altra sezione
  await p.evaluate(s => { location.hash = s; }, sec); await p.waitForTimeout(500); S.add('NUOVO-2 altra sezione'); r = await tap(p, S.chat, 'NUOVO-1', 'NUOVO-2');
  chk(tag + ' da un\'altra sezione: conversazione a schermo subito', r.first > 0 && r.first < 400, r); chk(tag + ' da un\'altra sezione: messaggio nuovo da solo', r.fresh > 0 && r.fresh < 1500 && r.inView, r); console.log('     tempi ms', JSON.stringify(r));
  // ritorno nell'app senza notifica, con un testo a metà
  await p.fill('#chT', 'testo a metà'); await p.waitForTimeout(1700); S.add('NUOVO-3 ritorno'); await back(p);
  chk(tag + ' tornando nell\'app la chat si aggiorna', await seen(p, 'NUOVO-3', 3000)); chk(tag + ' il testo scritto a metà resta', await p.inputValue('#chT') === 'testo a metà');
  r = await tap(p, S.chat, 'NUOVO-3', 'NUOVO-3'); chk(tag + ' notifica della chat già aperta: il testo resta', await p.inputValue('#chT') === 'testo a metà');
  if (role === 'pro') { // due notifiche di fila: vince l'ultima, mai i messaggi di uno nella chat dell'altro
    await p.evaluate(([a, c]) => { location.hash = '#messaggi?n=chat-' + a; setTimeout(() => { location.hash = '#messaggi?n=chat-' + c; }, 40); }, [S.chat, CL(1)]); await p.waitForTimeout(1500);
    const t = await p.evaluate(() => [document.querySelector('#chW .ch-nm').textContent, document.querySelector('#chMs').innerText]); chk(tag + ' due notifiche di fila: apre l\'ultima', /Alessandro/.test(t[0]) && /Ciao da un altro/.test(t[1]) && !/NUOVO/.test(t[1]), t);
    for (let i = 0; i < 170; i++) S.add('Lungo ' + i, CL(3), CL(3)); await p.evaluate(id => chatOpen(id), CL(3)); await seen(p, 'Lungo 169'); await p.evaluate(async () => { await loadOlderMsgs(); }); await p.waitForTimeout(1700); S.add('Lungo nuovo', CL(3), CL(3)); await back(p); await seen(p, 'Lungo nuovo', 3000);
    chk(tag + ' lo storico già caricato resta dopo l\'aggiornamento', await seen(p, 'Lungo 3\n', 1000) || await p.evaluate(() => document.querySelectorAll('#chMs .ch-m').length) === 171);
  }
  // senza rete: ultimi messaggi salvati e «Riprova»
  await p.evaluate(s => { location.hash = s; }, sec); await p.waitForTimeout(300); S.off = true; S.add('NUOVO-4 senza rete'); await p.evaluate(id => { location.hash = '#messaggi?n=chat-' + id; }, S.chat);
  chk(tag + ' senza rete restano i messaggi salvati', await seen(p, 'NUOVO-3')); const rt = p.locator('#chMs [data-thretry]'); await rt.waitFor({ timeout: 8000 }).catch(() => {}); chk(tag + ' e si può riprovare', await rt.isVisible().catch(() => false));
  await clean(p); S.off = false; if (await rt.count()) await rt.click(); chk(tag + ' Riprova scarica il messaggio', await seen(p, 'NUOVO-4', 4000));
  // app chiusa: la pagina parte dall'indirizzo della notifica, server lento
  await p.waitForTimeout(400); S.add('NUOVO-5 app chiusa'); S.delay = 2500; { const n = await p.context().newPage(); n._errs = p._errs; n.on('pageerror', e => (n._errs = n._errs || []).push(e.message)); await p.close(); p = n; } await p.goto(O + '/#messaggi?n=chat-' + S.chat, { waitUntil: 'commit' }); const t0 = Date.now();
  const c1 = await p.waitForFunction(() => { const m = document.querySelector('#chMs'); return m && m.innerText.includes('NUOVO-4') && !m.innerText.includes('NUOVO-5'); }, null, { timeout: 15000, polling: 20 }).then(() => Date.now() - t0, () => 0);
  chk(tag + ' da app chiusa: la conversazione si vede prima che risponda il server', c1 > 0, c1); chk(tag + ' da app chiusa: poi arriva il messaggio nuovo', await seen(p, 'NUOVO-5', 12000)); console.log('     app chiusa: conversazione dopo', c1, 'ms');
  await p.waitForTimeout(3500); chk(tag + ' da app chiusa: la chat resta aperta', await seen(p, 'NUOVO-5', 500)); await clean(p); await p.screenshot({ path: `${OUT}/notifica-chat-${role}-${w}.png` });
  chk(tag + ' nessun errore di pagina', !(p._errs || []).length, p._errs); await p.context().close();
}
(async () => {
  const srv = await serve(9800 + Math.floor(Math.random() * 90)), O = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  await Promise.all([['pro', 390], ['client', 390], ['pro', 1440]].map(([r, w]) => one(b, O, r, w).catch(e => chk(r + ' ' + w + ' completato', false, e.message))));
  await b.close(); srv.close(); console.log(bad ? 'ERR ' + bad : 'TUTTO OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
