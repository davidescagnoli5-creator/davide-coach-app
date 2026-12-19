// r221 Davide 19/12: timer Sessione guidata distanziato, faccine multiple + picker, zoom mappa contenuto.
const { serve, page, PRO } = require('./mock');
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL = '00000000-0000-4000-8000-000000000100';
const EXS = [{ id: 1, name: 'Planche Lean', cat: 'Core', video_url: '', notes: 'Tecnica controllata.' }];
const workout = { id: 50, client_id: CL, pro_id: PRO, name: 'Intensificazione generalizzata', note: '', pos: 0, weeks: 1, start_date: null, archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), cycle: null, items: [{ ex: 1, sets: 1, reps: '8-10', rest: 30, load: '', step: 0, note: '' }] };
const extraClient = () => () => ({ exercises: EXS, workouts: [workout], exercise_notes: [], messages: [], workout_logs: [] });
const extraPro = () => () => ({ exercises: EXS, workouts: [workout], exercise_notes: [], messages: [], workout_logs: [{ id: 77, client_id: CL, pro_id: PRO, workout_id: 50, name: 'Intensificazione generalizzata', done_at: new Date().toISOString(), seen_at: null, feeling: 4, note: 'Durata effettiva 0:10 · Faccine: 🙂 💪 🤯 ⚡ · bene', data: [{ ex: 1, name: 'Planche Lean', sets: [{ load: 10, reps: 10, done: true }] }] }] });

(async () => {
  const srv = await serve(8900 + Math.floor(Math.random() * 80));
  const origin = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch();
  for (const [w, h, tag] of [[390, 844, 'tel'], [1280, 900, 'pc']]) {
    const p = await page(b, { role: 'client', w, h, mobile: tag === 'tel', extra: extraClient() });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    let saved = null;
    await p.context().route(/\/rest\/v1\/workout_logs/, async route => {
      if (route.request().method() === 'POST') {
        saved = JSON.parse(route.request().postData() || '{}');
        return route.fulfill({ status: 201, json: Object.assign({ id: 99, done_at: new Date().toISOString(), seen_at: null }, saved) });
      }
      return route.fallback();
    });
    await p.goto(origin + '/#allenamento');
    await p.waitForTimeout(2200);
    const card = p.locator('[data-w="50"]').first();
    if (await card.count()) await card.click(); else await p.locator('[data-ow="50"]').first().click();
    await p.waitForTimeout(700);
    const guided = await p.locator('[data-guided-bar]').evaluate(el => {
      const timer = el.querySelector('[data-sess-timer]').getBoundingClientRect();
      const title = el.querySelector('.grow > b').getBoundingClientRect();
      return { text: el.innerText, gap: Math.round(title.top - timer.bottom), timer: el.querySelector('[data-sess-timer]').textContent };
    });
    ok(guided.timer === '0:00' && guided.text.includes('Sessione guidata') && guided.gap >= 10, `${tag} timer 0:00 sopra titolo con spazio ${guided.gap}px`);
    ok(!guided.text.includes('Timer, avanzamento automatico e ripresa anche il giorno dopo'), `${tag} sottotitolo timer rimosso`);
    await p.locator('[data-feel="🙂"]').click(); await p.waitForTimeout(250);
    await p.locator('[data-feel="💪"]').click(); await p.waitForTimeout(250);
    ok(await p.locator('[data-feel="🙂"].on,[data-feel="💪"].on').count() === 2, `${tag} due faccine principali selezionate insieme`);
    ok(await p.locator('[data-feel-more]').isVisible(), `${tag} pulsante + a destra delle principali`);
    await p.locator('[data-feel-more]').click(); await p.waitForTimeout(350);
    ok(await p.locator('[data-emoji]').count() > 150, `${tag} picker completo ${await p.locator('[data-emoji]').count()} faccine`);
    await p.locator('[data-emoji="🤯"]').click(); await p.waitForTimeout(250);
    await p.locator('.trEmojiSearch').fill('energia'); await p.waitForTimeout(250);
    await p.locator('[data-emoji="⚡"]').click(); await p.waitForTimeout(250);
    ok((await p.locator('[data-emoji-count]').innerText()).includes('4 scelte'), `${tag} picker conta 4 scelte`);
    await p.locator('[data-emoji-done]').click(); await p.waitForTimeout(350);
    ok(await p.locator('.tr-feelSel [data-feel="🤯"],.tr-feelSel [data-feel="⚡"]').count() === 2, `${tag} faccine extra visibili e modificabili prima invio`);
    await p.locator('[data-sess-start]').click(); await p.waitForTimeout(500);
    await p.locator('.tr-ex[data-k="0"] [data-done]').first().click(); await p.waitForTimeout(500);
    await p.locator('#trEnd').scrollIntoViewIfNeeded(); await p.locator('#trEnd').click(); await p.waitForTimeout(900);
    ok(saved && saved.feeling === 4 && /Faccine:.*🙂.*💪.*🤯.*⚡/.test(saved.note || ''), `${tag} report salvato con tutte le faccine: ${saved && saved.note}`);
    const repTxt = await p.locator('#trReport').evaluate(e => e.textContent).catch(() => ''); ok(repTxt.includes('Faccine:'), `${tag} report a schermo mostra faccine: ${repTxt.replace(/\s+/g, ' ').slice(0, 220)}`);

    await p.goto(origin + '/#mappa'); await p.waitForTimeout(1200);
    const map = await p.evaluate(() => {
      const view = document.getElementById('v-mappa');
      const out = document.getElementById('mOut');
      out.innerHTML = '<div class="tl" style="width:100%;height:80px"><div class="tl-in"></div></div>';
      const tl = out.querySelector('.tl');
      const gesture = new Event('gesturestart', { bubbles: true, cancelable: true });
      view.querySelector('h1').dispatchEvent(gesture);
      const pinchOut = new Event('touchmove', { bubbles: true, cancelable: true });
      Object.defineProperty(pinchOut, 'touches', { value: [{}, {}] });
      view.querySelector('h1').dispatchEvent(pinchOut);
      const pinchIn = new Event('touchmove', { bubbles: true, cancelable: true });
      Object.defineProperty(pinchIn, 'touches', { value: [{ clientX: 10, clientY: 10 }, { clientX: 30, clientY: 10 }] });
      tl.dispatchEvent(pinchIn);
      const vr = view.getBoundingClientRect(), tr = tl.getBoundingClientRect();
      return {
        touchAction: getComputedStyle(view).touchAction,
        gesturePrevented: gesture.defaultPrevented,
        outsidePrevented: pinchOut.defaultPrevented,
        viewW: Math.round(vr.width), tlW: Math.round(tr.width), innerW: window.innerWidth,
        docW: document.documentElement.scrollWidth
      };
    });
    ok(map.touchAction.includes('pan-x') && map.touchAction.includes('pan-y') && !map.touchAction.includes('pinch-zoom'), `${tag} mappa touch-action senza pinch pagina: ${map.touchAction}`);
    ok(map.gesturePrevented && map.outsidePrevented, `${tag} gesture/pinch fuori timeline bloccati`);
    ok(map.tlW >= map.viewW - 2 && map.docW <= map.innerW + 1, `${tag} mappa tutta larghezza senza vuoto laterale ${JSON.stringify(map)}`);
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, `${tag} nessun errore JS ${errs.slice(0, 2).join(' | ')}`);
    await p.close();
  }

  const pro = await page(b, { role: 'pro', w: 390, h: 844, mobile: true, extra: extraPro() });
  await pro.goto(origin + '/#allenamento'); await pro.waitForTimeout(2400);
  const doneTab = pro.locator('[data-tab="done"]');
  if (await doneTab.count()) { await doneTab.click(); await pro.waitForTimeout(600); }
  const proText = await pro.locator('#tr').innerText();
  ok(proText.includes('🙂 💪 🤯 ⚡'), 'coach lista Completati vede tutte le faccine');
  await pro.locator('[data-log="77"]').click(); await pro.waitForTimeout(500);
  ok((await pro.locator('.tr-bx').innerText()).includes('faccine 🙂 💪 🤯 ⚡'), 'coach dettaglio report vede tutte le faccine');
  await pro.close();
  await b.close(); srv.close();
  console.log(fail ? fail + ' ERRORI' : 'TUTTO OK');
  process.exit(fail ? 1 : 0);
})();
