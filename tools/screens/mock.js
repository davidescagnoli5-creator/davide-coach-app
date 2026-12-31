// Mock Supabase + server statico per screenshot dell'app
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = require('path').join(__dirname, '../../web');
const PRO = '00000000-0000-4000-8000-000000000001';
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const names = ['Alessandra Pallini','Alessandro Torelli','Alessio Marnetti','Alhena Alberici','Andrea Bianconi','Maria Vittoria Castellanos De La Fuente','Luca Rossi','Giulia Verdi'];
const now = new Date().toISOString(), day = d => new Date(Date.now() - d * 864e5).toISOString();
function fx(role) {
  const me = role === 'pro' ? PRO : CL(0);
  const clients = names.map((n, i) => ({ id: CL(i), role: 'client', name: n, pro_id: PRO, created_at: day(40), info: { obiettivo: i % 2 ? 'Ricomposizione corporea e miglioramento della forza' : 'Dimagrimento' }, active: true }));
  const pro = { id: PRO, role: 'pro', name: 'Davide Scagnoli', created_at: day(300), coach_code: 'E189C1' };
  const longT = ['Anamnesi Femminile (CoachPlus)', 'Feedback e Valutazione Globale di Fine Percorso', 'Check-In Allenamenti dell\'ultima Programmazione', 'Check-In Alimentazione dell\'ultimo mese + Feedback'];
  const forms = longT.map((t, i) => ({ id: i + 1, pro_id: PRO, title: t, kind: ['anamnesi','check','check','check'][i], questions: Array.from({ length: 15 + i }, (_, k) => ({ id: 'q' + k, type: 'text', label: 'Domanda ' + k })), created_at: day(10) }));
  const mealPlan = cid => ({ id: 1, client_id: cid, pro_id: PRO, title: 'Dimagrimento e trattamento del Lipedema + Digiuno Intermittente | ' + names[0] + ' - Agosto 2026', active: true, created_at: day(20), updated_at: day(1), plan: { name: 'Piano del coach', kcal: 1850, p: 130, c: 180, f: 60, meals: [{ n: 'Colazione', t: '07:30', kcal: 450, p: 30, c: 50, f: 12, foods: [{ name: 'Yogurt greco 0%', g: 170 }] }, { n: 'Pranzo', t: '13:00', kcal: 650, p: 45, c: 70, f: 18, foods: [{ name: 'Riso basmati', g: 80 }] }] }, data: { kcal: 1850, p: 130, c: 180, f: 60, meals: [{ name: 'Colazione', foods: [{ name: 'Yogurt greco 0%', g: 170 }, { name: 'Avena', g: 40 }] }, { name: 'Pranzo', foods: [{ name: 'Riso basmati', g: 80 }, { name: 'Petto di pollo', g: 150 }] }] } });
  const workout = (cid, i) => ({ id: 10 + i, client_id: cid, pro_id: PRO, name: 'Blocco di Intensificazione - Avanzato 1 - UOMO - 4xweek - Focus Petto, Spalle e Addome ' + (i + 1), created_at: day(30), end_date: day(1), days: [{ name: 'Upper 1', items: [{ ex: 1, sets: 4, reps: '8-10', rest: 90 }] }], archived: false });
  return {
    profiles: role === 'pro' ? [pro, ...clients] : [Object.assign({}, clients[0], { id: CL(0) }), pro],
    forms, form_assign: [{ id: 1, form_id: 1, client_id: CL(0), pro_id: PRO, status: 'done', created_at: day(5), done_at: day(3), answers: {} }, { id: 2, form_id: 2, client_id: CL(1), pro_id: PRO, status: 'sent', created_at: day(2) }],
    meal_plans: names.map((_, i) => mealPlan(CL(i))), workouts: names.slice(0, 5).map((_, i) => workout(CL(i), i)),
    messages: names.map((n, i) => ({ id: i + 1, client_id: CL(i), pro_id: PRO, sender: CL(i), body: 'Ciao coach, ho una domanda sul piano di questa settimana, posso spostare il pasto libero?', created_at: day(i / 3) })),
    supp_plans: [{ id: 1, client_id: CL(0), pro_id: PRO, title: 'Integrazione Giornaliera Base + Vit. D + Supporto Vascolare + Supporto per il sonno', active: true, created_at: day(15), items: [{ name: 'Vitamina D3', dose: '2000 UI', timing: 'Colazione' }, { name: 'Magnesio bisglicinato', dose: '300 mg', timing: 'Sera' }] }],
    exercises: [{ id: 1, name: 'Panca piana con bilanciere', cat: 'Petto' }, { id: 2, name: 'Squat', cat: 'Gambe' }],
    client_groups: [{ id: 1, pro_id: PRO, name: 'Emotivo/Identitario' }, { id: 2, pro_id: PRO, name: 'High Performer' }, { id: 3, pro_id: PRO, name: 'Executive - Praticità' }],
    group_members: [{ group_id: 1, client_id: CL(0) }, { group_id: 2, client_id: CL(1) }],
    appointments: [{ id: 1, pro_id: PRO, client_id: CL(0), title: 'Check mensile', starts_at: new Date(Date.now() + 36e5).toISOString(), ends_at: new Date(Date.now() + 72e5).toISOString() }],
    client_tasks: [{ id: 1, pro_id: PRO, client_id: CL(1), title: 'Rinnovare il programma di allenamento entro venerdì', due: day(-2), done: false }],
    posts: [],
    com_spaces: [{ id: 1, pro_id: PRO, name: 'Generale', created_at: day(20) }],
    food_diary: [{ id: 1, client_id: CL(0), day: now.slice(0, 10), meal: 'Pranzo', name: 'Riso basmati', g: 80, kcal: 290, created_at: now }],
    health_days: Array.from({ length: 7 }, (_, i) => ({ user_id: CL(0), day: day(i).slice(0, 10), steps: 7000 + i * 300, sleep_min: 420, hrv: 55, rhr: 54 })),
    weigh_ins: Array.from({ length: 6 }, (_, i) => ({ id: i, user_id: CL(0), client_id: CL(0), day: day(i * 7).slice(0, 10), weight: 72 - i * .4, created_at: day(i * 7) })),
    maps: [], plan_history: [], progressions: [{ id: 1, pro_id: PRO, kind: 'meal', name: 'Reverse diet 8 settimane', rule: { weeks: 8 } }],
    sub_offers: [{ id: 1, pro_id: PRO, name: 'Coaching completo trimestrale con check settimanale', price: 390, months: 3 }],
    client_subs: [{ id: 1, pro_id: PRO, client_id: CL(0), offer_id: 1, starts: day(30).slice(0, 10), ends: day(-60).slice(0, 10), status: 'active' }],
    notifications: [], signal_state: [], consents: ['privacy','age18','dpa','health','ai'].map(k => ({ user_id: me, kind: k, granted: true, version: '2026-12-v1', created_at: day(1) })),
    team_members: [], price_list: [], showcase: [], feedback: [],
  };
}
function filt(rows, q) {
  for (const [k, v] of q) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^eq\.(.*)$/.exec(v); if (m) rows = rows.filter(r => !(k in r) || String(r[k]) === m[1]);
    const mi = /^in\.\((.*)\)$/.exec(v); if (mi) { const vals = mi[1].split(',').map(x => x.replace(/^"|"$/g, '')); rows = rows.filter(r => !(k in r) || vals.includes(String(r[k]))); }
    if (k === 'or') { const parts = v.replace(/^\(|\)$/g, '').split(','); rows = rows.filter(r => parts.some(c => { const x = /^(\w+)\.(eq|is)\.(.*)$/.exec(c); if (!x) return true; if (!(x[1] in r)) return true; const val = r[x[1]]; return x[2] === 'is' ? (x[3] === 'null' ? val == null : String(val) === x[3]) : String(val) === x[3]; })); } }
  const lim = q.get('limit'); if (lim) rows = rows.slice(0, +lim); return rows;
}
function serve(port) {
  return new Promise(r => { const s = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/' || !path.extname(p)) p = '/index.html';
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    const ext = path.extname(f); res.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }[ext] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }).on('error', e => { if (e.code === 'EADDRINUSE' && !s.__retry) { s.__retry = 1; s.listen(0, () => r(s)); } else throw e; }).listen(port, () => r(s)); }); // porta occupata (test in parallelo): ne prende una libera, i test usano srv.address().port
}
async function page(browser, { role = 'pro', w = 1440, h = 900, mobile = false, sab = 0, extra = null, inst = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block', colorScheme: process.env.DARK ? 'dark' : 'light' });
  const uid = role === 'pro' ? PRO : CL(0), F = Object.assign(fx(role), extra ? extra(role, { PRO, CL }) : {});
  const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: now };
  const sess = { access_token: 'x.eyJzdWIiOiIxIn0.x', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, refresh_token: 'r', user };
  await ctx.addInitScript(([s, sab, inst]) => { localStorage.setItem('sb-cprxonxsgbtfdvszyais-auth-token', JSON.stringify(s)); localStorage.setItem('dc-onb', '1'); localStorage.setItem('dc-no-popups', '1'); // popup novita/posizione barra solo nei test che li provano, come instSkip
    if (!inst && !sessionStorage.getItem('instSkip')) sessionStorage.setItem('instSkip', String(Date.now() + 864e5)); // finestra "Scarica l'app" solo nei test che la provano
    if (sab) { window.__NATIVE_APP = { os: 'android' }; } }, [sess, sab, inst]);
  await ctx.route(/supabase\.co|\/api\//, async route => { if (process.env.DELAY) await new Promise(r => setTimeout(r, +process.env.DELAY)); const u = new URL(route.request().url()), pth = u.pathname;
    if (pth.startsWith('/auth/v1/user')) return route.fulfill({ json: user });
    if (pth.startsWith('/auth/v1/')) return route.fulfill({ json: sess });
    if (pth.startsWith('/rest/v1/rpc/')) { const fn = pth.split('/').pop();
      if (fn === 'consent_state') { const o = {}; ['privacy','age18','dpa','health','ai'].forEach(k => o[k] = { granted: true, version: '2026-12-v1', at: now }); return route.fulfill({ json: o }); }
      if (fn === 'ai_plan_ok') return route.fulfill({ json: true });
      return route.fulfill({ json: null }); }
    if (pth.startsWith('/rest/v1/')) { const t = pth.split('/')[3]; const rows = filt(F[t] || [], u.searchParams);
      if (route.request().method() !== 'GET') { const pref = route.request().headers()['prefer'] || '';
        /* PostgREST vero: update().select() (return=representation) restituisce le righe aggiornate;
           senza, il codice che verifica quante righe sono cambiate vede sempre 0 (r255 notifiche non lette). */
        if (route.request().method() === 'PATCH' && /return=representation/.test(pref)) return route.fulfill({ status: 200, json: rows });
        return route.fulfill({ status: 201, json: [] }); }
      const one = (route.request().headers()['accept'] || '').includes('pgrst.object');
      return route.fulfill({ json: one ? (rows[0] || null) : rows, headers: { 'content-range': `0-${rows.length}/${rows.length}` } }); }
    if (pth.startsWith('/realtime')) return route.abort();
    return route.fulfill({ json: {} }); });
  // ctx.route non intercetta i WebSocket: senza questa riga ogni test apre connessioni realtime vere sul database di Davide (31/12: 15.700 in un giorno)
  await ctx.routeWebSocket(/supabase\.co\/realtime/, ws => ws.close());
  const p = await ctx.newPage(); p.on('pageerror', e => (p._errs = p._errs || []).push(e.message)); return p;
}
module.exports = { serve, page, PRO, fx, filt };
