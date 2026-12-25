/* Nome generale di programmi e piani: il titolo che il coach sceglie e che il cliente vede.
   - Allenamento: il nome vale per tutto il programma (le schede dello stesso cliente con stessa data di inizio e stessi
     microcicli). Salvato in workouts.cycle.prog su ogni scheda del programma (nessuna colonna nuova). Senza nome scritto:
     la parte prima di « · » nei nomi delle schede (formato Coach Plus «Programma · Giorno A»), poi la fase del mesociclo,
     poi «Programma di allenamento».
   - Alimentazione / integrazione: plan.name (c'era già). Senza nome: «Piano alimentare» / «Piano di integrazione».
   - clash(): avvisa il coach se il nome contiene il nome di un altro suo cliente (piani copiati).
   window.PNAME: wk, pre, sess, meal, supp, group, setWk, clash, DEF */
(function () {
  if (typeof window === 'undefined' || window.PNAME) return;
  const DEF = { wk: 'Programma di allenamento', meal: 'Piano alimentare', supp: 'Piano di integrazione' };
  const s = v => String(v == null ? '' : v).trim();
  const cyc = w => (w && w.cycle && typeof w.cycle === 'object' ? w.cycle : null);
  // prefisso comune dei nomi delle schede: «Programma · Giorno A» → «Programma» (il più frequente)
  function pre(ws) {
    const c = {}; (ws || []).forEach(w => { const n = s(w && w.name), i = n.indexOf(' · '); if (i > 0) { const p = n.slice(0, i).trim(); if (p) c[p] = (c[p] || 0) + 1; } });
    return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || '';
  }
  // nome del programma da un gruppo di schede; opts.def = false → '' se non c'è niente
  function wk(ws, opts) {
    ws = (ws || []).filter(Boolean);
    const set = ws.map(w => s((cyc(w) || {}).prog)).find(Boolean); if (set) return set;
    const p = pre(ws); if (p) return p;
    const m = ws.map(w => (cyc(w) || {}).meso).find(x => x && s(x.name)); if (m) return s(m.name);
    return opts && opts.def === false ? '' : DEF.wk;
  }
  const explicit = ws => (ws || []).some(w => s((cyc(w) || {}).prog));
  // nome della singola seduta senza il nome del programma davanti
  function sess(w, ws) {
    const n = s(w && w.name); const i = n.indexOf(' · '); if (i <= 0) return n || 'Allenamento';
    const p = n.slice(0, i).trim(), list = ws && ws.length ? ws : [w];
    const names = [pre(list), wk(list, { def: false })];
    return names.includes(p) ? (n.slice(i + 3).trim() || n) : n;
  }
  const meal = P => s(P && P.name) || DEF.meal;
  const supp = P => s(P && P.name) || DEF.supp;
  // schede dello stesso programma di w (stesso cliente, stessa data di inizio, stessi microcicli, non archiviate)
  const key = w => (w.client_id || '') + '|' + (w.start_date || '') + '|' + (w.weeks == null ? 1 : +w.weeks || 1);
  const group = (W, w) => (W || []).filter(x => x && !x.archived && key(x) === key(w));
  // scrive il nome su tutte le schede del programma (solo dove è diverso); restituisce quante ne ha cambiate
  async function setWk(sb, rows, name) {
    name = s(name).slice(0, 200); let n = 0;
    for (const x of rows || []) {
      const c = cyc(x) || {}; if (s(c.prog) === name) continue;
      const nc = { ...c }; if (name) nc.prog = name; else delete nc.prog;
      const r = await sb.from('workouts').update({ cycle: Object.keys(nc).length ? nc : null }).eq('id', x.id).select('id,cycle').single();
      if (r.error) throw r.error; x.cycle = r.data ? r.data.cycle : nc; n++;
    }
    return n;
  }
  // altri clienti del coach il cui nome compare nel titolo
  let CLc = null, CLat = 0;
  async function clients() {
    const D = window.DC || {}; if (!D.sb || !D.me) return [];
    if (CLc && Date.now() - CLat < 300000) return CLc;
    try { const r = await D.sb.from('profiles').select('id,name').eq('pro_id', D.me.id); CLc = r.data || []; CLat = Date.now(); } catch (e) { CLc = CLc || []; }
    return CLc;
  }
  const norm = v => s(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').replace(/\s+/g, ' ');
  async function clash(name, cid, list) {
    const n = norm(name); if (!n) return '';
    const L = list || await clients();
    const hit = L.find(c => c && c.id !== cid && norm(c.name).includes(' ') && n.includes(norm(c.name)));
    return hit ? hit.name : '';
  }
  // collega l'avviso a un campo: el = input, box = elemento dove scrivere, cid = cliente del piano
  function watch(el, box, cid, list) {
    if (!el || !box) return; let t = 0;
    const run = async () => { const o = await clash(el.value, cid, list); if (!box.isConnected) return; box.hidden = !o; box.textContent = o ? `Attenzione: il nome contiene «${o}», un altro tuo cliente. Il cliente lo vede come titolo: cambialo se è una copia.` : ''; };
    el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 250); }); run();
  }
  /* Lista compatta (Davide 24/12): dal nome lungo restano il tipo di programmazione e il numero.
     «F9 · Ondulata Giornaliera V-Shape (Focus Spalle) - 5xweek + Corsa | Nome - Febbraio 2027» → numero 9, «Ondulata Giornaliera V-Shape».
     Solo visualizzazione: il nome salvato non cambia e si legge intero aprendo il programma. */
  const FN = /(?:^|[^a-z0-9])(?:f|fase)\s*(\d{1,2})(?=[^a-z0-9]|$)/i;
  // «9 · Estate a Corpo Libero… | Nome - Luglio 2027» (Davide 24/12, programmi numerati dal primo): il numero davanti al punto è il numero del programma, non il nome
  const DOT = /^\s*(\d{1,2})\s*·\s+(?=\S)/;
  const num = n => { const d = DOT.exec(s(n)); if (d) return +d[1]; const m = FN.exec(s(n)); return m ? +m[1] : 0; };
  const KIND = /ondulat|accumulo|intensificazione|realizzazione|ipertrofia|forza|potenza|resistenza|tapering|taper|scarico|deload|coniugat|lineare|periodizz|ricondizion|propedeutic|mini ?cut|ibrido|conoscitiv|verifica|test\b|transizione|calisthenics|\bdup\b|\bphat\b/i;
  const JUNK = /^(uomo|donna|principiante|intermedi[oa]|avanzat[oa]|palestra|casa|(uomo|donna)\s*\(.*\))(\s*\d)?$|^\d\s*(-\s*\d\s*)?[x×]\s*(a\s*)?(week|settimana)\b[^a-z]*(\+?\s*(\d\s*)?(corsa|corse|cardio|camminata))?$|^((gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s*)?(20\d\d)?$/i;
  function short(name, who) {
    const full = s(name); if (!full) return DEF.wk; const w = norm(who);
    const P = full.replace(DOT, '').split(/\s+[-–—|]\s+|\s*\|\s*|\s+·\s+/).map(p => { let x = s(p.replace(/(?:^|\s)(?:f|fase)\s*\d{1,2}(?=[^a-z0-9]|$)/i, ' ')).replace(/\s+/g, ' ');
      const in1 = /^\((.*)\)$/.exec(x); if (in1) x = s(in1[1]); const y = s(x.replace(/\s*\([^)]*\)/g, '')); return y || x; })
      .filter(p => p && !JUNK.test(p) && !(w && (norm(p).startsWith(w) || w === norm(p))));
    let i = P.findIndex(p => KIND.test(p)); if (i < 0) i = 0; if (!P.length) return full;
    return /^(blocco|parte|mesociclo|ciclo)\s*\d+$/i.test(P[i + 1] || '') ? P[i] + ' · ' + P[i + 1] : P[i];
  }
  window.PNAME = { short, num, DEF, wk, pre, sess, meal, supp, group, setWk, clash, watch, explicit };
})();
