/* Mappa strategica con la AI del professionista (patch AF).
   Flusso: scegli il cliente -> pannello informazioni completo (fonti, mancanti, correggibile)
   -> «Genera mappa» con la AI collegata (BYOK; fallback AI app solo se il piano la include).
   Struttura fasi scelta dal coach = vincolante: l'AI riempie i contenuti, non inventa fasi.
   Modifica via AI con anteprima differenze (applica/scarta), storico versioni con ripristino,
   registro trasparente, auto-update opt-in (default OFF).
   Nucleo puro in window.MAPAI (testabile); UI solo lato professionista in #v-mappa.
   Si appoggia a window.MAPAPI (app.js), MAPWHO/mapsync (salvataggio su tabella maps via evento dc-map)
   e all'Edge Function ai (azioni map / map_edit). Nessuna chiave lato client. */
(() => {
  const FRK = ['all', 'ali', 'int', 'vita'];
  const SEK = ['ob', 'st', 'co', 'pr'];
  const FRN = { all: 'Allenamento', ali: 'Alimentazione', int: 'Integrazione', vita: 'Stile di vita e approccio' };
  const SEN = { ob: 'Obiettivi', st: 'Struttura', co: 'Consigli pratici', pr: 'Previsione strategica' };
  const TRS = ['ana', 'hyp', 'man', 'acc', 'int', 'real', 'test', 'base'];
  const S = v => String(v ?? '').trim();
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
  const clampTxt = (v, max) => S(v).slice(0, max || 2000);

  /* ---------- struttura fasi (vincolante) ---------- */
  function structFromTpl(T) {
    // t[4] = testi del modello che sostituiscono quelli generati (modelli della libreria e salvati dal coach)
    return (T || []).map(t => ({ name: S(t[0]), weeks: Math.max(1, Math.round(+t[1] || 1)), kf: +t[2] || 1, tr: TRS.includes(t[3]) ? t[3] : 'man', notes: '', ov: t[4] && typeof t[4] === 'object' ? t[4] : null }));
  }
  function validateStruct(phases) {
    const errs = [];
    if (!Array.isArray(phases) || !phases.length) errs.push('Aggiungi almeno una fase.');
    (phases || []).forEach((p, i) => {
      if (!S(p.name)) errs.push(`Fase ${i + 1}: nome mancante.`);
      if (!(+p.weeks >= 1 && +p.weeks <= 52)) errs.push(`Fase ${i + 1} (${S(p.name) || 'senza nome'}): durata tra 1 e 52 settimane.`);
    });
    const tot = (phases || []).reduce((a, p) => a + (+p.weeks || 0), 0);
    if (tot > 104) errs.push('Durata totale oltre 104 settimane: riduci le fasi.');
    return { ok: !errs.length, errs, totalWeeks: tot };
  }
  function movePhase(phases, i, dir) {
    const a = phases.slice(); const j = i + dir;
    if (i < 0 || i >= a.length || j < 0 || j >= a.length) return a;
    [a[i], a[j]] = [a[j], a[i]]; return a;
  }

  /* ---------- scheletro deterministico (modalità manuale + base della generazione AI) ---------- */
  function skeleton(I, phases, genFn) {
    const T = phases.map((p, i) => [S(p.name), Math.max(1, Math.round(+p.weeks || 1)), +p.kf || 1, TRS.includes(p.tr) ? p.tr : (i === 0 ? 'ana' : 'man')]);
    const m = genFn(Object.assign({}, I), T);
    m.phases.forEach((P, i) => {
      const o = phases[i] && phases[i].ov; if (o && P.fr) for (const f in o) for (const k in o[f]) if (P.fr[f] && S(o[f][k])) P.fr[f][k] = o[f][k];
      if (phases[i] && S(phases[i].notes)) P.coachNotes = clampTxt(phases[i].notes, 600);
    });
    return m;
  }

  /* ---------- validazione output AI: struttura identica o rifiuto ---------- */
  function validateAiMap(ai, phases, skel) {
    const errs = [];
    const list = ai && Array.isArray(ai.phases) ? ai.phases : null;
    if (!list) return { ok: false, errs: ['Risposta AI senza elenco fasi.'] };
    if (list.length !== phases.length) errs.push(`L'AI ha proposto ${list.length} fasi, la struttura ne prevede ${phases.length}.`);
    const n = Math.min(list.length, phases.length);
    for (let i = 0; i < n; i++) {
      if (S(list[i].name).toLowerCase() !== S(phases[i].name).toLowerCase())
        errs.push(`Fase ${i + 1}: l'AI propone «${S(list[i].name) || '—'}», la struttura prevede «${phases[i].name}».`);
      if (Math.round(+list[i].weeks || 0) !== Math.round(+phases[i].weeks || 0))
        errs.push(`Fase ${i + 1} (${phases[i].name}): l'AI propone ${list[i].weeks} settimane, la struttura prevede ${phases[i].weeks}.`);
    }
    /* periodizzazione integrata (mapperio.js): se l'AI la propone, deve coprire
       tutti i domini per ogni fase rispettando la struttura; altrimenti rifiuto */
    const MP = (typeof window !== 'undefined' && window.MAPPERIOD) || (typeof MAPPERIOD !== 'undefined' ? MAPPERIOD : null);
    if (MP && ai.period != null) { const v = MP.validatePeriod(ai.period, phases); if (!v.ok) errs.push(...v.errs); }
    if (errs.length) return { ok: false, errs };
    let map = JSON.parse(JSON.stringify(skel));
    if (MP && ai.period != null) map = MP.applyPeriod(map, ai.period);
    list.forEach((ap, i) => {
      const P = map.phases[i];
      FRK.forEach(f => {
        const af = (ap.fr && ap.fr[f]) || {};
        SEK.forEach(s => { const v = clampTxt(af[s]); if (v) P.fr[f][s] = v; });
        const lab = clampTxt(ap.lab && ap.lab[f], 80); if (lab) P.lab[f] = lab;
      });
      if (S(ap.notes)) P.aiNotes = clampTxt(ap.notes, 600);
    });
    map.aiSummary = clampTxt(ai.summary, 1200);
    return { ok: true, errs: [], map };
  }

  /* ---------- differenze (anteprima applica/scarta) ---------- */
  function diffMaps(a, b) {
    const out = [];
    const pa = (a && a.phases) || [], pb = (b && b.phases) || [];
    if (pa.length !== pb.length) out.push({ kind: 'struct', label: `Numero di fasi: ${pa.length} → ${pb.length}` });
    const n = Math.min(pa.length, pb.length);
    for (let i = 0; i < n; i++) {
      if (S(pa[i].name) !== S(pb[i].name)) out.push({ kind: 'struct', phase: i, label: `Fase ${i + 1}: nome «${pa[i].name}» → «${pb[i].name}»` });
      if ((pa[i].w1 - pa[i].w0) !== (pb[i].w1 - pb[i].w0)) out.push({ kind: 'struct', phase: i, label: `Fase ${i + 1} (${pb[i].name}): ${pa[i].w1 - pa[i].w0} → ${pb[i].w1 - pb[i].w0} settimane` });
      FRK.forEach(f => SEK.forEach(s => {
        const va = S(pa[i].fr && pa[i].fr[f] && pa[i].fr[f][s]), vb = S(pb[i].fr && pb[i].fr[f] && pb[i].fr[f][s]);
        if (va !== vb) out.push({ kind: 'text', phase: i, front: f, sec: s, label: `Fase ${i + 1} · ${FRN[f]} · ${SEN[s]}`, before: va, after: vb });
      }));
    }
    return out;
  }

  /* ---------- versioni e registro ---------- */
  function makeVersion(map, meta) {
    return { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), by: meta.by || 'coach', reason: clampTxt(meta.reason, 300), sources: (meta.sources || []).slice(0, 12), map: JSON.parse(JSON.stringify(map)) };
  }
  function restoreVersion(versions, id) {
    const v = (versions || []).find(x => x.id === id);
    return v ? JSON.parse(JSON.stringify(v.map)) : null;
  }

  /* ---------- auto-update opt-in (default OFF) ---------- */
  const AUTO_DEF = { enabled: false, cadence: 'weekly', paused: false };
  function resolveAuto(proSet, clientSet) {
    const base = Object.assign({}, AUTO_DEF, proSet || {});
    const out = Object.assign({}, base, clientSet || {});
    out.active = !!out.enabled && !out.paused;
    return out;
  }

  /* ---------- pannello informazioni: campi con fonte o mancante guidato ---------- */
  function panelFields(R) {
    const I = R.I || {}, F = [];
    const add = (key, label, value, source, hint) => F.push({ key, label, value: value ?? '', source: source || '', missing: value === '' || value == null, hint: hint || '' });
    add('w', 'Peso (kg)', I.w > 30 ? I.w : '', R.srcOf && R.srcOf.w, 'Inserisci il peso o collega la bilancia/dispositivo.');
    add('f', 'Massa grassa (%)', I.f > 2 ? I.f : '', R.srcOf && R.srcOf.f, 'Serve una misurazione (bilancia impedenziometrica o pliche).');
    add('lbm', 'Massa magra (kg)', I.w > 30 && I.f > 2 ? +(I.w * (1 - I.f / 100)).toFixed(1) : '', 'calcolata da peso e massa grassa', 'Si calcola da peso e massa grassa.');
    add('circ', 'Circonferenze', R.circ || '', R.srcOf && R.srcOf.circ, 'Inseriscile in Progressi (vita, fianchi, braccio…).');
    add('h', 'Altezza (cm)', I.h > 100 ? I.h : '', R.srcOf && R.srcOf.h, 'Compila i dati personali del cliente.');
    add('age', 'Età', I.age > 5 ? I.age : '', R.srcOf && R.srcOf.age, 'Compila i dati personali del cliente.');
    add('goal', 'Obiettivo', R.goalTxt || I.goal || '', R.srcOf && R.srcOf.goal, 'Imposta un obiettivo nella scheda cliente o nell’anamnesi.');
    add('sleep', 'Sonno medio (ore)', I.sleep > 2 ? I.sleep : '', R.srcOf && R.srcOf.sleep, 'Collega un dispositivo (Oura, Fitbit…) o registra il sonno.');
    add('readiness', 'Readiness / recupero (media 14 gg)', R.readiness ?? '', R.srcOf && R.srcOf.readiness, 'Collega un dispositivo con punteggio di recupero (es. Oura).');
    add('hrv', 'HRV (media 14 gg, ms)', R.hrv ?? '', R.srcOf && R.srcOf.hrv, 'Collega un dispositivo che misura HRV.');
    add('rhr', 'FC a riposo (media 14 gg, bpm)', R.rhr ?? '', R.srcOf && R.srcOf.rhr, 'Collega un dispositivo che misura la frequenza cardiaca.');
    add('steps', 'Passi medi al giorno', I.steps > 0 ? I.steps : '', R.srcOf && R.srcOf.steps, 'Collega un dispositivo o il telefono (Salute/Health Connect).');
    add('circadian', 'Ritmo circadiano', R.circadian || '', R.srcOf && R.srcOf.circadian, 'Servono almeno 7 notti di sonno registrate.');
    add('quest', 'Questionari', R.quest || '', R.srcOf && R.srcOf.quest, 'Assegna l’anamnesi al cliente.');
    add('checkin', 'Check-in recenti', R.checkin || '', R.srcOf && R.srcOf.checkin, 'Attiva il check-in periodico per questo cliente.');
    add('adhTrain', 'Aderenza allenamento (28 gg)', R.adhTrain || '', R.srcOf && R.srcOf.adhTrain, 'Le sedute completate compaiono quando il cliente registra gli allenamenti.');
    add('adhNutr', 'Aderenza nutrizione', R.adhNutr || '', R.srcOf && R.srcOf.adhNutr, 'Serve un piano alimentare attivo e il diario del cliente.');
    add('notes', 'Vincoli e note (patologie, dolori, preferenze)', I.notes || '', R.srcOf && R.srcOf.notes, 'Aggiungi vincoli qui sotto: la generazione li rispetta.');
    const ext = R.external || {};
    add('crm', 'CRM SQUAD', ext.crm || '', ext.crmSrc || '', 'Collega CRM SQUAD in La tua AI → Sorgenti per includerlo.');
    add('gemini', 'Note consulenze (Gemini)', ext.gemini || '', ext.geminiSrc || '', 'Collega le note Gemini in La tua AI → Sorgenti.');
    add('whatsapp', 'WhatsApp', ext.whatsapp || '', ext.whatsappSrc || '', 'Collega WhatsApp in La tua AI → Sorgenti.');
    return F;
  }

  /* ---------- prompt (vincolati) ---------- */
  function genPrompt(ctx, phases, personInfo, freePrompt) {
    const st = phases.map((p, i) => `${i + 1}. "${S(p.name)}" — ${Math.round(+p.weeks)} settimane${S(p.notes) ? ' — indicazioni del coach: ' + clampTxt(p.notes, 300) : ''}`).join('\n');
    return {
      system: 'Sei l’assistente strategico di un coach professionista. Costruisci i contenuti di una mappa strategica in italiano, concreta e prudente: niente diagnosi, niente promesse di risultato, in presenza di dolore o segnali di allarme indica di rivolgersi a un professionista sanitario e segnala al coach. Rispondi SOLO con JSON valido nel formato richiesto.',
      user: `STRUTTURA FASI VINCOLANTE (stesso numero, stessi nomi, stesse durate, stesso ordine — non aggiungere, togliere o riordinare fasi):\n${st}\n\nDATI DEL CLIENTE (con fonti; i campi mancanti non vanno inventati):\n${ctx}\n\nINFORMAZIONI SPECIFICHE SULLA PERSONA (dal coach):\n${clampTxt(personInfo, 1500) || '—'}\n\nINDICAZIONI PER L’AI (dal coach, da seguire):\n${clampTxt(freePrompt, 1500) || '—'}\n\n${(typeof window !== 'undefined' && window.MAPPERIOD ? window.MAPPERIOD.periodPrompt(phases) : '')}\n\nFORMATO JSON: {"summary":"sintesi in 3-5 frasi","phases":[{"name":"nome identico alla struttura","weeks":numero identico,"notes":"nota breve","lab":{"all":"etichetta breve","ali":"…","int":"…","vita":"…"},"fr":{"all":{"ob":"…","st":"…","co":"…","pr":"…"},"ali":{…},"int":{…},"vita":{…}}}],"period":[…]}. Ogni testo fr: 2-4 frasi operative, coerenti con dati, struttura e indicazioni del coach.`
    };
  }
  function editPrompt(map, instruction, ctx) {
    const cur = (map.phases || []).map((p, i) => `${i + 1}. "${p.name}" — ${p.w1 - p.w0} settimane`).join('\n');
    return {
      system: 'Sei l’assistente strategico di un coach professionista. Modifichi una mappa strategica esistente secondo la richiesta del coach, in italiano. Niente diagnosi né promesse. Rispondi SOLO con JSON valido: la mappa completa aggiornata, stesso formato della generazione (summary + phases con name/weeks/lab/fr + period integrata coerente tra domini: se cambi una sottofase, adegua gli altri domini collegati). Se la richiesta cambia nomi o durate delle fasi, applicala: il coach la vedrà in anteprima prima di confermare.',
      user: `MAPPA ATTUALE (fasi):\n${cur}\n\nCONTENUTI ATTUALI (JSON):\n${JSON.stringify({ phases: (map.phases || []).map(p => ({ name: p.name, weeks: p.w1 - p.w0, lab: p.lab, fr: p.fr })) }).slice(0, 14000)}\n\nDATI AGGIORNATI DEL CLIENTE:\n${ctx}\n\nRICHIESTA DEL COACH:\n${clampTxt(instruction, 1500)}`
    };
  }
  function ctxText(fields) {
    return fields.filter(f => !f.missing).map(f => `- ${f.label}: ${f.value}${f.source ? ' (fonte: ' + f.source + ')' : ''}`).join('\n')
      + '\nCampi mancanti (non inventarli): ' + (fields.filter(f => f.missing).map(f => f.label).join(', ') || 'nessuno') + '.';
  }

  const MAPAI = { FRK, SEK, FRN, SEN, structFromTpl, validateStruct, movePhase, skeleton, validateAiMap, diffMaps, makeVersion, restoreVersion, AUTO_DEF, resolveAuto, panelFields, genPrompt, editPrompt, ctxText, clampTxt };
  if (typeof window !== 'undefined') window.MAPAI = MAPAI;
  if (typeof module !== 'undefined' && module.exports) module.exports = MAPAI;

  /* ================= UI (solo professionista) ================= */
  if (typeof document === 'undefined') return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._ai); t._ai = setTimeout(() => t.hidden = true, 4600); } };
  const sec = $('v-mappa'); if (!sec) return;

  const st = document.createElement('style');
  st.textContent = `.mai{margin-top:12px}.mai h2{margin:0 0 4px}.mai .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;margin:10px 0}
.mai .fld{border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--bg)}.mai .fld small{display:block;color:var(--mut);font-size:12px}
.mai .fld b{font-size:15px}.mai .fld .src{font-size:11.5px;color:var(--blu2)}.mai .fld.miss{border-style:dashed}.mai .fld.miss b{color:var(--mut);font-weight:600}
.mai .fld input{width:100%;box-sizing:border-box;margin-top:4px}
.mai .ph{display:flex;gap:6px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:8px;margin:6px 0;background:var(--bg)}
.mai .ph input[type=text]{flex:2;min-width:140px}.mai .ph input[type=number]{width:76px}.mai .ph .nt{flex-basis:100%}
.mai .ph button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 10px;font-weight:700;cursor:pointer;min-height:36px}
.mai .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.mai textarea{width:100%;box-sizing:border-box}
.mai .diff{border:1px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;background:var(--ice)}
.mai .diff .b4{color:var(--mut);text-decoration:line-through}.mai .diff .af{font-weight:600}
.mai .log{font-size:13px}.mai .log div{border-bottom:1px solid var(--line);padding:6px 0}.mai .tag2{font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--ice);color:var(--blu2)}
.mai .sw{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}`;
  document.head.appendChild(st);

  const box = document.createElement('div');
  box.className = 'c mai'; box.id = 'mapAiBox'; box.hidden = true;
  box.innerHTML = `<h2>Mappa con la tua AI</h2>
  <p class="note" style="margin:0">Scegli il cliente, controlla le informazioni raccolte (con le fonti), imposta la struttura delle fasi e premi «Genera mappa». La generazione usa la tua AI collegata; se non è collegata e il piano include l’AI dell’app, usa quella. Ogni generazione e modifica resta nel registro.</p>
  <div id="maiBody"></div>`;
  { const out = $('mOut'); out.parentNode.insertBefore(box, out); }

  const S2 = { fields: null, I: null, phases: null, personInfo: '', freePrompt: '', cand: null, versions: [], log: [], auto: null, models: [], busy: false, localOnly: false };
  const who = () => (window.MAPWHO ? MAPWHO() : null);
  const api = () => window.MAPAPI;

  /* ---------- raccolta dati cliente (sola lettura, tabelle esistenti) ---------- */
  async function collect2(id) {
    const D = dc(), sb = D.sb;
    const base = (window.MAPNEW && MAPNEW.collect) ? await MAPNEW.collect(id).catch(() => null) : null;
    const I = Object.assign({}, api().inputs(), base ? base.I : {});
    const srcOf = {}; const R = { I, srcOf, external: {} };
    if (base) (base.src || []).forEach(s => { if (/peso/.test(s)) srcOf.w = s; if (/massa grassa/.test(s)) srcOf.f = s; if (/passi/.test(s)) srcOf.steps = s; if (/sonno/.test(s)) srcOf.sleep = s; if (/obiettivo/.test(s)) srcOf.goal = s; if (/anamnesi/.test(s)) srcOf.quest = s; });
    if (!sb || !id) return R;
    const q = async (p) => { try { const r = await p; return r && !r.error ? r.data : null; } catch (e) { return null; } };
    const since14 = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    const [hd, pe, cp, wl, fa, conns, wconns] = await Promise.all([
      q(sb.from('health_days').select('day,data').eq('client_id', id).gte('day', since14).order('day', { ascending: false }).limit(60)),
      q(sb.from('progress_entries').select('day,metrics,note').eq('client_id', id).order('day', { ascending: false }).limit(5)),
      q(sb.from('circ_profiles').select('auto,updated_at').eq('client_id', id).maybeSingle()),
      q(sb.from('workout_logs').select('done_at').eq('client_id', id).gte('done_at', new Date(Date.now() - 28 * 864e5).toISOString()).limit(200)),
      q(sb.from('form_assign').select('kind,status,done_at,answers').eq('client_id', id).order('created_at', { ascending: false }).limit(12)),
      q(sb.from('ai_source_connections').select('source,status,last_sync_at').eq('pro_id', dc().me.id)),
      q(sb.from('wearable_connections').select('provider,status').eq('user_id', id))
    ]);
    const H = hd || [];
    /* fonte wearable reale: connessione attiva del cliente, altrimenti provider prevalente nei dati */
    const WNAMES = { oura: 'Oura Ring', fitbit: 'Fitbit', withings: 'Withings', polar: 'Polar', whoop: 'Whoop', garmin: 'Garmin', phone: 'Salute (telefono)', health: 'Salute (telefono)' };
    const normP = v => { const s = String(v || '').toLowerCase(); const k = Object.keys(WNAMES).find(x => s.includes(x)); return k || null; };
    let wearKey = null;
    (wconns || []).forEach(c => { if (!wearKey && c.status === 'connected') wearKey = normP(c.provider); });
    if (!wearKey) { const cnt = {}; H.forEach(d => { const dd = d.data || {}; const k = normP(dd.provider || dd.source || dd._src || dd.src) || (dd.fromOura ? 'oura' : null); if (k) cnt[k] = (cnt[k] || 0) + 1; }); wearKey = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || null; }
    const wearSrc = wearKey ? WNAMES[wearKey] + ', ultimi 14 giorni' : 'dispositivo collegato, ultimi 14 giorni';
    R.wearName = wearKey ? WNAMES[wearKey] : null;
    const avg = ks => { const v = H.map(d => { for (const k of ks) { const x = +(d.data || {})[k]; if (x > 0) return x; } return NaN; }).filter(x => x > 0); return v.length >= 3 ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const rd = avg(['readiness', 'readiness_score']); if (rd) { R.readiness = rd; srcOf.readiness = wearSrc; }
    const hv = avg(['hrv', 'hrv_ms']); if (hv) { R.hrv = hv; srcOf.hrv = wearSrc; }
    const rh = avg(['rhr', 'resting_hr', 'restingHeartRate']); if (rh) { R.rhr = rh; srcOf.rhr = wearSrc; }
    if (wearKey && I.sleep > 2) srcOf.sleep = 'sonno medio da ' + WNAMES[wearKey] + ', ultimi 14 giorni';
    if (wearKey && I.steps > 0 && (!srcOf.steps || /dispositivo|sonno|passi/i.test(srcOf.steps))) srcOf.steps = WNAMES[wearKey] + ', ultimi 14 giorni';
    if (pe && pe.length) {
      const m = pe[0].metrics || {};
      const circ = Object.entries(m).filter(([k]) => /vita|fianch|braccio|petto|coscia|collo/i.test(k)).map(([k, v]) => k + ' ' + v).join(' · ');
      if (circ) { R.circ = circ + ' (' + pe[0].day + ')'; srcOf.circ = 'progressi inseriti dal cliente'; }
      if (!I.w && +m.weight > 30) { I.w = +m.weight; srcOf.w = 'progressi del cliente (' + pe[0].day + ')'; }
      if (!I.f && +m.fat > 2) { I.f = +m.fat; srcOf.f = 'progressi del cliente (' + pe[0].day + ')'; }
    }
    if (cp && cp.auto) { const a = cp.auto; R.circadian = [a.type, a.msfsc ? 'punto medio sonno ' + a.msfsc : '', a.regularity ? 'regolarità ' + a.regularity : ''].filter(Boolean).join(' · '); srcOf.circadian = 'calcolo circadiano in app'; }
    if (wl) { R.adhTrain = wl.length + ' sedute registrate'; srcOf.adhTrain = 'registrazioni allenamento, ultimi 28 giorni'; }
    const F = fa || [];
    const an = F.find(f => f.kind === 'anamnesi' && f.answers);
    if (an) { R.quest = 'anamnesi compilata'; srcOf.quest = 'questionari in app'; }
    const ck = F.filter(f => (f.kind === 'check' || f.kind === 'checkin') && f.answers).slice(0, 2);
    if (ck.length) { R.checkin = ck.length + ' check-in recenti'; srcOf.checkin = 'check-in in app'; }
    (conns || []).forEach(c => {
      const lbl = c.status === 'connected' ? 'collegato' + (c.last_sync_at ? ' · ultimo aggiornamento ' + String(c.last_sync_at).slice(0, 10) : '') : '';
      if (c.source === 'crm_squad') { R.external.crm = lbl; R.external.crmSrc = 'CRM SQUAD'; }
      if (c.source === 'gemini_notes') { R.external.gemini = lbl; R.external.geminiSrc = 'note Gemini'; }
      if (c.source === 'whatsapp') { R.external.whatsapp = lbl; R.external.whatsappSrc = 'WhatsApp'; }
    });
    R.goalTxt = (api().goals || {})[I.goal] || I.goal || '';
    return R;
  }

  /* ---------- persistenza versioni/registro/auto (tabelle AF, fallback locale) ---------- */
  async function loadMeta(id) {
    const sb = dc().sb; S2.localOnly = false;
    const loc = k => { try { return JSON.parse(localStorage.getItem('mai:' + k + ':' + id) || 'null'); } catch (e) { return null; } };
    try {
      const [v, l, a, md] = await Promise.all([
        sb.from('map_versions').select('id,created_at,by_kind,reason,sources,data').eq('client_id', id).order('created_at', { ascending: false }).limit(20),
        sb.from('map_ai_log').select('id,created_at,kind,summary,sources,provider,model').eq('client_id', id).order('created_at', { ascending: false }).limit(30),
        sb.from('map_auto_update').select('client_id,enabled,cadence,paused').eq('pro_id', dc().me.id),
        sb.from('map_phase_templates').select('id,name,phases,goal').eq('pro_id', dc().me.id).order('name')
      ]);
      if (v.error || l.error) throw new Error('tabelle AF non ancora attive');
      S2.versions = (v.data || []).map(x => ({ id: x.id, at: x.created_at, by: x.by_kind, reason: x.reason, sources: x.sources || [], map: x.data }));
      S2.log = l.data || [];
      const proSet = (a.data || []).find(x => !x.client_id), cliSet = (a.data || []).find(x => x.client_id === id);
      S2.auto = { pro: proSet || null, client: cliSet || null, resolved: resolveAuto(proSet, cliSet) };
      S2.models = md.data || [];
    } catch (e) {
      S2.localOnly = true;
      S2.versions = loc('versions') || []; S2.log = loc('log') || [];
      S2.auto = { pro: loc('autoPro'), client: loc('autoCli'), resolved: resolveAuto(loc('autoPro'), loc('autoCli')) };
      S2.models = loc('models') || [];
    }
  }
  async function saveVersion(id, ver) {
    S2.versions.unshift(ver);
    if (S2.localOnly) { try { localStorage.setItem('mai:versions:' + id, JSON.stringify(S2.versions.slice(0, 20))); } catch (e) {} return; }
    await dc().sb.from('map_versions').insert({ id: undefined, client_id: id, pro_id: dc().me.id, by_kind: ver.by, reason: ver.reason, sources: ver.sources, data: ver.map }).then(() => {}, () => {});
  }
  async function logAi(id, kind, summary, sources, provider, model) {
    const row = { created_at: new Date().toISOString(), kind, summary, sources: sources || [], provider: provider || '', model: model || '' };
    S2.log.unshift(row);
    if (S2.localOnly) { try { localStorage.setItem('mai:log:' + id, JSON.stringify(S2.log.slice(0, 30))); } catch (e) {} return; }
    await dc().sb.from('map_ai_log').insert({ client_id: id, pro_id: dc().me.id, kind, summary, sources: row.sources, provider: row.provider, model: row.model }).then(() => {}, () => {});
  }
  async function saveAuto(id, scope, patch) {
    const cur = scope === 'pro' ? (S2.auto.pro || {}) : (S2.auto.client || {});
    const next = Object.assign({ enabled: false, cadence: 'weekly', paused: false }, cur, patch);
    if (scope === 'pro') S2.auto.pro = next; else S2.auto.client = next;
    S2.auto.resolved = resolveAuto(S2.auto.pro, S2.auto.client);
    if (S2.localOnly) { try { localStorage.setItem(scope === 'pro' ? 'mai:autoPro:' + id : 'mai:autoCli:' + id, JSON.stringify(next)); } catch (e) {} return; }
    await dc().sb.from('map_auto_update').upsert({ pro_id: dc().me.id, client_id: scope === 'pro' ? null : id, enabled: next.enabled, cadence: next.cadence, paused: next.paused, updated_at: new Date().toISOString() }, { onConflict: 'pro_id,client_id' }).then(() => {}, () => {});
  }

  /* ---------- chiamata Edge ai ---------- */
  async function callAi(payload) {
    const D = dc();
    const { data } = await D.sb.auth.getSession();
    const tok = data && data.session && data.session.access_token;
    const url = (D.sb.supabaseUrl || '') + '/functions/v1/ai';
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok, apikey: D.sb.supabaseKey || '' }, body: JSON.stringify(payload) });
    return r.json().catch(() => ({ error: 'Risposta non leggibile dal server AI.' }));
  }

  /* ---------- render ---------- */
  function fldHtml(f) {
    const ed = ['w', 'f', 'h', 'age', 'steps', 'sleep'].includes(f.key);
    return `<div class="fld${f.missing ? ' miss' : ''}"><small>${esc(f.label)}</small>${ed
      ? `<input data-mai-f="${f.key}" inputmode="decimal" value="${esc(f.value)}" aria-label="${esc(f.label)}">`
      : `<b>${f.missing ? 'Mancante' : esc(f.value)}</b>`}${f.missing ? `<span class="src">${esc(f.hint)}</span>` : `<span class="src">Fonte: ${esc(f.source || 'inserito dal coach')}</span>`}</div>`;
  }
  function phHtml(p, i) {
    return `<div class="ph" data-mai-ph="${i}"><b>F${i + 1}</b>
    <input type="text" data-mai-pn value="${esc(p.name)}" aria-label="Nome fase ${i + 1}">
    <input type="number" data-mai-pw min="1" max="52" value="${+p.weeks || 1}" aria-label="Settimane fase ${i + 1}"><span class="note">sett.</span>
    <button type="button" data-mai-up aria-label="Sposta su">↑</button><button type="button" data-mai-dn aria-label="Sposta giù">↓</button><button type="button" data-mai-rm aria-label="Rimuovi fase">✕</button>
    <input type="text" class="nt" data-mai-pt value="${esc(p.notes || '')}" placeholder="Note e obiettivi di questa fase (vincolanti per l’AI)" aria-label="Note fase ${i + 1}"></div>`;
  }
  /* menu "Usa modello": i 20 percorsi della libreria per sottocategoria + i modelli salvati dal coach */
  const myTpls = () => { const p = (dc().prof || {}).prefs || {}; return Array.isArray(p.mapTpls) ? p.mapTpls : []; };
  function tplOptions() {
    const N = window.MAPNEW, my = myTpls(), names = new Set(my.map(t => t.name)), sl = v => S2.tplSel === v ? ' selected' : '';
    const mine = my.map(t => `<option value="my:${esc(t.id)}"${sl('my:' + t.id)}>${esc(t.name)}</option>`).join('') + S2.models.filter(m => !names.has(m.name)).map(m => `<option value="mod:${esc(m.id)}"${sl('mod:' + m.id)}>${esc(m.name)}</option>`).join('');
    const lib = N && N.LIB ? N.CATS.map(([k, n]) => { const g = N.LIB.filter(t => t.cat === k); return g.length ? `<optgroup label="${esc(n)}">${g.map(t => `<option value="lib:${esc(t.id)}"${sl('lib:' + t.id)}>${esc(t.name)}</option>`).join('')}</optgroup>` : ''; }).join('')
      : Object.keys(api().goals || {}).map(g => `<option value="tpl:${g}">${esc(api().goals[g])} (modello base)</option>`).join('');
    return (mine ? `<optgroup label="I tuoi modelli">${mine}</optgroup>` : '') + lib;
  }
  function tplByVal(v) {
    const N = window.MAPNEW;
    if (v.startsWith('tpl:')) return { T: api().tpl[v.slice(4)], goal: v.slice(4) };
    if (v.startsWith('lib:')) return N && N.LIB.find(t => t.id === v.slice(4));
    if (v.startsWith('my:')) return myTpls().find(t => t.id === v.slice(3));
    return null;
  }
  function useStruct(t) {
    if (!t || !Array.isArray(t.T)) return false;
    if (!who() || !S2.fields) { toast('Nel pannello "Mappa con la tua AI" scegli il cliente e tocca "Prepara informazioni del cliente", poi carica il modello.'); return false; }
    S2.phases = structFromTpl(t.T); if (t.goal && S2.I) S2.I.goal = t.goal; render(); return true;
  }
  function readPhases() {
    return [...box.querySelectorAll('[data-mai-ph]')].map(el => ({
      name: el.querySelector('[data-mai-pn]').value, weeks: +el.querySelector('[data-mai-pw]').value || 1,
      notes: el.querySelector('[data-mai-pt]').value,
      kf: (S2.phases && S2.phases[+el.dataset.maiPh] || {}).kf, tr: (S2.phases && S2.phases[+el.dataset.maiPh] || {}).tr,
      ov: (S2.phases && S2.phases[+el.dataset.maiPh] || {}).ov || null
    }));
  }
  function render() {
    const id = who();
    const B = $('maiBody');
    if (!isPro()) { box.hidden = true; return; }
    box.hidden = false;
    if (!id) { B.innerHTML = '<p class="note">Scegli un cliente qui sopra: le sue informazioni si compilano da sole in questo pannello.</p>'; return; }
    if (!S2.fields) { B.innerHTML = '<div class="row"><button class="btn" type="button" data-mai-prep>Prepara informazioni del cliente</button></div>'; return; }
    const vs = validateStruct(S2.phases);
    const tplOpts = tplOptions();
    const A = S2.auto ? S2.auto.resolved : resolveAuto(null, null);
    B.innerHTML = `
    <h3 style="margin:10px 0 2px">Informazioni del cliente</h3>
    <p class="note" style="margin:0">Controlla e correggi: la generazione usa questi valori. I campi mancanti non vengono inventati.</p>
    <div class="grid2">${S2.fields.map(fldHtml).join('')}</div>
    <label>Informazioni specifiche per la persona<textarea data-mai-person rows="2" placeholder="Contesto, eventi, preferenze, cose da sapere…">${esc(S2.personInfo)}</textarea></label>
    <h3 style="margin:14px 0 2px">Struttura delle fasi (vincolante)</h3>
    <div class="row"><select data-mai-tpl aria-label="Modello di struttura">${tplOpts}</select><button class="btn ghost" type="button" data-mai-usetpl>Usa modello</button>${window.MAPNEW && MAPNEW.models ? '<button class="btn ghost" type="button" data-mai-browse>Sfoglia i modelli</button>' : ''}
    <button class="btn ghost" type="button" data-mai-addph>+ Aggiungi fase</button><button class="btn ghost" type="button" data-mai-savemod>Salva come modello</button>
    <span class="note">${vs.totalWeeks} settimane totali${vs.ok ? '' : ' · ' + esc(vs.errs[0])}</span></div>
    <div data-mai-phases>${S2.phases.map(phHtml).join('')}</div>
    <label>Indicazioni per l’AI (prompt libero, la generazione lo segue)<textarea data-mai-prompt rows="2" placeholder="Es. niente corsa per il ginocchio; due settimane di scarico prima dell’evento di giugno…">${esc(S2.freePrompt)}</textarea></label>
    <div class="row"><button class="btn" type="button" data-mai-gen ${S2.busy ? 'disabled' : ''}>Genera mappa</button>
    <button class="btn ghost" type="button" data-mai-manual ${S2.busy ? 'disabled' : ''}>Crea mappa manuale (senza AI)</button>
    <span class="note" data-mai-status>${S2.busy ? 'Generazione in corso…' : ''}</span></div>
    <div data-mai-cand>${S2.cand ? candHtml() : ''}</div>
    <h3 style="margin:14px 0 2px">Modifica la mappa con l’AI</h3>
    <div class="row"><input type="text" data-mai-edit style="flex:1;min-width:220px" placeholder="Es. sposta lo scarico due settimane prima; adatta la fase 2 ai nuovi dati di sonno">
    <button class="btn ghost" type="button" data-mai-editgo ${S2.busy ? 'disabled' : ''}>Proponi modifica</button></div>
    <p class="note" style="margin:0">Vedi sempre l’anteprima delle differenze prima di applicare. Le modifiche manuali restano possibili con «Modifica testi (coach)» qui sopra.</p>
    <h3 style="margin:14px 0 2px">Aggiornamento automatico</h3>
    <div class="sw"><label><input type="checkbox" data-mai-au-pro ${S2.auto && S2.auto.pro && S2.auto.pro.enabled ? 'checked' : ''}> Attivo per i miei clienti</label>
    <label><input type="checkbox" data-mai-au-cli ${S2.auto && S2.auto.client && S2.auto.client.enabled ? 'checked' : ''}> Attivo per questo cliente</label>
    <label>Cadenza <select data-mai-au-cad><option value="weekly" ${A.cadence === 'weekly' ? 'selected' : ''}>Settimanale</option><option value="biweekly" ${A.cadence === 'biweekly' ? 'selected' : ''}>Ogni 2 settimane</option><option value="monthly" ${A.cadence === 'monthly' ? 'selected' : ''}>Mensile</option></select></label>
    <button class="btn ghost" type="button" data-mai-au-pause>${A.paused ? 'Riprendi' : 'Pausa'}</button>
    <span class="tag2">${A.active ? 'Attivo' : 'Spento'}</span></div>
    <p class="note" style="margin:0">Con l’auto-update attivo, la tua AI propone gli aggiornamenti della mappa dai dati nuovi (wearable, check-in, fonti collegate): ogni proposta entra nel registro qui sotto e la applichi tu dall’anteprima. L’esecuzione programmata lato server arriva con il passo successivo; finché non è attiva, usa «Proponi modifica».</p>
    <h3 style="margin:14px 0 2px">Versioni e registro modifiche AI</h3>
    ${S2.localOnly ? '<p class="note">Registro locale su questo dispositivo: il passaggio server (tabelle versioni/registro) non è ancora attivo.</p>' : ''}
    <div class="log">${S2.versions.map(v => `<div><b>${new Date(v.at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b> · ${esc(v.reason || 'versione')} <button type="button" class="btn ghost" data-mai-restore="${v.id}">Ripristina</button></div>`).join('') || '<div>Nessuna versione salvata.</div>'}
    ${S2.log.map(l => `<div><span class="tag2">${esc(l.kind)}</span> ${esc(l.summary)}${l.provider ? ' · ' + esc(l.provider) : ''}${(l.sources || []).length ? ' · fonti: ' + esc(l.sources.join(', ')) : ''}</div>`).join('')}</div>`;
  }
  function candHtml() {
    const c = S2.cand;
    const d = diffMaps(api().get() || { phases: [] }, c.map);
    return `<div class="diff"><b>Anteprima ${c.kind === 'gen' ? 'nuova mappa' : 'modifica'}${c.provider ? ' · ' + esc(c.provider) + (c.model ? ' ' + esc(c.model) : '') : ''}</b>
    ${c.map.aiSummary ? `<p style="margin:6px 0">${esc(c.map.aiSummary)}</p>` : ''}
    ${d.length ? d.slice(0, 40).map(x => `<div style="margin:6px 0"><b>${esc(x.label)}</b>${x.before ? `<div class="b4">${esc(x.before)}</div>` : ''}${x.after ? `<div class="af">${esc(x.after)}</div>` : ''}</div>`).join('') : '<p>Nessuna differenza rispetto alla mappa attuale.</p>'}
    <div class="row"><button class="btn" type="button" data-mai-apply>Applica</button><button class="btn ghost" type="button" data-mai-discard>Scarta</button></div></div>`;
  }

  function readI() {
    const I = Object.assign({}, S2.I);
    box.querySelectorAll('[data-mai-f]').forEach(el => { const v = num(el.value); if (v > 0) I[el.dataset.maiF] = v; });
    I.notes = (S2.fields.find(f => f.key === 'notes') || {}).value || I.notes || '';
    S2.personInfo = (box.querySelector('[data-mai-person]') || {}).value || '';
    S2.freePrompt = (box.querySelector('[data-mai-prompt]') || {}).value || '';
    return I;
  }
  async function applyCandidate() {
    const id = who(), c = S2.cand; if (!c) return;
    const cur = api().get();
    if (cur) await saveVersion(id, makeVersion(cur, { by: 'coach', reason: 'Prima di: ' + (c.kind === 'gen' ? 'nuova generazione' : 'modifica AI'), sources: c.sources }));
    api().set(Object.assign({}, c.map, { goal: (S2.I || {}).goal, ed: (cur && cur.goal === (S2.I || {}).goal) ? (cur.ed || {}) : {}, fb: (cur || {}).fb || {} }));
    dispatchEvent(new Event('dc-map'));
    await saveVersion(id, makeVersion(api().get(), { by: c.provider ? 'ai' : 'manual', reason: c.kind === 'gen' ? 'Mappa generata' : 'Modifica applicata', sources: c.sources }));
    await logAi(id, c.kind === 'gen' ? 'generazione' : 'modifica', c.map.aiSummary || (c.kind === 'gen' ? 'Mappa generata dalla struttura del coach.' : 'Modifica applicata dall’anteprima.'), c.sources, c.provider, c.model);
    S2.cand = null; toast('Mappa aggiornata. La versione precedente è nello storico.'); render();
  }
  async function generate(kind, instruction) {
    const id = who(); if (!id || S2.busy) return;
    S2.phases = readPhases();
    const vs = validateStruct(S2.phases);
    if (!vs.ok) { toast(vs.errs[0]); render(); return; }
    const I = readI(); S2.I = I;
    if (!(I.w > 30 && I.f > 2 && I.h > 100)) { toast('Servono peso, massa grassa e altezza: completali nel pannello.'); return; }
    S2.busy = true; render();
    try {
      const skel = skeleton(I, S2.phases, api().gen);
      const fields = panelFields(Object.assign({}, S2.R, { I }));
      const ctx = ctxText(fields);
      const payload = kind === 'gen'
        ? { action: 'map', client_id: id, structure: S2.phases, person_info: S2.personInfo, free_prompt: S2.freePrompt, inputs: I, context: ctx }
        : { action: 'map_edit', client_id: id, instruction, inputs: I, context: ctx, current: { phases: ((api().get() || {}).phases || []).map(p => ({ name: p.name, weeks: p.w1 - p.w0, lab: p.lab, fr: p.fr })) } };
      const r = await callAi(payload);
      if (r.route === 'blocked') { toast(r.reason || 'La tua AI non è inclusa nel piano.'); return; }
      if (r.route === 'rejected') { toast(r.reason || 'Proposta AI rifiutata: struttura non rispettata.'); await logAi(id, 'rifiutata', r.reason || 'Struttura non rispettata.', r.sources || [], r.provider, r.model); return; }
      if (r.route === 'fallback' || r.error) {
        if (kind === 'gen') {
          S2.cand = { kind, map: skel, sources: fields.filter(f => !f.missing).map(f => f.label), provider: '', model: '' };
          toast('AI non disponibile (' + (r.byok_error || r.reason || r.error || 'fallback') + '): anteprima con generazione standard, senza AI.');
        } else toast('Modifica AI non disponibile: ' + (r.byok_error || r.reason || r.error || 'AI non collegata') + '. Collega la tua AI in Aspetto → La tua AI.');
        return;
      }
      if (r.route === 'byok' && r.candidate) {
        const candStruct = kind === 'gen' ? S2.phases : (r.candidate.phases || []).map(p => ({ name: p.name, weeks: p.weeks }));
        const sk2 = kind === 'gen' ? skel : skeleton(I, candStruct, api().gen);
        const v = validateAiMap(r.candidate, candStruct, sk2);
        if (!v.ok) { toast('Proposta AI rifiutata: ' + v.errs[0] + ' Nessuna mappa salvata.'); await logAi(id, 'rifiutata', v.errs.join(' '), r.sources || [], r.provider, r.model); return; }
        S2.cand = { kind, map: v.map, sources: r.sources || fields.filter(f => !f.missing).map(f => f.label), provider: r.provider, model: r.model };
        return;
      }
      toast('Risposta AI non utilizzabile: riprova.');
    } catch (e) { toast('Errore: ' + (e.message || e)); }
    finally { S2.busy = false; render(); }
  }

  box.addEventListener('click', async e => {
    const t = e.target.closest('[data-mai-prep],[data-mai-usetpl],[data-mai-addph],[data-mai-savemod],[data-mai-gen],[data-mai-manual],[data-mai-editgo],[data-mai-apply],[data-mai-discard],[data-mai-restore],[data-mai-au-pause],[data-mai-up],[data-mai-dn],[data-mai-rm],[data-mai-browse]');
    if (!t) return;
    if (t.hasAttribute('data-mai-browse')) { S2.phases = readPhases(); MAPNEW.models(); return; }
    const id = who();
    if (t.dataset.maiPrep !== undefined && t.hasAttribute('data-mai-prep')) {
      t.disabled = true; t.textContent = 'Raccolgo i dati…';
      S2.R = await collect2(id); S2.I = S2.R.I; S2.fields = panelFields(S2.R);
      S2.phases = structFromTpl(api().tpl[S2.I.goal] || api().tpl.ricomposizione);
      S2.tplSel = 'lib:' + ({ dimagrimento: 'dim', ricomposizione: 'ric', massa: 'massa', forza: 'forza', salute: 'salute' }[S2.I.goal] || 'ric');
      await loadMeta(id); render(); return;
    }
    if (t.hasAttribute('data-mai-up') || t.hasAttribute('data-mai-dn') || t.hasAttribute('data-mai-rm')) {
      S2.phases = readPhases(); const i = +t.closest('[data-mai-ph]').dataset.maiPh;
      if (t.hasAttribute('data-mai-rm')) S2.phases.splice(i, 1); else S2.phases = movePhase(S2.phases, i, t.hasAttribute('data-mai-up') ? -1 : 1);
      render(); return;
    }
    if (t.hasAttribute('data-mai-addph')) { S2.phases = readPhases(); S2.phases.push({ name: 'Nuova fase', weeks: 4, kf: 1, tr: 'man', notes: '' }); render(); return; }
    if (t.hasAttribute('data-mai-usetpl')) {
      const v = (box.querySelector('[data-mai-tpl]') || {}).value || '';
      const tt = tplByVal(v);
      if (tt && tt.T) { S2.phases = structFromTpl(tt.T); if (tt.goal && S2.I) S2.I.goal = tt.goal; S2.tplSel = v; }
      else { const m = S2.models.find(x => 'mod:' + x.id === v); if (m) { S2.phases = JSON.parse(JSON.stringify(m.phases)); S2.tplSel = v; } }
      render(); return;
    }
    if (t.hasAttribute('data-mai-savemod')) {
      S2.phases = readPhases();
      const name = prompt('Nome del modello di struttura:'); if (!name) return;
      const mod = { id: 'loc' + Date.now().toString(36), name, phases: S2.phases, goal: (S2.I || {}).goal || '' };
      S2.models.push(mod);
      if (S2.localOnly) { try { localStorage.setItem('mai:models:' + id, JSON.stringify(S2.models)); } catch (e2) {} }
      else await dc().sb.from('map_phase_templates').insert({ pro_id: dc().me.id, name, phases: S2.phases, goal: mod.goal }).then(() => {}, () => {});
      // anche tra "I tuoi modelli" della libreria (sezione Modelli, Crea con un clic)
      try { const D = dc(); if (D.sb && D.me && D.prof) { const prefs = Object.assign({}, D.prof.prefs || {}); prefs.mapTpls = [{ id: 'my' + Date.now(), name, goal: mod.goal, mine: true, desc: 'Struttura salvata dal pannello AI il ' + new Date().toLocaleDateString('it-IT'), T: S2.phases.map(p => [S(p.name), Math.max(1, Math.round(+p.weeks || 1)), +p.kf || 1, TRS.includes(p.tr) ? p.tr : 'man'].concat(p.ov ? [p.ov] : [])) }].concat(Array.isArray(prefs.mapTpls) ? prefs.mapTpls : []).slice(0, 30);
        const r = await D.sb.from('profiles').update({ prefs }).eq('id', D.me.id); if (!r.error) D.prof.prefs = prefs; } } catch (e3) {}
      toast('Modello salvato: lo trovi nel menu dei modelli.'); render(); return;
    }
    if (t.hasAttribute('data-mai-gen')) { generate('gen'); return; }
    if (t.hasAttribute('data-mai-manual')) {
      S2.phases = readPhases(); const vs = validateStruct(S2.phases); if (!vs.ok) { toast(vs.errs[0]); return; }
      const I = readI(); if (!(I.w > 30 && I.f > 2 && I.h > 100)) { toast('Servono peso, massa grassa e altezza.'); return; }
      S2.cand = { kind: 'gen', map: skeleton(I, S2.phases, api().gen), sources: S2.fields.filter(f => !f.missing).map(f => f.label), provider: '', model: '' };
      render(); return;
    }
    if (t.hasAttribute('data-mai-editgo')) {
      const ins = (box.querySelector('[data-mai-edit]') || {}).value || '';
      if (!S(ins)) { toast('Scrivi cosa vuoi modificare.'); return; }
      if (!api().get()) { toast('Prima genera una mappa.'); return; }
      generate('edit', ins); return;
    }
    if (t.hasAttribute('data-mai-apply')) { applyCandidate(); return; }
    if (t.hasAttribute('data-mai-discard')) { S2.cand = null; render(); return; }
    if (t.hasAttribute('data-mai-restore')) {
      const m = restoreVersion(S2.versions, t.dataset.maiRestore); if (!m) return;
      const cur = api().get(); if (cur) await saveVersion(id, makeVersion(cur, { by: 'coach', reason: 'Prima del ripristino', sources: [] }));
      api().set(m); dispatchEvent(new Event('dc-map'));
      await logAi(id, 'ripristino', 'Versione precedente ripristinata dal coach.', [], '', '');
      toast('Versione ripristinata.'); render(); return;
    }
    if (t.hasAttribute('data-mai-au-pause')) { await saveAuto(id, 'client', { paused: !(S2.auto.resolved && S2.auto.resolved.paused) }); render(); return; }
  });
  box.addEventListener('change', async e => {
    const id = who(); if (!id) return;
    if (e.target.matches('[data-mai-au-pro]')) { await saveAuto(id, 'pro', { enabled: e.target.checked }); render(); }
    if (e.target.matches('[data-mai-au-cli]')) { await saveAuto(id, 'client', { enabled: e.target.checked }); render(); }
    if (e.target.matches('[data-mai-au-cad]')) { await saveAuto(id, 'client', { cadence: e.target.value }); render(); }
  });

  let lastWho = undefined;
  function tick() {
    if (!isPro()) { box.hidden = true; return; }
    const w = who();
    if (w !== lastWho) { lastWho = w; S2.fields = null; S2.cand = null; S2.phases = null; render(); }
    else if (box.hidden) render();
  }
  addEventListener('dc-auth', () => setTimeout(tick, 300));
  addEventListener('dc-mapdraw', () => setTimeout(tick, 120));
  addEventListener('hashchange', () => setTimeout(tick, 200));
  setTimeout(tick, 600);
  window.MAPAI_UI = { render, generate, collect2, useStruct };
  if (window.MAPAI) window.MAPAI.useStruct = useStruct;
})();
