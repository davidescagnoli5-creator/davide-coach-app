/* Esami del sangue e ciclo mestruale (idee prese da Kahunas).
   Dati sanitari di categoria particolare (GDPR art. 9): restano solo nel database (niente localStorage, niente AI).
   Il coach li vede solo se il cliente attiva la condivisione (health_share); il cliente può cancellare tutto.
   Tabelle: health_share, lab_reports, lab_values, cycle_days, bucket privato "health" (step 25).
   window.LABS.panel(box, cid) · window.CYCLE.panel(box, cid) · window.CYCLE.phase(giorni) · window.HSHARE.panel(box) */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
  const DAY = 864e5;
  const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const fmtD = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  const nf = (v, d = 1) => v == null || !isFinite(v) ? '–' : Number(v).toLocaleString('it-IT', { maximumFractionDigits: d });
  const num = s => { const v = parseFloat(String(s ?? '').replace(',', '.')); return isFinite(v) ? v : null; };
  const own = cid => dc().me && dc().me.id === cid;

  /* ---------- consenso ---------- */
  async function getShare(cid) { const r = await dc().sb.from('health_share').select('*').eq('client_id', cid).maybeSingle(); if (r.error) throw new Error(r.error.message); return r.data || { labs: false, cycle: false }; }
  async function sharePanel(box) {
    const cid = dc().me.id; let S; try { S = await getShare(cid); } catch (e) { box.innerHTML = `<p class="note">Si attiva a breve (${esc(e.message)}).</p>`; return; }
    const hasCoach = !!(dc().prof || {}).pro_id;
    box.innerHTML = `<div class="hsC"><h3>Chi vede i tuoi dati sanitari</h3>
      <p>Esami del sangue e ciclo mestruale sono dati sanitari. Li vedi solo tu finché non scegli di condividerli con il tuo coach. Puoi cambiare idea quando vuoi: togliendo la spunta il coach smette subito di vederli.</p>
      ${hasCoach ? `<label class="hsS"><input type="checkbox" data-s="labs" ${S.labs ? 'checked' : ''}> Il mio coach può vedere i miei esami del sangue e i referti</label>
      <label class="hsS"><input type="checkbox" data-s="cycle" ${S.cycle ? 'checked' : ''}> Il mio coach può vedere il mio ciclo mestruale</label>` : '<p class="note">Non hai un coach collegato: questi dati li vedi solo tu.</p>'}
      <p class="note">Sonno, HRV, peso e diario li vede già il coach che ti segue. Nessuno di questi dati viene mandato all'assistente AI.</p>
      <h3 style="margin-top:8px">Cancellare</h3><div class="hsRow"><button class="btn ghost" data-del="labs">Cancella tutti i miei esami</button><button class="btn ghost" data-del="cycle">Cancella tutto il mio ciclo</button></div></div>`;
    box.onchange = async e => { const k = e.target.dataset.s; if (!k) return; S[k] = e.target.checked;
      const { error } = await dc().sb.from('health_share').upsert({ client_id: cid, labs: !!S.labs, cycle: !!S.cycle, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
      toast(error ? 'Errore: ' + error.message : e.target.checked ? 'Condiviso con il coach' : 'Il coach non li vede più'); };
    box.onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; const k = b.dataset.del;
      if (!confirmBox(k === 'labs' ? 'Cancello tutti gli esami e i referti caricati? Non si possono recuperare.' : 'Cancello tutti i giorni del ciclo? Non si possono recuperare.', b)) return;
      try {
        if (k === 'labs') { const L = await dc().sb.from('lab_reports').select('file_path').eq('client_id', cid); const paths = (L.data || []).map(x => x.file_path).filter(Boolean); if (paths.length) await dc().sb.storage.from('health').remove(paths); const r = await dc().sb.from('lab_reports').delete().eq('client_id', cid); if (r.error) throw r.error; }
        else { const r = await dc().sb.from('cycle_days').delete().eq('client_id', cid); if (r.error) throw r.error; }
        toast('Cancellato');
      } catch (er) { toast('Errore: ' + (er.message || er)); }
    };
  }
  // conferma in due tocchi (niente finestre del browser)
  function confirmBox(msg, b) { if (b.dataset.sure) { delete b.dataset.sure; return true; } b.dataset.sure = 1; const t = b.textContent; b.textContent = 'Tocca ancora per confermare'; toast(msg); setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = t; } }, 5000); return false; }

  /* ---------- esami del sangue ---------- */
  // [nome, unità, minimo, massimo, gruppo, {F:[min,max]}]  valori indicativi per adulti: valgono quelli del referto
  const MK = [
    ['Emoglobina', 'g/dL', 13.5, 17.5, 'Emocromo', { F: [12, 15.5] }], ['Ematocrito', '%', 40, 52, 'Emocromo', { F: [36, 46] }], ['Globuli rossi', 'mln/µL', 4.5, 5.9, 'Emocromo', { F: [4, 5.2] }],
    ['MCV', 'fL', 80, 100, 'Emocromo'], ['Globuli bianchi', 'mila/µL', 4, 10, 'Emocromo'], ['Piastrine', 'mila/µL', 150, 400, 'Emocromo'],
    ['Ferritina', 'ng/mL', 30, 400, 'Ferro', { F: [15, 150] }], ['Sideremia', 'µg/dL', 60, 170, 'Ferro'], ['Transferrina', 'mg/dL', 200, 360, 'Ferro'],
    ['Glicemia', 'mg/dL', 70, 99, 'Glucosio'], ['Emoglobina glicata (HbA1c)', '%', 4, 5.6, 'Glucosio'], ['Insulina', 'µU/mL', 2, 20, 'Glucosio'],
    ['Colesterolo totale', 'mg/dL', null, 200, 'Lipidi'], ['Colesterolo HDL', 'mg/dL', 40, null, 'Lipidi', { F: [50, null] }], ['Colesterolo LDL', 'mg/dL', null, 115, 'Lipidi'], ['Trigliceridi', 'mg/dL', null, 150, 'Lipidi'],
    ['AST (GOT)', 'U/L', null, 40, 'Fegato'], ['ALT (GPT)', 'U/L', null, 41, 'Fegato', { F: [null, 33] }], ['Gamma GT', 'U/L', null, 60, 'Fegato', { F: [null, 40] }], ['Bilirubina totale', 'mg/dL', 0.2, 1.2, 'Fegato'],
    ['Creatinina', 'mg/dL', 0.7, 1.2, 'Reni', { F: [0.5, 1] }], ['eGFR', 'mL/min', 90, null, 'Reni'], ['Azotemia', 'mg/dL', 15, 45, 'Reni'], ['Acido urico', 'mg/dL', 3.5, 7.2, 'Reni', { F: [2.6, 6] }],
    ['Sodio', 'mmol/L', 136, 145, 'Elettroliti'], ['Potassio', 'mmol/L', 3.5, 5.1, 'Elettroliti'], ['Magnesio', 'mg/dL', 1.7, 2.4, 'Elettroliti'], ['Calcio', 'mg/dL', 8.6, 10.2, 'Elettroliti'],
    ['TSH', 'µUI/mL', 0.4, 4, 'Tiroide'], ['FT3', 'pg/mL', 2.3, 4.2, 'Tiroide'], ['FT4', 'ng/dL', 0.9, 1.7, 'Tiroide'],
    ['Vitamina D (25-OH)', 'ng/mL', 30, 100, 'Vitamine'], ['Vitamina B12', 'pg/mL', 200, 900, 'Vitamine'], ['Acido folico', 'ng/mL', 4, 20, 'Vitamine'], ['Omocisteina', 'µmol/L', null, 15, 'Vitamine'],
    ['Testosterone totale', 'ng/dL', 300, 1000, 'Ormoni', { F: [15, 70] }], ['Estradiolo', 'pg/mL', 10, 40, 'Ormoni', { F: [null, null] }], ['Cortisolo (mattino)', 'µg/dL', 6, 23, 'Ormoni'], ['SHBG', 'nmol/L', 18, 54, 'Ormoni', { F: [26, 110] }],
    ['PCR', 'mg/L', null, 5, 'Infiammazione'], ['CK (creatinchinasi)', 'U/L', null, 190, 'Muscolo', { F: [null, 170] }]
  ];
  const mk = n => MK.find(m => m[0].toLowerCase() === String(n).toLowerCase());
  const refOf = (n, sex) => { const m = mk(n); if (!m) return [null, null, '']; const o = sex === 'F' && m[5] && m[5].F; return [o ? o[0] : m[2], o ? o[1] : m[3], m[1]]; };
  const flag = v => v.ref_lo != null && v.value < v.ref_lo ? 'lo' : v.ref_hi != null && v.value > v.ref_hi ? 'hi' : 'ok';
  const spark = arr => { if (arr.length < 2) return '<span></span>'; const ys = arr.map(x => +x.value), lo = Math.min(...ys), hi = Math.max(...ys), r = hi - lo || 1; return `<svg viewBox="0 0 80 24" class="lbSp"><polyline fill="none" stroke="var(--blu)" stroke-width="2" points="${arr.map((x, i) => `${(i / (arr.length - 1) * 76 + 2).toFixed(1)},${(22 - (x.value - lo) / r * 20).toFixed(1)}`).join(' ')}"/></svg>`; };

  async function labsPanel(box, cid) {
    box.innerHTML = '<p class="note">Carico…</p>';
    const me = own(cid), { sb } = dc();
    const [R, V] = await Promise.all([sb.from('lab_reports').select('*').eq('client_id', cid).order('day', { ascending: false }), sb.from('lab_values').select('*').eq('client_id', cid).order('day')]);
    if (R.error || V.error) { box.innerHTML = `<p class="note">Gli esami si attivano a breve (${esc((R.error || V.error).message)}).</p>`; return; }
    if (!me && !(R.data || []).length) { let s = null; try { s = await getShare(cid); } catch (e) {} if (!s || !s.labs) { box.innerHTML = '<p class="note">Il cliente non condivide i suoi esami. Può attivare la condivisione da Salute → Privacy.</p>'; return; } }
    const by = {}; (V.data || []).forEach(v => (by[v.marker] = by[v.marker] || []).push(v));
    const groups = {}; Object.keys(by).forEach(n => { const g = (mk(n) || [])[4] || 'Altri'; (groups[g] = groups[g] || []).push(n); });
    const out = Object.values(by).map(a => a[a.length - 1]).filter(v => flag(v) !== 'ok');
    box.innerHTML = `<div class="lbW">
      ${me ? '<div class="hsRow"><button class="btn" data-a="new">Aggiungi un referto</button></div>' : ''}
      <p class="note">I valori di riferimento cambiano da laboratorio a laboratorio: conta l'intervallo scritto sul referto. Questa pagina serve a seguire l'andamento, non è una diagnosi: per un valore fuori intervallo parla con il tuo medico.</p>
      ${out.length ? `<div class="lbOut"><b>Fuori intervallo nell'ultimo esame</b>${out.map(v => `<span class="lbTag ${flag(v)}">${esc(v.marker)} ${nf(v.value, 2)} ${esc(v.unit)} ${flag(v) === 'lo' ? '↓' : '↑'}</span>`).join('')}</div>` : ''}
      ${Object.keys(groups).length ? Object.entries(groups).map(([g, ns]) => `<div class="lbG"><h3>${esc(g)}</h3>${ns.map(n => { const a = by[n], v = a[a.length - 1], f = flag(v);
        return `<div class="lbI"><div><b>${esc(n)}</b><small>${v.ref_lo != null || v.ref_hi != null ? 'rif. ' + (v.ref_lo != null ? nf(v.ref_lo, 2) : '') + '–' + (v.ref_hi != null ? nf(v.ref_hi, 2) : '') + ' ' + esc(v.unit) : ''}</small></div>${spark(a)}<div class="lbV ${f}"><b>${nf(v.value, 2)}</b> ${esc(v.unit)}<small>${fmtD(v.day)}${a.length > 1 ? ' · prima ' + nf(a[a.length - 2].value, 2) : ''}</small></div></div>`; }).join('')}</div>`).join('') : '<p>Nessun esame ancora.</p>'}
      ${(R.data || []).length ? `<div class="lbG"><h3>Referti</h3>${R.data.map(r => `<div class="lbI lbRp"><div><b>${fmtD(r.day)}</b><small>${[r.lab, r.note].filter(Boolean).map(esc).join(' · ')}${r.lab || r.note ? ' · ' : ''}${(V.data || []).filter(v => v.report_id === r.id).length} valori</small></div><div class="hsRow">${r.file_path ? `<button class="btn ghost" data-f="${esc(r.file_path)}">Apri il file</button>` : ''}${me ? `<button class="btn ghost" data-d="${r.id}">Elimina</button>` : ''}</div></div>`).join('')}</div>` : ''}
      <div id="lbEd"></div></div>`;
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.f) { const { data, error } = await sb.storage.from('health').createSignedUrl(b.dataset.f, 300); if (error) return toast('Errore: ' + error.message); window.open(data.signedUrl, '_blank', 'noopener'); return; }
      if (b.dataset.d) { if (!confirmBox('Elimino il referto e i suoi valori?', b)) return; const r = R.data.find(x => x.id === +b.dataset.d); if (r && r.file_path) await sb.storage.from('health').remove([r.file_path]); const { error } = await sb.from('lab_reports').delete().eq('id', r.id); if (error) return toast('Errore: ' + error.message); toast('Eliminato'); return labsPanel(box, cid); }
      if (b.dataset.a === 'new') editor($('lbEd'), cid, () => labsPanel(box, cid));
    };
  }
  function editor(box, cid, done) {
    const sex = ((dc().prof || {}).info || {}).sex || '';
    const rows = [{ marker: '', value: '', unit: '', lo: '', hi: '' }];
    const draw = () => {
      box.innerHTML = `<div class="hsC"><h3>Nuovo referto</h3>
        <div class="lbF"><label>Data del prelievo<input type="date" data-r="day" value="${iso(new Date())}"></label><label>Laboratorio<input data-r="lab" placeholder="es. Synlab Milano"></label>
        <label>Sesso per gli intervalli<select data-r="sex"><option value="M" ${sex !== 'F' ? 'selected' : ''}>Uomo</option><option value="F" ${sex === 'F' ? 'selected' : ''}>Donna</option></select></label>
        <label>File del referto (PDF o foto, facoltativo)<input type="file" data-r="file" accept="application/pdf,image/*"></label></div>
        <datalist id="lbMk">${MK.map(m => `<option value="${esc(m[0])}">`).join('')}</datalist>
        <div class="lbRows">${rows.map((r, i) => `<div class="lbRw"><input list="lbMk" data-i="${i}" data-k="marker" value="${esc(r.marker)}" placeholder="Esame (es. Ferritina)"><input data-i="${i}" data-k="value" value="${esc(r.value)}" inputmode="decimal" placeholder="Valore"><input data-i="${i}" data-k="unit" value="${esc(r.unit)}" placeholder="Unità"><input data-i="${i}" data-k="lo" value="${esc(r.lo)}" inputmode="decimal" placeholder="Min"><input data-i="${i}" data-k="hi" value="${esc(r.hi)}" inputmode="decimal" placeholder="Max"><button type="button" data-x="${i}" aria-label="Togli">×</button></div>`).join('')}</div>
        <div class="hsRow"><button type="button" class="btn ghost" data-a="add">+ Un altro valore</button><button type="button" class="chip" data-a="base">Aggiungi gli esami di base</button></div>
        <label class="lbN">Note<input data-r="note" placeholder="es. a digiuno, dopo una settimana di scarico"></label>
        <div class="hsRow"><button type="button" class="btn" data-a="save">Salva referto</button><button type="button" class="btn ghost" data-a="close">Annulla</button></div>
        <p class="note">Min e max si compilano da soli con valori indicativi: correggili con quelli scritti sul tuo referto.</p></div>`;
    };
    const keep = () => box.querySelectorAll('[data-i]').forEach(x => { rows[+x.dataset.i][x.dataset.k] = x.value; });
    draw(); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    box.oninput = e => { const x = e.target; if (x.dataset.k !== 'marker') return; const r = rows[+x.dataset.i]; r.marker = x.value; const [lo, hi, u] = refOf(x.value, box.querySelector('[data-r="sex"]').value);
      if (u) { const row = x.parentNode; row.querySelector('[data-k="unit"]').value = u; row.querySelector('[data-k="lo"]').value = lo ?? ''; row.querySelector('[data-k="hi"]').value = hi ?? ''; } };
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; keep();
      if (b.dataset.x) { rows.splice(+b.dataset.x, 1); if (!rows.length) rows.push({ marker: '' }); return draw(); }
      if (b.dataset.a === 'add') { rows.push({ marker: '' }); return draw(); }
      if (b.dataset.a === 'base') { const sx = box.querySelector('[data-r="sex"]').value; ['Emoglobina', 'Ferritina', 'Glicemia', 'Colesterolo totale', 'Colesterolo HDL', 'Colesterolo LDL', 'Trigliceridi', 'Creatinina', 'ALT (GPT)', 'TSH', 'Vitamina D (25-OH)'].forEach(n => { if (rows.some(r => r.marker === n)) return; const [lo, hi, u] = refOf(n, sx); rows.push({ marker: n, value: '', unit: u, lo: lo ?? '', hi: hi ?? '' }); }); const k = rows.findIndex(r => !r.marker); if (k >= 0 && rows.length > 1) rows.splice(k, 1); return draw(); }
      if (b.dataset.a === 'close') { box.innerHTML = ''; return; }
      if (b.dataset.a === 'save') {
        const g = k => box.querySelector(`[data-r="${k}"]`);
        const vals = rows.filter(r => r.marker && num(r.value) != null).map(r => ({ marker: r.marker.trim().slice(0, 60), value: num(r.value), unit: String(r.unit || '').slice(0, 20), ref_lo: num(r.lo), ref_hi: num(r.hi) }));
        if (!vals.length) return toast('Scrivi almeno un esame con il suo valore');
        b.disabled = true;
        try {
          const day = g('day').value || iso(new Date()); let file_path = null; const f = g('file').files[0];
          if (f) { if (f.size > 10 * 1024 * 1024) throw new Error('il file supera 10 MB'); const ext = (f.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, ''); file_path = `${cid}/labs/${Date.now()}.${ext}`; const up = await dc().sb.storage.from('health').upload(file_path, f, { contentType: f.type || undefined }); if (up.error) throw up.error; }
          const r = await dc().sb.from('lab_reports').insert({ client_id: cid, day, lab: g('lab').value.slice(0, 120), note: g('note').value.slice(0, 2000), file_path }).select().single(); if (r.error) throw r.error;
          const v = await dc().sb.from('lab_values').insert(vals.map(x => Object.assign(x, { report_id: r.data.id, client_id: cid, day }))); if (v.error) throw v.error;
          toast('Referto salvato'); done && done();
        } catch (er) { b.disabled = false; toast('Errore: ' + (er.message || er)); }
      }
    };
  }

  /* ---------- ciclo mestruale ---------- */
  const SYM = ['Crampi', 'Gonfiore', 'Mal di testa', 'Stanchezza', 'Più fame', 'Voglia di dolci', 'Umore basso', 'Irritabilità', 'Seno dolente', 'Acne', 'Sonno disturbato', 'Mal di schiena'];
  const FLOW = ['Niente', 'Leggero', 'Medio', 'Abbondante'];
  function stats(rows) {
    const F = rows.filter(r => r.flow > 0).map(r => r.day).sort(), set = new Set(F), starts = [], lens = [];
    F.forEach(d => { const p = iso(new Date(d + 'T12:00') - DAY); if (!set.has(p)) starts.push(d); });
    starts.forEach(s => { let n = 0, d = s; while (set.has(d)) { n++; d = iso(new Date(d + 'T12:00').getTime() + DAY); } lens.push(n); });
    const cyc = []; for (let i = 1; i < starts.length; i++) { const L = Math.round((new Date(starts[i]) - new Date(starts[i - 1])) / DAY); if (L >= 18 && L <= 45) cyc.push(L); }
    const last = cyc.slice(-6), avg = last.length ? Math.round(last.reduce((a, b) => a + b, 0) / last.length) : 28;
    const per = lens.length ? Math.round(lens.slice(-6).reduce((a, b) => a + b, 0) / Math.min(6, lens.length)) : 5;
    return { starts, avg, per, cycles: cyc, known: cyc.length };
  }
  function phase(rows, day = iso(new Date())) {
    const s = stats(rows); const last = s.starts.filter(x => x <= day).pop(); if (!last) return null;
    const d = Math.round((new Date(day) - new Date(last)) / DAY) + 1, ov = s.avg - 14;
    if (d > s.avg + 10) return { day: d, late: true, ...s, last };
    const k = d <= s.per ? 'mes' : d < ov - 1 ? 'fol' : d <= ov + 1 ? 'ovu' : 'lut';
    const next = iso(new Date(last + 'T12:00').getTime() + s.avg * DAY);
    return { k, day: d, next, ov, ...s, last };
  }
  const PH = {
    mes: ['Mestruazioni', 'Energia spesso più bassa nei primi 2 giorni: allenati se ti senti, abbassando i carichi se ci sono crampi. Ferro e proteine nel piatto.'],
    fol: ['Fase follicolare', 'Di solito la fase in cui ci si sente più forti: buon momento per i carichi pesanti e i test.'],
    ovu: ['Ovulazione', 'Forza in genere alta. Riscaldamento accurato: alcuni studi trovano più lassità dei legamenti in questi giorni.'],
    lut: ['Fase luteale', 'Fame e temperatura salgono, il dispendio aumenta di poco (circa 100 kcal). Il peso può salire di 0,5-2 kg per l\'acqua: non è grasso, il piano non si tocca per questo.']
  };
  async function cyclePanel(box, cid) {
    box.innerHTML = '<p class="note">Carico…</p>';
    const me = own(cid), { sb } = dc();
    const from = iso(Date.now() - 400 * DAY);
    const r = await sb.from('cycle_days').select('*').eq('client_id', cid).gte('day', from).order('day');
    if (r.error) { box.innerHTML = `<p class="note">Il ciclo si attiva a breve (${esc(r.error.message)}).</p>`; return; }
    const rows = r.data || [];
    if (!me && !rows.length) { let s = null; try { s = await getShare(cid); } catch (e) {} if (!s || !s.cycle) { box.innerHTML = '<p class="note">La cliente non condivide il ciclo. Può attivare la condivisione da Salute → Privacy.</p>'; return; } }
    const M = Object.fromEntries(rows.map(x => [x.day, x])), P = phase(rows), S = stats(rows);
    const today = iso(new Date());
    // calendario: 5 settimane passate + 3 future, da lunedì
    const st = new Date(); st.setHours(12, 0, 0, 0); st.setDate(st.getDate() - ((st.getDay() + 6) % 7) - 35);
    const pred = new Set(); if (P && P.next) for (let k = 0; k < 3; k++) for (let j = 0; j < S.per; j++) pred.add(iso(new Date(P.last + 'T12:00').getTime() + ((k + 1) * S.avg + j) * DAY));
    const cells = []; for (let i = 0; i < 56; i++) { const d = iso(st.getTime() + i * DAY), x = M[d];
      cells.push(`<button type="button" class="cyD ${x && x.flow ? 'cyF' + x.flow : ''} ${pred.has(d) && !(x && x.flow) ? 'cyPr' : ''} ${d === today ? 'cyTd' : ''} ${d > today ? 'cyFu' : ''}" data-d="${d}" ${!me || d > today ? 'disabled' : ''} title="${d}">${new Date(d + 'T12:00').getDate()}${x && x.symptoms && x.symptoms.length ? '<i></i>' : ''}</button>`); }
    box.innerHTML = `<div class="cyW">
      <div class="hsC">${P ? (P.late ? `<h3>Ritardo di ${P.day - P.avg} giorni</h3><p>Il ciclo atteso non è stato segnato. Se è arrivato, segnalo nel calendario.</p>`
        : `<h3>Giorno ${P.day} · ${PH[P.k][0]}</h3><p>${PH[P.k][1]}</p><p class="note">Prossimo ciclo previsto intorno al ${fmtD(P.next)} · durata media ${P.avg} giorni${P.known < 2 ? ' (stima: servono almeno 3 cicli segnati)' : ''}, mestruazioni ${P.per} giorni.</p>`)
        : `<h3>Ciclo mestruale</h3><p>${me ? 'Tocca nel calendario il primo giorno delle ultime mestruazioni: da lì l\'app calcola la fase di oggi e il prossimo ciclo.' : 'Nessun giorno segnato.'}</p>`}
        ${me ? '' : '<p class="note">Sola lettura: i dati li inserisce la cliente.</p>'}</div>
      <div class="hsC"><div class="cyH">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}</div><div class="cyG">${cells.join('')}</div>
        <p class="note"><span class="cyK cyF2"></span> mestruazioni <span class="cyK cyPr"></span> previste <span class="cyK cyTd"></span> oggi · il puntino indica sintomi segnati</p></div>
      <div id="cyEd"></div></div>`;
    box.onclick = e => { const b = e.target.closest('.cyD'); if (!b || b.disabled) return; dayEditor($('cyEd'), cid, b.dataset.d, M[b.dataset.d], () => cyclePanel(box, cid)); };
  }
  function dayEditor(box, cid, day, x, done) {
    x = x || { flow: 0, symptoms: [], note: '' }; const sym = new Set(x.symptoms || []); let flow = x.flow || 0;
    const draw = () => { box.innerHTML = `<div class="hsC"><h3>${new Date(day + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
      <div class="hsRow">${FLOW.map((f, i) => `<button type="button" class="chip ${flow === i ? 'on' : ''}" data-fl="${i}">${f}</button>`).join('')}</div>
      <p class="note" style="margin:6px 0 2px">Sintomi</p><div class="hsRow">${SYM.map(s => `<button type="button" class="chip ${sym.has(s) ? 'on' : ''}" data-sy="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <label class="lbN">Nota<input data-n value="${esc(x.note || '')}" maxlength="500"></label>
      <div class="hsRow"><button type="button" class="btn" data-a="save">Salva</button><button type="button" class="btn ghost" data-a="close">Chiudi</button></div></div>`; };
    draw(); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    box.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fl) { flow = +b.dataset.fl; return draw(); }
      if (b.dataset.sy) { sym.has(b.dataset.sy) ? sym.delete(b.dataset.sy) : sym.add(b.dataset.sy); return draw(); }
      if (b.dataset.a === 'close') { box.innerHTML = ''; return; }
      if (b.dataset.a === 'save') { const note = box.querySelector('[data-n]').value.slice(0, 500); const { sb } = dc();
        const r = !flow && !sym.size && !note ? await sb.from('cycle_days').delete().eq('client_id', cid).eq('day', day) : await sb.from('cycle_days').upsert({ client_id: cid, day, flow, symptoms: [...sym], note, updated_at: new Date().toISOString() }, { onConflict: 'client_id,day' });
        if (r.error) return toast('Errore: ' + r.error.message); toast('Salvato'); done && done(); }
    };
  }

  document.head.insertAdjacentHTML('beforeend', `<style>
.hsC{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:8px}.hsC h3{margin:0;font-size:16px}.hsC p{margin:0}
.hsS{display:flex;gap:10px;align-items:flex-start;font-weight:600}.hsS input{width:22px;height:22px;flex:0 0 22px}.hsRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.lbW,.cyW{display:grid;gap:12px}.lbG{border:1px solid var(--line);border-radius:16px;padding:10px 14px;background:var(--bg)}.lbG h3{margin:4px 0 6px;font-size:15px}
.lbI{display:grid;grid-template-columns:minmax(0,1fr) 84px auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.lbI:first-of-type{border-top:0}.lbI small{display:block;color:var(--mut);font-size:12px}
.lbSp{width:80px;height:24px}.lbI.lbRp{grid-template-columns:minmax(0,1fr) auto}.lbV{text-align:right}.lbV b{font-size:17px}.lbV.lo b,.lbV.hi b{color:#c2410c}.lbOut{display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:#fff7ed;border-radius:12px;padding:10px 12px}
.lbTag{border-radius:999px;padding:3px 10px;font-size:13px;background:#ffedd5;color:#9a3412}
.lbF{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px}.lbF label,.lbN{display:grid;gap:4px;font-size:13px;font-weight:600;color:var(--mut)}
.lbF :is(input,select),.lbN input,.lbRw input{border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font-size:16px;min-height:42px;width:100%;box-sizing:border-box;background:var(--bg);color:inherit}
.lbRows{display:grid;gap:6px}.lbRw{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1fr) minmax(0,.9fr) minmax(0,.8fr) minmax(0,.8fr) 32px;gap:6px}.lbRw button{border:0;background:none;font-size:20px;cursor:pointer;color:var(--mut)}
@media(max-width:600px){.lbRw{grid-template-columns:1fr 1fr 1fr}.lbRw input:first-child{grid-column:1/-1}.lbI{grid-template-columns:1fr auto}.lbSp{display:none}}
.cyH,.cyG{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}.cyH b{font-size:12px;color:var(--mut)}
.cyD{position:relative;border:1px solid var(--line);background:var(--bg);border-radius:10px;min-height:40px;font-size:14px;cursor:pointer;color:inherit}.cyD:disabled{cursor:default}.cyD.cyFu{opacity:.55}
.cyD.cyF1{background:#fde2e4}.cyD.cyF2{background:#f9b4bb}.cyD.cyF3{background:#ef7f8b;color:#fff}.cyD.cyPr{border:2px dashed #ef7f8b}.cyD.cyTd{outline:2px solid var(--blu);outline-offset:-2px}
.cyD i{position:absolute;bottom:4px;left:50%;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--blk,#0b0d12)}
.cyK{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:middle;margin:0 4px 0 10px}.cyK.cyF2{background:#f9b4bb}.cyK.cyPr{border:2px dashed #ef7f8b}.cyK.cyTd{outline:2px solid var(--blu)}
</style>`);
  window.LABS = { panel: labsPanel, markers: MK };
  window.CYCLE = { panel: cyclePanel, phase, stats };
  window.HSHARE = { panel: sharePanel, get: getShare };
})();
