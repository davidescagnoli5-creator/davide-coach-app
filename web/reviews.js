/* Recensioni verificate: le lasciano solo i clienti veri del coach, iscritti da almeno 14 giorni (regola nel database, step 25).
   Cliente: card in Oggi ("Come ti trovi con il tuo coach?") finché non ha lasciato la recensione; può modificarla da lì.
   Coach: riquadro dentro la Vetrina con media, elenco e risposta (non può cambiare voto né testo).
   Pagina pubblica c.html: sezione "Recensioni verificate" (rpc showcase_reviews). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const DAY = 864e5;
  const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  document.head.insertAdjacentHTML('beforeend', `<style>
.rvC{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:8px;margin-top:16px}.rvC p{margin:0}
.rvS{display:flex;gap:4px}.rvS button{border:0;background:none;font-size:30px;line-height:1;cursor:pointer;color:#f5a524;padding:2px}
.rvC textarea,.rvR textarea{border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font-size:16px;min-height:70px;width:100%;box-sizing:border-box;background:var(--bg);color:inherit;font-family:inherit}
.rvRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.rvSt{color:#f5a524;letter-spacing:2px}
.rvR{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:4px}.rvR small{color:var(--mut)}
</style>`);

  // cliente: card in Oggi
  let mine = null, hideUntil = 0;
  try { hideUntil = +localStorage.getItem('rvHide') || 0; } catch (e) {}
  async function card() {
    const v = $('v-oggi'), D = dc(); let c = $('rvCard');
    const ok = v && D.me && !isPro() && D.prof && D.prof.pro_id && D.prof.created_at && Date.now() - new Date(D.prof.created_at) > 14 * DAY;
    if (!ok) { if (c) c.remove(); return; }
    const r = await D.sb.from('coach_reviews').select('*').eq('client_id', D.me.id).eq('pro_id', D.prof.pro_id).maybeSingle();
    if (r.error) { if (c) c.remove(); return; }
    mine = r.data;
    if (mine || Date.now() < hideUntil) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'rvCard'; c.dataset.sec = 'recensione'; c.dataset.secL = 'Recensione del coach'; v.appendChild(c); }
    form(c, { stars: 0, body: '', public: true });
  }
  function form(c, R) {
    let n = R.stars || 0;
    const draw = () => { c.innerHTML = `<div class="rvC"><b>Come ti trovi con il tuo coach?</b><p class="note">La tua recensione compare nella sua pagina pubblica con il solo nome di battesimo, segnata come verificata. Aiuta altre persone a sceglierlo.</p>
      <div class="rvS" role="radiogroup" aria-label="Voto">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-st="${i}" aria-label="${i} stelle">${i <= n ? '★' : '☆'}</button>`).join('')}</div>
      <textarea data-t placeholder="Cosa ti è servito di più? (facoltativo)" maxlength="1500">${esc(R.body || '')}</textarea>
      <label class="rvRow"><input type="checkbox" data-p ${R.public !== false ? 'checked' : ''} style="width:20px;height:20px"> Mostrala nella pagina pubblica del coach</label>
      <div class="rvRow"><button class="btn" data-a="send">${R.id ? 'Aggiorna' : 'Invia'}</button><button class="btn ghost" data-a="later">Più tardi</button></div></div>`; };
    draw();
    c.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.st) { R.body = c.querySelector('[data-t]').value; R.public = c.querySelector('[data-p]').checked; n = +b.dataset.st; return draw(); }
      if (b.dataset.a === 'later') { hideUntil = Date.now() + 30 * DAY; try { localStorage.setItem('rvHide', hideUntil); } catch (er) {} c.remove(); return; }
      if (b.dataset.a === 'send') { if (!n) return toast('Scegli da 1 a 5 stelle'); const D = dc(); b.disabled = true;
        const row = { pro_id: D.prof.pro_id, client_id: D.me.id, stars: n, body: c.querySelector('[data-t]').value.trim().slice(0, 1500), public: c.querySelector('[data-p]').checked, updated_at: new Date().toISOString() };
        const r = await D.sb.from('coach_reviews').upsert(row, { onConflict: 'pro_id,client_id' });
        if (r.error) { b.disabled = false; return toast('Errore: ' + r.error.message); }
        toast('Grazie, recensione inviata'); c.remove(); }
    };
  }

  // coach: riquadro dentro la vetrina
  async function coachBox(box) {
    box.dataset.rv = 1;
    const { sb, me } = dc(); box.innerHTML = '<h2>Recensioni verificate</h2><p class="note">Carico…</p>';
    const r = await sb.from('coach_reviews').select('id,stars,body,public,reply,created_at,client_id').eq('pro_id', me.id).order('created_at', { ascending: false });
    if (r.error) { box.innerHTML = `<h2>Recensioni verificate</h2><p class="note">Si attivano a breve (${esc(r.error.message)}).</p>`; return; }
    const L = r.data || [], avg = L.length ? L.reduce((a, x) => a + x.stars, 0) / L.length : 0;
    const names = {}; if (L.length) { const p = await sb.from('profiles').select('id,name').in('id', L.map(x => x.client_id)); (p.data || []).forEach(x => names[x.id] = x.name); }
    box.innerHTML = `<h2>Recensioni verificate</h2><p class="note" style="margin:0">Le scrivono i tuoi clienti dall'app dopo 14 giorni di percorso. Non puoi modificarle né cancellarle: puoi rispondere. Quelle pubbliche compaiono nella vetrina con il solo nome di battesimo.</p>
      ${L.length ? `<p style="margin:0"><span class="rvSt">${stars(Math.round(avg))}</span> <b>${avg.toFixed(1).replace('.', ',')}</b> · ${L.length} ${L.length === 1 ? 'recensione' : 'recensioni'}</p>` : '<p style="margin:0">Ancora nessuna recensione. Ai clienti la chiede l\'app in Oggi, dopo 14 giorni.</p>'}
      ${L.map(x => `<div class="rvR"><div><span class="rvSt">${stars(x.stars)}</span> <b>${esc(names[x.client_id] || 'Cliente')}</b> <small>${new Date(x.created_at).toLocaleDateString('it-IT')}${x.public ? '' : ' · privata'}</small></div>${x.body ? `<div>${esc(x.body)}</div>` : ''}
        <textarea data-rvt="${x.id}" placeholder="Rispondi (facoltativo)" maxlength="1000">${esc(x.reply || '')}</textarea><div class="rvRow"><button type="button" class="chip" data-rvs="${x.id}">Salva risposta</button></div></div>`).join('')}`;
    box.onclick = async e => { const b = e.target.closest('[data-rvs]'); if (!b) return; e.stopPropagation();
      const t = box.querySelector(`[data-rvt="${b.dataset.rvs}"]`).value; const { error } = await sb.rpc('review_reply', { p_id: +b.dataset.rvs, p_reply: t }); toast(error ? 'Errore: ' + error.message : 'Risposta salvata'); };
  }
  new MutationObserver(() => { const b = $('rvCoach'); if (b && !b.dataset.rv && isPro()) coachBox(b).catch(() => {}); }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });

  addEventListener('dc-auth', () => setTimeout(() => card().catch(() => {}), 400)); if (window.DC) setTimeout(() => card().catch(() => {}), 0); // l'accesso può finire prima che questo file sia caricato
  addEventListener('hashchange', () => { if (location.hash === '#oggi' || !location.hash) card().catch(() => {}); });
  window.REVIEWS = { card, coachBox, edit: () => { const c = $('rvCard') || document.createElement('div'); if (mine) form(c, mine); return c; } };
})();
