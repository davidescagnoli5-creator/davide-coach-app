// Collegamento wearable con un tocco: scheda Garmin attiva (cliente iPhone e Android), schede degli altri orologi,
// pannello "Attiva i collegamenti" del proprietario con salvataggio credenziali. node tools/screens/wear-garmin.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  const PROV = (cfg) => ['oura', 'fitbit', 'withings', 'polar', 'garmin', 'whoop'].map(k => ({ provider: k, name: k, configured: !!cfg[k], oauth: !!cfg[k], connected: false, connection: null }));
  const clean = p => p.addInitScript(() => { const st = () => { const x = document.createElement('style'); x.textContent = '.pmC,.upd{display:none!important}'; document.head.appendChild(x); }; if (document.head) st(); else addEventListener('DOMContentLoaded', st); });
  const wear = async (p, { cfg, owner }) => { await clean(p); const log = []; const C = Object.assign({}, cfg);
    await p.route(/functions\/v1\/wearables/, async r => { const body = r.request().postDataJSON() || {}; log.push(body);
      if (body.action === 'status') return r.fulfill({ json: { providers: PROV(C) } });
      if (body.action === 'auth_url') return r.fulfill({ json: { url: 'https://connect.garmin.com/oauth2Confirm?response_type=code&client_id=x&code_challenge=abc&code_challenge_method=S256&state=s' } });
      if (body.action === 'admin_cfg' || body.action === 'admin_set') { if (!owner) return r.fulfill({ status: 403, json: { error: 'solo il proprietario di Meridian' } });
        if (body.action === 'admin_set') C[body.provider] = !body.clear;
        return r.fulfill({ json: { providers: Object.keys({ oura: 1, garmin: 1, polar: 1, whoop: 1, withings: 1, fitbit: 1 }).map(k => ({ provider: k, name: k[0].toUpperCase() + k.slice(1), configured: !!C[k], redirect_uri: 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables?provider=' + k, webhook: 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables', client_id_hint: C[k] ? 'abcd…' : '' })) } }); }
      r.fulfill({ json: {} }); });
    await p.route(/connect\.garmin\.com/, r => r.fulfill({ contentType: 'text/html', body: '<h1>Garmin Connect: consenti</h1>' }));
    return log; };
  // 1) cliente su iPhone (come Andrea), Garmin attivo
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.context().setExtraHTTPHeaders({}); await p.addInitScript(ua => Object.defineProperty(navigator, 'userAgent', { get: () => ua }), IPHONE);
    const log = await wear(p, { cfg: { oura: 1, garmin: 1 } });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForSelector('#dev-garmin [data-oauth="garmin"]', { timeout: 15000 }).catch(() => {});
    const t = await p.evaluate(() => ({ g: document.querySelector('#dev-garmin')?.innerText.replace(/\s+/g, ' '), aw: document.querySelector('#dev-applewatch')?.innerText.replace(/\s+/g, ' '), sg: document.querySelector('#dev-samsung')?.innerText.replace(/\s+/g, ' '), adm: !!document.querySelector('#wearAdm:not([hidden]) [data-wtop]') }));
    console.log(JSON.stringify(t).slice(0, 700));
    chk('iPhone: Garmin ha «Collega con Garmin»', /Collega con Garmin/.test(t.g || ''));
    chk('iPhone: Apple Watch spiega l\'app iPhone', /App Store/.test(t.aw || ''));
    chk('iPhone: Samsung dice solo Android, nessun pulsante inutile', /solo con telefoni Android/.test(t.sg || '') && !/Vai alla scheda Salute/.test(t.sg || ''));
    chk('cliente: nessun pannello proprietario', !t.adm);
    await p.evaluate(() => document.getElementById('dev-garmin').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/garmin-iphone-cliente.png` });
    await p.click('#dev-garmin [data-oauth="garmin"]'); await p.waitForURL(/connect\.garmin\.com/, { timeout: 8000 }).catch(() => {});
    chk('un tocco apre il consenso Garmin', /connect\.garmin\.com\/oauth2Confirm/.test(p.url()), p.url().slice(0, 60));
    chk('richiesta auth_url con provider garmin', log.some(x => x.action === 'auth_url' && x.provider === 'garmin'));
    // ritorno dal consenso
    await p.goto(`http://localhost:${port}/?ruolo=client&wear=ok&provider=garmin#dispositivi`); await p.waitForTimeout(2500);
    const toast = await p.evaluate(() => document.getElementById('toast')?.innerText || '');
    chk('ritorno: messaggio «Garmin collegato»', /Garmin collegato/.test(toast), toast);
    chk('nessun errore JS', !(p._errs || []).filter(e => !/postgres_changes/.test(e)).length, (p._errs || []).filter(e => !/postgres_changes/.test(e)).join(' | ').slice(0, 200));
    await p.context().close(); }
  // 1b) scheda Salute su iPhone e Android dal browser: niente "non si può collegare", collegamento con un tocco
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.addInitScript(ua => Object.defineProperty(navigator, 'userAgent', { get: () => ua }), IPHONE);
    await wear(p, { cfg: { oura: 1, garmin: 1 } });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForSelector('#dev-phone [data-oauth="garmin"]', { timeout: 15000 }).catch(() => {});
    const s = await p.evaluate(() => document.querySelector('#dev-phone')?.innerText.replace(/\s+/g, ' ') || '');
    chk('iPhone Salute: niente «non si può collegare»', !/non si può collegare/i.test(s), s.slice(0, 160));
    chk('iPhone Salute: pulsanti Collega con Garmin e Oura', /Collega con Garmin/.test(s) && /Collega con Oura/.test(s));
    await p.evaluate(() => document.getElementById('dev-phone').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/salute-iphone.png` });
    await p.route(/rpc\/hc_key_new/, r => r.fulfill({ json: 'k'.repeat(48) }));
    chk('iPhone Salute: pulsante Collega Apple Salute', !!(await p.$('#dev-phone [data-iossal]')));
    await p.click('#dev-phone [data-iossal]'); await p.waitForSelector('#iosSalSteps:not([hidden])', { timeout: 5000 }).catch(() => {});
    const ks = await p.evaluate(() => document.getElementById('iosSalSteps')?.innerText.replace(/\s+/g, ' ') || '');
    chk('iPhone Salute: mostra il codice e i passi (Aggiungi comando, Automazione)', ks.includes('k'.repeat(48)) && /Aggiungi comando/.test(ks) && /Automazione/.test(ks), ks.slice(0, 120));
    await p.screenshot({ path: `${OUT}/salute-iphone-comando.png` });
    await p.click('#dev-phone [data-oauth="garmin"]'); await p.waitForURL(/connect\.garmin\.com/, { timeout: 8000 }).catch(() => {});
    chk('iPhone Salute: un tocco apre il consenso Garmin', /connect\.garmin\.com\/oauth2Confirm/.test(p.url()));
    await p.context().close(); }
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.addInitScript(ua => Object.defineProperty(navigator, 'userAgent', { get: () => ua }), ANDROID);
    await wear(p, { cfg: { oura: 1 } });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForSelector('#dev-phone a.btn', { timeout: 15000 }).catch(() => {});
    const h = await p.evaluate(() => { const a = document.querySelector('#dev-phone a.btn'); return { t: a?.innerText, h: a?.getAttribute('href'), s: document.querySelector('#dev-phone')?.innerText || '' }; });
    chk('Android Salute: «Apri l\'app Meridian» apre l\'app o scarica l\'APK', /Apri l'app Meridian/.test(h.t || '') && /^intent:\/\/dispositivi#Intent;scheme=davidecoach;package=com\.davidecoach\.app;S\.browser_fallback_url=https%3A%2F%2Fgithub\.com.*DavideCoach\.apk;end$/.test(h.h || ''), h.h);
    chk('Android Salute: niente «non si può collegare»', !/non si può collegare/i.test(h.s));
    await p.context().close(); }
  // 2) cliente Android nel browser, Garmin non ancora attivo
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.addInitScript(ua => Object.defineProperty(navigator, 'userAgent', { get: () => ua }), ANDROID);
    await wear(p, { cfg: { oura: 1 } });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForSelector('#dev-garmin a.btn', { timeout: 15000 }).catch(() => {});
    const t = await p.evaluate(() => ({ g: document.querySelector('#dev-garmin')?.innerText.replace(/\s+/g, ' '), sg: document.querySelector('#dev-samsung')?.innerText.replace(/\s+/g, ' ') }));
    chk('Android browser: Garmin propone l\'app Meridian e Health Connect, senza attese', /Apri l'app Meridian/.test(t.g || '') && /Health Connect/.test(t.g || '') && !/si sta attivando/.test(t.g || ''));
    chk('Android: Samsung propone di scaricare l\'app Meridian', /Apri l'app Meridian/.test(t.sg || ''));
    await p.screenshot({ path: `${OUT}/garmin-android-attivazione.png` });
    chk('nessun errore JS', !(p._errs || []).filter(e => !/postgres_changes/.test(e)).length, (p._errs || []).filter(e => !/postgres_changes/.test(e)).join(' | ').slice(0, 200));
    await p.context().close(); }
  // 3) Android dentro l'app Meridian: Samsung si collega con un tocco (Health Connect)
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, sab: 24 }); await p.addInitScript(ua => Object.defineProperty(navigator, 'userAgent', { get: () => ua }), ANDROID);
    await p.addInitScript(() => { window.__sent = []; window.ReactNativeWebView = { postMessage: m => window.__sent.push(JSON.parse(m)) }; window.__NATIVE_APP = { os: 'android', source: 'Health Connect' }; });
    await wear(p, { cfg: { oura: 1 } });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForSelector('#dev-samsung [data-hc]', { timeout: 15000 }).catch(() => {});
    await p.click('#dev-samsung [data-hc]').catch(() => {}); await p.waitForTimeout(300);
    await p.click('#dev-garmin [data-hc]').catch(() => {}); await p.waitForTimeout(300);
    const sent = await p.evaluate(() => window.__sent);
    chk('app Android: Collega Garmin apre Health Connect', sent.filter(m => m.t === 'health-connect').length >= 2, JSON.stringify(sent).slice(0, 120));
    await p.evaluate(() => document.getElementById('dev-garmin').scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${OUT}/garmin-app-android.png` });
    chk('app Android: Collega Samsung chiede Health Connect', sent.some(m => m.t === 'health-connect'), JSON.stringify(sent).slice(0, 80));
    await p.context().close(); }
  // 4) proprietario: pannello attivazione
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob }); const log = await wear(p, { cfg: { oura: 1 }, owner: true });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForSelector('#wearAdm [data-wtop]', { timeout: 15000 }).catch(() => {});
    await p.click('#wearAdm [data-wtop] > summary').catch(() => {}); await p.waitForTimeout(300);
    const t = await p.evaluate(() => document.getElementById('wearAdm')?.innerText.replace(/\s+/g, ' ') || '');
    chk(`proprietario ${w}: pannello con 1 di 6 attive`, /1 di 6 marche attive/.test(t), t.slice(0, 120));
    chk(`proprietario ${w}: Garmin con passi e webhook`, /REQUEST NOW/.test(t) && /Indirizzo webhook/.test(t));
    await p.screenshot({ path: `${OUT}/attiva-collegamenti-${w}.png` });
    await p.fill('[data-wid="garmin"]', 'client-id-prova'); await p.fill('[data-wsec="garmin"]', 'segreto-prova');
    await p.click('[data-wsave="garmin"]'); await p.waitForTimeout(800);
    const set = log.find(x => x.action === 'admin_set');
    chk(`proprietario ${w}: salva le credenziali sul server`, set && set.provider === 'garmin' && set.client_id === 'client-id-prova' && set.client_secret === 'segreto-prova');
    const t2 = await p.evaluate(() => document.getElementById('wearAdm')?.innerText.replace(/\s+/g, ' ') || '');
    chk(`proprietario ${w}: Garmin ora attivo`, /2 di 6 marche attive/.test(t2));
    chk(`proprietario ${w}: nessun errore JS`, !(p._errs || []).filter(e => !/postgres_changes/.test(e)).length, (p._errs || []).filter(e => !/postgres_changes/.test(e)).join(' | ').slice(0, 200));
    await p.context().close(); }
  // 5) professionista non proprietario: niente pannello
  { const p = await page(b, { role: 'pro', w: 1440, h: 900 }); await wear(p, { cfg: { oura: 1 }, owner: false });
    await p.goto(`http://localhost:${port}/#dispositivi`); await p.waitForTimeout(4000);
    chk('altro professionista: pannello assente', !(await p.evaluate(() => !!document.querySelector('#wearAdm:not([hidden]) [data-wtop]'))));
    await p.context().close(); }
  await b.close(); srv.close(); console.log(bad ? `\n${bad} controlli NON superati` : '\ntutti i controlli superati'); process.exit(bad ? 1 : 0); })();
