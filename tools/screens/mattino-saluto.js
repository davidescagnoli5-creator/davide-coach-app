// Davide 20/12: messaggio del mattino del Coach AI. Saluto per nome (solo il nome proprio) secondo l'ora locale
// (buongiorno / buon pomeriggio 12-17 / buonasera dopo le 17 / «felice di vederti anche a quest'ora» dopo le 23), saluti
// che cambiano, incipit dai dati e poi elenco pratico. Mai studi, fonti, PMID, DOI o link al cliente.
// node tools/screens/mattino-saluto.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const REFS = 'Buongiorno Davide\nFonti\n[S1] The journal of nutrition, health & aging, 2024 Apr. PMID: 38350303; DOI: 10.1016/j.jnha.2024.100184; https://pubmed.ncbi.nlm.nih.gov/38350303/\n- Allenamento: Upper A.\n- Alimentazione: 5 pasti.';
const AI = 'Buongiorno Davide! Vedo dai tuoi dati che hai dormito bene e la prontezza è sopra il solito [S1].\n- Corpo: HRV 73 ms, sveglia alle 07:10, giornata buona per spingere.\n- Allenamento: Upper A, carichi pieni.\n- Alimentazione: 5 pasti, proteine a ogni pasto.\n- Integrazione: creatina dopo colazione (PMID: 28698222).\n\nFonti\n[S1] British journal of sports medicine, 2018. PMID: 28698222; DOI: 10.1136/bjsports-2017-097608; https://pubmed.ncbi.nlm.nih.gov/28698222/';
(async () => { const srv = await serve(8500 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    let sent = null;
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra: () => ({
      ai_daily: [{ id: 1, client_id: CL0, pro_id: PRO, day: ymd(new Date()), body: REFS }],
      profiles: [{ id: CL0, role: 'client', name: 'Davide Fonti Rossi', pro_id: PRO, info: { sesso: 'Uomo' } }, { id: PRO, role: 'pro', name: 'Davide Scagnoli', ai: {} }],
      workouts: [], workout_logs: [], health_days: [], supp_plans: []
    }) });
    await p.route('**/api/coach', async r => { sent = JSON.parse(r.request().postData() || '{}'); await r.fulfill({ json: { text: AI } }); });
    await p.addInitScript(() => { const f = d => { const z = new Date(Date.now() - d * 864e5); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
      localStorage.setItem('appsalute', JSON.stringify({ _uid: '00000000-0000-4000-8000-000000000100', wd: { oura: [{ day: f(0), hrv: 73, readiness: 88, sleepMin: 440, bedEnd: '07:10' }, ...[2, 3, 4, 5].map(d => ({ day: f(d), hrv: 65, readiness: 80, sleepMin: 430 }))] } })); });
    await p.goto(`${origin}/#oggi`); await p.waitForTimeout(4500); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => (x.closest('[data-bn-overlay]') || x).remove()));
    // saluti per fascia oraria (ora locale), nome proprio, varietà
    const G = await p.evaluate(() => { const M = window.MORNING, pr = { name: 'Carlo Bianchi', info: { sesso: 'Uomo' } }, prF = { name: 'Giulia Verdi', info: { sesso: 'Donna' } }, prX = { name: 'Sam Neri', info: {} };
      const at = h => { const d = new Date(); d.setHours(h, 10, 0, 0); return d; }, set = (h, P) => new Set([...Array(40)].map((_, i) => M.greet(at(h), P || pr, 'seme' + i)));
      return { m: [...set(8)], p: [...set(14)], s: [...set(19)], n: [...set(23)], n2: [...set(2)], f: [...set(23, prF)], x: [...set(8, prX), ...set(23, prX)], h: [M.slotOf(11), M.slotOf(12), M.slotOf(16), M.slotOf(17), M.slotOf(22), M.slotOf(23), M.slotOf(4), M.slotOf(5)] }; });
    ok(G.h.join() === 'mattina,pomeriggio,pomeriggio,sera,sera,notte,notte,mattina', w + ': fasce 5-12 / 12-17 / 17-23 / 23-5', G.h);
    ok(G.m.length >= 3 && G.m.every(t => /Carlo/.test(t) && /^(Buongiorno|Ciao Carlo, buongiorno)/.test(t)), w + ': mattina buongiorno, saluti diversi (' + G.m.length + ')', G.m);
    ok(G.p.length >= 3 && G.p.every(t => /buon pomeriggio/i.test(t) && /Carlo/.test(t)), w + ': pomeriggio buon pomeriggio', G.p);
    ok(G.s.length >= 3 && G.s.every(t => /buonasera/i.test(t) && /Carlo/.test(t)), w + ': sera buonasera', G.s);
    ok(G.n.length >= 3 && G.n.every(t => /^Ciao Carlo/.test(t) && /quest'ora|tarda/.test(t)) && G.n.some(t => /felice di vederti qui anche a quest'ora tarda\. Non sei ancora stanco\?/.test(t)), w + ': dopo le 23 «felice di vederti anche a quest\'ora tarda»', G.n);
    ok(G.n2.every(t => /^Ciao Carlo/.test(t)), w + ': alle 2 di notte stessa fascia', G.n2);
    ok(G.f.some(t => /stanca\?|sveglia\?/.test(t)) && !G.f.some(t => /stanco|sveglio\?/.test(t)), w + ': al femminile per una cliente', G.f);
    ok(!G.x.some(t => /\{|stanc|svegli[oa]\?|pront[oa]/.test(t)), w + ': sesso non noto → solo frasi neutre', G.x);
    // messaggio salvato con studi → riscritto, mostrato senza fonti, saluto col solo nome proprio
    const c = await p.evaluate(() => { const c = document.getElementById('mnCard'); return c && !c.hidden ? { hi: (c.querySelector('.hi') || {}).textContent, txt: c.textContent, li: [...c.querySelectorAll('ul.tx li')].map(x => x.textContent) } : null; });
    ok(!!sent && sent.science === false && sent.purpose === 'morning', w + ': messaggio con studi riscritto, richiesta AI senza letteratura', sent && { science: sent.science, purpose: sent.purpose });
    ok(sent && /NON scrivere il saluto/.test(sent.context) && /Niente studi, fonti/.test(sent.context) && /orario di sveglia/.test(sent.context) && /Orario di sveglia: 07:10/.test(sent.context), w + ': prompt: niente saluto né studi, sveglia nei dati', sent && sent.context.slice(0, 200));
    ok(c && /^(Buongiorno|Ciao|Buon pomeriggio|Buonasera)/.test(c.hi || '') && /Davide/.test(c.hi) && !/Fonti|Rossi/.test(c.hi), w + ': saluto col solo nome proprio («' + (c && c.hi) + '»)', c);
    ok(c && !/PMID|DOI|pubmed|https?:|\[S\d|Fonti|10\.1/i.test(c.txt), w + ': nessuno studio, PMID, DOI o link', c && c.txt);
    ok(c && /Vedo dai tuoi dati/.test(c.txt) && !/Buongiorno Davide!/.test(c.txt.replace(c.hi, '')), w + ': incipit dai dati, saluto dell\'AI tolto', c && c.txt);
    ok(c && c.li.length === 4 && c.li[0].startsWith('Corpo:') && c.li.some(t => t === 'Integrazione: creatina dopo colazione.'), w + ': elenco pratico pulito', c && c.li);
    // riepilogo senza AI: stesso schema (stato con sveglia per primo, incipit dai dati)
    const fb = await p.evaluate(() => window.MORNING.fallbackText(window.MORNING.facts(), { name: 'Upper A' }, ['Creatina']));
    ok(/^Dai tuoi dati oggi sei in gran forma/.test(fb) && /\n- Corpo: HRV 73 \(sopra la media 65\), prontezza 88 ↑, sonno 7 h 20, sveglia alle 07:10\. Giornata buona per spingere\.\n- Allenamento: Upper A\./.test(fb) && !/Buongiorno/.test(fb), w + ': riepilogo senza AI con stato e sveglia', fb);
    await p.locator('#mnCard').screenshot({ path: `tools/screens/out/mattino-saluto-${w}.png` });
    ok(!(p._errs || []).length, w + ': nessun errore JS', p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
