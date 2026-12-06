/* Statistiche settimanali e mensili (Progressi): alimentazione dal Diario, composizione corporea, sonno/recupero e attività
   dai dispositivi (window.HDAYS di app.js). Media del periodo, confronto con il periodo prima, barre giorno per giorno. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const box = $('stBox'); if (!box) return;
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const nf = (v, d = 0) => v == null || !isFinite(v) ? '–' : (+v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const hm = v => v == null ? '–' : `${Math.floor(v / 60)} h ${String(Math.round(v % 60)).padStart(2, '0')}`;
  const G = [
    ['Alimentazione (Diario)', [['kcal', 'Kcal', v => nf(v)], ['p', 'Proteine', v => nf(v) + ' g'], ['c', 'Carboidrati', v => nf(v) + ' g'], ['f', 'Grassi', v => nf(v) + ' g']], 'food'],
    ['Composizione corporea', [['weight', 'Peso', v => nf(v, 1) + ' kg', 1], ['fat', 'Massa grassa', v => nf(v, 1) + ' %', 1], ['lean', 'Massa magra', v => nf(v, 1) + ' kg'], ['muscle', 'Muscolo', v => nf(v, 1) + ' kg'], ['water', 'Acqua', v => nf(v, 1)], ['visceral', 'Grasso viscerale', v => nf(v)]]],
    ['Sonno e recupero', [['sleepMin', 'Sonno', hm], ['sleepScore', 'Punteggio sonno', v => nf(v)], ['readiness', 'Readiness', v => nf(v)], ['recovery', 'Recovery', v => nf(v) + '%'], ['hrv', 'HRV', v => nf(v) + ' ms'], ['rhr', 'FC a riposo', v => nf(v) + ' bpm', 1], ['spo2', 'SpO2', v => nf(v, 1) + ' %'], ['resp', 'Respirazione', v => nf(v, 1)]]],
    ['Attività', [['steps', 'Passi', v => nf(v)], ['activeKcal', 'Kcal attive', v => nf(v)], ['totalKcal', 'Kcal totali', v => nf(v)], ['strain', 'Strain', v => nf(v, 1)]]]];
  let per = localStorage.getItem('stPer') || 'w', off = 0, food = {}, who = null, clients = [];

  const range = () => { const now = new Date(); let a, b;
    if (per === 'w') { const mo = new Date(now); mo.setDate(now.getDate() - ((now.getDay() + 6) % 7) + off * 7); a = mo; b = new Date(mo); b.setDate(mo.getDate() + 6); }
    else { a = new Date(now.getFullYear(), now.getMonth() + off, 1); b = new Date(now.getFullYear(), now.getMonth() + off + 1, 0); }
    return [iso(a), iso(b)]; };
  const prevRange = () => { off--; const r = range(); off++; return r; };
  const days = (a, b) => { const L = []; for (let d = new Date(a + 'T12:00'); iso(d) <= b; d.setDate(d.getDate() + 1)) L.push(iso(d)); return L; };

  async function loadFood(a, b) {
    const d = dc(), uid = isPro() ? who : (d.me && d.prof && d.prof.role === 'client' ? d.me.id : null); const out = {};
    const put = r => { const o = out[r.day] = out[r.day] || { kcal: 0, p: 0, c: 0, f: 0 }; o.kcal += +r.kcal || 0; o.p += +r.p || 0; o.c += +r.c || 0; o.f += +r.f || 0; };
    if (uid && d.sb) { const r = await d.sb.from('food_diary').select('day,kcal,p,c,f').eq('client_id', uid).gte('day', a).lte('day', b).limit(5000); if (!r.error) { (r.data || []).forEach(put); return out; } }
    if (!isPro()) days(a, b).forEach(k => { try { (JSON.parse(localStorage.getItem('diary:' + k) || '[]')).forEach(r => put(Object.assign({ day: k }, r))); } catch (e) {} });
    return out;
  }
  const hd = () => { const L = isPro() ? [] : (window.HDAYS ? window.HDAYS() : []); const m = {}; L.forEach(x => { const o = Object.assign({}, x); if (o.weight && o.fat) o.lean = o.weight * (1 - o.fat / 100); m[x.day] = o; }); return m; };

  function stat(map, keys, k) { const v = keys.map(d => map[d] && map[d][k]).filter(x => x != null && isFinite(x)); return v.length ? { avg: v.reduce((a, b) => a + +b, 0) / v.length, n: v.length, min: Math.min(...v), max: Math.max(...v) } : null; }
  async function draw() {
    const [a, b] = range(), [pa, pb] = prevRange(), K = days(a, b), PK = days(pa, pb);
    const [F, PF] = await Promise.all([loadFood(a, b), loadFood(pa, pb)]); const H = hd();
    const src = g => g === 'food' ? [F, PF] : [H, H];
    const lab = per === 'w' ? `${new Date(a + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} – ${new Date(b + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })}` : new Date(a + 'T12:00').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    const plan = !isPro() && window.NUTRI && window.NUTRI.plan();
    const tiles = G.map(([gn, ms, kind]) => { const [M, PM] = src(kind);
      const t = ms.map(([k, l, f, lowGood]) => { const s = stat(M, K, k); if (!s) return ''; const ps = stat(PM, PK, k);
        const dl = ps ? s.avg - ps.avg : null, tiny = dl != null && Math.abs(dl) < Math.abs(s.avg) * .005, good = dl == null || tiny ? '' : ((dl < 0) === !!lowGood ? 'up' : 'dn');
        const dtx = dl == null ? '' : tiny ? 'stabile' : (dl >= 0 ? '+' : '−') + (f === hm ? Math.round(Math.abs(dl)) + ' min' : nf(Math.abs(dl), Math.abs(dl) < 10 ? 1 : 0));
        const target = kind === 'food' && plan ? plan[k] : null; const vals = K.map(d => M[d] && M[d][k]).filter(v => v != null), mx = Math.max(...vals, target || 0) || 1, lo = kind === 'food' ? 0 : Math.min(...vals) * .9, sc = v => Math.max(4, (v - lo) / ((mx - lo) || 1) * 100);
        const bars = K.map(d => { const v = M[d] && M[d][k]; return `<i title="${d}: ${v == null ? '–' : esc(f(v))}" style="height:${v == null ? 0 : sc(v)}%"></i>`; }).join('');
        return `<div class="stT"><small>${l}</small><b>${esc(f(s.avg))}</b>${dl != null ? `<em class="${good}">${dtx} vs ${per === 'w' ? 'sett.' : 'mese'} prima</em>` : ''}
          <div class="stB">${target ? `<span class="tg" style="bottom:${sc(target)}%"></span>` : ''}${bars}</div><small>media su ${s.n} ${s.n === 1 ? 'giorno' : 'giorni'}${target ? ` · obiettivo ${nf(target)}` : ''} · min ${esc(f(s.min))} · max ${esc(f(s.max))}</small></div>`; }).join('');
      return t ? `<h3>${gn}</h3><div class="stG">${t}</div>` : ''; }).join('');
    box.innerHTML = `<div class="stH"><h2 style="margin:0">Statistiche</h2><div class="stS"><button type="button" data-p="w" class="${per === 'w' ? 'on' : ''}">Settimana</button><button type="button" data-p="m" class="${per === 'm' ? 'on' : ''}">Mese</button></div></div>
      ${isPro() ? `<select id="stWho" style="max-width:320px;margin:8px 0"><option value="">Scegli un cliente</option>${clients.map(c => `<option value="${c.id}" ${c.id === who ? 'selected' : ''}>${esc(c.name || 'cliente')}</option>`).join('')}</select><p class="note" style="margin:0">Per i clienti vedi i dati del Diario. Bilancia e dispositivi restano sul telefono del cliente.</p>` : ''}
      <div class="stN"><button type="button" data-o="-1" aria-label="Periodo prima">‹</button><b>${esc(lab)}</b><button type="button" data-o="1" aria-label="Periodo dopo" ${off >= 0 ? 'disabled' : ''}>›</button></div>
      ${tiles || '<p class="note">Nessun dato in questo periodo. Il Diario, la bilancia e i dispositivi collegati riempiono questa pagina da soli.</p>'}`;
  }
  const st = document.createElement('style');
  st.textContent = `#stBox .stH{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
#stBox .stS{display:flex;gap:4px;background:var(--ice);border-radius:99px;padding:4px}#stBox .stS button,#stBox .stN button{border:0;background:none;border-radius:99px;padding:7px 14px;font-weight:700;cursor:pointer;color:inherit;min-height:36px}#stBox .stS button.on{background:var(--blu);color:#fff}
#stBox .stN{display:flex;align-items:center;gap:8px;margin:10px 0}#stBox .stN b{min-width:180px;text-align:center}#stBox .stN button{border:1.5px solid var(--line)}
#stBox h3{margin:16px 0 8px;font-size:15px}#stBox .stG{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
#stBox .stT{border:1px solid var(--line);border-radius:14px;padding:10px 12px}#stBox .stT small{color:var(--mut);font-size:12px;display:block}#stBox .stT b{font-size:20px}
#stBox .stT em{display:block;font-style:normal;font-size:12px;font-weight:700;color:var(--mut)}#stBox .stT em.up{color:#1b7a3a}#stBox .stT em.dn{color:#c62828}
#stBox .stB{position:relative;display:flex;align-items:flex-end;gap:2px;height:44px;margin:8px 0 4px}#stBox .stB i{flex:1;background:var(--blu);border-radius:3px 3px 0 0;opacity:.85;min-width:2px}
#stBox .stB .tg{position:absolute;left:0;right:0;border-top:1.5px dashed var(--blk);opacity:.5}`;
  document.head.appendChild(st);
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { per = b.dataset.p; off = 0; localStorage.setItem('stPer', per); draw(); }
    if (b.dataset.o) { off = Math.min(0, off + +b.dataset.o); draw(); } });
  box.addEventListener('change', e => { if (e.target.id === 'stWho') { who = e.target.value || null; draw(); } });
  const onAuth = async () => { const d = dc(); if (d.me && isPro()) { const c = await d.sb.from('profiles').select('id,name').eq('pro_id', d.me.id).order('name'); clients = c.data || []; } if (location.hash === '#progressi') draw(); };
  addEventListener('dc-auth', onAuth); if (window.DC) onAuth();
  addEventListener('dc-stats', e => { if (e.detail && 'who' in e.detail) who = e.detail.who || null; draw(); }); // scheda cliente del coach
  addEventListener('hashchange', () => { if (location.hash === '#progressi') draw(); });
  addEventListener('pr', () => { if (location.hash === '#progressi') draw(); });
  if (location.hash === '#progressi') draw();
})();
