/* "+ Aggiungi un pasto o uno spuntino" nel Piano di oggi (Mirko, 17/12: c'era nell'app precedente, utile per spuntini imprevisti
   o quando un pasto si spezza in due). Solo clienti. Salva nel Diario come gli altri "fuori piano" (food_diary kind 'food',
   nota "Fuori piano", data.extra=1): il coach lo vede nel diario del cliente. Con "Cerca alimento" apre la ricerca del Diario
   sul pasto con il nome scritto, così si salvano anche calorie e macro. Non tocca il piano né le righe già salvate. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const on = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role === 'client'); };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const st = document.createElement('style');
  st.textContent = `.amB{margin:12px 0 4px}.amB>button.amO{width:100%;border:1.5px dashed var(--blu,#1572e8);background:var(--bg,#fff);color:var(--blu,#1572e8);border-radius:14px;padding:12px;font:inherit;font-weight:700;cursor:pointer;min-height:46px}
.amF{border:1.5px solid var(--line,#d6e2f0);border-radius:14px;padding:12px;background:var(--bg,#fff);display:grid;gap:8px}
.amF input,.amF textarea{width:100%;box-sizing:border-box}.amF .amR{display:flex;gap:8px;flex-wrap:wrap}.amF .amR button{flex:1 1 auto;min-height:40px}`;
  document.head.appendChild(st);
  let open = false;
  function html() {
    if (!open) return '<button type="button" class="amO" data-am="open">+ Aggiungi un pasto o uno spuntino</button>';
    return `<div class="amF"><b>Pasto o spuntino fuori piano</b>
      <input data-am-n placeholder="Nome, es. Spuntino delle 17" maxlength="80" value="Spuntino extra">
      <textarea data-am-t rows="2" maxlength="300" placeholder="Cosa hai mangiato, es. una mela e 20 g di mandorle"></textarea>
      <div class="amR"><button type="button" class="btn" data-am="save">Salva</button><button type="button" class="chip" data-am="find">Cerca alimento con i valori</button><button type="button" class="chip" data-am="x">Annulla</button></div></div>`;
  }
  function draw() {
    const piano = document.getElementById('nPiano'), meals = document.getElementById('meals');
    let b = document.getElementById('amBox');
    if (!on() || !piano || !meals) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'amBox'; b.className = 'amB'; meals.after(b); }
    const h = html(); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  async function save() {
    const d = dc(), b = document.getElementById('amBox'); if (!b || !on()) return;
    const name = (b.querySelector('[data-am-n]').value || '').trim() || 'Spuntino extra', txt = (b.querySelector('[data-am-t]').value || '').trim();
    if (!txt) return toast('Scrivi cosa hai mangiato');
    const row = { day: iso(new Date()), meal: name.slice(0, 200), kind: 'food', name: txt.slice(0, 300), note: 'Fuori piano', kcal: 0, p: 0, c: 0, f: 0,
      data: { src: 'pv', off: 1, extra: 1 }, client_id: d.me.id, pro_id: d.prof.pro_id || null };
    const r = await d.sb.from('food_diary').insert(row);
    if (r.error) return toast('Non salvato: ' + r.error.message);
    open = false; draw(); toast('Salvato nel diario: il coach lo vede'); dispatchEvent(new Event('dc-diary'));
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-am]'); if (!x) return; const a = x.dataset.am;
    if (a === 'open') { open = true; draw(); const t = document.querySelector('[data-am-t]'); if (t) t.focus(); return; }
    if (a === 'x') { open = false; return draw(); }
    if (a === 'save') return save();
    if (a === 'find') { const n = (document.querySelector('[data-am-n]') || {}).value || 'Spuntino extra'; open = false; draw(); if (window.DIARY && DIARY.pick) DIARY.pick(n.trim() || 'Spuntino extra'); }
  });
  let q = 0; new MutationObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { const b = document.getElementById('amBox'), m = document.getElementById('meals'); if (!b || b.previousElementSibling !== m) { if (b) b.remove(); draw(); } }); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('dc-auth', draw); setTimeout(draw, 1200);
})();
