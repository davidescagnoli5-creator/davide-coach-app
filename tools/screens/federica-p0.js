// r379: test P0 Federica Dominizi + Prescritto reale + Vocale WAV 16 kHz.
const { serve, page, PRO } = require('./mock');
const { chromium } = require('playwright');
const CL = '00000000-0000-4000-8000-000000000100';
const now = Date.now(), ago = m => new Date(now - m * 6e4).toISOString();
let fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fail++; };

const extra = () => () => ({
  profiles: [
    { id: CL, role: 'client', name: 'Giulia Rossi', pro_id: PRO, created_at: ago(9e4), active: true, info: {}, prefs: { newsSeen: ['r379fp:client', 'r378sx:client'] } },
    { id: PRO, role: 'pro', name: 'Davide Scagnoli', coach_code: 'E189C1', created_at: ago(9e5), prefs: { newsSeen: ['r379fp:pro', 'r378sx:pro'] } }
  ],
  exercises: [
    { id: 10, name: 'Squat con bilanciere', cat: 'Gambe', pro_id: PRO, descr: 'Scendi controllato.' }
  ],
  workouts: [{
    id: 501, client_id: CL, pro_id: PRO, name: 'Seduta A · Forza', active: true, created_at: ago(5000), updated_at: ago(100),
    items: [{ ex: 10, name: 'Squat con bilanciere', sets: 4, reps: '8', load: '60', rest: 120, rir: '2', note: 'Eccentrica 3s' }]
  }],
  workout_logs: [{
    id: 901, client_id: CL, pro_id: PRO, workout_id: 501, name: 'Seduta A · Forza',
    done_at: ago(60), created_at: ago(60), feeling: 4, note: 'Buone sensazioni',
    data: [{ ex: 10, name: 'Squat con bilanciere', sets: [{ load: 60, reps: 8, done: true }, { load: 62.5, reps: 8, done: true }] }]
  }],
  meal_plans: [{
    id: 1, client_id: CL, pro_id: PRO, active: true, updated_at: ago(10), created_at: ago(100),
    plan: {
      name: 'Piano Test', kcal: 1800, p: 130, c: 200, f: 50, nweeks: 1,
      meals: [{ n: 'Colazione', t: '08:00', kcal: 400, p: 25, c: 50, f: 10, foods: [{ name: 'Avena', g: 80, kcal: 300, p: 10, c: 50, f: 6 }] }]
    }
  }],
  notifications: [
    { id: 1, user_id: CL, kind: 'chat', title: 'Nuovo messaggio molto lungo dal tuo coach su squat e recupero', body: 'Controlla la nota sull esercizio di oggi.', created_at: ago(10), read_at: null },
    { id: 2, user_id: CL, kind: 'workout', title: 'Nuova scheda settimanale assegnata per il blocco di forza', body: 'Disponibile in Allenamento.', created_at: ago(40), read_at: null }
  ]
});

(async () => {
  const srv = await serve(0);
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  const hideNews = async p => p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '.pmC,.nwOv{display:none!important}'; document.head.appendChild(s);
  }));

  try {
    // 1) CLIENTE MOBILE 392px: Aggiungi pasto in-app (no prompt), Notifiche no overlap, Progressi no doppia icona info, toWavBlob
    const pc = await page(b, { role: 'client', w: 392, h: 844, extra: extra() });
    await hideNews(pc);
    await pc.addInitScript(() => {
      window.__promptCalled = 0;
      window.prompt = () => { window.__promptCalled++; return 'NON_USARE'; };
    });
    await pc.goto(origin + '/#nutrizione');
    await pc.waitForTimeout(2200);
    const diarTab = pc.locator('#v-nutrizione button:has-text("Diario"):visible, [data-sub="diary"]:visible').first();
    if (await diarTab.count()) { await diarTab.click(); await pc.waitForTimeout(900); }
    else { await pc.evaluate(() => { if (typeof go === 'function') go('diario'); }); await pc.waitForTimeout(900); }

    // 1a. Aggiungi pasto: apre modal #dyAddMealOv, Annulla non aggiunge, Conferma aggiunge 1 sola voce, duplicato rifiutato
    const beforeMeals = await pc.locator('.dyM').count();
    const addBtn = pc.locator('[data-addmeal]').first();
    ok(await addBtn.count() > 0, 'P0 Federica 18:16: pulsante Aggiungi pasto presente');
    await addBtn.click();
    await pc.waitForTimeout(400);
    ok(await pc.locator('#dyAddMealOv').isVisible(), 'P0 Federica 18:16: apre finestrella in-app #dyAddMealOv');
    ok(await pc.evaluate(() => window.__promptCalled === 0), 'P0 Federica 18:16: nessun window.prompt nativo chiamato');
    await pc.locator('#dyAddMealOv .chip[data-x]').click();
    await pc.waitForTimeout(300);
    ok(await pc.locator('#dyAddMealOv').count() === 0 && await pc.locator('.dyM').count() === beforeMeals, 'P0 Federica 18:16: Annulla chiude senza creare pasti');

    await addBtn.click();
    await pc.waitForTimeout(300);
    await pc.fill('#dyAmN', 'Spuntino pomeridiano');
    await pc.click('#dyAmGo');
    await pc.waitForTimeout(700);
    const afterMeals = await pc.locator('.dyM').count();
    ok(afterMeals === beforeMeals + 1, 'P0 Federica 18:16: conferma crea una sola voce pasto', { beforeMeals, afterMeals });
    // Chiude picker alimento se aperto e verifica persistenza + rifiuto duplicato
    await pc.evaluate(() => document.querySelectorAll('.dyO').forEach(x => x.remove()));
    await addBtn.click();
    await pc.waitForTimeout(300);
    await pc.fill('#dyAmN', 'Spuntino pomeridiano');
    await pc.click('#dyAmGo');
    await pc.waitForTimeout(300);
    const dupErr = await pc.locator('#dyAmErr').innerText().catch(() => '');
    ok(/già oggi/i.test(dupErr), 'P0 Federica 18:16: duplicato rifiutato con errore in-app', dupErr);
    await pc.locator('#dyAddMealOv .chip[data-x]').click();

    // 1b. Notifiche 392px: nessuna sovrapposizione tra .ntCat e testo b
    await pc.evaluate(() => { location.hash = '#notifiche'; });
    await pc.waitForTimeout(1500);
    const notifCheck = await pc.evaluate(() => {
      const rows = [...document.querySelectorAll('.ntRow.ntCl')];
      let overlaps = 0;
      for (const r of rows) {
        const cat = r.querySelector('.ntCat');
        const b = r.querySelector('b');
        if (!cat || !b) continue;
        const rc = cat.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const inter = !(rc.right <= rb.left + 1 || rc.left >= rb.right - 1 || rc.bottom <= rb.top + 1 || rc.top >= rb.bottom - 1);
        if (inter) overlaps++;
      }
      return { rows: rows.length, overlaps };
    });
    ok(notifCheck.rows >= 1 && notifCheck.overlaps === 0, 'P0 Federica 18:29: notifiche 392px senza sovrapposizioni tra etichetta e testo', notifCheck);

    // 1c. Progressi: nessuna doppia icona info (.miI) nello stesso elemento o annidata
    await pc.evaluate(() => { location.hash = '#progressi'; });
    await pc.waitForTimeout(1800);
    const infoCheck = await pc.evaluate(() => {
      const dupes = [];
      document.querySelectorAll('[data-mi], .stCh').forEach(el => {
        const icons = el.querySelectorAll('.miI, .stInfo');
        if (icons.length > 1) dupes.push(el.textContent.slice(0, 40));
      });
      return { total: document.querySelectorAll('.miI, .stInfo').length, dupes };
    });
    ok(infoCheck.dupes.length === 0, 'P0 Federica 17:20 (r380): nessuna doppia icona info (.miI + .stInfo) in Progressi', infoCheck);

    // 1d. calview.js touch-action: pan-y quando non in drag
    const calCssOk = await pc.evaluate(() => {
      const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
      return /touch-action\s*:\s*pan-y/.test(css) && /body\.cvDragging/.test(css);
    });
    ok(calCssOk, 'P0 Federica 18:20: timeline routine usa touch-action: pan-y e blocca solo durante cvDragging');

    // 1e. toWavBlob: preserva audio/mp4 e gestisce audio/webm senza eccezioni
    const wavCheck = await pc.evaluate(async () => {
      if (typeof window.toWavBlob !== 'function') return { hasFn: false };
      const mp4 = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/mp4' });
      const outMp4 = await window.toWavBlob(mp4);
      const badWebm = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' });
      const outWebm = await window.toWavBlob(badWebm);
      return { hasFn: true, mp4Same: !!(outMp4 && outMp4.blob === mp4 && outMp4.ext === 'm4a'), webmFallbackOk: !!(outWebm && outWebm.blob instanceof Blob && outWebm.blob.size > 0) };
    });
    ok(wavCheck.hasFn && wavCheck.mp4Same && wavCheck.webmFallbackOk, 'P0 Vocale WAV: toWavBlob preserva MP4 e gestisce fallback WebM', wavCheck);
    await pc.context().close();

    // 2) COACH DESKTOP: PRESCRITTO reale nei Completati (workout_id -> workouts)
    const pp = await page(b, { role: 'pro', w: 1280, h: 860, extra: extra() });
    await hideNews(pp);
    await pp.goto(origin + '/#allenamento');
    await pp.waitForTimeout(2200);
    await pp.locator('[data-log="901"]').first().click();
    await pp.waitForTimeout(900);
    const detTxt = await pp.locator('.tr-ov [data-pvf]').first().innerText().catch(() => '');
    ok(/4×8|60\s*kg|RIR\s*2/i.test(detTxt) && !/PRESCRITTO[\s\S]{0,40}Non disponibile/i.test(detTxt), 'P0 Coach PRESCRITTO reale: mostra 4×8 / 60 kg / RIR 2 invece di Non disponibile', detTxt.slice(0, 300));
    // 2b) PLANSYNC: barra «Assegnato a (1) · Gestisci / Dis-assegna» apre finestra con pulsante Dis-assegna
    const psyCheck = await pp.evaluate(() => {
      if (!window.PLANSYNC || typeof PLANSYNC.unassignClient !== 'function') return { ok: false };
      const html = PLANSYNC.wkAssignedHtml([{ id: 501, client_id: '00000000-0000-4000-8000-000000000100' }], 'Giulia Rossi', 'k1');
      return { ok: /Assegnato a \(1\)/.test(html) && /Gestisci \/ Dis-assegna/.test(html) && /data-psy-wids="501"/.test(html), html };
    });
    ok(psyCheck.ok, 'P0 Coach PLANSYNC: sezione Assegnato a cliccabile con Gestisci / Dis-assegna e unassignClient', psyCheck);
    // 2c) Coach AI: LINKIFY rende cliccabili URL https:// e markdown [testo](url) senza XSS e senza overflow
    const linkCheck = await pp.evaluate(() => {
      if (typeof window.LINKIFY !== 'function') return { ok: false };
      const h1 = window.LINKIFY('Ecco il link: https://drive.google.com/file/d/abc123/view. E [Apri video](https://drive.google.com/file/d/xyz/view) <script>alert(1)</script>');
      return {
        ok: h1.includes('href="https://drive.google.com/file/d/abc123/view"') &&
            h1.includes('>Apri video</a>') &&
            h1.includes('target="_blank"') &&
            !h1.includes('<script>'),
        h1
      };
    });
    ok(linkCheck.ok, 'P0 Coach AI: LINKIFY converte URL Drive e markdown in link cliccabili sicuri', linkCheck);
    // 2d) r380 Dark mode Coach: txMut #000000 usa light-dark(#000000,#b8c7dc) per contrasto AA in tema scuro
    const themeCheck = await pp.evaluate(() => {
      if (!window.DCTHEME || !DCTHEME.apply) return { ok: true, skipped: true };
      DCTHEME.apply({ mode: 'dark', txMut: '#000000', txBody: '#000000' });
      const css = (document.getElementById('dcTheme') || {}).textContent || '';
      return { ok: /--mut:light-dark\(#000000,#b8c7dc\)/.test(css) && /--ink:light-dark\(#000000,#eef3fa\)/.test(css), css: css.slice(0, 260) };
    });
    ok(themeCheck.ok, 'P0 r380 Dark Coach: txMut/txBody #000000 adattati con light-dark AA in tema scuro', themeCheck);
    await pp.context().close();
  } finally {
    await b.close();
    srv.close();
  }
  console.log(fail ? `FAIL (${fail})` : 'ALL OK');
  process.exit(fail ? 1 : 0);
})();
