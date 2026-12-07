/* Sezione "Salute" del cliente e scheda "Salute" del cliente nel lato coach.
   Raccoglie: recupero unico (recovery.js), macro adattivi (adapt.js), esami del sangue e ciclo (health.js), privacy.
   Il coach vede le stesse schede in sola lettura (macro adattivi: può confermare e cambiare le impostazioni). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const DAY = 864e5, iso = d => new Date(d).toISOString().slice(0, 10);
  const TABS = [['rec', 'Recupero'], ['mac', 'Macro adattivi'], ['lab', 'Esami del sangue'], ['cyc', 'Ciclo'], ['prv', 'Privacy']];

  const main = document.querySelector('main');
  if (main) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-salute"><h1>Salute</h1><p class="sub">Recupero, calorie che si adattano al tuo peso reale, esami del sangue e ciclo, in un posto solo.</p><div class="nseg" id="saSeg" role="tablist"></div><div id="saBox"></div></section>');
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-4.5-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6C19 16.5 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 12h3l1.5-2.5L14 15l1.5-3H17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  [$('side'), $('tabs')].forEach(nav => { if (!nav || nav.querySelector('a[data-k="salute"]')) return; const a = document.createElement('a'); a.href = '#salute'; a.dataset.k = 'salute'; a.innerHTML = ICON + 'Salute'; a.hidden = true; const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); });
  document.head.insertAdjacentHTML('beforeend', `<style>#saSeg{margin:6px 0 14px;flex-wrap:wrap}.saRc{display:grid;gap:12px}.saHist{width:100%;height:auto;max-height:160px}</style>`);

  // recupero: oggi + ultimi 30 giorni
  function recHtml(days) {
    const R = window.RECOVERY; if (!R) return '';
    const r = R.score(days), H = R.history(days, 30);
    const bars = H.length > 1 ? `<svg viewBox="0 0 300 110" class="saHist" aria-label="Recupero degli ultimi 30 giorni">${H.map((h, i) => { const w = 300 / H.length; const y = 100 - h.score; return `<rect x="${(i * w + 1).toFixed(1)}" y="${y + 4}" width="${Math.max(2, w - 2).toFixed(1)}" height="${h.score}" rx="2" fill="${R.col(h.score)}"><title>${h.day}: ${h.score}</title></rect>`; }).join('')}</svg><p class="note" style="margin:0">Ultimi ${H.length} giorni con dati</p>` : '';
    return `<div class="saRc"><div class="hsC">${R.html(r)}</div>${bars ? `<div class="hsC"><h3>Andamento</h3>${bars}</div>` : ''}
      <div class="hsC"><h3>Come si calcola</h3><p>Un solo numero da 0 a 100 che unisce tutti i dispositivi collegati. HRV e frequenza a riposo sono confrontate con la tua media degli ultimi 30 giorni, il sonno con un bisogno di 7 ore e mezza, poi pesano il carico del giorno prima e i voti di Oura e Whoop se li hai. Se un dato manca, gli altri pesano di più.</p></div></div>`;
  }

  async function render(box, cid, tab) {
    const mine = dc().me && dc().me.id === cid;
    if (tab === 'rec') {
      box.innerHTML = recHtml(await window.RECOVERY.days(cid));
    } else if (tab === 'mac') { if (window.ADAPT) await window.ADAPT.panel(box, cid); }
    else if (tab === 'lab') { if (window.LABS) await window.LABS.panel(box, cid); }
    else if (tab === 'cyc') { if (window.CYCLE) await window.CYCLE.panel(box, cid); }
    else if (tab === 'prv') { if (mine && window.HSHARE) await window.HSHARE.panel(box); else box.innerHTML = '<p class="note">La condivisione la decide il cliente.</p>'; }
  }

  // sezione cliente
  let cur = 'rec';
  try { const h = sessionStorage.getItem('saTab'); if (h) cur = h; } catch (e) {}
  function show() {
    if (location.hash !== '#salute') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-salute'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'salute'));
    const { me } = dc(); const box = $('saBox');
    if (!me) { $('saSeg').innerHTML = ''; box.innerHTML = '<p class="sub">Entra con il tuo account per vedere i tuoi dati.</p>'; return; }
    if (isPro()) { $('saSeg').innerHTML = ''; box.innerHTML = '<p class="sub">Questa è la sezione dei clienti: i loro dati li trovi in Clienti → scheda del cliente → Salute.</p>'; return; }
    $('saSeg').innerHTML = TABS.map(t => `<button type="button" data-t="${t[0]}" class="${cur === t[0] ? 'on' : ''}">${t[1]}</button>`).join('');
    box.innerHTML = '<p class="note">Carico…</p>';
    render(box, me.id, cur).catch(e => { box.innerHTML = `<p class="note">Errore: ${esc(e.message || e)}</p>`; });
  }
  $('saSeg') && $('saSeg').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; cur = b.dataset.t; try { sessionStorage.setItem('saTab', cur); } catch (er) {} show(); });
  addEventListener('hashchange', show);
  const onAuth = () => { document.querySelectorAll('a[data-k="salute"]').forEach(x => x.hidden = isPro() || !dc().me); if (window.DC && window.COACHAPP && !onAuth.p) { onAuth.p = 1; try { window.COACHAPP.paint(); } catch (e) {} } show(); };
  addEventListener('dc-auth', onAuth); if (window.DC) setTimeout(onAuth, 0); // l'accesso può finire prima che questo file sia caricato

  // scheda nel cliente lato coach
  let cTab = 'mac';
  function coachTab(b, cid) {
    b.innerHTML = `<div class="nseg" role="tablist" style="margin-bottom:12px">${TABS.slice(0, 4).map(t => `<button type="button" data-st="${t[0]}" class="${cTab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div></div>`;
    const inner = b.lastElementChild;
    b.firstElementChild.onclick = e => { const x = e.target.closest('[data-st]'); if (!x) return; cTab = x.dataset.st; coachTab(b, cid); };
    inner.innerHTML = '<p class="note">Carico…</p>';
    render(inner, cid, cTab).catch(e => { inner.innerHTML = `<p class="note">Errore: ${esc(e.message || e)}</p>`; });
  }
  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._saHook) return !!(CP && CP._saHook);
    CP._saHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'sa')) CP.tabs.push(['sa', 'Salute']);
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'sa' ? coachTab(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }
})();
