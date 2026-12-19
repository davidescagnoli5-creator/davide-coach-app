// Community: foto, video e vocali nei post (anche più allegati) e nei commenti, in ogni community e spazio, con i permessi dello spazio.
// Supabase finto: node tools/screens/community-media.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' ' + x : '')); if (!c) fail++; };
const now = () => new Date().toISOString();
const SP = [{ id: 1, pro_id: PRO, name: 'Community', icon: '💬', descr: 'Tutti', parent_id: null, mode: 'open', sort: 0 },
  { id: 2, pro_id: PRO, name: 'Progressi', icon: '📈', descr: 'Foto e traguardi', parent_id: 1, mode: 'open', sort: 1 },
  { id: 3, pro_id: PRO, name: 'Annunci', icon: '📣', descr: 'Solo il coach', parent_id: 1, mode: 'read', comments: false, sort: 2 }];
const extra = role => ({
  com_spaces: SP,
  com_posts: [{ id: 41, pro_id: PRO, author: CL0, author_name: 'Giulia Rossi', space_id: 2, group_id: null, body: 'Prima e dopo 8 settimane', media_path: PRO + '/' + CL0 + '/a.jpg', media_type: 'image/jpeg',
      media: [{ path: PRO + '/' + CL0 + '/a.jpg', type: 'image/jpeg' }, { path: PRO + '/' + CL0 + '/b.jpg', type: 'image/jpeg' }, { path: PRO + '/' + CL0 + '/v.webm', type: 'audio/webm' }], created_at: now() },
    { id: 42, pro_id: PRO, author: PRO, author_name: 'Davide Scagnoli', space_id: 3, group_id: null, body: 'Annuncio del coach', created_at: now() }],
  com_comments: [{ id: 7, post_id: 41, author: PRO, author_name: 'Davide Scagnoli', body: '🎤', media: [{ path: PRO + '/' + PRO + '/c-1-vocale.webm', type: 'audio/webm' }], created_at: now() }],
  com_reactions: [],
  profiles: role === 'pro' ? undefined : [{ id: CL0, role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: { community: true }, created_at: now() }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }],
});
const fakeMic = () => {
  navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() {} }] });
  window.MediaRecorder = class { constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm;codecs=opus'; } static isTypeSupported() { return true; }
    start() { this.state = 'recording'; this.iv = setInterval(() => this.ondataavailable && this.ondataavailable({ data: new Blob(['x'.repeat(200)], { type: 'audio/webm' }) }), 100); }
    stop() { clearInterval(this.iv); this.state = 'inactive'; this.ondataavailable && this.ondataavailable({ data: new Blob(['y'.repeat(50)], { type: 'audio/webm' }) }); setTimeout(() => this.onstop && this.onstop(), 10); } };
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function run(b, origin, role, w) {
  const mob = w < 500, T = role + ' ' + w + ': ';
  const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: r => { const o = extra(r); if (!o.profiles) delete o.profiles; return o; } });
  await p.addInitScript(fakeMic);
  const ups = [], ins = { com_posts: [], com_comments: [] };
  await p.route(/supabase\.co\/(storage\/v1\/object|rest\/v1\/(com_posts|com_comments|rpc\/my_spaces2))/, async r => { const u = r.request().url(), m = r.request().method();
    if (/rpc\/my_spaces2/.test(u)) return r.fulfill({ json: SP.map(s => Object.assign({}, s, { can_write: s.mode === 'open', can_comment: s.mode === 'open' || !!s.comments, locked: false })) });
    if (/storage\/v1\/object\/sign/.test(u)) return r.fulfill({ json: { signedURL: '/icon-192.png' } });
    if (/storage\/v1\/object\/community\//.test(u) && m === 'POST') { ups.push(decodeURIComponent(u.split('/object/community/')[1])); return r.fulfill({ json: { Key: 'community/x' } }); }
    const t = (/rest\/v1\/(com_posts|com_comments)/.exec(u) || [])[1];
    if (t && m === 'POST') { const row = Object.assign({ id: 900 + ins[t].length, created_at: now() }, JSON.parse(r.request().postData())); ins[t].push(row); return r.fulfill({ status: 201, json: row }); }
    return r.fallback(); });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.pmC{display:none!important}'; document.head.appendChild(st); })); // messaggio dei piani
  const click = async sel => { await p.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.click(sel); }; // la barra in alto del telefono non copre il tasto
  const ICON = require('fs').readFileSync(`${__dirname}/../../web/icon-192.png`); await p.route(/storage\/v1\/icon-192\.png/, r => r.fulfill({ body: ICON, contentType: 'image/png' }));
  await p.goto(`${origin}/#community`); await p.waitForTimeout(2500);
  await p.evaluate(() => { const a = document.querySelector('#cmBox [data-sp="2"]'); a && a.click(); }); await p.waitForTimeout(400);
  // post con più allegati e commento vocale già presenti
  ok(await p.locator('#cmBox [data-p="41"] .cmM.grid img').count() === 2, T + 'post con 2 foto in griglia');
  ok(await p.locator('#cmBox [data-p="41"] > .cmM audio').count() === 1, T + 'vocale del post visibile');
  ok(await p.locator('#cmBox [data-p="41"] .cmK .k audio').count() === 1, T + 'commento vocale riproducibile');
  ok(!/🎤/.test(await p.locator('#cmBox [data-p="41"] .cmK .k').first().innerText()), T + 'commento solo vocale: niente testo segnaposto');
  // nuovo post: 2 foto, una tolta, + video + vocale
  ok(await p.locator('#cmFi').count() === 1 && await p.locator('#cmFv').count() === 1 && await p.locator('#cmMic').count() === 1, T + 'pulsanti Foto, Video e Vocale nel post');
  await p.setInputFiles('#cmFi', [{ name: 'uno.png', mimeType: 'image/png', buffer: PNG }, { name: 'due.png', mimeType: 'image/png', buffer: PNG }]);
  ok(await p.locator('#cmFn .cmA').count() === 2, T + '2 foto allegate');
  await click('#cmFn [data-rmf="p:1"]'); ok(await p.locator('#cmFn .cmA').count() === 1, T + 'allegato tolto con ×');
  await p.setInputFiles('#cmFv', [{ name: 'giro.mp4', mimeType: 'video/mp4', buffer: PNG }]);
  await click('#cmMic'); await p.waitForTimeout(700); ok(/⏹/.test(await p.locator('#cmMic').innerText()), T + 'vocale in registrazione col tempo');
  await click('#cmMic'); await p.waitForTimeout(300);
  ok(await p.locator('#cmFn .cmA').count() === 3 && /Vocale 0:0/.test(await p.locator('#cmFn').innerText()), T + 'vocale allegato al post');
  await p.screenshot({ path: `${OUT}/cmmedia-post-${role}-${w}.png` });
  await p.fill('#cmTxt', 'Allenamento di oggi'); await click('#cmGo'); await p.waitForTimeout(600);
  const P = ins.com_posts[0] || {};
  ok(ups.length === 3 && ups.every(u => u.startsWith(PRO + '/' + (role === 'pro' ? PRO : CL0) + '/')), T + '3 file caricati nella cartella giusta', JSON.stringify(ups));
  ok(P.space_id === 2 && (P.media || []).length === 3 && P.media_path === (P.media || [])[0].path && /^audio\//.test(P.media[2].type), T + 'post salvato nello spazio con tutti gli allegati', JSON.stringify(P));
  ok(await p.locator('#cmBox [data-p="900"] .cmM.grid').count() === 1, T + 'post nuovo mostra foto e video');
  // commento con foto + vocale, senza testo; la bozza resta se la pagina si ridisegna
  const art = '#cmBox [data-p="41"]';
  await p.fill(`${art} form[data-c] input:not([type=file])`, 'bozza'); await click(`${art} [data-e="🔥"]`); await p.waitForTimeout(300);
  ok(await p.inputValue(`${art} form[data-c] input:not([type=file])`) === 'bozza', T + 'testo del commento resta dopo il ridisegno');
  await p.fill(`${art} form[data-c] input:not([type=file])`, '');
  await p.setInputFiles(`${art} input[data-cf][accept="image/*"]`, [{ name: 'piatto.png', mimeType: 'image/png', buffer: PNG }]);
  await click(`${art} [data-cmic]`); await p.waitForTimeout(500); await click(`${art} [data-cmic]`); await p.waitForTimeout(300);
  ok(await p.locator(`${art} [data-cas] .cmA`).count() === 2, T + 'foto e vocale pronti nel commento');
  await p.screenshot({ path: `${OUT}/cmmedia-commento-${role}-${w}.png` });
  const u0 = ups.length; await click(`${art} form[data-c] [type=submit]`); await p.waitForTimeout(600);
  const C = ins.com_comments[0] || {};
  ok(ups.length === u0 + 2 && ups.slice(u0).every(u => /\/c-/.test(u)), T + 'allegati del commento caricati');
  ok(C.post_id === 41 && (C.media || []).length === 2 && C.body.length >= 1, T + 'commento salvato con foto e vocale', JSON.stringify(C));
  ok(await p.locator(`${art} .cmK .k`).nth(1).locator('img, audio').count() === 2, T + 'commento nuovo mostra foto e vocale');
  // permessi: spazio di annunci senza commenti
  await p.evaluate(() => { const a = document.querySelector('#cmBox [data-sp="3"]') || document.querySelector('#cmBox [data-cm="list"]'); a && a.click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const a = document.querySelector('#cmBox [data-sp="3"]'); a && a.click(); }); await p.waitForTimeout(400);
  if (role === 'client') {
    ok(await p.locator('#cmTxt').count() === 0, T + 'annunci: il cliente non pubblica (permessi invariati)');
    ok(await p.locator('#cmBox [data-p="42"] form[data-c]').count() === 0, T + 'annunci senza commenti: nessun allegato nei commenti');
  } else ok(await p.locator('#cmTxt').count() === 1 && await p.locator('#cmBox [data-p="42"] [data-cmic]').count() === 1, T + 'coach: pubblica e commenta con allegati anche negli annunci');
  const errs = (p._errs || []).filter(e => !/realtime/i.test(e));
  ok(!errs.length, T + 'nessun errore JS', errs.join(' | '));
  await p.context().close();
}
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { for (const [role, w] of [['client', 390], ['pro', 1440], ['client', 1440]]) await run(b, origin, role, w); }
  catch (e) { ok(false, 'eccezione: ' + e.message); }
  await b.close(); srv.close(); console.log(fail ? `${fail} controlli falliti` : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
