// Attività da file (.fit di Zwift/Strava, .tcx, .gpx): lettura, salvataggio, niente doppioni con Garmin e con quelle scritte a mano, vista del coach.
// Chiesto da Davide il 24/12/2026 (consulenza con Tiziano Bellini: rulli Zwift e Technogym solo su Strava). node tools/screens/actfile.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const zlib = require('zlib');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (k, h, m) => { const d = new Date(); d.setDate(d.getDate() - k); d.setHours(h, m, 0, 0); return d; };
/* piccolo scrittore FIT: una sessione di bici virtuale con un punto al secondo */
function fit(start, secs, o) {
  const F0 = 631065600, B = []; const u8 = v => B.push(v & 255), u16 = v => { u8(v); u8(v >> 8); }, u32 = v => { u16(v & 65535); u16(Math.floor(v / 65536)); };
  const def = (l, num, f) => { u8(0x40 | l); u8(0); u8(0); u16(num); u8(f.length); f.forEach(x => x.forEach(u8)); };
  const t0 = Math.round(start / 1000) - F0;
  def(0, 0, [[0, 1, 0]]); u8(0); u8(4);
  def(1, 20, [[253, 4, 0x86], [3, 1, 2], [7, 2, 0x84], [6, 2, 0x84], [5, 4, 0x86], [2, 2, 0x84]]);
  for (let i = 0; i <= secs; i++) { u8(1); u32(t0 + i); u8(i % 50 ? 100 : 128); u16(120 + (i % 30)); u16(Math.round(o.km * 1e6 / secs)); u32(Math.round(o.km * 1e5 * i / secs)); u16((40 + 500) * 5); }
  def(2, 18, [[253, 4, 0x86], [2, 4, 0x86], [7, 4, 0x86], [8, 4, 0x86], [9, 4, 0x86], [11, 2, 0x84], [16, 1, 2], [17, 1, 2], [20, 2, 0x84], [21, 2, 0x84], [22, 2, 0x84], [15, 2, 0x84], [5, 1, 0], [6, 1, 0]]);
  u8(2); u32(t0 + secs); u32(t0); u32(secs * 1000); u32(secs * 1000); u32(Math.round(o.km * 1e5)); u16(o.kcal); u8(101); u8(128); u16(134); u16(149); u16(o.up); u16(11500); u8(2); u8(58);
  const d = Buffer.from(B), h = Buffer.alloc(12); h[0] = 12; h[1] = 16; h.writeUInt32LE(d.length, 4); h.write('.FIT', 8); return Buffer.concat([h, d, Buffer.alloc(2)]);
}
const tcx = s => `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>${s.toISOString()}</Id><Lap StartTime="${s.toISOString()}"><TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters><Calories>333</Calories><AverageHeartRateBpm><Value>140</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>160</Value></MaximumHeartRateBpm><Track>${[0, 900, 1800].map(x => `<Trackpoint><Time>${new Date(+s + x * 1000).toISOString()}</Time><DistanceMeters>${x / 1800 * 5000}</DistanceMeters><HeartRateBpm><Value>${140 + x / 90}</Value></HeartRateBpm></Trackpoint>`).join('')}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
const gpx = s => `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Giro in mountain bike</name><trkseg>${Array.from({ length: 61 }, (_, i) => `<trkpt lat="${44.5 + i * 0.001}" lon="10.7"><ele>${100 + i * 5}</ele><time>${new Date(+s + i * 20000).toISOString()}</time></trkpt>`).join('')}</trkseg></trk></gpx>`;
const seed = () => [
  { id: 1, client_id: CL0, day: ymd(at(0, 8, 45)), start_at: at(0, 8, 45).toISOString(), type: 'mtb', name: 'eMountain Biking', min: 178, km: 33.8, kcal: 595, avg_hr: null, source: 'garmin', ext_id: 'g1', extra: { end: 'x' }, hidden: false, note: '' },
  { id: 2, client_id: CL0, day: ymd(at(1, 19, 5)), start_at: at(1, 19, 5).toISOString(), type: 'cyclette', name: 'Cyclette', min: 36, km: 15.62, kcal: null, avg_hr: 99, source: 'manual', ext_id: null, extra: { kcalEst: 300 }, hidden: false, note: 'rulli', feel: 4 }
];
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
  let shared = null;
  const withDb = async (p, db) => { const log = []; let nid = 100;
    await p.route(/rest\/v1\/activities/, async r => { const q = r.request(), m = q.method(), u = new URL(q.url()); let body = null; try { body = q.postDataJSON(); } catch (e) {} log.push({ m, body });
      const eq = k => { const v = u.searchParams.get(k); return v && v.startsWith('eq.') ? v.slice(3) : null; };
      if (m === 'GET') { const c = eq('client_id'); return r.fulfill({ json: db.filter(x => !c || x.client_id === c) }); }
      if (m === 'POST') { const x = Object.assign({ id: ++nid, hidden: false, note: '' }, body); db.push(x); return r.fulfill({ status: 201, json: x }); }
      if (m === 'PATCH') { const x = db.find(y => y.id === +eq('id')); Object.assign(x, body); return r.fulfill({ json: x }); }
      r.fulfill({ json: [] }); }); return log; };
  const tidy = async p => { await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(e => e.remove())); };
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob }), db = seed(); await withDb(p, db); shared = db;
    await p.goto(`http://localhost:${port}/#attivita`); await p.waitForSelector('[data-atv-file]', { timeout: 15000 }); await tidy(p);
    const up = async files => { await p.click('.atvTop [data-atv-file]'); await p.waitForSelector('[data-af-in]', { state: 'attached' }); await p.setInputFiles('[data-af-in]', files); await p.waitForSelector('.afR,.afE'); };
    const save = async () => { await p.click('[data-af-ok]'); await p.waitForSelector('.atvO', { state: 'detached' }); await p.waitForTimeout(300); return p.$eval('#toast', e => e.textContent); };
    await p.click('.atvTop [data-atv-file]'); await p.waitForSelector('.afH'); await p.click('.afH summary'); await p.screenshot({ path: `${OUT}/actfile-guida-${w}.png` });
    chk(`${w}: la guida spiega Strava e Zwift`, /Esporta originale/.test(await p.$eval('.afH', e => e.innerText))); await p.click('[data-af-x]');
    // file sbagliato: messaggio chiaro, niente salvato
    await up([{ name: 'foto.fit', mimeType: 'x/y', buffer: Buffer.from('non sono un allenamento') }]);
    chk(`${w}: file sbagliato spiegato`, /Formato non riconosciuto/.test(await p.$eval('.afE', e => e.textContent)) && await p.locator('[data-af-ok]').count() === 0); await p.click('[data-af-x]');
    // nuova attività Zwift compressa (.fit.gz come esce da Strava)
    await up([{ name: 'zwift.fit.gz', mimeType: 'application/gzip', buffer: zlib.gzipSync(fit(+at(3, 19, 0), 2160, { km: 15.6, kcal: 272, up: 96 })) }]);
    const t = await p.$eval('.afR', e => e.innerText.replace(/\s+/g, ' ')); chk(`${w}: anteprima con potenza, FC, velocità, dislivello, calorie`, /15,6 km/.test(t) && /134 W/.test(t) && /101 bpm/.test(t) && /\+96 m/.test(t) && /272 kcal/.test(t) && /26 km\/h/.test(t) && /41,4 km\/h/.test(t), t);
    const ov = await p.evaluate(() => document.querySelector('.atvF').scrollWidth - document.querySelector('.atvF').clientWidth); chk(`${w}: niente sbordo laterale`, ov <= 1, ov);
    await p.screenshot({ path: `${OUT}/actfile-anteprima-${w}.png` });
    chk(`${w}: salvata`, /Attività salvata/.test(await save()));
    const z = db.find(x => x.source === 'file'); chk(`${w}: riga con dettaglio e grafico`, z && z.type === 'cyclette' && z.min === 36 && z.extra.fit.pwAvg === 134 && z.extra.fit.series.pw.length > 100, z && z.type);
    // stesso file di nuovo: nessun doppione
    const n0 = db.length; await up([{ name: 'zwift.fit', mimeType: 'x/y', buffer: fit(+at(3, 19, 0), 2160, { km: 15.6, kcal: 272, up: 96 }) }]); await save(); chk(`${w}: stesso file due volte = una attività`, db.length === n0);
    // stessa uscita di Garmin (registrata 2 minuti dopo): completa, non duplica e non cambia i dati Garmin
    await up([{ name: 'strava.fit', mimeType: 'x/y', buffer: fit(+at(0, 8, 47), 10560, { km: 33.5, kcal: 900, up: 320 }) }]); const tg = await save();
    chk(`${w}: Garmin completato, non duplicato`, db.length === n0 && db[0].km === 33.8 && db[0].kcal === 595 && db[0].avg_hr === 101 && db[0].elev_m === 320 && db[0].extra.end === 'x' && /già da Garmin/.test(tg), [tg, db[0]]);
    // rulli scritti a mano con l'ora a occhio: completati, nota e battito della persona restano
    await up([{ name: 'ieri.fit', mimeType: 'x/y', buffer: fit(+at(1, 18, 58), 2160, { km: 15.6, kcal: 272, up: 96 }) }]); await save();
    chk(`${w}: quella scritta a mano resta una, con nota e FC sue`, db.length === n0 && db[1].note === 'rulli' && db[1].avg_hr === 99 && db[1].kcal === 272 && db[1].extra.fit.pwAvg === 134, db[1]);
    // TCX + GPX insieme
    await up([{ name: 'corsa.tcx', mimeType: 'x/y', buffer: Buffer.from(tcx(at(5, 7, 0))) }, { name: 'giro.gpx', mimeType: 'x/y', buffer: Buffer.from(gpx(at(6, 7, 0))) }]);
    chk(`${w}: due file insieme`, /2 attività salvate/.test(await save()));
    const c = db.find(x => x.type === 'corsa'), g = db.find(x => x.type === 'mtb' && x.source === 'file'); chk(`${w}: TCX letto`, c && c.km === 5 && c.kcal === 333 && c.avg_hr === 140 && c.max_hr === 160, c); chk(`${w}: GPX letto`, g && Math.abs(g.km - 6.67) < 0.02 && g.min === 20 && g.elev_m === 300, g);
    // Garmin arrivato DOPO il file: in elenco ne resta una sola
    const n1 = await p.evaluate(() => document.querySelectorAll('#atvBox .atvI').length); db.push({ id: 900, client_id: CL0, day: z.day, start_at: new Date(Date.parse(z.start_at) + 30000).toISOString(), type: 'bici', name: 'Virtual', min: 35, km: 15, source: 'garmin', ext_id: 'g9', extra: {}, hidden: false, note: '' });
    await p.evaluate(() => ATTIVITA.reload()); await p.waitForTimeout(400); chk(`${w}: dispositivo arrivato dopo, sempre una`, await p.evaluate(() => document.querySelectorAll('#atvBox .atvI').length) === n1);
    await p.evaluate(() => document.querySelector('[data-atv-list]').scrollIntoView()); await p.screenshot({ path: `${OUT}/actfile-elenco-${w}.png` });
    // tocco sull'attività: stessa finestra di dettaglio di Garmin, con grafici; quella scritta a mano tiene i suoi numeri
    const det = async s => { await p.click(s); await p.waitForSelector('[data-ad-o] .adT'); await p.waitForTimeout(500); return p.$eval('[data-ad-o]', e => e.innerText.replace(/\s+/g, ' ')); };
    const d1 = await det(`[data-atv-dt="${z.id}"]`); chk(`${w}: il dettaglio apre potenza, tempo in movimento e grafici`, /134 W/.test(d1) && /Tempo in movimento/.test(d1) && /Grafici/.test(d1) && await p.locator('[data-adc="pw"]').count() === 1, d1.slice(0, 600));
    await p.screenshot({ path: `${OUT}/actfile-dettaglio-${w}.png` }); await p.click('[data-ad-x]');
    const d2 = await det('[data-atv-dt="2"]'); chk(`${w}: dettaglio dei rulli scritti a mano con la sua FC`, /FC media 99 bpm/i.test(d2) && /Grafici/.test(d2), d2.slice(0, 400)); await p.click('[data-ad-x]');
    const E = (p._errs || []).filter(m => !/realtime:(tr-c|tr-p|msg)-/.test(m)); chk(`${w}: nessun errore`, !E.length, E); await p.close();
  }
  { const p = await page(b, { role: 'pro', w: 1440, h: 900 }); await withDb(p, shared); await p.goto(`http://localhost:${port}/#clienti`); await p.waitForTimeout(1500);
    const n = await p.locator('text=Scheda ›').count(); for (let i = 0; i < n; i++) { await p.locator('text=Scheda ›').nth(i).click(); await p.waitForTimeout(500); if (/Alessandra Pallini/.test(await p.evaluate(() => document.querySelector('.caH h1')?.textContent || ''))) break; await p.click('.caBack'); await p.waitForTimeout(400); }
    await p.click('button[data-t="atv"]'); await p.waitForSelector('.atvSum'); await p.waitForTimeout(400); const t = await p.evaluate(() => [...document.querySelectorAll('.cpBox .atvI')].map(x => x.innerText.replace(/\s+/g, ' ')));
    chk('coach: vede i rulli dal file con i watt', t.some(x => /Cyclette.*File.*15,6 km.*134 W medi/.test(x)), t); await p.evaluate(() => document.querySelector('.cpBox .atvFl').scrollIntoView()); await p.screenshot({ path: `${OUT}/actfile-coach.png` }); await p.close(); }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0); })();
