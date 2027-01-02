/* Coach AI generativo, solo per il professionista: piano alimentare, schede, integrazione dai dati del cliente. */
(function () {
  const $ = id => document.getElementById(id);
  const view = $('v-coach'), form = $('cf'), ta = $('ci'), msgs = $('msgs');
  if (!view || !form || !msgs) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const st = document.createElement('style');
  st.textContent = `.cg-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
.cg-bar select{max-width:280px;min-height:44px}
.cg-seg{display:flex;gap:6px;flex-wrap:wrap}.cg-seg button{border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;cursor:pointer;min-height:40px}
.cg-seg button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.cg-card{margin-top:10px;background:var(--ice2);border:1px solid var(--line);border-radius:12px;padding:12px;font-size:14px;color:var(--ink)}
.cg-card table{width:100%;border-collapse:collapse;font-size:13px}.cg-card th,.cg-card td{text-align:left;padding:5px 6px;border-bottom:1px solid var(--line);vertical-align:top}
.cg-card h4{margin:10px 0 6px;font-size:15px}.cg-tot{font-weight:700;margin-bottom:6px}
.cg-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.cg-act .btn{min-height:40px;padding:8px 14px;font-size:14px}
.cg-warn{background:#fff4e5;border:1px solid #f5d29a;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13px}
.cg-new{font-size:11px;background:var(--ice);color:var(--blu);border-radius:6px;padding:1px 6px;margin-left:4px;font-weight:700}
.cg-ok{color:var(--tx-ok,#1b7f3a);font-weight:700;font-size:13px;margin-top:6px}
.cg-dock{padding:10px 14px;border-top:1px solid var(--line);background:var(--bg);display:flex;flex-direction:column;gap:6px}.cg-dock[hidden]{display:none}.cg-acts{display:flex;flex-direction:column;gap:6px}.cg-it{background:var(--ice2);border-radius:14px;padding:9px 12px;margin:6px 0}.cg-ih{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.cg-ih span{font-weight:700;white-space:nowrap;color:var(--blu2)}.cg-it small{display:block;color:var(--mut);font-size:13px;margin-top:2px}
.cg-dock .btn{width:100%;min-height:48px;font-size:15px}.cg-dst{font-size:13px;font-weight:600;color:var(--mut)}.cg-dst:empty{display:none}.cg-dst.ok{color:var(--tx-ok,#1b7f3a)}.cg-dst.err{color:var(--tx-err,#c62828)}`;
  document.head.appendChild(st);

  let on = false, CL = [], EX = [], cur = '', kind = 'auto', busy = false;
  const MEM = {}; // per cliente: { hist: [richieste], prev: {meal|workout|supp: ultima proposta} }
  const orig = { h1: view.querySelector('h1').textContent, sub: view.querySelector('.sub').textContent };
  const dc = () => window.DC || {};
  const KL = { auto: 'Automatico', meal: 'Piano alimentare', workout: 'Allenamento', supp: 'Integrazione' };
  const SUG = { auto: ['Come sta andando questo cliente negli allenamenti?'], meal: ['Piano alimentare per ricomposizione, 4 pasti, allenamento alle 18', 'Abbassa i carboidrati della cena di 30 g e spostali a pranzo'], workout: ['Programma 3 giorni full body in palestra, 60 minuti', 'Scheda 4 giorni upper/lower con focus glutei'], supp: ['Protocollo base per un atleta che si allena 4 volte a settimana'] };

  function bubble(role, html, text, cls) {
    const d = document.createElement('div'); d.className = 'm ' + (role === 'user' ? 'u' : 'a') + (cls ? ' ' + cls : '');
    if (role !== 'user') { const w = document.createElement('span'); w.className = 'who'; w.textContent = 'Genera piani con AI'; d.appendChild(w); }
    const s = document.createElement('span');
    const cleanT = String(text || '').replace(/\\n/g, '\n');
    if (window.LINKIFY) s.innerHTML = window.LINKIFY(cleanT).replace(/\*\*(?=\S)([^*\n<>]+?)\*\*/g, '<b>$1</b>');
    else s.textContent = cleanT;
    d.appendChild(s);
    if (html) { const c = document.createElement('div'); c.innerHTML = html; d.appendChild(c); }
    msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
  }
  // messaggio guida dell'assistente: visibile di default; ogni professionista può spegnerlo da Aspetto (profiles.prefs.cgGuide)
  const guideOn = () => { const p = dc().prof && dc().prof.prefs && dc().prof.prefs.cgGuide; return p === true; }; // default OFF (Davide 2026-12-11): la guida appare solo se il professionista la attiva in Aspetto o la chiede con il pulsante Guida
  const guideText = () => `Scegli il cliente e cosa preparare, poi scrivi o detta le tue indicazioni. Puoi chiedere modifiche alla proposta finché non ti convince.${EX.length ? '' : ' Nota: la tua libreria esercizi è vuota, per le schede creerò esercizi nuovi (puoi importare i 25 base da Allenamento › Esercizi).'}`;
  function showGuide() { // la guida compare solo su richiesta: mai letta ad alta voce da sola (classe cg-guide)
    const old = msgs.querySelector('.cg-guide'); if (old) old.remove();
    const d = bubble('a', '', guideText(), 'cg-guide'); msgs.prepend(d); d.scrollIntoView({ block: 'start' });
  }
  // pulsante Guida sempre visibile nel pannello dell'assistente, indipendente dal caricamento
  // dei clienti: prima viveva solo nella barra creata da enter() e in verifica non si trovava.
  // AT: l'iniezione una-tantum all'avvio si perdeva quando la vista veniva ricostruita
  // (logout/login, reload): il pulsante c'era prima del logout e spariva dopo. Ora
  // ensureGuideBtn() è idempotente e richiamata a ogni render/cambio sessione/navigazione.
  function ensureGuideBtn() {
    const cur = $('cgGuideBtn');
    if (cur && view.contains(cur)) return;
    if (cur) cur.remove();
    const b = document.createElement('button'); b.type = 'button'; b.id = 'cgGuideBtn'; b.textContent = '❓ Guida';
    b.style.cssText = 'border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;min-height:40px;color:var(--blu);margin:0 0 10px';
    b.title = 'Mostra la guida dell\'assistente'; b.setAttribute('aria-label', 'Mostra la guida dell\'assistente');
    b.onclick = showGuide;
    const chat = view.querySelector('.chat'); if (chat) chat.before(b); else view.appendChild(b);
  }
  ensureGuideBtn();
  addEventListener('dc-auth', ensureGuideBtn);
  addEventListener('hashchange', ensureGuideBtn);
  function syncGuide() {
    if (!on) return;
    const old = msgs.querySelector('.cg-guide'); if (old) old.remove();
    if (guideOn() && CL.length) { const d = bubble('a', '', guideText(), 'cg-guide'); msgs.prepend(d); }
  }
  addEventListener('dc-cgguide', syncGuide);
  addEventListener('dc-auth', syncGuide);
  const clName = id => (CL.find(c => c.id === id) || {}).name || 'cliente';
  const exName = id => (EX.find(e => +e.id === +id) || {}).name || '';

  async function enter() {
    const { sb, me } = dc(); on = true;
    ensureGuideBtn(); // AT: presente a ogni ingresso nella vista, anche dopo ricostruzioni del DOM
    view.querySelector('h1').textContent = 'Genera piani con AI';
    view.querySelector('.sub').textContent = 'Chiedi un piano alimentare, un programma di allenamento o un protocollo di integrazione per un cliente: uso i suoi dati nell\'app e le tue indicazioni. È una bozza: la rivedi e la salvi tu.';
    $('chips').hidden = true;
    let bar = $('cgBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'cgBar'; view.querySelector('.chat').before(bar); }
    try {
      const [c, e] = await Promise.all([sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'), sb.from('exercises').select('id,name,muscle,equipment,video_url,video_path,videos,cat_id').eq('pro_id', me.id).order('name')]);
      CL = c.data || []; EX = e.data || [];
    } catch (x) { CL = []; EX = []; }
    if (!CL.find(c => c.id === cur)) cur = CL[0] ? CL[0].id : '';
    drawBar();
    msgs.innerHTML = ''; if ($('cgDock')) $('cgDock').hidden = true;
    if (!CL.length) bubble('a', '', 'Non hai ancora clienti collegati: invia il link invito da Messaggi.');
    else if (guideOn()) bubble('a', '', guideText(), 'cg-guide');
    else if (!EX.length) bubble('a', '', 'Nota: la tua libreria esercizi è vuota, per le schede creerò esercizi nuovi (puoi importare i 25 base da Allenamento › Esercizi).');
    ta.placeholder = 'es. piano per dimagrire, 1.900 kcal, niente lattosio';
    applyPre();
  }
  // richiesta preparata da un'altra sezione (es. Profilo alimentare → "Genera il piano"): cliente, tipo e testo già pronti
  function applyPre() {
    let p = null; try { p = JSON.parse(sessionStorage.getItem('cgPre') || 'null'); sessionStorage.removeItem('cgPre'); } catch (e) {}
    if (!p || Date.now() - (p.at || 0) > 120e3 || !CL.find(c => c.id === p.cid)) return;
    cur = p.cid; if (KL[p.kind]) kind = p.kind; drawBar(); ta.value = p.req || ''; ta.focus();
    bubble('a', '', 'Ho preparato la richiesta dal profilo alimentare di ' + clName(cur) + ': controllala, aggiungi calorie o vincoli se vuoi, poi invia.');
  }
  // esercizi con video prima di tutto (exvid.js, solo per chi ha prefs.exVideoOnly): al generatore vanno solo quelli con video
  const vOn = () => !!(window.EXVID && EXVID.on());
  const libFor = () => (vOn() ? EX.filter(e => EXVID.has(e)) : EX).map(e => ({ id: e.id, name: e.name, muscle: e.muscle, equipment: e.equipment }));
  const extraFor = cid => ({ videoOnly: vOn(), client_name: clName(cid) });
  const mthOn = () => { const p = dc().prof; return !!(p && p.ai && String(p.ai.progr || '').trim()); };
  // chiamata al generatore con un nuovo tentativo automatico se il server è lento o cade (502/503/504, rete)
  async function post(payload, onRetry) {
    const { sb } = dc();
    for (let k = 0; ; k++) {
      const { data } = await sb.auth.getSession();
      let r = null, j = {};
      try { r = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify(payload) }); j = await r.json().catch(() => ({})); } catch (e) { r = null; }
      if (r && r.ok) return j;
      const retry = !r || r.status >= 500;
      if (!retry || k >= 1) throw new Error((j && j.error) || (r ? 'errore ' + r.status : 'connessione interrotta'));
      if (onRetry) onRetry(); await new Promise(res => setTimeout(res, /quota/i.test(String(j && j.error || '')) ? 8000 : 1500));
    }
  }
  // usato dall'assistente Dave: genera con lo stesso motore di questa sezione e salva sul cliente, senza messaggi automatici
  const inflight = new Map(); let queue = Promise.resolve(), inQueue = 0;
  const tagOf = request => { const all = [...String(request || '').matchAll(/\bF\s?(\d{1,2})\b/gi)].map(m => 'F' + m[1]); const uniq = [...new Set(all)]; if (uniq.length > 1) throw new Error('una fase alla volta: richiesta con ' + uniq.join(', ') + '; nessuna bozza creata'); return uniq[0] || ''; };
  const specOf = (k, request, opt) => { const r = String(request || ''); const sessions = +(opt && opt.sessions) || +((r.match(/(\d+)\s+sedut/i) || [])[1] || 0); const breakfast = +(opt && opt.breakfast) || +((r.match(/(\d+)\s+(?:opzioni?\s+(?:di\s+)?)?colazion/i) || r.match(/colazion[^.]{0,30}?(\d+)\s+opzioni?/i) || [])[1] || 0); return { tag: tagOf(r), sessions: k === 'workout' ? sessions : 0, breakfast: k === 'meal' ? breakfast : 0 }; };
  const idemKey = (k, cid, request, opt) => { const sp = specOf(k, request, opt); const t = String(request || '').match(/[«\\"]([^«»\\"]{8,120})[»\\"]/); return k + ':' + cid + ':' + (sp.tag || (t ? t[1].toLowerCase().replace(/\s+/g, ' ') : '')); };
  const breakfastCount = plan => { const days = plan && Array.isArray(plan.days) && plan.days.length ? plan.days : [{ meals: (plan && plan.meals) || [] }]; const counts = days.map(d => { const m = (d.meals || []).find(x => /colazion/i.test(x.n || x.name || '')); return m ? 1 + (Array.isArray(m.opts) ? m.opts.filter(o => (o.foods || []).length).length : 0) : 0; }); return counts.length ? Math.min(...counts) : 0; };
  const planTagOk = (name, plan, tag) => !tag || new RegExp('\\\b' + tag + '\\\b', 'i').test(name || '') || (plan && plan.tag === tag);
  function validatePlan(k, j, sp) { const errs = [];
    if (k === 'workout') { const ws = j.workouts || []; if (!ws.length) errs.push('0 sedute'); if (sp.sessions && ws.length !== sp.sessions) errs.push(ws.length + '/' + sp.sessions + ' sedute'); ws.forEach((w, i) => { if (!(w.items || []).length) errs.push('seduta ' + (i + 1) + ' senza esercizi'); }); const names = ws.map(w => String(w.name || '').trim().toLowerCase()); if (new Set(names).size !== names.length) errs.push('sedute duplicate/miste'); }
    if (k === 'meal') { if (!j.meal) errs.push('piano assente'); else { if (sp.breakfast && breakfastCount(j.meal) < sp.breakfast) errs.push('colazioni ' + breakfastCount(j.meal) + '/' + sp.breakfast); if (!planTagOk(j.meal.name, j.meal, sp.tag)) errs.push('nome senza ' + sp.tag); } }
    if (k === 'supp') { if (!j.supp || !(j.supp.items || []).length) errs.push('integrazione vuota'); else if (!planTagOk(j.supp.name, j.supp, sp.tag)) errs.push('nome senza ' + sp.tag); }
    if (errs.length) throw new Error('bozza incompleta, non dichiarata creata: ' + errs.join(', ') + '; ripresa sulla stessa bozza, nessun clone'); }
  async function existingDraft(k, cid, request, opt) { const sp = specOf(k, request, opt), key = idemKey(k, cid, request, opt), tag = sp.tag; if (!tag) return null; const { sb, me } = dc();
    if (k === 'workout') { const r = await sb.from('workouts').select('id,name,cycle,archived,items').eq('client_id', cid).eq('pro_id', me.id).eq('archived', true).limit(500); if (r.error) throw r.error; const hit = (r.data || []).filter(w => w.cycle && w.cycle.st === 'draft' && (w.cycle.idem === key || w.cycle.tag === tag || new RegExp('\\\b' + tag + '\\\b', 'i').test((w.name || '') + ' ' + (w.cycle.prog || '')))); if (!hit.length) return null;
      const complete = (!sp.sessions || hit.length === sp.sessions) && hit.every(w => (w.items || []).length) && new Set(hit.map(w => String(w.name || '').toLowerCase())).size === hit.length;
      if (hit.length > (sp.sessions || hit.length)) throw new Error('bozza ' + tag + ' mista: ' + hit.length + ' sedute presenti, attese ' + sp.sessions + '; fermo senza clone, serve pulizia guidata');
      return complete ? { done: `bozza ${tag} già presente e completa (${hit.length} sedute verificate): riusata, nessun duplicato creato`, rows: hit } : { rows: hit, incomplete: hit.length + '/' + (sp.sessions || '?') }; }
    if (window.PSTATE) { const ds = await PSTATE.drafts(true).catch(() => []); const hits = ds.filter(d => d.client_id === cid && d.kind === (k === 'meal' ? 'meal' : 'supp') && !d.sent_at && ((d.plan && d.plan.idem === key) || planTagOk(d.name || (d.plan && d.plan.name), d.plan, tag))); if (!hits.length) return null;
      const scored = hits.map(d => { try { validatePlan(k, k === 'meal' ? { meal: d.plan } : { supp: d.plan }, sp); return { d, ok: true }; } catch (e) { return { d, ok: false, err: e.message }; } });
      const good = scored.find(x => x.ok); if (good && hits.length === 1) return { done: `bozza ${tag} già presente e completa (verificata): riusata, nessun duplicato creato`, draft: good.d };
      if (hits.length > 1 && !good) throw new Error('bozze ' + tag + ' multiple/incomplete (' + hits.length + '): fermo senza clone, serve pulizia guidata');
      return { draft: (good || scored[0]).d, incomplete: scored[0].err || 'duplicati da verificare' }; }
    return null; }
  function make(k, cid, request, opt) { const key = idemKey(k, cid, request, opt); if (key.split(':').pop() && inflight.has(key)) return inflight.get(key); const run = inQueue ? makeInner(k, cid, request, opt) : queue.then(async () => { inQueue++; try { return await makeInner(k, cid, request, opt); } finally { inQueue--; } }); if (!inQueue) queue = run.catch(() => {}); if (key.split(':').pop()) { inflight.set(key, run); run.finally(() => inflight.delete(key)); } return run; }
  async function makeInner(k, cid, request, opt) { const sp = specOf(k, request, opt), key = idemKey(k, cid, request, opt); const ex = await existingDraft(k, cid, request, opt); if (ex && ex.done) return ex.done; let send = !!(opt && opt.send);
    if (/\bbozz\w*\b|\bsenza\b[^.]{0,40}\b(invi\w*|assegn\w*|avvis\w*)|\bnon\b[^.]{0,30}\b(invi\w*|assegn\w*|avvis\w*|mand\w*)/i.test(String(request || ''))) send = false;
    if (!send && !window.PSTATE) throw new Error('bozze non disponibili: piano non creato, per non renderlo visibile al cliente');
    const { sb, me } = dc(); if (!sb || !me) throw new Error('non sei collegato');
    if (!EX.length) { const e = await sb.from('exercises').select('id,name,muscle,equipment,video_url,video_path,videos,cat_id').eq('pro_id', me.id).order('name'); EX = e.data || []; }
    if (!CL.find(c => c.id === cid)) { const c = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'); CL = c.data || CL; }
    const M = MEM[cid] || (MEM[cid] = { hist: [], prev: {} });
    const client = await clientData(cid);
    const progressions = (window.PROG ? await PROG.load(true).catch(() => []) : []).map(p => ({ id: p.id, kind: p.kind, name: p.name, desc: PROG.describe(p.kind, p.rule) }));
    // MACROCICLO A BLOCCHI (Davide 20/12: "4 settimane di accumulo, 4 di intensificazione e 4 di realizzazione, in bozza"):
    // un mesociclo per blocco, uno dopo l'altro, con le date in fila e lo stesso macrociclo (come Periodizzazione › Applica)
    const blocks = k === 'workout' && Array.isArray(opt && opt.blocks) ? opt.blocks.map(b => ({ name: String(b.name || b.nome || 'Blocco').slice(0, 80), weeks: Math.max(1, Math.min(16, Math.round(+b.weeks || +b.settimane || 4))), phase: String(b.phase || '').slice(0, 12) })).filter(b => b.name).slice(0, 8) : [];
    if (blocks.length >= 2) return makeMacro(cid, request, blocks, { client, progressions, send, onStep: opt && opt.onStep });
    const j = await post({ kind: k, client_id: cid, request, client, library: libFor(), prev: sp.tag && !/modific|corregg|complet/i.test(request) ? null : M.prev[k] || null, history: sp.tag ? [] : M.hist, progressions, ...extraFor(cid) });
    if (j.type === 'text' || !(j.meal || j.workouts || j.supp)) throw new Error('il generatore non ha prodotto il piano: ' + String(j.text || j.summary || '').slice(0, 160));
    if (j.type !== k) throw new Error('generatore ha prodotto ' + j.type + ' invece di ' + k + ': nessuna bozza dichiarata creata'); if (j.meal) { j.meal.tag = sp.tag; j.meal.idem = key; if (sp.tag && !planTagOk(j.meal.name, {}, sp.tag)) j.meal.name = sp.tag + ' - ' + (j.meal.name || 'Piano alimentare'); } if (j.supp) { j.supp.tag = sp.tag; j.supp.idem = key; if (!j.supp.name || (sp.tag && !planTagOk(j.supp.name, {}, sp.tag))) j.supp.name = (sp.tag ? sp.tag + ' - ' : '') + (j.supp.name || 'Integrazione'); } validatePlan(k, j, sp); M.hist.push(request); M.prev[j.type] = j.meal || j.workouts || j.supp;
    const warn = await save(j.type, j, cid, { quiet: !send, draft: !send && !!window.PSTATE, by: 'ai', idem: key, tag: sp.tag, spec: sp, existing: ex }); // send: il cliente riceve l'avviso dell'app; altrimenti resta in Bozze (pstate.js), invisibile al cliente
    const what = j.type === 'meal' ? `piano alimentare ${j.meal.kcal} kcal (P ${j.meal.p} · C ${j.meal.c} · G ${j.meal.f})${j.meal.nweeks > 1 ? ', ' + j.meal.nweeks + ' settimane' : ''}` : j.type === 'workout' ? `${j.workouts.length} ${j.workouts.length > 1 ? 'schede' : 'scheda'} (${j.workouts.map(w => w.name + (w.weeks > 1 ? ' ' + w.weeks + ' sett.' : '')).join(', ')})` : `integrazione: ${j.supp.items.map(i => i.name).join(', ')}`;
    return what + (send ? ' · inviato al cliente con avviso' : window.PSTATE ? ' · salvato in Bozze: il cliente non lo vede finché non lo approvi e lo invii' : '') + (warn ? ' · ' + warn : '');
  }
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  async function makeMacro(cid, request, blocks, o) {
    const mid = 'mc' + Date.now().toString(36), start = window.PROG ? PROG.nextMonday() : new Date().toISOString().slice(0, 10), tot = blocks.reduce((s, b) => s + b.weeks, 0);
    const macroName = 'Macrociclo a blocchi: ' + blocks.map(b => b.name.replace(/^Blocco di /i, '')).join(', ');
    let off = 0, prevS = '', prog = '', made = [], fail = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]; if (o.onStep) o.onStep(`Creo il blocco ${i + 1} di ${blocks.length}: ${b.name} (${b.weeks} settimane)…`);
      const rq = `${request}\n\nMACROCICLO A BLOCCHI di ${tot} settimane: ${blocks.map((x, k) => `${k + 1}) ${x.name} ${x.weeks} sett.`).join(', ')}.\nORA crea SOLO il blocco ${i + 1} di ${blocks.length}: "${b.name}", ${b.weeks} settimane (weeks = ${b.weeks} in ogni seduta), "phase" = "${b.name}"${prog ? `, "program" = "${prog}"` : ''}. Obiettivo e numeri della fase come nel metodo del coach (accumulo: volume alto e intensità moderata; intensificazione: meno volume, carichi più alti; realizzazione: volume basso, intensità alta e picco; scarico: volume ridotto).${prevS ? `\nBlocco precedente (${blocks[i - 1].name}): ${prevS}. Tieni lo stesso split, lo stesso numero di sedute e gli stessi nomi delle sedute; evolvi esercizi, serie, ripetizioni e intensità secondo la nuova fase.` : ''}`;
      let j = null;
      try { j = await post({ kind: 'workout', client_id: cid, request: rq.slice(0, 4000), client: o.client, library: libFor(), prev: null, history: [], progressions: o.progressions, ...extraFor(cid) }); }
      catch (e) { fail.push(b.name + ': ' + String(e.message || e).slice(0, 80)); off += b.weeks; continue; }
      if (!j || !Array.isArray(j.workouts) || !j.workouts.length) { fail.push(b.name + ': nessuna seduta'); off += b.weeks; continue; }
      if (!prog && j.program) prog = String(j.program).slice(0, 200);
      j.program = prog || j.program; j.phase = b.name; j.workouts.forEach(w => { w.weeks = b.weeks; });
      await save('workout', j, cid, { quiet: !o.send, draft: !o.send && !!window.PSTATE, by: 'ai', start: addDays(start, off * 7), pos0: i * 100, cyc: { macro: { id: mid, name: macroName, n: blocks.length }, meso: { i, name: b.name, phase: b.phase || '', goal: '' } } });
      prevS = j.workouts.map(w => w.name + ' (' + (w.items || []).length + ' esercizi)').join(', ');
      made.push(`${b.name} ${b.weeks} sett. (${j.workouts.length} sedute, dal ${addDays(start, off * 7).split('-').reverse().join('/')})`); off += b.weeks;
    }
    if (!made.length) throw new Error('nessun blocco creato: ' + fail.join('; '));
    return `macrociclo di ${tot} settimane: ${made.join(' → ')}` + (fail.length ? ` · NON creati: ${fail.join('; ')}` : '') + (o.send ? ' · inviato al cliente con avviso' : window.PSTATE ? ' · salvato in Bozze: il cliente non lo vede finché non lo approvi e lo invii' : '');
  }
  window.COACHGEN = { make, _makeMacro: makeMacro, prefill: (cid, k, req) => { try { sessionStorage.setItem('cgPre', JSON.stringify({ cid, kind: k, req, at: Date.now() })); } catch (e) {} if (on) applyPre(); } };
  function drawBar() {
    $('cgBar').className = 'cg-bar';
    $('cgBar').innerHTML = `<select id="cgC" aria-label="Cliente">${CL.map(c => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('') || '<option value="">Nessun cliente</option>'}</select>
      <div class="cg-seg" id="cgK">${Object.keys(KL).map(k => `<button type="button" data-k="${k}" class="${k === kind ? 'on' : ''}">${KL[k]}</button>`).join('')}</div>
      <div class="cg-seg" id="cgS" style="width:100%">${(SUG[kind] || []).map(s => `<button type="button" data-s="1">${esc(s)}</button>`).join('')}</div>`;
    ensureGuideBtn(); // AT: il pulsante Guida è #cgGuideBtn, reinserito a ogni ridisegno se mancante
    $('cgC').onchange = e => { cur = e.target.value; };
    $('cgK').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { kind = b.dataset.k; drawBar(); } };
    $('cgS').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { ta.value = b.textContent; form.requestSubmit(); } };
  }
  function leave() {
    on = false; const bar = $('cgBar'); if (bar) bar.remove(); const dk = $('cgDock'); if (dk) dk.remove();
    view.querySelector('h1').textContent = orig.h1; view.querySelector('.sub').textContent = orig.sub; $('chips').hidden = false;
  }

  async function clientData(id) {
    const { sb, me } = dc();
    const [mp, wk, lg, nt, ms, pf, fa, hd] = await Promise.all([
      sb.from('meal_plans').select('plan,updated_at').eq('client_id', id).maybeSingle(),
      sb.from('workouts').select('name,note,items,archived').eq('client_id', id).eq('pro_id', me.id),
      sb.from('workout_logs').select('name,data,feeling,note,done_at').eq('client_id', id).order('done_at', { ascending: false }).limit(12),
      sb.from('exercise_notes').select('sender,body,exercise_id,created_at').eq('client_id', id).order('created_at', { ascending: false }).limit(15),
      sb.from('messages').select('sender,body,kind,transcript,file_name,created_at').eq('client_id', id).order('created_at', { ascending: false }).limit(40),
      sb.from('profiles').select('info').eq('id', id).maybeSingle(),
      sb.from('form_assign').select('title,questions,answers,done_at').eq('client_id', id).eq('status', 'done').order('done_at', { ascending: false }).limit(5),
      sb.from('health_days').select('day,data').eq('client_id', id).order('day', { ascending: false }).limit(14)
    ]);
    const fp = window.FOODPROF ? await FOODPROF.aiSummary(id).catch(() => null) : null;
    const cs = window.CIRCSCR ? await CIRCSCR.aiSummary(id).catch(() => null) : null;
    return {
      nome: 'il cliente (nome non inviato)',
      dati_personali: (() => { const i = Object.assign({}, (pf && pf.data && pf.data.info) || {}); ['telefono', 'citta', 'email', 'nome', 'cognome', 'indirizzo', 'cp_id', 'codice_fiscale'].forEach(k => delete i[k]); /* GDPR: niente identificativi all'AI */ if (i.nascita) { i.eta = Math.floor((Date.now() - new Date(i.nascita)) / 31557600000); delete i.nascita; } return i; })(),
      anamnesi_e_questionari: ((fa && fa.data) || []).map(f => { const byId = {}; (f.questions || []).forEach(x => byId[x.id] = x);
        const act = (x, seen) => { if (!x.cond) return true; seen = seen || new Set(); if (seen.has(x.id)) return false; seen.add(x.id); const s = byId[x.cond.qid]; if (!s) return true; const v = (f.answers || {})[s.id];
          if (v == null || (Array.isArray(v) ? !v.length : String(v).trim() === '')) return false;
          const ok = s.t === 'multi' ? (x.cond.op === 'hasnt' ? !(Array.isArray(v) ? v : [v]).includes(x.cond.val) : (Array.isArray(v) ? v : [v]).includes(x.cond.val))
            : (s.t === 'number' || s.t === 'scale') ? (() => { const a = parseFloat(String(v).replace(',', '.')), b = parseFloat(String(x.cond.val).replace(',', '.')); return x.cond.op === 'gt' ? a > b : x.cond.op === 'gte' ? a >= b : x.cond.op === 'lt' ? a < b : x.cond.op === 'lte' ? a <= b : a === b; })()
            : x.cond.op === 'txt' ? String(v).toLowerCase().includes(String(x.cond.val).toLowerCase()) : x.cond.op === 'neq' ? String(v) !== String(x.cond.val) : x.cond.op === 'gt' ? String(v) > x.cond.val : x.cond.op === 'lt' ? String(v) < x.cond.val : String(v) === String(x.cond.val);
          return act(s, seen) && ok; };
        const ids = window.QX ? new Set(window.QX.active(f.questions, f.answers).map(x => x.id)) : null; // condizioni multiple e domande ripetute per voce (forms2.js)
        return { titolo: f.title, data: f.done_at, risposte: (f.questions || []).filter(x => x.t !== 'info').map(x => { const v = (f.answers || {})[x.id];
          return { domanda: x.q, risposta: (ids ? ids.has(x.id) : act(x)) ? (x.t === 'sign' ? (v ? 'firmato' : null) : x.t === 'file' ? (v || []).map(y => y.name) : (v ?? null)) : 'non applicabile (domanda condizionale non attivata)' }; }) }; }),
      profilo_alimentare: fp, // screening del profilo alimentare: tipi, consistenze, motivazioni, strategie
      screening_circadiano: cs, // cronotipo, orari di sonno e pasti, luce, caffeina, allenamento (solo risposte del cliente)
      piano_alimentare_attuale: mp.data ? mpSum(mp.data.plan) : null,
      schede_attuali: (wk.data || []).filter(w => !w.archived).map(w => ({ nome: w.name, nota: w.note, esercizi: (w.items || []).map(i => `${exName(i.ex) || 'esercizio ' + i.ex}: ${i.sets}x${i.reps}${i.load !== '' && i.load != null ? ' @' + i.load + 'kg' : ''}${i.rpe ? ' RPE ' + i.rpe : ''}`) })),
      allenamenti_completati: (lg.data || []).map(l => ({ scheda: l.name, data: String(l.done_at || '').slice(0, 10), sensazione_1_5: l.feeling, nota: l.note, esercizi: (l.data || []).map(x => `${x.name}${x.swapped ? ' (alternativa)' : ''}${x.skipped ? ' (saltato dal cliente)' : ''}: ${(x.sets || []).filter(s => s.done).map(s => `${s.load || 0}x${s.reps || 0}`).join(', ')}${x.note ? ' · nota: ' + x.note : ''}`) })),
      note_sugli_esercizi: (nt.data || []).map(n => `${n.sender === me.id ? 'coach' : 'cliente'} su ${exName(n.exercise_id)}: ${n.body || '(allegato)'}`),
      wearable_e_salute: (() => { const ds = ((hd && hd.data) || []).map(x => ({ day: x.day, ...(x.data || {}) })).filter(d => d.readiness != null || d.recovery != null || d.sleepMin != null || d.hrv != null || d.steps != null); if (!ds.length) return null;
        const avg = k => { const v = ds.slice(0, 7).map(d => d[k]).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; };
        const L = ds[0]; return { fonte: L._src || 'dispositivo', aggiornato: L._upd || L.day, ultima_notte: { giorno: L.day, readiness: L.readiness ?? null, recovery: L.recovery ?? null, sonno_min: L.sleepMin ?? null, efficienza_sonno: L.sleepEff ?? null, hrv_ms: L.hrv ?? null, fc_riposo: L.rhr ?? null, spo2: L.spo2 ?? null, passi: L.steps ?? null }, medie_7_giorni: { sonno_min: avg('sleepMin'), hrv_ms: avg('hrv'), fc_riposo: avg('rhr'), passi: avg('steps'), readiness: avg('readiness') } }; })(),
      chat_recente: (ms.data || []).reverse().map(m => `${m.sender === me.id ? 'coach' : 'cliente'}: ${m.kind === 'audio' ? '[vocale] ' + (m.transcript || '(non trascritto)') : m.kind === 'file' ? '[allegato ' + (m.file_name || '') + '] ' + (m.body || '') : m.body}`)
    };
  }

  // riassunto del piano attuale: i piani nuovi (giornate, opzioni, varianti) pesano decine di kB e confondono il modello
  function mpSum(P) {
    if (!P) return null; const ms = (P.days && P.days[0] ? P.days[0].meals : P.meals) || [];
    const fd = m => (m.foods || []).slice(0, 8).map(x => `${x.name || x.n || ''}${x.g ? ' ' + Math.round(x.g) + ' g' : x.q ? ' ' + x.q + ' ' + (x.u || '') : ''}`).join(', ');
    return { nome: P.name || '', kcal: P.kcal, p: P.p, c: P.c, f: P.f, giornate: (P.days || []).map(d => `${d.n || ''} ${d.kcal ? Math.round(d.kcal) + ' kcal' : ''}`.trim()), pasti: ms.slice(0, 8).map(m => ({ n: m.n, t: m.t, kcal: m.kcal, p: m.p, c: m.c, f: m.f, alimenti: fd(m) || m.note || '' })), nota: String(P.note || '').slice(0, 300) };
  }
  async function gen() {
    const req = ta.value.trim(); if (!req || busy || !cur) return;
    busy = true; ta.value = '';
    const M = MEM[cur] || (MEM[cur] = { hist: [], prev: {} });
    bubble('user', '', `${KL[kind] !== 'Automatico' ? KL[kind] + ' · ' : ''}${clName(cur)}: ${req}`);
    const wait = bubble('a', '', 'Leggo i dati del cliente e preparo la proposta…');
    try {
      const { sb } = dc();
      const client = await clientData(cur);
      const prev = kind !== 'auto' ? M.prev[kind] : (M.prev.last || null);
      const j = await post({ kind, client_id: cur, request: req, client, library: libFor(), prev, history: M.hist, progressions: (window.PROG ? await PROG.load(true).catch(() => []) : []).map(p => ({ id: p.id, kind: p.kind, name: p.name, desc: PROG.describe(p.kind, p.rule) })), ...extraFor(cur) }, () => { wait.querySelector('span:not(.who)').textContent = 'Ci sta mettendo più del solito, riprovo da solo…'; });
      M.hist.push(req);
      if (j.type !== 'text') { M.prev[j.type] = j.meal || j.workouts || j.supp; M.prev.last = { type: j.type, data: M.prev[j.type] }; }
      wait.remove(); result(j, cur);
    } catch (e) { wait.querySelector('span:not(.who)').textContent = 'Non sono riuscito a generarlo: ' + (e.message || e); }
    busy = false;
  }

  const pName = id => { const p = id && window.PROG ? PROG.byId(id) : null; return p ? p.name : ''; };
  function result(j, cid) {
    const name = esc(clName(cid));
    let html = '', act = '';
    if (j.type === 'meal' && j.meal) {
      const P = j.meal;
      html = `<div class="cg-card">${P.nweeks > 1 ? `<div>Programma di ${P.nweeks} settimane${P.prog ? ' · progressione: ' + esc(pName(P.prog)) : ''}. Settimana 1:</div>` : ''}<div class="cg-tot">${P.kcal} kcal · ${P.p} g proteine · ${P.c} g carboidrati · ${P.f} g grassi</div>${P.meals.map(m => `<div class="cg-it"><div class="cg-ih"><b>${m.t ? esc(m.t) + ' · ' : ''}${esc(m.n)}</b><span>${m.kcal} kcal</span></div><small>P ${m.p} · C ${m.c} · G ${m.f}${m.note ? ' · ' + esc(m.note) : ''}</small></div>`).join('')}</div>`;
      act = `<button type="button" class="btn" data-save="meal">Manda subito a ${name}</button>`;
    } else if (j.type === 'workout' && j.workouts) {
      html = `<div class="cg-card">${j.workouts.map(w => `<h4>${esc(w.name)}${w.weeks > 1 ? ` · ${w.weeks} settimane` : ''}</h4>${w.note ? `<small>${esc(w.note)}</small>` : ''}${w.items.map(i => `<div class="cg-it"><div class="cg-ih"><b>${esc(i.ex ? exName(i.ex) : i.new.name)}${i.ex ? '' : '<span class="cg-new">nuovo</span>'}</b><span>${i.sets} × ${esc(i.reps)}</span></div><small>${[i.rest ? i.rest + ' s recupero' : '', i.load === '' || i.load == null ? '' : i.load + ' kg', i.rpe === '' || i.rpe == null ? '' : 'RPE ' + i.rpe, i.prog ? '📈 ' + esc(pName(i.prog)) : '', i.note ? esc(i.note) : ''].filter(Boolean).join(' · ')}</small></div>`).join('')}`).join('')}</div>`;
      act = `<button type="button" class="btn" data-save="workout">Assegna ${j.workouts.length > 1 ? 'le ' + j.workouts.length + ' schede' : 'la scheda'} a ${name}</button>`;
    } else if (j.type === 'supp' && j.supp) {
      html = `<div class="cg-card">${j.supp.nweeks > 1 ? `<div>${j.supp.nweeks} settimane</div>` : ''}${j.supp.items.map(s => `<div class="cg-it"><div class="cg-ih"><b>${esc(s.name)}</b><span>${esc(s.dose)}</span></div><small>${[esc(s.timing), s.why ? esc(s.why) : '', s.prog ? '📈 ' + esc(pName(s.prog)) : ''].filter(Boolean).join(' · ')}</small></div>`).join('')}${j.supp.note ? `<p>${esc(j.supp.note)}</p>` : ''}</div>`;
      act = `<button type="button" class="btn" data-save="supp">Manda subito a ${name}</button>`;
    }
    if (j.attenzione) html += `<div class="cg-warn">${esc(j.attenzione)}</div>`;
    bubble('a', html, j.type === 'text' ? j.text : (j.summary || 'Ecco la proposta.') + (j.type !== 'text' ? ' Per cambiare qualcosa scrivimelo qui sotto.' : ''));
    dock(act, j, cid);
  }
  // barra fissa fuori dallo scorrimento della chat: il tasto per salvare/assegnare resta sempre visibile
  function dock(act, j, cid) {
    let k = $('cgDock');
    if (!k) { k = document.createElement('div'); k.id = 'cgDock'; k.className = 'cg-dock'; form.before(k); }
    const ed = act && (j.meal || j.supp || j.workouts) ? `<button type="button" class="btn ghost" data-edit="1">✏️ Apri e modifica prima di mandare</button>` : '';
    const dr = act && window.PSTATE && (j.meal || j.supp || j.workouts) ? `<button type="button" class="btn ghost" data-draft="${j.meal ? 'meal' : j.supp ? 'supp' : 'workout'}" title="Il cliente non lo vede: lo ritrovi in Bozze per rivederlo e inviarlo">📝 Salva in bozza</button>` : '';
    k.hidden = !act; k.innerHTML = act ? `<div class="cg-acts">${ed}${dr}${act}</div><div class="cg-dst" id="cgDst"></div>` : '';
    const d = k.querySelector('[data-draft]'); if (d) d.onclick = async () => { const st = $('cgDst'); d.disabled = true; try { await save(d.dataset.draft, j, cid, { draft: true, by: 'ai' }); d.textContent = 'In bozza ✓'; st.className = 'cg-dst ok'; st.textContent = d.dataset.draft === 'workout' ? 'La trovi in Allenamento › Schede (Mostra: Bozze): il cliente non la vede finché non la invii.' : 'La trovi in Piani (Mostra: Bozze): il cliente non la vede finché non la invii.'; } catch (x) { d.disabled = false; st.className = 'cg-dst err'; st.textContent = 'Non salvato: ' + (x.message || x); } };
    const e = k.querySelector('[data-edit]'); if (e) e.onclick = () => edit(j, cid).catch(x => { const st = $('cgDst'); st.className = 'cg-dst err'; st.textContent = 'Non riesco ad aprirlo: ' + (x.message || x); });
    const b = k.querySelector('[data-save]'); if (!b) return;
    b.onclick = async () => {
      const st = $('cgDst'); b.disabled = true; const t = b.textContent; b.textContent = 'Salvo…'; st.className = 'cg-dst'; st.textContent = '';
      try {
        const warn = await save(b.dataset.save, j, cid);
        b.textContent = 'Salvato ✓';
        st.className = 'cg-dst ok'; st.textContent = (b.dataset.save === 'meal' ? 'Il cliente lo vede in Nutrizione.' : b.dataset.save === 'workout' ? 'Le trovi in Allenamento › Schede, dove puoi ritoccarle.' : 'Il cliente lo vede in Integrazione.') + (warn ? ' ' + warn : '');
      } catch (x) { b.disabled = false; b.textContent = t; st.className = 'cg-dst err'; st.textContent = 'Non salvato: ' + (x.message || x); }
    };
  }

  // la proposta dell'AI si apre negli editor di sempre: la modifichi, poi Salva (questo cliente) o Assegna (uno o più clienti)
  async function edit(j, cid) {
    const name = clName(cid);
    if (j.meal && window.PLANS) { const plan = JSON.parse(JSON.stringify(j.meal)); if (plan.nweeks > 1 && window.PROG) plan.start = PROG.nextMonday(); else { delete plan.nweeks; delete plan.prog; } return PLANS.mealEditor(cid, name, plan); }
    if (j.supp && window.PLANS) { const P = JSON.parse(JSON.stringify(j.supp)); if (P.nweeks > 1 && window.PROG) P.start = PROG.nextMonday(); return PLANS.suppEditor(cid, name, P); }
    if (j.workouts && window.wkEdit) { const { sb, me } = dc();
      for (const w of j.workouts) { const items = [];
        for (const i of w.items) { let ex = i.ex;
          if (vOn()) { const cu = ex && EX.find(e => +e.id === +ex); const a = cu && !EXVID.has(cu) ? EXVID.alt(cu, EX) : !ex && i.new ? EXVID.byName(i.new.name, EX, i.new) : null; if (a) ex = a.id; }
          if (!ex) { const found = EX.find(e => e.name.toLowerCase() === i.new.name.toLowerCase()); if (found) ex = found.id; else { const r = await sb.from('exercises').insert({ pro_id: me.id, name: i.new.name, muscle: i.new.muscle, equipment: i.new.equipment }).select().single(); if (r.error) throw r.error; EX.push(r.data); ex = r.data.id; } }
          items.push({ ex: +ex, sets: i.sets, reps: i.reps, rest: i.rest, load: i.load, rpe: i.rpe, step: i.step, note: i.note, prog: i.prog || '' }); }
        await window.wkEdit(cid, null, { name: w.name, note: w.note || '', items, weeks: w.weeks || 1, start_date: window.PROG ? PROG.nextMonday() : null });
        await new Promise(res => { const ov = [...document.querySelectorAll('.tr-ov')].pop(); if (!ov) return res(); const mo = new MutationObserver(() => { if (!ov.isConnected) { mo.disconnect(); res(); } }); mo.observe(document.body, { childList: true }); });
      } }
  }
  async function save(type, j, cid, opt) {
    const { sb, me } = dc(); if (opt && opt.draft && !window.PSTATE) throw new Error('bozze non disponibili: piano non salvato, per non renderlo visibile al cliente'); const draft = !!(opt && opt.draft && window.PSTATE), by = (opt && opt.by) || 'ai';
    const tell = !(opt && opt.quiet) && !draft; // quiet: nessun messaggio automatico al cliente (assistente Dave); bozza: mai
    const chk = r => { if (r.error) throw r.error; return r.data; };
    let warn = '';
    if (type === 'meal') {
      const plan = { ...j.meal };
      if (plan.nweeks > 1 && window.PROG) { plan.start = PROG.nextMonday(); plan.weeks = PROG.applyMeal(plan, plan.prog ? (PROG.byId(plan.prog) || {}).rule : {}, plan.nweeks); } else { delete plan.nweeks; delete plan.prog; }
      if (draft) { plan.idem = (opt && opt.idem) || plan.idem; plan.tag = (opt && opt.tag) || plan.tag; const saved = await PSTATE.saveDraft('meal', cid, plan, { by, idem: true, idemKey: opt && opt.idem, id: opt && opt.existing && opt.existing.draft && opt.existing.draft.id }); if (saved && saved.id) { const back = (await PSTATE.drafts(true)).find(d => d.id === saved.id); if (!back) throw new Error('piano salvato ma non riletto: non dichiarato completo'); validatePlan('meal', { meal: back.plan }, (opt && opt.spec) || {}); } else validatePlan('meal', { meal: plan }, (opt && opt.spec) || {}); } else // saved senza id: solo mock/finto senza representation (PostgREST vero: oggetto o errore), valida il piano locale
      chk(await sb.from('meal_plans').upsert({ client_id: cid, pro_id: me.id, plan, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }));
      if (tell) chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho aggiornato il piano alimentare: ${j.meal.kcal} kcal, ${j.meal.p} g proteine, ${j.meal.c} g carboidrati, ${j.meal.f} g grassi. Lo trovi in Nutrizione.` }));
    } else if (type === 'workout') {
      const vo = vOn(), mth = mthOn(); let swapped = 0;
      // progressione di ripiego (metodo del coach): la più usata nelle altre voci del programma
      const pc = {}; j.workouts.forEach(w => (w.items || []).forEach(i => { if (i.prog) pc[i.prog] = (pc[i.prog] || 0) + 1; }));
      let topProg = Object.keys(pc).sort((a, b) => pc[b] - pc[a])[0] || null; if (topProg && /^\d+$/.test(topProg)) topProg = +topProg;
      if (window.WARM) await WARM.loadMine().catch(() => []);
      const existingRows = (opt && opt.existing && opt.existing.rows) || []; const savedIds = [];
      for (let wi = 0; wi < j.workouts.length; wi++) { const w = j.workouts[wi];
        const items = [];
        for (const i of w.items) {
          let ex = i.ex;
          if (vo) { // mai esercizi senza video se esiste una variante con video
            const cur = ex && EX.find(e => +e.id === +ex);
            if (cur && !EXVID.has(cur)) { const a = EXVID.alt(cur, EX); if (a) { ex = a.id; swapped++; } }
            if (!ex && i.new) { const a = EXVID.byName(i.new.name, EX, i.new); if (a) { ex = a.id; swapped++; } }
          }
          if (!ex) {
            const found = EX.find(e => e.name.toLowerCase() === i.new.name.toLowerCase());
            if (found) ex = found.id;
            else { const d = chk(await sb.from('exercises').insert({ pro_id: me.id, name: i.new.name, muscle: i.new.muscle, equipment: i.new.equipment }).select().single()); EX.push(d); ex = d.id; }
          }
          const it = { ex: +ex, sets: i.sets, reps: i.reps, rest: i.rest, load: i.load, rpe: i.rpe, step: i.step, note: i.note, prog: i.prog || (mth && w.weeks > 1 ? topProg : null) };
          if (i.rir) { it.rir = String(i.rir).slice(0, 40); if (mth) it.pm = ['load', 'rir']; }
          if (w.weeks > 1 && window.PROG) it.weeks = PROG.applyEx(it, it.prog ? (PROG.byId(it.prog) || {}).rule : {}, w.weeks);
          items.push(it);
        }
        const row = { pro_id: me.id, client_id: cid, name: w.name, note: w.note, items, weeks: w.weeks || 1, start_date: opt && opt.start ? opt.start : w.weeks > 1 && window.PROG ? PROG.nextMonday() : null };
        if (opt && opt.pos0 != null) row.pos = opt.pos0 + wi;
        const cyc = opt && opt.cyc ? JSON.parse(JSON.stringify(opt.cyc)) : {};
        if (j.program) cyc.prog = String(j.program).slice(0, 200); // nome generale del programma (pname.js)
        if (j.phase) cyc.meso = { ...(cyc.meso || {}), name: String(j.phase).slice(0, 80) };
        if (window.WARM) { const sg = WARM.suggest(row, { ex: id => EX.find(e => +e.id === +id) }); // riscaldamento del coach adatto (upper/lower/total, casa/palestra)
          if (sg) cyc.warm = { items: JSON.parse(JSON.stringify(sg.t.items)), note: sg.t.note || '', scope: 'day', micro: {}, src: sg.t.id, auto: { id: sg.t.id, area: sg.c.area, place: sg.c.place } }; }
        if (Object.keys(cyc).length) row.cycle = cyc;
        if (draft) { row.archived = true; row.cycle = { ...(row.cycle || {}), st: 'draft', by, stAt: new Date().toISOString(), idem: (opt && opt.idem) || undefined, tag: (opt && opt.tag) || undefined }; } // bozza: il cliente non la vede
        const exRow = existingRows[wi]; let r = exRow ? await sb.from('workouts').update(row).eq('id', exRow.id).select('id,name,cycle,archived,items').single() : await sb.from('workouts').insert(row).select('id,name,cycle,archived,items').single();
        if (r.error && /start_date|weeks/.test(r.error.message || '')) { delete row.weeks; delete row.start_date; r = exRow ? await sb.from('workouts').update(row).eq('id', exRow.id).select('id,name,cycle,archived,items').single() : await sb.from('workouts').insert(row).select('id,name,cycle,archived,items').single(); if (!r.error) warn = 'Le settimane del programma non sono state salvate: manca l\'aggiornamento del database (file supabase-step5.sql).'; }
        const sr = chk(r), savedRow = Array.isArray(sr) ? sr[0] : sr; // PostgREST vero con .single(): oggetto o errore, mai array vuoto; array vuoto = mock/finto senza representation (guard exvid), insert riuscito: verifica sugli items locali
        if (savedRow && savedRow.id) { if (!(savedRow.items || []).length) throw new Error('seduta ' + (wi + 1) + ' salvata ma non verificata: bozza incompleta, ripresa senza clone'); savedIds.push(savedRow.id); }
        else if (!items.length) throw new Error('seduta ' + (wi + 1) + ' salvata ma non verificata: bozza incompleta, ripresa senza clone');
      }
      if (draft && opt && opt.spec && savedIds.length === j.workouts.length) { const rb = await sb.from('workouts').select('id,name,cycle,archived,items').in('id', savedIds); if (rb.error) throw rb.error; const rows = rb.data || []; if (rows.length !== j.workouts.length || rows.some(x => !x.archived || !x.cycle || x.cycle.st !== 'draft' || !(x.items || []).length)) throw new Error('programma riletto incompleto (' + rows.length + '/' + j.workouts.length + '): non dichiarato creato'); validatePlan('workout', { workouts: rows }, opt.spec); }
      else if (draft && opt && opt.spec) validatePlan('workout', j, opt.spec); // nessun id restituito (mock): validazione locale, in produzione la rilettura sopra resta obbligatoria
      if (swapped) warn = (warn ? warn + ' ' : '') + swapped + (swapped > 1 ? ' esercizi senza video sostituiti' : ' esercizio senza video sostituito') + ' con la variante con video.';
      if (tell) chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho preparato ${j.workouts.length > 1 ? j.workouts.length + ' nuove schede' : 'una nuova scheda'}: ${j.workouts.map(w => w.name).join(', ')}. Le trovi in Allenamento.` }));
    } else if (type === 'supp') {
      const P = JSON.parse(JSON.stringify(j.supp)); P.start = window.PROG ? PROG.nextMonday() : null;
      if (window.PROG) P.items.forEach(i => { i.weeks = PROG.applySupp(i, i.prog ? (PROG.byId(i.prog) || {}).rule : {}, P.nweeks || 1); });
      if (draft) { P.idem = (opt && opt.idem) || P.idem; P.tag = (opt && opt.tag) || P.tag; const saved = await PSTATE.saveDraft('supp', cid, P, { by, idem: true, idemKey: opt && opt.idem, name: P.name, id: opt && opt.existing && opt.existing.draft && opt.existing.draft.id }); if (saved && saved.id) { const back = (await PSTATE.drafts(true)).find(d => d.id === saved.id); if (!back) throw new Error('integrazione salvata ma non riletta: non dichiarata completa'); validatePlan('supp', { supp: back.plan }, (opt && opt.spec) || {}); } else validatePlan('supp', { supp: P }, (opt && opt.spec) || {}); return warn; } // saved senza id: solo mock/finto, come meal sopra
      const r = await sb.from('supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
      if (r.error) { // tabella non ancora creata: il protocollo arriva comunque in chat
        const txt = 'Protocollo di integrazione:\n' + P.items.map(s => `• ${s.name}: ${s.dose}, ${s.timing}`).join('\n') + (P.note ? '\n' + P.note : '');
        chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: txt.slice(0, 3900) }));
        warn = 'Inviato in chat: la sezione Integrazione del cliente si attiva con l\'aggiornamento del database (file supabase-step5.sql).';
      } else if (tell) chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho preparato il protocollo di integrazione${P.nweeks > 1 ? ' (' + P.nweeks + ' settimane)' : ''}: ${P.items.map(i => i.name).join(', ')}. Lo trovi nella sezione Integrazione.` }));
    }
    return warn;
  }

  // la domanda (scritta o dettata) va al generatore quando è collegato un professionista
  document.addEventListener('submit', e => { if (!on || e.target !== form) return; e.preventDefault(); e.stopImmediatePropagation(); gen(); }, true);
  const check = () => { const { prof } = dc(); if (prof && prof.role === 'pro') enter(); else if (on) leave(); };
  addEventListener('dc-auth', check);
  if (window.DC) check();
})();
