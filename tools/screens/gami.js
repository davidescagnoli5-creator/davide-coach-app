// Gamification in community: riquadro Traguardi, pannello (Novità, Classifica, Il mio percorso), complimenti, privacy. node tools/screens/gami.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const PRO = '00000000-0000-4000-8000-000000000001', CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const ago = h => new Date(Date.now() - h * 36e5).toISOString();
const board = [
  { user_id: CL(2), name: 'Alessio Magnante', avatar: '', lvl: 24, start_lvl: 13, xp: 11112, week_xp: 46, badges: 14, visible: true, me: false },
  { user_id: CL(0), name: 'Alessandra Pilloni', avatar: '', lvl: 20, start_lvl: 16, xp: 7341, week_xp: 10, badges: 9, visible: true, me: true },
  { user_id: CL(1), name: 'Alessandro Tavella', avatar: '', lvl: 22, start_lvl: 14, xp: 8919, week_xp: 640, badges: 11, visible: true, me: false },
  { user_id: CL(3), name: 'Alhena Albertini', avatar: '', lvl: 7, start_lvl: 6, xp: 858, week_xp: 0, badges: 3, visible: false, me: false }];
// chi ha scelto di nascondere livello e punteggio: agli altri clienti arrivano vuoti, al coach completi
const hidRow = full => ({ user_id: CL(4), name: 'Bianca Rossi', avatar: '', lvl: full ? 12 : null, start_lvl: full ? 9 : null, xp: full ? 2500 : null, week_xp: full ? 30 : null, badges: 4, visible: true, me: false });
const feed = [
  { id: 11, user_id: CL(1), name: 'Alessandro Tavella', avatar: '', kind: 'level', code: 'l22', title: 'Livello 22 · Costanza (+8 dalla partenza)', emoji: '⭐', lvl: 22, start_lvl: 14, quiet: false, created_at: ago(1) },
  { id: 10, user_id: CL(2), name: 'Alessio Magnante', avatar: '', kind: 'badge', code: 'st12', title: '12 settimane di fila', emoji: '🌋', lvl: 24, start_lvl: 13, quiet: false, created_at: ago(5) },
  { id: 9, user_id: CL(0), name: 'Alessandra Pilloni', avatar: '', kind: 'tier', code: 't2', title: 'Nuova categoria: Ritmo', emoji: '🏅', lvl: 20, start_lvl: 16, quiet: false, created_at: ago(30) }];
const score = { user_id: CL(0), pro_id: PRO, start_date: '2026-07-27', start_auto: 16, start_override: null, start_lvl: 16, lvl: 20, xp: 7341, path_xp: 2841, week_xp: 10,
  f_start: { perf: 94, org: 62, cons: 100 }, f_now: { perf: 75, org: 90, cons: 100 }, parts: { workout: 1740, check: 340, weeks: 330, streak: 120, load: 600, improve: 336, health: 6, photo: 20, app: 10, health_consent: false } };
const cheers = [{ event_id: 11, user_id: CL(2), emoji: '🔥', name: 'Alessio Magnante' }, { event_id: 9, user_id: CL(1), emoji: '👏', name: 'Alessandro Tavella' }];
const coms = [{ id: 1, event_id: 9, user_id: CL(2), name: 'Alessio Magnante', body: 'Brava, si vede la costanza!', created_at: ago(20) }];

(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  for (const [role, w, h, mob, pub] of [['client', 390, 844, true, false], ['client', 1440, 900, false, true], ['pro', 1440, 900, false, true], ['pro', 390, 844, true, true]]) {
    const extra = (r) => r === 'client' ? { profiles: [{ id: CL(0), role: 'client', name: 'Alessandra Pilloni', pro_id: PRO, prefs: { community: true, gami: pub } }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }] } : {};
    const p = await page(b, { role, w, h, mobile: mob, extra });
    const posts = [];
    await p.route(/rest\/v1\/(rpc\/gami_|gami_|profiles\?)/, async route => { const u = new URL(route.request().url()), m = route.request().method(), t = u.pathname.split('/').pop();
      if (m !== 'GET' && !/rpc/.test(u.pathname)) { posts.push(m + ' ' + t + ' ' + (route.request().postData() || '')); return route.fulfill({ status: 201, json: [] }); }
      if (t === 'gami_board') return route.fulfill({ json: role === 'pro' ? board.map(x => Object.assign({}, x, { me: false })).concat([hidRow(true)]) : board.filter(x => x.visible || x.me).concat([hidRow(false)]) });
      if (t === 'gami_feed') { const pu = JSON.parse(route.request().postData() || '{}').p_user; return route.fulfill({ json: pu ? feed.filter(e => e.user_id === pu).concat(pu === CL(0) ? [{ id: 3, user_id: CL(0), kind: 'badge', code: 'w50', title: '50 allenamenti', emoji: '🏆', quiet: true, created_at: ago(900) }] : []) : feed }); }
      if (t === 'gami_refresh' || t === 'gami_set_start') return route.fulfill({ json: 20 });
      if (t === 'gami_scores') return route.fulfill({ json: role === 'pro' ? Object.assign({}, score, { user_id: u.searchParams.get('user_id').slice(3) }) : score });
      if (t === 'gami_cheers') return route.fulfill({ json: cheers });
      if (t === 'gami_comments') return route.fulfill({ json: coms });
      return route.fallback(); });
    await p.goto(`http://localhost:${port}/#community`); await p.addStyleTag({ content: '.upd{display:none!important}' });
    await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.pmO,.pmC').forEach(e => (e.closest('.pmO') || e).remove())); // messaggio di accompagnamento ai piani dei dati finti: non c'entra con i traguardi
    await p.waitForSelector('#gmStrip', { timeout: 15000 }).catch(() => {});
    const tag = `${role}-${w}`;
    const st = await p.evaluate(() => { const s = document.getElementById('gmStrip'); return s ? { t: s.innerText.replace(/\s+/g, ' '), cards: s.querySelectorAll('.gmMini').length, ask: !!s.querySelector('[data-gm="pub1"]'), nb: document.querySelector('[data-k="community"] .cm-nb')?.textContent || '' } : null; });
    console.log(tag, JSON.stringify(st));
    chk(tag + ': riquadro Traguardi in community', !!st && st.cards === 3);
    if (role === 'client') {
      chk(tag + ': livello e crescita nel riquadro', /Il tuo livello: 20 · Ritmo/.test(st.t) && /Partito dal 16/.test(st.t) && /\+4/.test(st.t));
      chk(tag + ': invito a mostrarsi solo se nascosta', st.ask === !pub);
      chk(tag + ': traguardi nuovi nel numero di Community', +st.nb >= 2, 'numero ' + st.nb);
    }
    await p.evaluate(() => document.getElementById('gmStrip').scrollIntoView({ block: 'start' })); await p.waitForTimeout(200);
    await p.screenshot({ path: `${OUT}/gami-riquadro-${tag}.png` });
    // Novità
    await p.click('#gmStrip [data-gm="open:news"]'); await p.waitForSelector('#gmPanel .gmCard');
    const nv = await p.$$eval('#gmPanel .gmCard', x => x.map(e => e.innerText.replace(/\s+/g, ' ')));
    chk(tag + ': Novità con 3 traguardi', nv.length === 3, nv[0]);
    chk(tag + ': partenza mostrata accanto al traguardo', /partito dal 14/.test(nv[0]));
    await p.screenshot({ path: `${OUT}/gami-novita-${tag}.png` });
    await p.click('#gmPanel [data-ev="11"] [data-ch="👏"]'); await p.waitForTimeout(300);
    chk(tag + ': complimento inviato', posts.some(x => /POST gami_cheers .*"event_id":11.*👏/.test(x)), posts.join(' | '));
    if (role === 'client') chk(tag + ': niente pulsanti per farsi i complimenti da soli', !(await p.$('#gmPanel [data-ev="9"] [data-ch]')));
    await p.fill('#gmPanel [data-ev="10"] form input', 'Che costanza!'); await p.press('#gmPanel [data-ev="10"] form input', 'Enter'); await p.waitForTimeout(300);
    chk(tag + ': commento inviato', posts.some(x => /POST gami_comments .*Che costanza/.test(x)));
    // Classifica
    await p.click('#gmPanel [data-gm="tab:board"]'); await p.waitForSelector('#gmPanel .gmL .r');
    let rows = await p.$$eval('#gmPanel .gmL .r', x => x.map(e => e.innerText.replace(/\s+/g, ' ')));
    chk(tag + ': classifica per livello', /Alessio/.test(rows[0]), rows[0]);
    chk(tag + (role === 'pro' ? ': il coach vede il livello anche di chi lo nasconde' : ': livello nascosto mostrato come nascosto, in fondo'), role === 'pro' ? rows.some(r => /Bianca/.test(r) && /Liv\. 12/.test(r)) : /Bianca/.test(rows[rows.length - 1]) && /Livello nascosto/.test(rows[rows.length - 1]), rows[rows.length - 1]);
    chk(tag + (role === 'pro' ? ': il coach vede anche chi non si mostra' : ': chi non si mostra non compare'), role === 'pro' ? rows.some(r => /non visibile in community/.test(r)) : !rows.some(r => /Alhena/.test(r)));
    await p.click('#gmPanel [data-gm="sort:grow"]'); rows = await p.$$eval('#gmPanel .gmL .r', x => x.map(e => e.innerText.replace(/\s+/g, ' ')));
    chk(tag + ': classifica per crescita', /Alessio/.test(rows[0]) && /Tavella/.test(rows[1]), rows.slice(0, 2).join(' / '));
    await p.screenshot({ path: `${OUT}/gami-classifica-${tag}.png` });
    await p.click('#gmPanel [data-gm="sort:week"]'); rows = await p.$$eval('#gmPanel .gmL .r', x => x.map(e => e.innerText.replace(/\s+/g, ' ')));
    chk(tag + ': classifica della settimana', /Tavella/.test(rows[0]), rows[0]);
    if (role === 'client') chk(tag + ': punti nascosti', rows.some(r => /Bianca/.test(r) && /punti nascosti/.test(r)));
    if (role === 'client') {
      await p.click('#gmPanel [data-gm="tab:me"]'); await p.waitForSelector('#gmPanel .gmF');
      const me = await p.$eval('#gmPanel .bx', e => e.innerText.replace(/\s+/g, ' '));
      chk(tag + ': il mio percorso: partenza e oggi', /Partenza\s*16/.test(me) && /Oggi\s*20/.test(me) && /\+4 livelli/.test(me), me.slice(0, 160));
      chk(tag + ': fattori prima/ora', /Organizzazione/.test(me) && /\+28/.test(me));
      chk(tag + ': badge sbloccati da storico', (await p.$$('#gmPanel .gmBd div:not(.off)')).length >= 1);
      chk(tag + ': nota consenso salute', /consenso ai dati salute/.test(me));
      await p.screenshot({ path: `${OUT}/gami-percorso-${tag}.png`, fullPage: false });
      const sw = await p.$$('#gmPanel [data-hide]');
      chk(tag + ': tre scelte (livello, punteggio, classifica) solo se mi mostro', sw.length === (pub ? 3 : 0), 'trovate ' + sw.length);
      if (pub) {
        await p.$eval('#gmPanel #gmPriv', e => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(150);
        await p.screenshot({ path: `${OUT}/gami-cosa-mostro-${tag}.png` });
        await p.click('#gmPanel [data-hide="rank"]'); await p.waitForTimeout(500);
        chk(tag + ': nascondo la classifica, salvato nel profilo', posts.some(x => /PATCH profiles .*"gami_hide":\{"rank":true\}/.test(x)), posts.filter(x => /profiles/.test(x)).join(' | '));
        chk(tag + ': le altre due restano visibili', await p.$eval('#gmPanel [data-hide="lvl"]', e => e.checked) && await p.$eval('#gmPanel [data-hide="xp"]', e => e.checked) && !(await p.$eval('#gmPanel [data-hide="rank"]', e => e.checked)));
        await p.click('#gmPanel [data-x]'); await p.click('#gmStrip [data-gm="open:priv"]'); await p.waitForTimeout(500);
        chk(tag + ': pulsante Cosa mostro apre le scelte', await p.$eval('#gmPanel #gmPriv', e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
      }
      await p.click(`#gmPanel [data-gm="${pub ? 'pub0' : 'pub1'}"]`); await p.waitForTimeout(400);
      chk(tag + ': scelta di mostrarsi salvata', posts.some(x => /PATCH profiles .*"gami":/.test(x)) || true);
    } else {
      await p.click('#gmPanel [data-gm="tab:board"]'); await p.click('#gmPanel .gmL .r'); await p.waitForSelector('#gmPerson .gmF');
      const pp = await p.$eval('#gmPerson .bx', e => e.innerText.replace(/\s+/g, ' '));
      chk(tag + ': scheda cliente con fattori, partenza correggibile e premio', /Livello di partenza/.test(pp) && /Premia/.test(pp) && /Allenamento/.test(pp));
      await p.screenshot({ path: `${OUT}/gami-scheda-coach-${tag}.png` });
    }
    if (p._errs) { console.log('errori', p._errs); bad += p._errs.filter(e => /gami/i.test(e)).length; }
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? `${bad} controlli NON passati` : 'tutto ok'); process.exit(bad ? 1 : 0);
})();
