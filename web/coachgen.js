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
.cg-seg button.on{background:var(--blu);border-color:var(--blu);color:#fff}
.cg-card{margin-top:10px;background:var(--ice2);border:1px solid var(--line);border-radius:12px;padding:12px;font-size:14px;color:var(--ink)}
.cg-card table{width:100%;border-collapse:collapse;font-size:13px}.cg-card th,.cg-card td{text-align:left;padding:5px 6px;border-bottom:1px solid var(--line);vertical-align:top}
.cg-card h4{margin:10px 0 6px;font-size:15px}.cg-tot{font-weight:700;margin-bottom:6px}
.cg-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.cg-act .btn{min-height:40px;padding:8px 14px;font-size:14px}
.cg-warn{background:#fff4e5;border:1px solid #f5d29a;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13px}
.cg-new{font-size:11px;background:var(--ice);color:var(--blu);border-radius:6px;padding:1px 6px;margin-left:4px;font-weight:700}
.cg-ok{color:#1b7f3a;font-weight:700;font-size:13px;margin-top:6px}
.cg-dock{padding:10px 14px;border-top:1px solid var(--line);background:var(--bg);display:flex;flex-direction:column;gap:6px}.cg-dock[hidden]{display:none}
.cg-dock .btn{width:100%;min-height:48px;font-size:15px}.cg-dst{font-size:13px;font-weight:600;color:var(--mut)}.cg-dst:empty{display:none}.cg-dst.ok{color:#1b7f3a}.cg-dst.err{color:#c62828}`;
  document.head.appendChild(st);

  let on = false, CL = [], EX = [], cur = '', kind = 'auto', busy = false;
  const MEM = {}; // per cliente: { hist: [richieste], prev: {meal|workout|supp: ultima proposta} }
  const orig = { h1: view.querySelector('h1').textContent, sub: view.querySelector('.sub').textContent };
  const dc = () => window.DC || {};
  const KL = { auto: 'Automatico', meal: 'Piano alimentare', workout: 'Allenamento', supp: 'Integrazione' };
  const SUG = { auto: ['Come sta andando questo cliente negli allenamenti?'], meal: ['Piano alimentare per ricomposizione, 4 pasti, allenamento alle 18', 'Abbassa i carboidrati della cena di 30 g e spostali a pranzo'], workout: ['Programma 3 giorni full body in palestra, 60 minuti', 'Scheda 4 giorni upper/lower con focus glutei'], supp: ['Protocollo base per un atleta che si allena 4 volte a settimana'] };

  function bubble(role, html, text) {
    const d = document.createElement('div'); d.className = 'm ' + (role === 'user' ? 'u' : 'a');
    if (role !== 'user') { const w = document.createElement('span'); w.className = 'who'; w.textContent = 'Assistente del coach'; d.appendChild(w); }
    const s = document.createElement('span'); s.textContent = text || ''; d.appendChild(s);
    if (html) { const c = document.createElement('div'); c.innerHTML = html; d.appendChild(c); }
    msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
  }
  const clName = id => (CL.find(c => c.id === id) || {}).name || 'cliente';
  const exName = id => (EX.find(e => +e.id === +id) || {}).name || '';

  async function enter() {
    const { sb, me } = dc(); on = true;
    view.querySelector('h1').textContent = 'Assistente del coach';
    view.querySelector('.sub').textContent = 'Chiedi un piano alimentare, un programma di allenamento o un protocollo di integrazione per un cliente: uso i suoi dati nell\'app e le tue indicazioni. È una bozza: la rivedi e la salvi tu.';
    $('chips').hidden = true;
    let bar = $('cgBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'cgBar'; view.querySelector('.chat').before(bar); }
    try {
      const [c, e] = await Promise.all([sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'), sb.from('exercises').select('id,name,muscle,equipment').eq('pro_id', me.id).order('name')]);
      CL = c.data || []; EX = e.data || [];
    } catch (x) { CL = []; EX = []; }
    if (!CL.find(c => c.id === cur)) cur = CL[0] ? CL[0].id : '';
    drawBar();
    msgs.innerHTML = ''; if ($('cgDock')) $('cgDock').hidden = true;
    bubble('a', '', CL.length ? `Scegli il cliente e cosa preparare, poi scrivi o detta le tue indicazioni. Puoi chiedere modifiche alla proposta finché non ti convince.${EX.length ? '' : ' Nota: la tua libreria esercizi è vuota, per le schede creerò esercizi nuovi (puoi importare i 25 base da Allenamento › Esercizi).'}` : 'Non hai ancora clienti collegati: invia il link invito da Messaggi.');
    ta.placeholder = 'es. piano per dimagrire, 1.900 kcal, niente lattosio';
  }
  function drawBar() {
    $('cgBar').className = 'cg-bar';
    $('cgBar').innerHTML = `<select id="cgC" aria-label="Cliente">${CL.map(c => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('') || '<option value="">Nessun cliente</option>'}</select>
      <div class="cg-seg" id="cgK">${Object.keys(KL).map(k => `<button type="button" data-k="${k}" class="${k === kind ? 'on' : ''}">${KL[k]}</button>`).join('')}</div>
      <div class="cg-seg" id="cgS" style="width:100%">${(SUG[kind] || []).map(s => `<button type="button" data-s="1">${esc(s)}</button>`).join('')}</div>`;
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
    const [mp, wk, lg, nt, ms, pf, fa] = await Promise.all([
      sb.from('meal_plans').select('plan,updated_at').eq('client_id', id).maybeSingle(),
      sb.from('workouts').select('name,note,items,archived').eq('client_id', id).eq('pro_id', me.id),
      sb.from('workout_logs').select('name,data,feeling,note,done_at').eq('client_id', id).order('done_at', { ascending: false }).limit(12),
      sb.from('exercise_notes').select('sender,body,exercise_id,created_at').eq('client_id', id).order('created_at', { ascending: false }).limit(15),
      sb.from('messages').select('sender,body,kind,transcript,file_name,created_at').eq('client_id', id).order('created_at', { ascending: false }).limit(40),
      sb.from('profiles').select('info').eq('id', id).maybeSingle(),
      sb.from('form_assign').select('title,questions,answers,done_at').eq('client_id', id).eq('status', 'done').order('done_at', { ascending: false }).limit(5)
    ]);
    return {
      nome: 'il cliente (nome non inviato)',
      dati_personali: (() => { const i = Object.assign({}, (pf && pf.data && pf.data.info) || {}); ['telefono', 'citta', 'email', 'nome', 'cognome', 'indirizzo', 'cp_id', 'codice_fiscale'].forEach(k => delete i[k]); /* GDPR: niente identificativi all'AI */ if (i.nascita) { i.eta = Math.floor((Date.now() - new Date(i.nascita)) / 31557600000); delete i.nascita; } return i; })(),
      anamnesi_e_questionari: ((fa && fa.data) || []).map(f => ({ titolo: f.title, data: f.done_at, risposte: (f.questions || []).map(x => ({ domanda: x.q, risposta: (f.answers || {})[x.id] ?? null })) })),
      piano_alimentare_attuale: mp.data ? mp.data.plan : null,
      schede_attuali: (wk.data || []).filter(w => !w.archived).map(w => ({ nome: w.name, nota: w.note, esercizi: (w.items || []).map(i => `${exName(i.ex) || 'esercizio ' + i.ex}: ${i.sets}x${i.reps}${i.load !== '' && i.load != null ? ' @' + i.load + 'kg' : ''}${i.rpe ? ' RPE ' + i.rpe : ''}`) })),
      allenamenti_completati: (lg.data || []).map(l => ({ scheda: l.name, data: String(l.done_at || '').slice(0, 10), sensazione_1_5: l.feeling, nota: l.note, esercizi: (l.data || []).map(x => `${x.name}${x.swapped ? ' (alternativa)' : ''}: ${(x.sets || []).filter(s => s.done).map(s => `${s.load || 0}x${s.reps || 0}`).join(', ')}${x.note ? ' · nota: ' + x.note : ''}`) })),
      note_sugli_esercizi: (nt.data || []).map(n => `${n.sender === me.id ? 'coach' : 'cliente'} su ${exName(n.exercise_id)}: ${n.body || '(allegato)'}`),
      chat_recente: (ms.data || []).reverse().map(m => `${m.sender === me.id ? 'coach' : 'cliente'}: ${m.kind === 'audio' ? '[vocale] ' + (m.transcript || '(non trascritto)') : m.kind === 'file' ? '[allegato ' + (m.file_name || '') + '] ' + (m.body || '') : m.body}`)
    };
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
      const { data } = await sb.auth.getSession();
      const r = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ kind, client_id: cur, request: req, client, library: EX, prev, history: M.hist, progressions: (window.PROG ? await PROG.load(true).catch(() => []) : []).map(p => ({ id: p.id, kind: p.kind, name: p.name, desc: PROG.describe(p.kind, p.rule) })) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'errore ' + r.status);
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
      html = `<div class="cg-card">${P.nweeks > 1 ? `<div>Programma di ${P.nweeks} settimane${P.prog ? ' · progressione: ' + esc(pName(P.prog)) : ''}. Settimana 1:</div>` : ''}<div class="cg-tot">${P.kcal} kcal · ${P.p} g proteine · ${P.c} g carboidrati · ${P.f} g grassi</div><table><tr><th>Pasto</th><th>Ora</th><th>Kcal</th><th>P</th><th>C</th><th>F</th></tr>${P.meals.map(m => `<tr><td><b>${esc(m.n)}</b>${m.note ? `<br><small>${esc(m.note)}</small>` : ''}</td><td>${esc(m.t)}</td><td>${m.kcal}</td><td>${m.p}</td><td>${m.c}</td><td>${m.f}</td></tr>`).join('')}</table></div>`;
      act = `<button type="button" class="btn" data-save="meal">Salva come piano alimentare di ${name}</button>`;
    } else if (j.type === 'workout' && j.workouts) {
      html = `<div class="cg-card">${j.workouts.map(w => `<h4>${esc(w.name)}${w.weeks > 1 ? ` · ${w.weeks} settimane` : ''}</h4>${w.note ? `<small>${esc(w.note)}</small>` : ''}<table><tr><th>Esercizio</th><th>Serie × rip.</th><th>Rec.</th><th>Kg</th><th>RPE</th></tr>${w.items.map(i => `<tr><td>${esc(i.ex ? exName(i.ex) : i.new.name)}${i.ex ? '' : '<span class="cg-new">nuovo</span>'}${i.prog ? `<br><small>📈 ${esc(pName(i.prog))}</small>` : ''}${i.note ? `<br><small>${esc(i.note)}</small>` : ''}</td><td>${i.sets} × ${esc(i.reps)}</td><td>${i.rest ? i.rest + ' s' : ''}</td><td>${i.load === '' ? '' : i.load}</td><td>${i.rpe === '' ? '' : i.rpe}</td></tr>`).join('')}</table>`).join('')}</div>`;
      act = `<button type="button" class="btn" data-save="workout">Assegna ${j.workouts.length > 1 ? 'le ' + j.workouts.length + ' schede' : 'la scheda'} a ${name}</button>`;
    } else if (j.type === 'supp' && j.supp) {
      html = `<div class="cg-card">${j.supp.nweeks > 1 ? `<div>${j.supp.nweeks} settimane</div>` : ''}<table><tr><th>Integratore</th><th>Dose</th><th>Quando</th></tr>${j.supp.items.map(s => `<tr><td><b>${esc(s.name)}</b>${s.why ? `<br><small>${esc(s.why)}</small>` : ''}${s.prog ? `<br><small>📈 ${esc(pName(s.prog))}</small>` : ''}</td><td>${esc(s.dose)}</td><td>${esc(s.timing)}</td></tr>`).join('')}</table>${j.supp.note ? `<p>${esc(j.supp.note)}</p>` : ''}</div>`;
      act = `<button type="button" class="btn" data-save="supp">Salva come protocollo di ${name}</button>`;
    }
    if (j.attenzione) html += `<div class="cg-warn">${esc(j.attenzione)}</div>`;
    bubble('a', html, j.type === 'text' ? j.text : (j.summary || 'Ecco la proposta.') + (j.type !== 'text' ? ' Per cambiare qualcosa scrivimelo qui sotto.' : ''));
    dock(act, j, cid);
  }
  // barra fissa fuori dallo scorrimento della chat: il tasto per salvare/assegnare resta sempre visibile
  function dock(act, j, cid) {
    let k = $('cgDock');
    if (!k) { k = document.createElement('div'); k.id = 'cgDock'; k.className = 'cg-dock'; form.before(k); }
    k.hidden = !act; k.innerHTML = act ? act + '<div class="cg-dst" id="cgDst"></div>' : '';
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

  async function save(type, j, cid) {
    const { sb, me } = dc();
    const chk = r => { if (r.error) throw r.error; return r.data; };
    let warn = '';
    if (type === 'meal') {
      const plan = { ...j.meal };
      if (plan.nweeks > 1 && window.PROG) { plan.start = PROG.nextMonday(); plan.weeks = PROG.applyMeal(plan, plan.prog ? (PROG.byId(plan.prog) || {}).rule : {}, plan.nweeks); } else { delete plan.nweeks; delete plan.prog; }
      chk(await sb.from('meal_plans').upsert({ client_id: cid, pro_id: me.id, plan, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }));
      chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho aggiornato il piano alimentare: ${j.meal.kcal} kcal, ${j.meal.p} g proteine, ${j.meal.c} g carboidrati, ${j.meal.f} g grassi. Lo trovi in Nutrizione.` }));
    } else if (type === 'workout') {
      for (const w of j.workouts) {
        const items = [];
        for (const i of w.items) {
          let ex = i.ex;
          if (!ex) {
            const found = EX.find(e => e.name.toLowerCase() === i.new.name.toLowerCase());
            if (found) ex = found.id;
            else { const d = chk(await sb.from('exercises').insert({ pro_id: me.id, name: i.new.name, muscle: i.new.muscle, equipment: i.new.equipment }).select().single()); EX.push(d); ex = d.id; }
          }
          const it = { ex: +ex, sets: i.sets, reps: i.reps, rest: i.rest, load: i.load, rpe: i.rpe, step: i.step, note: i.note, prog: i.prog || null };
          if (w.weeks > 1 && window.PROG) it.weeks = PROG.applyEx(it, i.prog ? (PROG.byId(i.prog) || {}).rule : {}, w.weeks);
          items.push(it);
        }
        const row = { pro_id: me.id, client_id: cid, name: w.name, note: w.note, items, weeks: w.weeks || 1, start_date: w.weeks > 1 && window.PROG ? PROG.nextMonday() : null };
        let r = await sb.from('workouts').insert(row);
        if (r.error && /start_date|weeks/.test(r.error.message || '')) { // database senza l'aggiornamento step5: salvo la scheda senza le settimane
          delete row.weeks; delete row.start_date; r = await sb.from('workouts').insert(row);
          if (!r.error) warn = 'Le settimane del programma non sono state salvate: manca l\'aggiornamento del database (file supabase-step5.sql).';
        }
        chk(r);
      }
      chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho preparato ${j.workouts.length > 1 ? j.workouts.length + ' nuove schede' : 'una nuova scheda'}: ${j.workouts.map(w => w.name).join(', ')}. Le trovi in Allenamento.` }));
    } else if (type === 'supp') {
      const P = JSON.parse(JSON.stringify(j.supp)); P.start = window.PROG ? PROG.nextMonday() : null;
      if (window.PROG) P.items.forEach(i => { i.weeks = PROG.applySupp(i, i.prog ? (PROG.byId(i.prog) || {}).rule : {}, P.nweeks || 1); });
      const r = await sb.from('supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
      if (r.error) { // tabella non ancora creata: il protocollo arriva comunque in chat
        const txt = 'Protocollo di integrazione:\n' + P.items.map(s => `• ${s.name}: ${s.dose}, ${s.timing}`).join('\n') + (P.note ? '\n' + P.note : '');
        chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: txt.slice(0, 3900) }));
        warn = 'Inviato in chat: la sezione Integrazione del cliente si attiva con l\'aggiornamento del database (file supabase-step5.sql).';
      } else chk(await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho preparato il protocollo di integrazione${P.nweeks > 1 ? ' (' + P.nweeks + ' settimane)' : ''}: ${P.items.map(i => i.name).join(', ')}. Lo trovi nella sezione Integrazione.` }));
    }
    return warn;
  }

  // la domanda (scritta o dettata) va al generatore quando è collegato un professionista
  document.addEventListener('submit', e => { if (!on || e.target !== form) return; e.preventDefault(); e.stopImmediatePropagation(); gen(); }, true);
  const check = () => { const { prof } = dc(); if (prof && prof.role === 'pro') enter(); else if (on) leave(); };
  addEventListener('dc-auth', check);
  if (window.DC) check();
})();
