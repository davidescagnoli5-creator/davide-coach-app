/* Attività extra del cliente (#attivita): corsa, camminata, bici, nuoto, salto della corda e qualsiasi altro sport o movimento.
   Nasce da un'idea in bacheca ("allenamento aggiuntivo"). Il cliente registra tipo, data e ora, durata, distanza, quantità
   (salti, vasche, round, buche, piani…), dislivello, intensità 1-10, calorie (stimate se vuote), battito, passi, sensazione e note.
   Arrivano da sole: wearable collegati lato server (Oura, Whoop, Withings, Fitbit, Polar: trigger act_from_wearable su
   wearable_metrics, step 57) e telefono (Health Connect / Apple Salute: righe source 'phone' scritte da qui quando l'app sincronizza).
   Il coach le vede nella scheda del cliente (tab "Attività"). Realtime: nuove attività compaiono senza ricaricare.
   Dati: tabella activities. Le righe dei wearable/telefono non si cancellano: "Nascondi" mette hidden=true (non tornano alla sincronizzazione). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); } };
  const nf = (v, d = 0) => Number(v).toLocaleString('it-IT', { maximumFractionDigits: d, minimumFractionDigits: 0 });

  /* ---------------- catalogo ----------------
     [chiave, nome, categoria, emoji, MET, campi]. Campi: d distanza km, m distanza in metri (nuoto), e dislivello,
     q:<unità> quantità (salti, vasche, round, buche, piani, serie), p:<km|kmh|100m> ritmo calcolato, s passi */
  const CATS = ['Cardio all\'aperto', 'Palestra e indoor', 'Acqua', 'Sport', 'Mente e corpo', 'Neve e ghiaccio', 'Quotidiano', 'Altro'];
  const RAW = [
    ['corsa', 'Corsa', 0, '🏃', 9.8, 'd e p:km s'], ['trail', 'Trail running', 0, '⛰️', 9, 'd e p:km s'], ['camminata', 'Camminata', 0, '🚶', 3.5, 'd e p:km s'],
    ['camminata_veloce', 'Camminata veloce', 0, '🚶', 5, 'd e p:km s'], ['nordic', 'Nordic walking', 0, '🥢', 4.8, 'd e p:km s'], ['escursione', 'Escursione / trekking', 0, '🥾', 6, 'd e p:km s'],
    ['bici', 'Bici da strada', 0, '🚴', 7.5, 'd e p:kmh'], ['mtb', 'Mountain bike', 0, '🚵', 8.5, 'd e p:kmh'], ['ebike', 'Bici elettrica', 0, '🚲', 4, 'd e p:kmh'],
    ['bici_citta', 'Bici in città', 0, '🚲', 5.5, 'd p:kmh'], ['pattinaggio', 'Pattini in linea', 0, '🛼', 7, 'd p:kmh'], ['monopattino', 'Monopattino', 0, '🛴', 3, 'd p:kmh'],
    ['tapis', 'Tapis roulant', 1, '🏃', 8, 'd e p:km s'], ['cyclette', 'Cyclette', 1, '🚴', 7, 'd p:kmh'], ['rulli', 'Bici sui rulli', 1, '🚴', 7.5, 'd e p:kmh'], ['spinning', 'Spinning', 1, '🚴', 8.5, 'd'],
    ['ellittica', 'Ellittica', 1, '〰️', 5, 'd'], ['vogatore', 'Vogatore', 1, '🚣', 7, 'd'], ['scale', 'Scale / stepper', 1, '🪜', 9, 'q:piani e'],
    ['corda', 'Salto della corda', 1, '🪢', 11, 'q:salti'], ['forza', 'Pesi / forza', 1, '🏋️', 5, 'q:serie'], ['funzionale', 'Funzionale / CrossFit', 1, '🤸', 8, 'q:round'],
    ['hiit', 'HIIT / Tabata', 1, '⚡', 8, 'q:round'], ['circuito', 'Circuito', 1, '🔁', 8, 'q:giri'], ['calisthenics', 'Calisthenics / corpo libero', 1, '🤸', 6, 'q:serie'],
    ['corso', 'Corso fitness di gruppo', 1, '👯', 6.5, ''], ['ballo', 'Ballo / danza', 1, '💃', 5, ''], ['zumba', 'Zumba', 1, '💃', 6.5, ''],
    ['nuoto', 'Nuoto in piscina', 2, '🏊', 7, 'm q:vasche p:100m'], ['nuoto_libero', 'Nuoto in acque libere', 2, '🌊', 8, 'm p:100m'], ['acquagym', 'Acquagym', 2, '💦', 5, ''],
    ['kayak', 'Canoa / kayak', 2, '🛶', 5, 'd p:kmh'], ['sup', 'SUP', 2, '🏄', 6, 'd p:kmh'], ['surf', 'Surf', 2, '🏄', 3, ''], ['vela', 'Vela', 2, '⛵', 3, 'd'], ['sub', 'Immersione', 2, '🤿', 7, ''],
    ['calcio', 'Calcio', 3, '⚽', 7, 'd s'], ['calcetto', 'Calcetto', 3, '⚽', 8, 'd s'], ['basket', 'Basket', 3, '🏀', 6.5, ''], ['pallavolo', 'Pallavolo', 3, '🏐', 4, ''],
    ['beach_volley', 'Beach volley', 3, '🏐', 8, ''], ['tennis', 'Tennis', 3, '🎾', 7.3, ''], ['padel', 'Padel', 3, '🎾', 6, ''], ['ping_pong', 'Ping pong', 3, '🏓', 4, ''],
    ['badminton', 'Badminton', 3, '🏸', 5.5, ''], ['squash', 'Squash', 3, '🎾', 7.3, ''], ['rugby', 'Rugby', 3, '🏉', 8.3, ''], ['golf', 'Golf', 3, '⛳', 4.8, 'q:buche d s'],
    ['boxe', 'Boxe', 3, '🥊', 9, 'q:round'], ['kickboxing', 'Kickboxing', 3, '🥊', 10, 'q:round'], ['arti_marziali', 'Arti marziali (judo, karate, BJJ…)', 3, '🥋', 10, ''],
    ['arrampicata', 'Arrampicata / boulder', 3, '🧗', 8, 'q:vie'], ['equitazione', 'Equitazione', 3, '🐎', 5.5, ''], ['scherma', 'Scherma', 3, '🤺', 6, ''],
    ['yoga', 'Yoga', 4, '🧘', 3, ''], ['pilates', 'Pilates', 4, '🧘', 3, ''], ['stretching', 'Stretching / mobilità', 4, '🙆', 2.5, ''],
    ['respirazione', 'Respirazione / meditazione', 4, '🌬️', 1.3, ''], ['tai_chi', 'Tai chi', 4, '☯️', 3, ''],
    ['sci', 'Sci alpino', 5, '⛷️', 7, 'e d'], ['sci_fondo', 'Sci di fondo', 5, '⛷️', 9, 'd e p:kmh'], ['snowboard', 'Snowboard', 5, '🏂', 5.3, 'e'],
    ['ciaspole', 'Ciaspole', 5, '❄️', 5.3, 'd e'], ['pattinaggio_ghiaccio', 'Pattinaggio su ghiaccio', 5, '⛸️', 7, ''],
    ['casa', 'Pulizie / lavori di casa', 6, '🧹', 3.3, ''], ['giardino', 'Giardinaggio', 6, '🌱', 3.8, ''], ['lavoro_fisico', 'Lavoro fisico', 6, '🔨', 4, ''],
    ['giochi', 'Gioco attivo con i figli', 6, '🧒', 4, ''], ['cane', 'Passeggiata col cane', 6, '🐕', 3, 'd s'], ['trasloco', 'Trasporto carichi / trasloco', 6, '📦', 6, ''],
    ['altro', 'Altra attività', 7, '✨', 5, 'd']
  ];
  const T = {}; RAW.forEach(([k, n, c, e, met, f]) => {
    const F = {}; f.split(' ').filter(Boolean).forEach(x => { const [a, b] = x.split(':'); F[a] = b || true; });
    T[k] = { k, n, cat: CATS[c], e, met, F };
  });
  const tOf = a => T[a && a.type] || T.altro;
  const nameOf = a => { const t = tOf(a); return a.type === 'altro' || !T[a.type] ? (a.name || t.n) : t.n; };
  // rilevata da Oura ma non confermata nella sua app: resta così finché il cliente non sceglie il tipo
  const isDet = a => !!(a.extra && a.extra.det) && a.type === 'altro';
  const SRC = { manual: 'Inserita a mano', phone: 'Telefono', oura: 'Oura', whoop: 'Whoop', withings: 'Withings', fitbit: 'Fitbit', polar: 'Polar', garmin: 'Garmin', file: 'File' };
  const INT = ['', 'Riposo attivo', 'Molto leggera', 'Leggera', 'Leggera', 'Moderata', 'Moderata', 'Intensa', 'Intensa', 'Molto intensa', 'Massimale'];
  const FEEL = ['', 'Pessima', 'Così così', 'Normale', 'Bene', 'Benissimo'];

  // avviata e chiusa col cronometro di Meridian (acttimer.js): orari veri; ed = corretta a mano dopo, la fine si ricava dalla durata
  const isRun = a => !!(a && a.source === 'manual' && a.extra && a.extra.run);
  const srcOf = a => isRun(a) ? 'Meridian' : SRC[a.source] || a.source;
  const spanOf = a => { if (!a.start_at) return null; const s = Date.parse(a.start_at), R = a.extra && a.extra.run, x = R ? !R.ed && R.end : a.extra && a.extra.end, e = x ? Date.parse(x) : 0; return [s, e > s ? e : s + (+a.min || 0) * 60000]; };
  function whenOf(a) { const r = a._tm || (isRun(a) ? a : null); if (!r) return ''; const [s, e] = spanOf(r) || []; if (!s) return ''; const p = Math.round((!r.extra.run.ed && r.extra.run.pause || 0) / 60);
    return `dalle ${hm(s)} alle ${hm(e)}${p ? ' con ' + p + ' min di pausa' : ''}`; }
  /* stessa attività del cronometro e del dispositivo: coperta per buona parte, o anche solo in parte se il tipo è lo stesso
     (partito in ritardo, «Termina» toccato tardi). Un esercizio di respiro dentro un'ora di palestra resta un'altra cosa. */
  const FAM = {}; ['camminata camminata_veloce nordic escursione cane', 'corsa trail tapis', 'bici mtb ebike bici_citta cyclette rulli spinning', 'forza funzionale hiit circuito calisthenics corso', 'nuoto nuoto_libero'].forEach((l, i) => l.split(' ').forEach(k => { FAM[k] = i; }));
  const kin = (a, b) => a === b || (a in FAM && FAM[a] === FAM[b]);
  function sameRun(r, d) {
    if (d.source === 'phone' && !d.start_at) return r.day === d.day && kin(r.type, d.type) && Math.abs((+r.min || 0) - (+d.min || 0)) <= 5;
    const A = spanOf(r), B = spanOf(d); if (!A || !B) return false;
    const ov = Math.min(A[1], B[1]) - Math.max(A[0], B[0]), a = A[1] - A[0], b = B[1] - B[0]; if (ov <= 0) return false;
    return ov / Math.max(a, b) >= 0.6 || (kin(r.type, d.type) && ov / Math.min(a, b) >= 0.6);
  }

  /* ritmo e calorie */
  function pace(a) {
    const t = tOf(a), m = +a.min, km = +a.km; if (!m || !km || !t.F.p) return '';
    if (t.F.p === 'kmh') return nf(km / (m / 60), 1) + ' km/h';
    if (t.F.p === '100m') { const s = m * 60 / (km * 10); return `${Math.floor(s / 60)}:${pad(Math.round(s % 60))} /100 m`; }
    const s = m * 60 / km; if (s > 3600) return ''; return `${Math.floor(s / 60)}:${pad(Math.round(s % 60))} /km`;
  }
  function weight() {
    try { const H = (window.HDAYS && window.HDAYS()) || []; for (let i = H.length - 1; i >= 0; i--) if (+H[i].weight > 30) return +H[i].weight; } catch (e) {}
    const p = (dc().prof || {}); return +((p.info || {}).peso) || 70;
  }
  function kcalEst(a) {
    const t = tOf(a), m = +a.min; if (!m) return null;
    const f = a.intensity ? 0.6 + a.intensity * 0.08 : 1; // intensità 5 = valore medio del MET
    return Math.round(t.met * f * weight() * m / 60);
  }

  /* ---------------- dati ---------------- */
  let L = null, uid = null, chan = null, loading = null;
  const ck = () => 'atv:' + ((dc().me || {}).id || '');
  function cacheGet() { try { return JSON.parse(localStorage.getItem(ck()) || 'null'); } catch (e) { return null; } }
  function cacheSet() { try { localStorage.setItem(ck(), JSON.stringify((L || []).slice(0, 300))); } catch (e) {} }
  async function load(fresh) {
    const { sb, me } = dc(); if (!sb || !me) return [];
    if (uid !== me.id) { L = null; uid = me.id; }
    if (!L) { const c = cacheGet(); if (c) L = c; }
    if (L && !fresh) { refresh(); return L; }
    return refresh();
  }
  function refresh() {
    const { sb, me } = dc(); if (!sb || !me) return Promise.resolve(L || []);
    if (loading) return loading;
    const from = new Date(); from.setDate(from.getDate() - 400);
    loading = sb.from('activities').select('*').eq('client_id', me.id).gte('day', ymd(from)).order('day', { ascending: false }).order('start_at', { ascending: false, nullsFirst: false }).limit(1000)
      .then(r => { loading = null; if (r.error) { console.warn('activities', r.error.message); return L || []; } const ch = JSON.stringify(r.data) !== JSON.stringify(L); L = r.data || []; cacheSet(); if (ch) paint(); return L; })
      .catch(() => { loading = null; return L || []; });
    return loading;
  }
  function live() {
    const { sb, me } = dc(); if (!sb || !me || isPro() || chan) return;
    chan = sb.channel('atv-' + me.id).on('postgres_changes', { event: '*', schema: 'public', table: 'activities', filter: `client_id=eq.${me.id}` }, ({ eventType, new: n, old: o }) => {
      L = L || []; const i = L.findIndex(x => x.id === (n && n.id) || (o && x.id === o.id));
      if (eventType === 'DELETE') { if (i >= 0) L.splice(i, 1); }
      else if (i >= 0) L[i] = n; else { L.unshift(n); if (n.source !== 'manual' && n.source !== 'file' && !n.hidden) toast(`Nuova attività da ${SRC[n.source] || n.source}: ${nameOf(n)}`); }
      L.sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : String(b.start_at || '').localeCompare(String(a.start_at || '')));
      cacheSet(); paint();
    }).subscribe();
  }

  /* telefono (Health Connect / Apple Salute): devices.js mette in HDAYS una stringa "Corsa 30′, Camminata 45′" per giorno.
     Le righe del telefono hanno il simbolo ′ (quelle dei wearable lato server " 30 min"): così prendiamo solo quelle del telefono.
     Se lo stesso allenamento è già arrivato da un wearable (stesso giorno, stesso tipo, durata simile) non lo duplichiamo. */
  let phT = null;
  function phoneSync() {
    clearTimeout(phT); phT = setTimeout(async () => {
      const { sb, me, prof } = dc(); if (!sb || !me || !prof || prof.role !== 'client' || !window.HDAYS) return;
      const from = new Date(); from.setDate(from.getDate() - 60); const F = ymd(from);
      const days = (window.HDAYS() || []).filter(d => d.day >= F && typeof d.workouts === 'string' && /′/.test(d.workouts));
      if (!days.length) return;
      await load(false);
      const rows = [];
      days.forEach(d => {
        const seen = {};
        d.workouts.split(/,\s*/).forEach(s => {
          const m = /^(.+?)\s+(\d+)′\s*$/.exec(s.trim()); if (!m) return;
          const nm = m[1].trim(), min = +m[2], ty = guess(nm); seen[nm] = (seen[nm] || 0) + 1;
          const dup = (L || []).some(a => a.day === d.day && a.source !== 'phone' && a.source !== 'manual' && a.type === ty && Math.abs((+a.min || 0) - min) <= 5);
          if (dup || !min) return;
          rows.push({ client_id: me.id, day: d.day, type: ty, name: nm, min, source: 'phone', ext_id: `${d.day}|${nm}|${seen[nm]}` });
        });
      });
      const key = 'atvPh:' + me.id, sig = JSON.stringify(rows); try { if (localStorage.getItem(key) === sig) return; } catch (e) {}
      if (!rows.length) return;
      const r = await sb.from('activities').upsert(rows, { onConflict: 'client_id,source,ext_id' });
      if (r.error) { console.warn('activities phone', r.error.message); return; }
      try { localStorage.setItem(key, sig); } catch (e) {}
      refresh();
    }, 2500);
  }
  function guess(n) {
    const s = String(n || '').toLowerCase();
    const R = [[/tapis|treadmill/, 'tapis'], [/trail/, 'trail'], [/corsa|run|jog/, 'corsa'], [/escurs|hik|trek/, 'escursione'], [/nordic/, 'nordic'], [/cammin|walk/, 'camminata'],
      [/rulli|roller|smart ?trainer|zwift|virtual ?ride/, 'rulli'], [/cyclette|spin|indoor/, 'cyclette'], [/mountain|mtb/, 'mtb'], [/bici|bik|cycl/, 'bici'], [/acque libere|open/, 'nuoto_libero'], [/nuot|swim|piscina/, 'nuoto'], [/corda|rope/, 'corda'],
      [/hiit|tabata|interval/, 'hiit'], [/bootcamp|funzional|crossfit/, 'funzionale'], [/calisten|calisthen/, 'calisthenics'], [/forza|pesi|strength|weight/, 'forza'], [/ellitt|ellipt/, 'ellittica'],
      [/vogat|canott|row/, 'vogatore'], [/scale|stepper|stair/, 'scale'], [/yoga/, 'yoga'], [/pilates/, 'pilates'], [/stretch|mobil/, 'stretching'], [/padel/, 'padel'], [/ping pong/, 'ping_pong'],
      [/tennis/, 'tennis'], [/calcio|soccer|football/, 'calcio'], [/basket/, 'basket'], [/pallavolo|volley/, 'pallavolo'], [/snowboard/, 'snowboard'], [/sci|ski/, 'sci'], [/ballo|danc|danza/, 'ballo'],
      [/boxe|box/, 'boxe'], [/marzial|martial|judo|karate/, 'arti_marziali'], [/arramp|climb/, 'arrampicata'], [/golf/, 'golf'], [/surf/, 'surf'], [/pattin|skat/, 'pattinaggio'], [/respir|medit|breath/, 'respirazione'],
      [/badminton/, 'badminton'], [/squash/, 'squash'], [/rugby/, 'rugby'], [/vela|sail/, 'vela'], [/sub|diving/, 'sub'], [/ginnastica|corso fitness/, 'corso']];
    for (const [re, k] of R) if (re.test(s)) return k; return 'altro';
  }

  /* ---------------- stile ---------------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
.atvTop{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 12px}.atvTop .grow{flex:1 1 200px}
.atvQ{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}.atvQ button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;padding:8px 14px;font-weight:600;cursor:pointer;min-height:40px}
.atvQ button:hover{border-color:var(--blu)}
.atvSum{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:0 0 14px}
.atvSum div{border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--bg)}.atvSum b{display:block;font-size:22px}.atvSum small{color:var(--mut)}
.atvWk{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:92px;margin:2px 0 16px;border:1px solid var(--line);border-radius:14px;padding:10px 10px 6px;background:var(--bg)}
.atvWk div{display:flex;flex-direction:column;align-items:center;gap:3px;height:100%;justify-content:flex-end;font-size:11px;color:var(--mut)}
.atvWk i{display:block;width:70%;max-width:34px;background:var(--blu);border-radius:6px 6px 2px 2px;min-height:2px}
.atvFl{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.atvFl select{width:auto!important;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit;min-height:42px;font-size:15px}
.atvD{font-size:14px;color:var(--mut);font-weight:700;margin:14px 0 6px}.atvD::first-letter{text-transform:uppercase}
.atvI{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--bg);margin:0 0 8px;width:100%;text-align:left;color:inherit;cursor:pointer;font:inherit}
.atvI:hover{border-color:var(--blu)}.atvI.hot{border-color:#1b8a4b;box-shadow:0 0 0 2px rgba(27,138,75,.3)}
.atvOg{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 12px;border-radius:14px;padding:10px 14px;background:var(--ice,#e8f3fb)}.atvOg span{flex:1 1 180px}.atvI .ic{width:44px;height:44px;border-radius:12px;background:var(--ice,#e8f3fb);display:grid;place-items:center;font-size:22px;flex:none}
.atvI .g{flex:1;min-width:0}.atvI b{display:block}.atvI small{display:block;color:var(--mut);font-size:13px;margin-top:2px}.atvI .nt{color:inherit;font-size:14px;margin-top:4px;white-space:pre-wrap}
.atvBd{display:inline-block;font-size:11px;font-weight:700;border-radius:999px;padding:1px 8px;margin-left:6px;background:var(--ice,#e8f3fb);color:var(--blu);vertical-align:2px}
.atvO{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:80;display:grid;place-items:center;padding:12px}
.atvF{background:var(--bg);color:inherit;border-radius:18px;max-width:560px;width:100%;max-height:calc(100dvh - 24px);overflow:auto;padding:16px 16px 12px;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.atvF h2{margin:0 0 10px;font-size:20px}.atvF .r{display:grid;grid-template-columns:1fr 1fr;gap:10px}.atvF label{display:block;font-size:13px;font-weight:600;color:var(--mut);margin:0 0 10px}
.atvF :is(input,select,textarea){display:block;width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:10px;padding:9px 10px;background:var(--bg);color:var(--tx,inherit);font-size:16px;min-height:44px;margin-top:4px;font-weight:400}
.atvF textarea{min-height:70px}.atvF input[type=range]{padding:0;border:0;min-height:32px}
.atvF .ac{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;position:sticky;bottom:-12px;background:var(--bg);padding:10px 0 12px;margin-top:4px}
.atvF .hint{font-size:12px;color:var(--mut);margin:-6px 0 10px}
.atvTl{max-height:240px;overflow:auto;border:1.5px solid var(--line);border-radius:12px;margin:-4px 0 12px}
.atvTl p{margin:0;padding:6px 10px;font-size:12px;font-weight:700;color:var(--mut);background:var(--ice,#e8f3fb);position:sticky;top:0}
.atvTl button{display:flex;gap:10px;align-items:center;width:100%;border:0;border-bottom:1px solid var(--line);background:var(--bg);color:inherit;padding:9px 10px;cursor:pointer;text-align:left;font-size:15px}
.atvTl button.on{background:color-mix(in srgb,var(--blu) 14%,var(--bg));font-weight:700}
.atvCur{display:flex;gap:10px;align-items:center;border:1.5px solid var(--blu);border-radius:12px;padding:8px 10px;margin:4px 0 12px;cursor:pointer;background:var(--bg);color:inherit;width:100%;font-size:16px;text-align:left}
.atvCur span.e{font-size:22px}.atvCur small{margin-left:auto;color:var(--blu);font-weight:700}
.atvEmpty{border:1.5px dashed var(--line);border-radius:14px;padding:18px;text-align:center;color:var(--mut)}
.atvTrIn{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:0 0 14px;background:var(--bg)}.atvTrIn span{flex:1 1 200px}
@media(max-width:520px){.atvF .r{grid-template-columns:1fr 1fr}.atvSum b{font-size:19px}}
</style>`);

  /* ---------------- rendering ---------------- */
  const fmtDay = d => { const t = today(); const y = new Date(); y.setDate(y.getDate() - 1);
    if (d === t) return 'Oggi'; if (d === ymd(y)) return 'Ieri';
    return new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const hm = s => s ? new Date(s).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '';
  const dur = m => { m = Math.round(+m || 0); if (!m) return ''; const h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : m + ' min'; };
  function line(a) {
    const t = tOf(a), P = [];
    if (a.min) P.push(dur(a.min)); { const w = whenOf(a); if (w) P.push(w); }
    if (a.km) P.push(t.F.m ? nf(a.km * 1000) + ' m' : nf(a.km, 2) + ' km');
    const pc = pace(a); if (pc) P.push(pc);
    if (a.qty) P.push(nf(a.qty) + ' ' + (a.qty_unit || (typeof t.F.q === 'string' ? t.F.q : '')));
    if (a.elev_m) P.push('+' + nf(a.elev_m) + ' m');
    const kc = a.kcal || (a.extra && a.extra.kcalEst); if (kc) P.push(nf(kc) + ' kcal' + (!a.kcal ? ' (stima)' : ''));
    if (a.intensity) P.push('intensità ' + a.intensity + '/10');
    if (a.avg_hr) P.push('FC ' + nf(a.avg_hr) + (a.max_hr ? '/' + nf(a.max_hr) : '') + ' bpm');
    const fit = a.extra && a.extra.fit; if (fit) { if (fit.moving) P.push('in movimento ' + dur(fit.moving / 60)); if (fit.pwAvg) P.push(nf(fit.pwAvg) + ' W medi'); }
    if (a.steps) P.push(nf(a.steps) + ' passi');
    if (a.feel) P.push('sensazione: ' + FEEL[a.feel].toLowerCase());
    return P.join(' · ');
  }
  function item(a, ro) {
    const t = tOf(a), src = srcOf(a);
    // si apre toccandola: dettaglio completo; quella inserita a mano dal cliente apre la sua scheda da modificare
    const ed = !ro && (a.source || 'manual') === 'manual' && !(a.extra && a.extra.fit);
    return `<button type="button" class="atvI${hot && hot === a.id ? ' hot' : ''}" ${ed ? `data-atv-ed="${a.id}"` : `data-atv-dt="${a.id}"${ro ? ` data-atv-c="${esc(a.client_id)}"` : ''}`}><span class="ic" aria-hidden="true">${t.e}</span><span class="g"><b>${esc(nameOf(a))}${a.start_at ? ' <span style="font-weight:400;color:var(--mut)">· ' + hm(a.start_at) + '</span>' : ''}<span class="atvBd">${esc(src)}</span>${isDet(a) ? '<span class="atvBd">Da confermare</span>' : ''}</b>
      <small>${esc(line(a)) || 'Nessun dettaglio'}</small>${a.type !== 'altro' && a.name && a.source !== 'manual' && a.name.toLowerCase() !== t.n.toLowerCase() ? `<small>Dal dispositivo: ${esc(a.name)}</small>` : ''}${isDet(a) ? `<small>${ro ? 'Rilevata dall\'anello, il cliente non ha ancora indicato il tipo' : 'Rilevata dall\'anello: toccala e scegli «Note e modifica» per dire che attività era'}</small>` : ''}${a.note ? `<span class="nt">${esc(a.note)}</span>` : ''}</span>${ed ? '' : '<span class="go" aria-hidden="true">›</span>'}</button>`;
  }
  /* righe da mostrare: non nascoste e senza doppioni telefono/wearable (stesso giorno, stesso tipo, durata entro 5 minuti) */
  function clean(A) {
    const W = (A || []).filter(a => !a.hidden && a.source !== 'phone' && a.source !== 'manual');
    // file caricato a mano e stessa attività arrivata dopo dal dispositivo: ne resta una, quella con più dati
    const same = window.ACTFILE && ACTFILE.same, rich = a => ['km', 'kcal', 'avg_hr', 'max_hr', 'elev_m'].filter(k => a[k] != null).length + (a.extra && a.extra.gid ? 50 : 0) + Object.keys((a.extra && a.extra.fit) || {}).length + (a.extra && a.extra.fit && a.extra.fit.pwAvg ? 50 : 0);
    const Fi = same ? W.filter(a => a.source === 'file') : [], De = Fi.length ? W.filter(a => a.source !== 'file') : [], out = new Set();
    Fi.forEach(f => De.forEach(d => { if (same(f, d)) out.add(rich(f) >= rich(d) ? d.id : f.id); }));
    const V = (A || []).filter(a => !a.hidden && !out.has(a.id) && !(a.source === 'phone' && W.some(w => w.day === a.day && w.type === a.type && Math.abs((+w.min || 0) - (+a.min || 0)) <= 5)));
    // cronometro di Meridian e dispositivo: resta la riga del dispositivo (più dati), con nota, sforzo e orari messi in Meridian
    const Rn = V.filter(isRun); if (!Rn.length) return V; const gone = new Set(), M = {};
    Rn.forEach(r => { const d = V.filter(x => x.source !== 'manual' && !M[x.id] && sameRun(r, x)).sort((x, y) => rich(y) - rich(x) || (+y.min || 0) - (+x.min || 0))[0]; if (!d) return;
      if (d.source === 'phone') return gone.add(d.id); // il telefono manda solo la durata: qui ci sono anche gli orari
      gone.add(r.id); M[d.id] = Object.assign({}, d, { type: d.type === 'altro' ? r.type : d.type, note: d.note || r.note || '', intensity: d.intensity || r.intensity, feel: d.feel || r.feel, km: d.km ?? r.km, _tm: r }); });
    return gone.size ? V.filter(a => !gone.has(a.id)).map(a => M[a.id] || a) : V;
  }
  const seen = (A, id) => clean(A).find(x => String(x.id) === String(id)) || (A || []).find(x => String(x.id) === String(id));
  function stats(A, days) {
    const from = new Date(); from.setDate(from.getDate() - days + 1); const F = ymd(from);
    const X = clean(A).filter(a => a.day >= F);
    const min = X.reduce((s, a) => s + (+a.min || 0), 0), km = X.reduce((s, a) => s + (+a.km || 0), 0), kc = X.reduce((s, a) => s + (+a.kcal || +(a.extra && a.extra.kcalEst) || 0), 0);
    const I = X.filter(a => a.intensity), it = I.length ? I.reduce((s, a) => s + a.intensity, 0) / I.length : 0;
    return { n: X.length, min, km, kc, it };
  }
  function sumHtml(A) {
    const s = stats(A, 7), s30 = stats(A, 30);
    const wk = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = ymd(d); return { k, l: d.toLocaleDateString('it-IT', { weekday: 'narrow' }), m: clean(A).filter(a => a.day === k).reduce((t, a) => t + (+a.min || 0), 0) }; });
    const mx = Math.max(30, ...wk.map(w => w.m));
    return `<div class="atvSum"><div><small>Ultimi 7 giorni</small><b>${s.n}</b><small>attività</small></div><div><small>Tempo totale</small><b>${dur(s.min) || '0 min'} <span style="font-size:13px;font-weight:600">in 7 giorni</span></b><small>30 giorni: ${dur(s30.min) || '0 min'}</small></div>
      <div><small>Distanza</small><b>${nf(s.km, 1)} km</b><small>30 giorni: ${nf(s30.km, 1)} km</small></div><div><small>Calorie</small><b>${nf(s.kc)}</b><small>${s.it ? 'intensità media ' + nf(s.it, 1) + '/10' : 'kcal in 7 giorni'}</small></div></div>
      <div class="atvWk" role="img" aria-label="Minuti di attività degli ultimi 7 giorni">${wk.map(w => `<div title="${w.k}: ${w.m} min"><span>${w.m ? Math.round(w.m) : ''}</span><i style="height:${Math.round(w.m / mx * 56)}px"></i><span>${w.l}</span></div>`).join('')}</div>`;
  }
  function listHtml(A, ro) {
    if (!A.length) return `<div class="atvEmpty">${ro ? 'Nessuna attività registrata in questo periodo.' : 'Nessuna attività ancora. Registra la prima con il pulsante qui sopra: corsa, camminata, bici, nuoto, corda o qualsiasi altro sport. Se colleghi un wearable in Dispositivi, le attività arrivano da sole.'}</div>`;
    let out = '', last = null;
    A.forEach(a => { if (a.day !== last) { out += `<p class="atvD">${fmtDay(a.day)}</p>`; last = a.day; } out += item(a, ro); });
    return out;
  }
  let fType = '', fDays = 30, hot = null;
  function filtered(A) {
    const from = new Date(); from.setDate(from.getDate() - fDays + 1); const F = ymd(from);
    return clean(A).filter(a => a.day >= F && (!fType || a.type === fType));
  }
  function filtersHtml(A) {
    const used = [...new Set(A.filter(a => !a.hidden).map(a => a.type))].filter(k => T[k]);
    return `<div class="atvFl"><select data-atv-ft aria-label="Tipo di attività"><option value="">Tutte le attività</option>${used.map(k => `<option value="${k}" ${k === fType ? 'selected' : ''}>${T[k].e} ${esc(T[k].n)}</option>`).join('')}</select>
      <select data-atv-fd aria-label="Periodo">${[[7, 'Ultimi 7 giorni'], [30, 'Ultimi 30 giorni'], [90, 'Ultimi 3 mesi'], [365, 'Ultimo anno']].map(([v, l]) => `<option value="${v}" ${v === fDays ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
  }
  function quick(A) {
    const cnt = {}; A.forEach(a => { if (T[a.type] && a.type !== 'altro') cnt[a.type] = (cnt[a.type] || 0) + 1; });
    const fav = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
    ['corsa', 'camminata', 'bici', 'nuoto', 'corda', 'forza', 'yoga', 'padel'].forEach(k => { if (!fav.includes(k)) fav.push(k); });
    return `<div class="atvQ" aria-label="Registra veloce">${fav.slice(0, 8).map(k => `<button type="button" data-atv-new="${k}">${T[k].e} ${esc(T[k].n)}</button>`).join('')}<button type="button" data-atv-new="">Altro…</button></div>`;
  }

  function mount() {
    const main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode; if (!main) return;
    if (!$('v-attivita')) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-attivita"><div id="atvBox"><h1>Attività</h1><p class="sub">Entra con il tuo account per registrare le tue attività.</p></div></section>');
    // riapertura su questa pagina: la sezione può averla già creata la copia salvata (perf.js), senza la pagina vera dentro → tasti morti
    else if (!$('atvBox')) $('v-attivita').insertAdjacentHTML('beforeend', '<div id="atvBox"></div>');
    const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav || nav.querySelector('a[data-k="attivita"]')) return;
      const a = document.createElement('a'); a.href = '#attivita'; a.dataset.k = 'attivita';
      a.innerHTML = ICON + (nav.id === 'tabs' ? '<span class="tabL">Attività</span>' : 'Attività');
      const after = nav.querySelector('a[data-k="allenamento"]');
      after && after.nextSibling ? nav.insertBefore(a, after.nextSibling) : nav.appendChild(a);
    });
  }
  function paint() {
    try { dispatchEvent(new CustomEvent('dc-atv')); } catch (e) {}
    const box = $('atvBox'); if (box && location.hash.slice(1) === 'attivita') draw();
    trBanner(); if (window.SEGNATO) SEGNATO.draw();
  }
  async function draw() {
    const box = $('atvBox'); if (!box) return;
    const { me } = dc();
    if (!me) { box.innerHTML = '<h1>Attività</h1><p class="sub">Entra con il tuo account per registrare le tue attività.</p>'; return; }
    if (isPro()) { box.innerHTML = '<h1>Attività dei clienti</h1><p class="sub">Le attività di ogni cliente (registrate a mano o arrivate da wearable e telefono) sono nella sua scheda, in Clienti, alla voce Attività.</p><p><a class="btn" href="#clienti">Apri Clienti</a></p>'; return; }
    if (!L) { box.innerHTML = '<h1>Attività</h1><p class="sub">Un momento…</p>'; await load(false); }
    const A = L || [];
    box.innerHTML = `<h1>Attività</h1><p class="sub">Tutto il movimento oltre alla tua scheda: corsa, camminata, bici, nuoto, salto della corda, sport e qualsiasi altra attività. Quelle registrate da Garmin, Oura, Whoop, Withings o dal telefono (Health Connect / Salute) arrivano da sole: toccane una per vedere tutti i dettagli. Il tuo coach le vede.</p>
      <div class="atvTop"><button type="button" class="btn" data-atv-new="">Registra attività</button><button type="button" class="btn ghost" data-atv-file>Carica da Strava o da file</button><span class="grow"></span><a class="btn ghost" href="#dispositivi">Collega un wearable</a></div>
      ${oggiHtml(A)}${quick(A)}${sumHtml(A)}${filtersHtml(A)}<div data-atv-list>${listHtml(filtered(A))}</div>`; draftBar();
  }
  // attività iniziata e non salvata: si vede e si riprende da qui
  const draftHtml = () => { const x = window.SAVE && !isPro() && dc().me ? SAVE.find('act:new:').sort((p, q) => (q.v.at || 0) - (p.v.at || 0)) : []; return x.map(({ n, v }) => { const c = v.c || {}, t = T[c.type] || T.altro; return `<div class="atvOg atvDr"><span><b>${t.e} ${esc(c.type === 'altro' ? (c.name || t.n) : t.n)}: iniziata e non salvata</b><br><small>${esc([fmtDay(c.day), c.min ? dur(c.min) : '', c.km ? nf(c.km, 1) + ' km' : ''].filter(Boolean).join(' · '))}</small></span><button type="button" class="btn" data-atv-new="${esc(c.type || '')}">Continua</button></div>`; }).join(''); };
  function draftBar() { ['atvDrA', 'atvDrT'].forEach((id, i) => { const p = i ? $('atvTrIn') : document.querySelector('#atvBox .atvTop'); let b = $(id); const h = p ? draftHtml() : ''; if (!h) { if (b) b.remove(); return; } if (!b) { b = document.createElement('div'); b.id = id; b.dataset.ptKeep = ''; } /* mai nella riga compatta in cima (pagetop.js): lì il dettaglio sparirebbe */ if (b.previousElementSibling !== p) p.after(b); if (b.innerHTML !== h) b.innerHTML = h; }); if (window.ACTTIMER) ACTTIMER.draw(); }
  addEventListener('dc-live', e => { if (e.detail.keys.some(k => /^live:[^:]*:act:/.test(k))) draftBar(); });
  // quante attività risultano segnate oggi, subito sotto il pulsante (24/12)
  function oggiHtml(A) {
    const X = clean(A).filter(a => a.day === today()), m = X.reduce((s, a) => s + (+a.min || 0), 0);
    return `<div class="atvOg"><span>${X.length ? `✓ <b>Oggi: ${X.length} ${X.length === 1 ? 'attività segnata' : 'attività segnate'}</b>${m ? ' · ' + dur(m) : ''}<br><small>${X.map(a => esc(nameOf(a))).join(', ')}</small>` : 'Oggi non hai ancora segnato attività.'}</span>${X.length ? '<button type="button" class="btn ghost" data-atv-see>Vedi</button>' : ''}</div>`;
  }
  // nella sezione Allenamento del cliente: promemoria con il riepilogo della settimana
  function trBanner() {
    const v = $('v-allenamento'); if (!v) return; let b = $('atvTrIn');
    const { me } = dc(); if (!me || isPro()) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'atvTrIn'; b.className = 'atvTrIn'; v.prepend(b); }
    const s = stats(L || [], 7);
    b.innerHTML = `<span><b>Altre attività</b> (corsa, bici, nuoto, sport…): ${s.n ? s.n + ' negli ultimi 7 giorni, ' + dur(s.min) : 'nessuna negli ultimi 7 giorni'}.</span><button type="button" class="btn" data-at="pick">▶ Inizia</button><button type="button" class="btn ghost" data-atv-new="">Registra</button><a class="btn ghost" href="#attivita">Vedi tutte</a>`; draftBar();
  }

  /* ---------------- modulo di inserimento / modifica ---------------- */
  // bozza a metà: resta nel telefono e sul server finché non si salva o si svuota (Davide 27/12)
  const lvK = c => c.id ? 'act:' + c.id : 'act:new:' + (c.type || 'corsa');
  const lvFind = a => { if (!window.SAVE) return null; if (a.id) { const v = SAVE.get(lvK(a)); return v ? { n: lvK(a), v } : null; } return SAVE.find(a.type ? 'act:new:' + a.type : 'act:new:').filter(x => !a.type || x.n === 'act:new:' + a.type).sort((x, y) => (y.v.at || 0) - (x.v.at || 0))[0] || null; };
  function form(a) {
    const isNew = !a.id; let cur = Object.assign({ day: today(), type: a.type || 'corsa' }, a);
    if (isNew && !a.start_at) { const d = new Date(); cur._t = pad(d.getHours()) + ':' + pad(d.getMinutes()); } else cur._t = a.start_at ? hm(a.start_at) : '';
    let showList = isNew && !a.type;
    const lv = a._run ? null : lvFind(a); let lvN = lv ? lv.n : ''; if (lv) { cur = Object.assign(cur, lv.v.c); showList = false; }
    const lvPut = () => { if (!window.SAVE || a._run) return; const n = lvK(cur); if (lvN && lvN !== n) SAVE.drop(lvN); lvN = n; const c = Object.assign({}, cur); delete c.id; delete c.extra; SAVE.put(n, { at: Date.now(), c }); };
    const lvEnd = () => { if (window.SAVE && lvN) SAVE.drop(lvN); lvN = ''; };
    const o = document.createElement('div'); o.className = 'atvO'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', isNew ? 'Registra attività' : 'Modifica attività'); o.dataset.keepOpen = '1';
    document.body.appendChild(o); let dirty = false;
    const close = force => { if (dirty && !force) { if (window.SAVE && window.DC && DC.prof && DC.prof.role === 'client') { read(); lvPut(); toast(a._run ? 'Non ancora salvata: il cronometro resta aperto' : 'Non ancora salvata: la ritrovi così come l\'hai lasciata'); draftBar(); } else if (!confirm('Chiudere senza salvare?')) return; } o.remove(); removeEventListener('keydown', esck); };
    const esck = e => { if (e.key === 'Escape') close(); }; addEventListener('keydown', esck);
    const listHtml2 = q => { q = String(q || '').toLowerCase().trim();
      return CATS.map(c => { const it = RAW.map(r => T[r[0]]).filter(t => t.cat === c && (!q || t.n.toLowerCase().includes(q) || t.k.includes(q) || (t.k === 'forza' && 'palestra'.includes(q))));
        return it.length ? `<p>${esc(c)}</p>` + it.map(t => `<button type="button" data-atv-ty="${t.k}" class="${t.k === cur.type ? 'on' : ''}"><span>${t.e}</span>${esc(t.n)}</button>`).join('') : ''; }).join('') || `<p>Nessuna corrispondenza</p><button type="button" data-atv-ty="altro" data-nm="${esc(q)}"><span>✨</span>Usa "${esc(q)}" come attività</button>`; };
    const paintF = () => {
      const t = T[cur.type] || T.altro, F = t.F, ro = cur.source && cur.source !== 'manual';
      const distV = cur.km != null && cur.km !== '' ? (F.m ? Math.round(cur.km * 1000) : cur.km) : '';
      const est = kcalEst(cur);
      o.innerHTML = `<form class="atvF" novalidate><h2>${isNew ? 'Registra attività' : 'Modifica attività'}</h2>${lv && lvN ? `<div class="svN"><span>Ripreso da dove eri rimasto (${esc(SAVE.note(lv.v.at || Date.now()))})</span><button type="button" data-atv-lv>Svuota</button></div>` : ''}
        ${ro ? `<p class="hint" style="margin:0 0 10px">Arrivata da ${esc(SRC[cur.source] || cur.source)}${cur.name ? ' (' + esc(cur.name) + ')' : ''}. Puoi correggere il tipo e aggiungere intensità, sensazione e note: restano anche quando il dispositivo si sincronizza di nuovo.</p>` : ''}
        <button type="button" class="atvCur" data-atv-pick><span class="e">${t.e}</span><b>${esc(cur.type === 'altro' ? (cur.name || t.n) : t.n)}</b><small>${showList ? 'Chiudi elenco' : 'Cambia'}</small></button>
        ${showList ? `<label>Cerca tra ${RAW.length} attività<input data-atv-q placeholder="es. corsa, nuoto, padel, corda…" autocomplete="off"></label><div class="atvTl" data-atv-tl>${listHtml2('')}</div>` : ''}
        ${cur.type === 'altro' ? `<label>Nome dell'attività<input name="name" value="${esc(cur.name || '')}" placeholder="es. Canottaggio, Hockey, Parkour" maxlength="80"></label>` : ''}
        <div class="r"><label>Giorno<input type="date" name="day" value="${esc(cur.day)}" max="${today()}"></label><label>Ora di inizio<input type="time" name="t" value="${esc(cur._t || '')}"></label></div>
        <div class="r"><label>Durata: ore<input type="number" inputmode="numeric" name="h" min="0" max="48" value="${cur.min ? Math.floor(cur.min / 60) : ''}" placeholder="0"></label><label>e minuti<input type="number" inputmode="numeric" name="mm" min="0" max="59" value="${cur.min ? Math.round(cur.min % 60) : ''}" placeholder="45"></label></div>
        ${F.d || F.m ? `<div class="r"><label>Distanza (${F.m ? 'metri' : 'km'})<input type="number" inputmode="decimal" step="${F.m ? '25' : '0.01'}" min="0" name="dist" value="${esc(distV)}" placeholder="${F.m ? '1500' : '5'}"></label>${F.p ? `<label>Ritmo<input value="${esc(pace(cur)) || 'si calcola da solo'}" disabled></label>` : '<span></span>'}</div>` : ''}
        ${F.q || F.e ? `<div class="r">${F.q ? `<label>Quantità (${esc(F.q)})<input type="number" inputmode="numeric" min="0" name="qty" value="${esc(cur.qty ?? '')}" placeholder="${F.q === 'salti' ? '500' : F.q === 'vasche' ? '40' : '6'}"></label>` : '<span></span>'}${F.e ? `<label>Dislivello positivo (m)<input type="number" inputmode="numeric" min="0" name="elev" value="${esc(cur.elev_m ?? '')}" placeholder="0"></label>` : '<span></span>'}</div>` : ''}
        <label>Intensità percepita: <b data-atv-il>${cur.intensity ? cur.intensity + '/10 · ' + INT[cur.intensity] : 'non indicata'}</b><input type="range" name="intensity" min="1" max="10" step="1" value="${cur.intensity || 5}" ${cur.intensity ? '' : 'data-unset'}></label>
        <p class="hint">1 = riposo attivo, 5 = moderata (parli a fatica), 10 = massimo sforzo.</p>
        <div class="r"><label>Calorie (kcal)<input type="number" inputmode="numeric" min="0" name="kcal" value="${esc(cur.kcal ?? '')}" placeholder="${est ? 'stima ' + est : ''}"></label><label>Passi<input type="number" inputmode="numeric" min="0" name="steps" value="${esc(cur.steps ?? '')}"></label></div>
        <div class="r"><label>FC media (bpm)<input type="number" inputmode="numeric" min="30" max="230" name="avg_hr" value="${esc(cur.avg_hr ?? '')}"></label><label>FC massima (bpm)<input type="number" inputmode="numeric" min="30" max="240" name="max_hr" value="${esc(cur.max_hr ?? '')}"></label></div>
        <label>Come ti sei sentito<select name="feel"><option value="">Non indicato</option>${FEEL.slice(1).map((f, i) => `<option value="${i + 1}" ${+cur.feel === i + 1 ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label>Note<textarea name="note" maxlength="2000" placeholder="es. percorso, con chi, dolori, meteo…">${esc(cur.note || '')}</textarea></label>
        <div class="ac">${!isNew ? `<button type="button" class="btn ghost" data-atv-del>${cur.source && cur.source !== 'manual' ? 'Nascondi' : 'Elimina'}</button>` : ''}<span style="flex:1"></span><button type="button" class="btn ghost" data-atv-x>Annulla</button><button type="submit" class="btn">${isNew ? 'Salva' : 'Salva modifiche'}</button></div></form>`;
      if (showList) { const qi = o.querySelector('[data-atv-q]'); qi && setTimeout(() => qi.focus(), 30); }
    };
    const read = () => { const f = o.querySelector('form'); if (!f) return; const v = n => { const x = f.elements[n]; return x ? x.value : undefined; };
      const t = T[cur.type] || T.altro; const num = n => { const s = v(n); return s === undefined ? undefined : s === '' ? null : +String(s).replace(',', '.'); };
      if (v('name') !== undefined) cur.name = v('name').trim(); cur.day = v('day') || cur.day; cur._t = v('t');
      const h = num('h') || 0, mm = num('mm') || 0; cur.min = h || mm ? h * 60 + mm : null;
      const d = num('dist'); if (d !== undefined) cur.km = d == null ? null : t.F.m ? d / 1000 : d;
      const q = num('qty'); if (q !== undefined) { cur.qty = q; cur.qty_unit = q != null && typeof t.F.q === 'string' ? t.F.q : ''; }
      const e = num('elev'); if (e !== undefined) cur.elev_m = e;
      const ri = f.elements.intensity; if (ri && !ri.hasAttribute('data-unset')) cur.intensity = +ri.value;
      ['kcal', 'steps', 'avg_hr', 'max_hr'].forEach(k => { const x = num(k); if (x !== undefined) cur[k] = x; });
      cur.feel = v('feel') ? +v('feel') : null; cur.note = (v('note') || '').trim(); };
    paintF();
    o.addEventListener('input', e => {
      if (!e.target.matches('[data-atv-q]')) { dirty = true; if (e.target.name === 'intensity') e.target.removeAttribute('data-unset'); read(); lvPut(); }
      if (e.target.matches('[data-atv-q]')) { o.querySelector('[data-atv-tl]').innerHTML = listHtml2(e.target.value); return; }
      if (e.target.name === 'intensity') { e.target.removeAttribute('data-unset'); const n = +e.target.value; o.querySelector('[data-atv-il]').textContent = n + '/10 · ' + INT[n]; }
      if (['h', 'mm', 'dist', 'intensity'].includes(e.target.name)) { read(); const p = o.querySelector('input[disabled]'); if (p) p.value = pace(cur) || 'si calcola da solo'; const k = o.querySelector('input[name=kcal]'); const es = kcalEst(cur); if (k) k.placeholder = es ? 'stima ' + es : ''; }
    });
    o.addEventListener('click', async e => {
      if (e.target.closest('[data-atv-lv]')) { lvEnd(); dirty = false; close(true); draftBar(); return form(a); }
      if (e.target === o || e.target.closest('[data-atv-x]')) return close();
      if (e.target.closest('[data-atv-pick]')) { read(); showList = !showList; paintF(); return; }
      const ty = e.target.closest('[data-atv-ty]'); if (ty) { read(); dirty = true; cur.type = ty.dataset.atvTy; if (ty.dataset.nm) cur.name = ty.dataset.nm; showList = false; paintF(); lvPut(); return; }
      if (e.target.closest('[data-atv-del]')) { await del(cur); lvEnd(); close(true); }
    });
    let sending = false; // rete lenta: il tasto dice «Salvo…» e un secondo tocco non crea un doppione
    o.addEventListener('submit', async e => { e.preventDefault(); if (sending) return; read(); sending = true;
      const b = o.querySelector('[type=submit]'), t = b && b.textContent; if (b) { b.disabled = true; b.textContent = 'Salvo…'; }
      let ok = false; try { ok = await save(cur); } catch (x) { toast('Non salvata: ' + (x.message || x)); } sending = false; if (ok) { lvEnd(); draftBar(); return close(true); } if (b) { b.disabled = false; b.textContent = t; } });
  }
  async function save(a) {
    const { sb, me } = dc(); if (!sb || !me) return false;
    if (a.type === 'altro' && !a.name) { toast('Scrivi il nome dell\'attività'); return false; }
    if (!a.min && !a.km && !a.qty) { toast('Indica almeno durata, distanza o quantità'); return false; }
    if (a.day > today()) { toast('La data non può essere nel futuro'); return false; }
    let start = null; if (a._t) { const d = new Date(a.day + 'T' + a._t + ':00'); if (!isNaN(d)) start = d.toISOString(); }
    const rx = a.extra && a.extra.run; let ex0 = a.extra || {};
    if (rx) { const o = (L || []).find(x => x.id === a.id) || {}; const same = o.start_at && o.day === a.day && hm(o.start_at) === a._t; if (same) start = o.start_at; if (!same || +o.min !== +a.min) ex0 = Object.assign({}, ex0, { run: Object.assign({}, rx, { ed: 1 }) }); }
    if (a._run) ex0 = Object.assign({}, ex0, { run: { ed: 1 } });
    const est = a.kcal ? null : kcalEst(a);
    const row = { day: a.day, start_at: start, type: a.type, name: a.type === 'altro' ? a.name : (a.name || T[a.type].n), min: a.min, km: a.km ?? null, kcal: a.kcal ?? null,
      intensity: a.intensity || null, avg_hr: a.avg_hr ?? null, max_hr: a.max_hr ?? null, steps: a.steps ?? null, elev_m: a.elev_m ?? null, qty: a.qty ?? null, qty_unit: a.qty_unit || '',
      feel: a.feel || null, note: a.note || '', extra: Object.assign({}, ex0, { kcalEst: est }), updated_at: new Date().toISOString() };
    if (a.source && a.source !== 'manual') delete row.name; // il nome originale del dispositivo resta
    L = L || [];
    let r;
    if (a.id) {
      const i = L.findIndex(x => x.id === a.id); const prev = i >= 0 ? L[i] : null; if (i >= 0) L[i] = Object.assign({}, L[i], row); cacheSet(); paint();
      r = await sb.from('activities').update(row).eq('id', a.id).select().maybeSingle();
      if (r.error) { if (prev) L[i] = prev; cacheSet(); paint(); toast('Non salvata: ' + r.error.message); return false; }
    } else {
      if (a._run) row.ext_id = 'run:' + a._run;
      const tmp = Object.assign({ id: 'tmp' + Date.now(), client_id: me.id, source: 'manual' }, row); L.unshift(tmp); L.sort((x, y) => x.day < y.day ? 1 : x.day > y.day ? -1 : 0); cacheSet(); paint();
      r = await sb.from('activities').insert(Object.assign({ client_id: me.id, source: 'manual' }, row)).select().maybeSingle();
      const i = L.indexOf(tmp);
      if (r.error && r.error.code === '23505' && a._run) { if (i >= 0) L.splice(i, 1); if (window.ACTTIMER) ACTTIMER.closeForm(); await refresh(); toast('Era già salvata da un altro dispositivo'); return true; }
      if (r.error) { if (i >= 0) L.splice(i, 1); cacheSet(); paint(); toast('Non salvata: ' + r.error.message); return false; }
      if (r.data && i >= 0) { const j = L.findIndex(x => x.id === r.data.id); if (j >= 0 && j !== i) L.splice(i, 1); else L[i] = r.data; }
    }
    if (a._run && window.ACTTIMER) ACTTIMER.closeForm();
    /* quello che hai appena salvato si vede sempre: via i filtri che lo nasconderebbero, riga evidenziata e portata a schermo */
    if (fType && fType !== row.type) fType = ''; { const dd = Math.round((new Date(today() + 'T12:00') - new Date(row.day + 'T12:00')) / 864e5); if (dd >= fDays) fDays = [7, 30, 90, 365].find(x => dd < x) || 365; }
    hot = (r.data && r.data.id) || a.id || null; setTimeout(() => { hot = null; }, 6000);
    cacheSet(); paint(); if (!window.SEGNATO) toast('Attività salvata');
    { const el = hot && location.hash.slice(1) === 'attivita' && document.querySelector(`#atvBox [data-atv-ed="${hot}"]`); if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120); }
    try { dispatchEvent(new CustomEvent('dc-activity', { detail: r && r.data })); } catch (e) {}
    return true;
  }
  async function del(a, sure) {
    const { sb } = dc(); if (!sb || !a.id) return;
    const hide = a.source && a.source !== 'manual';
    if (!sure && !confirm(hide ? 'Nascondere questa attività? Non tornerà alla prossima sincronizzazione.' : 'Eliminare questa attività?')) return;
    const i = (L || []).findIndex(x => x.id === a.id); const prev = i >= 0 ? L[i] : null;
    if (i >= 0) { if (hide) L[i] = Object.assign({}, L[i], { hidden: true }); else L.splice(i, 1); } cacheSet(); paint();
    const r = hide ? await sb.from('activities').update({ hidden: true }).eq('id', a.id) : await sb.from('activities').delete().eq('id', a.id);
    if (r.error) { if (prev) { if (hide) L[i] = prev; else L.splice(i, 0, prev); } cacheSet(); paint(); toast('Non riuscito: ' + r.error.message); return; }
    toast(hide ? 'Attività nascosta' : 'Attività eliminata');
  }

  /* dettaglio completo di un'attività (actdetail.js). cid: cliente, quando la apre il coach (elenco o avviso). true se si è aperta */
  async function openDetail(id, cid) {
    const { sb, me } = dc(); if (!sb || !me || !window.ACTDET) return false;
    const own = !cid || cid === me.id, A = (own ? L : CO[cid]) || []; let a = seen(A, id);
    if (!a) { const q = sb.from('activities').select('*').eq('id', id); const r = await (cid ? q.eq('client_id', cid) : q).maybeSingle(); a = r && r.data; }
    if (!a) { toast('Questa attività non c\'è più'); return false; }
    const mine = a.client_id === me.id;
    window.ACTDET.open(a, { t: tOf(a), name: nameOf(a), src: srcOf(a), tm: whenOf(a) && (a._tm ? 'Cronometro Meridian: ' : '') + whenOf(a), own: mine, edit: () => form(a), ownMax: Math.max(0, ...A.map(x => +x.max_hr || 0)) });
    return true;
  }
  document.addEventListener('click', e => {
    const dt = e.target.closest('[data-atv-dt]'); if (dt) { openDetail(dt.dataset.atvDt, dt.dataset.atvC); return; }
    const n = e.target.closest('[data-atv-new]'); if (n) { e.preventDefault(); if (!dc().me) { location.hash = '#messaggi'; return; } form({ type: n.dataset.atvNew || '' }); return; }
    if (e.target.closest('[data-atv-see]')) { fType = ''; paint(); const l = document.querySelector('[data-atv-list]'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const ed = e.target.closest('[data-atv-ed]'); if (ed) { const a = (L || []).find(x => String(x.id) === ed.dataset.atvEd); if (a) form(a); }
  });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-atv-ft]')) { fType = e.target.value; const l = document.querySelector('[data-atv-list]'); if (l) l.innerHTML = listHtml(filtered(L || [])); }
    if (e.target.matches('[data-atv-fd]')) { fDays = +e.target.value; const l = document.querySelector('[data-atv-list]'); if (l) l.innerHTML = listHtml(filtered(L || [])); }
  });

  function route() {
    if (location.hash.slice(1) !== 'attivita') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-attivita'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'attivita'));
    draw(); if (dc().me && !isPro()) refresh();
  }

  /* ---------------- coach: tab "Attività" nella scheda del cliente ---------------- */
  const CO = {}; let cChan = null;
  async function coachPanel(b, cid) {
    const { sb } = dc(); if (!sb) return;
    const key = 'atvC:' + cid; let A = CO[cid]; if (!A) { try { A = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (e) {} }
    const paintC = () => {
      if (!b.isConnected) return; const X = CO[cid] || A || [];
      const st = b._st || { ty: '', days: 30 }; b._st = st;
      const from = new Date(); from.setDate(from.getDate() - st.days + 1); const F = ymd(from);
      const V = clean(X).filter(a => a.day >= F && (!st.ty || a.type === st.ty));
      const used = [...new Set(X.filter(a => !a.hidden).map(a => a.type))].filter(k => T[k]);
      const by = {}; clean(X).filter(a => a.day >= F).forEach(a => { const k = a.type; by[k] = by[k] || { n: 0, min: 0, km: 0 }; by[k].n++; by[k].min += +a.min || 0; by[k].km += +a.km || 0; });
      const top = Object.entries(by).sort((x, y) => y[1].min - x[1].min).slice(0, 6);
      b.innerHTML = `<div class="cpBox"><h3>Attività extra del cliente</h3><p class="note">Registrate dal cliente o arrivate da wearable e telefono, oltre alle schede di allenamento. Si aggiornano da sole. Tocca un'attività per aprire tutti i dettagli.</p>
        ${sumHtml(X)}${top.length ? `<p class="note"><b>Per tipo (${st.days} giorni):</b> ${top.map(([k, v]) => `${T[k] ? T[k].e + ' ' + esc(T[k].n) : esc(k)} ${v.n}× · ${dur(v.min) || '–'}${v.km ? ' · ' + nf(v.km, 1) + ' km' : ''}`).join(' &nbsp;|&nbsp; ')}</p>` : ''}
        <div class="atvFl"><select data-atvc-ft aria-label="Tipo"><option value="">Tutte le attività</option>${used.map(k => `<option value="${k}" ${k === st.ty ? 'selected' : ''}>${T[k].e} ${esc(T[k].n)}</option>`).join('')}</select>
        <select data-atvc-fd aria-label="Periodo">${[[7, 'Ultimi 7 giorni'], [30, 'Ultimi 30 giorni'], [90, 'Ultimi 3 mesi'], [365, 'Ultimo anno']].map(([v, l]) => `<option value="${v}" ${v === st.days ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${listHtml(V, true)}</div>`;
      b.querySelector('[data-atvc-ft]').onchange = e => { st.ty = e.target.value; paintC(); };
      b.querySelector('[data-atvc-fd]').onchange = e => { st.days = +e.target.value; paintC(); };
    };
    if (A) paintC(); else b.innerHTML = '<p class="note">Un momento…</p>';
    const from = new Date(); from.setDate(from.getDate() - 400);
    const r = await sb.from('activities').select('*').eq('client_id', cid).gte('day', ymd(from)).order('day', { ascending: false }).order('start_at', { ascending: false, nullsFirst: false }).limit(1000);
    if (r.error) { if (!A) b.innerHTML = `<p class="note">Attività non disponibili: ${esc(r.error.message)}</p>`; return; }
    CO[cid] = r.data || []; try { sessionStorage.setItem(key, JSON.stringify(CO[cid].slice(0, 300))); } catch (e) {}
    paintC();
    if (!cChan) cChan = sb.channel('atvc-' + ((dc().me || {}).id || '')).on('postgres_changes', { event: '*', schema: 'public', table: 'activities' }, ({ eventType, new: n, old: o }) => {
      const c = (n && n.client_id) || (o && o.client_id); const X = c && CO[c]; if (!X) return;
      const i = X.findIndex(x => x.id === ((n && n.id) || (o && o.id)));
      if (eventType === 'DELETE') { if (i >= 0) X.splice(i, 1); } else if (i >= 0) X[i] = n; else X.unshift(n);
      X.sort((x, y) => x.day < y.day ? 1 : x.day > y.day ? -1 : String(y.start_at || '').localeCompare(String(x.start_at || '')));
      const box = document.querySelector('[data-atvc="' + c + '"]'); if (box && box._paint) box._paint();
    }).subscribe();
    b.dataset.atvc = cid; b._paint = paintC;
  }
  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._atvHook) return !!(CP && CP._atvHook);
    CP._atvHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'atv')) { const k = CP.tabs.findIndex(t => t[0] === 'pesi'); CP.tabs.splice(k >= 0 ? k + 1 : CP.tabs.length, 0, ['atv', 'Attività']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'atv' ? coachPanel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }

  // per l'AI del coach e del cliente: riassunto testuale delle ultime attività
  async function aiText(cid, days = 14) {
    const { sb, me } = dc(); if (!sb) return '';
    const own = !cid || (me && cid === me.id); let A = own ? await load(false) : CO[cid];
    if (!A) { const from = new Date(); from.setDate(from.getDate() - days); const r = await sb.from('activities').select('*').eq('client_id', cid).gte('day', ymd(from)).order('day', { ascending: false }).limit(200); A = r.data || []; }
    const from = new Date(); from.setDate(from.getDate() - days + 1); const F = ymd(from);
    const X = clean(A).filter(a => a.day >= F); if (!X.length) return '';
    return `Attività extra ultimi ${days} giorni: ` + X.map(a => `${a.day} ${nameOf(a)} (${line(a)})`).join('; ');
  }

  addEventListener('hashchange', route);
  addEventListener('dc-auth', () => { const { me } = dc(); if (!me || me.id !== uid) { L = null; uid = null; if (chan) { try { dc().sb.removeChannel(chan); } catch (e) {} chan = null; } }
    mount(); route(); start(); });
  function start() { if (dc().me && !isPro()) { load(false).then(() => trBanner()); live(); phoneSync(); } else trBanner(); }
  // quando arrivano dati nuovi dal telefono devices.js richiama HDSYNC: lì agganciamo la lettura degli allenamenti del telefono
  const hs = () => { if (!window.HDSYNC || window.HDSYNC._atv) return !!(window.HDSYNC && window.HDSYNC._atv); const o = window.HDSYNC; window.HDSYNC = function () { const r = o.apply(this, arguments); phoneSync(); return r; }; window.HDSYNC._atv = 1; return true; };
  if (!hs()) { let n = 0; const t = setInterval(() => { if (hs() || ++n > 40) clearInterval(t); }, 250); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dc().me && !isPro()) refresh(); });
  mount(); route();
  const byId = id => seen(L || [], id);
  window.ATTIVITA = { catalog: T, form, openDetail, reload: () => refresh(), aiText, guess, kcalEst, pace,
    // per il cronometro (acttimer.js): elenco in memoria, orari leggibili, riga appena salvata messa in elenco ed evidenziata
    list: () => L, when: whenOf, put: r => { L = L || []; const i = L.findIndex(x => x.id === r.id); if (i >= 0) L[i] = r; else L.unshift(r); L.sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : String(b.start_at || '').localeCompare(String(a.start_at || ''))); if (fType && fType !== r.type) fType = ''; hot = r.id; setTimeout(() => { hot = null; }, 6000); cacheSet(); paint(); },
    // per «Segnato oggi» (segnato.js): attività di un giorno, titolo leggibile, apri e togli (già confermato lì)
    of: day => clean(L || []).filter(a => a.day === day).map(a => ({ id: a.id, at: a.start_at || a.created_at, i: tOf(a).e, t: nameOf(a), sub: [line(a), a.source === 'manual' ? '' : 'da ' + (SRC[a.source] || a.source)].filter(Boolean).join(' · '), min: +a.min || 0, manual: a.source === 'manual', det: !!window.ACTDET && (a.source !== 'manual' || !!(a.extra && a.extra.fit)) })),
    title: a => nameOf(a) + (a.min ? ' ' + dur(a.min) : ''), open: id => { const a = byId(id); if (!a) return; if (a.source === 'manual' && !(a.extra && a.extra.fit) || !window.ACTDET) form(a); else openDetail(id); }, remove: id => { const a = byId(id); return a ? del(a, true) : null; } };
  if (dc().me && dc().prof) start(); // telefono lento: l'accesso può essere già avvenuto prima di questo file, senza un altro dc-auth le attività non si caricavano
})();
