/* r325: ogni messaggio del coach compare subito al cliente in un pop-up (Davide 25/12).
   Toccandolo si entra direttamente nella chat col coach. Vale ad ogni apertura e anche ad app aperta.
   Ordine: prima il pop-up degli aggiornamenti (news.js), appena chiuso i messaggi dei piani (planmsg.js), poi questo.
   Solo messaggi scritti dal coach e non ancora letti: quelli automatici del Coach AI restano in chat col numero.
   Chiudendo senza aprire la chat il messaggio resta «da leggere» (numero e spunte non mentono), ma il pop-up non torna:
   visto = profiles.prefs.msgPopSeen (id più alto), con copia sul dispositivo. window.COACHPOP: check, close, busy. */
(function () {
  if (typeof window === 'undefined' || window.COACHPOP) return;
  const dc = () => window.DC || {}, sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = s => (window.PLANMSG ? PLANMSG.fmt(s) : esc(s));
  const isClient = () => { const { sb, me, prof } = dc(); return !!(sb && me && prof && prof.role === 'client' && prof.pro_id) && !(window.VIEWAS && VIEWAS.frame); };
  const chatOpen = () => !!(window.chatIsOpen && window.chatIsOpen());
  const css = `.mpuO{position:fixed;inset:0;z-index:1300;background:rgba(11,13,18,.62);display:flex;align-items:center;justify-content:center;padding:14px}
.mpuB{background:var(--card,#fff);color:var(--tx,#14213d);border-radius:18px;max-width:480px;width:100%;max-height:calc(100dvh - 28px - var(--sab,0px));display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35)}
.mpuT{overflow-y:auto;overscroll-behavior:contain;padding:18px 18px 6px;cursor:pointer}
.mpuH{display:flex;align-items:center;gap:12px;margin-bottom:12px}.mpuH img,.mpuH .mpuA{width:52px;height:52px;border-radius:50%;object-fit:cover;flex:none;background:var(--acc,#1e6fd9);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:20px}
.mpuH b{display:block;font-size:17px}.mpuH small{color:var(--mut,#5b6b82);font-size:13px}
.mpuM{white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:1.5;background:color-mix(in srgb,var(--acc,#1e6fd9) 8%,var(--card,#fff));border-radius:4px 14px 14px 14px;padding:12px 14px;margin:0 0 10px}
.mpuM small{display:block;margin-top:4px;font-size:12px;color:var(--mut,#5b6b82)}.mpuN{color:var(--mut,#5b6b82);font-size:13px;margin:0 0 8px}
.mpuF{display:flex;flex-direction:column;gap:8px;padding:10px 18px 16px}.mpuF button{width:100%;justify-content:center;min-height:46px}`;
  const when = t => { const d = new Date(t), oggi = d.toDateString() === new Date().toDateString(); return d.toLocaleString('it-IT', oggi ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); };
  const txt = m => {
    if (m.kind === 'audio') { const s = Math.round(m.duration || 0); return '🎤 Messaggio vocale' + (s ? ` (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})` : '') + (m.transcript ? '\n' + esc(m.transcript) : ''); }
    if (m.kind === 'file') { const f = m.file_type || ''; return (/^video\//.test(f) ? '🎬 Ti ha mandato un video' : /^image\//.test(f) ? '📷 Ti ha mandato una foto' : '📎 ' + esc(m.file_name || 'Ti ha mandato un file')) + (m.body ? '\n' + fmt(m.body) : ''); }
    if (/^re\//.test(m.file_type || '') && m.file_name) return `<small style="margin:0 0 4px">${esc(m.file_name)}</small>` + fmt(m.body); // reazione a un'attività
    return fmt(m.body);
  };
  const seenId = () => { let l = 0; try { l = +localStorage.getItem('cpSeen:' + dc().me.id) || 0; } catch (e) {} return Math.max(l, +((dc().prof.prefs || {}).msgPopSeen) || 0); };
  async function markSeen(id) {
    const { sb, me, prof } = dc(); if (!sb || !me || !prof || id <= seenId()) return;
    try { localStorage.setItem('cpSeen:' + me.id, String(id)); } catch (e) {}
    const prefs = Object.assign({}, prof.prefs || {}, { msgPopSeen: id }); prof.prefs = prefs;
    try { await sb.from('profiles').update({ prefs }).eq('id', me.id); } catch (e) {}
  }
  async function fetchNew() {
    const { sb, me, prof } = dc();
    // id > -1: segnale per perf.js, lettura sempre dal server (mai un messaggio già letto preso dalla copia salvata)
    const r = await sb.from('messages').select('id,sender,sender_type,body,kind,transcript,duration,file_name,file_type,created_at,read_at')
      .eq('client_id', me.id).eq('sender', prof.pro_id).is('read_at', null).gt('id', -1).order('id', { ascending: false }).limit(20);
    if (r.error) throw r.error;
    const s = seenId();
    return (r.data || []).filter(m => m.id > s && !m.read_at && m.sender === prof.pro_id && m.sender_type !== 'ai' && m.kind !== 'welcome' && !/^plan\//.test(m.file_type || '')).reverse();
  }
  let coachP = null, box = null, running = false, again = false;
  async function coach() {
    const { sb, prof } = dc(); if (coachP && coachP.id === prof.pro_id && coachP.name) return coachP;
    try { const r = await sb.from('profiles').select('id,name,avatar_url,prefs').eq('id', prof.pro_id).maybeSingle(); coachP = r.data || { id: prof.pro_id }; } catch (e) { coachP = { id: prof.pro_id }; }
    return coachP;
  }
  function close() { if (box) { const b = box; box = null; b.remove(); } }
  const swap = () => { if (box) { box.__swap = true; close(); } };
  function paint(c, L) {
    if (!document.getElementById('mpuCss')) { const s = document.createElement('style'); s.id = 'mpuCss'; s.textContent = css; document.head.appendChild(s); }
    const nm = c.name || 'Il tuo coach', av = c.avatar_url || (c.prefs || {}).avatar_url || '', V = L.slice(-3), more = L.length - V.length;
    const o = document.createElement('div'); o.className = 'mpuO'; o.dataset.nosearch = ''; o.dataset.noelcolor = ''; o.dataset.nocn = ''; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Messaggio del coach');
    o.innerHTML = `<div class="mpuB"><div class="mpuT" data-cp="open"><div class="mpuH">${av && /^(https?:|data:)/.test(av) ? `<img src="${esc(av)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : `<span class="mpuA">${esc(nm.trim()[0] || 'C')}</span>`}<span><b>${esc(nm.split(' ')[0] === 'Il' ? nm : nm.split(' ')[0])} ti ha scritto</b><small>${L.length === 1 ? 'Nuovo messaggio dal tuo coach' : L.length + ' nuovi messaggi dal tuo coach'}</small></span></div>
      ${more > 0 ? `<p class="mpuN">${more === 1 ? 'Un messaggio precedente' : more + ' messaggi precedenti'} in chat</p>` : ''}${V.map(m => `<div class="mpuM">${txt(m)}<small>${esc(when(m.created_at))}</small></div>`).join('')}</div>
      <div class="mpuF"><button type="button" class="btn" data-cp="open">Apri la chat e rispondi</button><button type="button" class="chip" data-cp="x" data-close>Chiudi</button></div></div>`;
    return o;
  }
  // solo ad app già aperta: mai sopra a chi sta scrivendo, registrando o ha una finestra aperta
  const occupied = () => { const a = document.activeElement; if (a && (a.isContentEditable || a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|range|submit)$/.test(a.type)))) return true;
    return !!document.querySelector('.vcO,.tr-ov,.plO,.pl-ov,.xo,.dyO,.accS,[data-bn-overlay]'); };
  const before = () => (window.STARFIT && STARFIT.busy && STARFIT.busy()) || (window.DCNEWS && DCNEWS.busy()) || (!window.DCNEWS && document.readyState === 'loading') || (window.PLANMSG && PLANMSG.busy && PLANMSG.busy()) || !!document.querySelector('.pvO[aria-label="Privacy e consensi"]');
  async function turn(live) { // aspetta il proprio turno
    for (;;) { if (!isClient()) return false; if (!before() && !(live && occupied()) && !document.hidden) return true; await sleep(250); }
  }
  async function run(live) {
    if (!await turn(live)) return;
    if (window.PLANMSG) { await PLANMSG.check(); if (!await turn(live)) return; }
    let L = null; for (let i = 0; i < 3 && !L; i++) { try { L = await fetchNew(); } catch (e) { await sleep(3000 * (i + 1)); } }
    if (!L || !L.length || !isClient()) return;
    const top = L[L.length - 1].id;
    if (chatOpen()) return markSeen(top); // li sta già leggendo
    const c = await coach(); if (!await turn(live)) return;
    if (chatOpen()) return markSeen(top);
    if (box && box.__top === top) return;
    swap(); // arrivato un altro messaggio mentre il pop-up era aperto: si aggiorna
    const o = box = paint(c, L), pid = dc().prof.pro_id; o.__top = top; o.__me = dc().me.id; document.body.appendChild(o);
    // «visto» solo quando lo chiude o lo apre: se ricarica con il pop-up davanti, lo ritrova
    new MutationObserver((_, ob) => { if (o.isConnected) return; ob.disconnect(); if (box === o) { box = null; } if (!o.__swap) markSeen(top); }).observe(document.body, { childList: true });
    o.addEventListener('click', e => { if (e.target === o) return close(); if (e.target.closest('.mpuM a[href]')) return; const b = e.target.closest('[data-cp]'); if (!b) return;
      close(); if (b.dataset.cp === 'open') { if (window.chatOpen) window.chatOpen(pid); else location.hash = '#messaggi'; } });
  }
  async function check(live) {
    if (!isClient()) return; if (running) { again = true; return; }
    running = true; try { do { again = false; await run(live); live = true; } while (again); } catch (e) { console.warn('[coachpop]', e); } finally { running = false; }
  }
  window.COACHPOP = { check, close, busy: () => !!box };
  addEventListener('dc-auth', () => { if (box && box.__me !== (dc().me || {}).id) swap(); setTimeout(check, 600); });
  addEventListener('dc-msg-in', () => check(true));                       // messaggio arrivato adesso (chat.js)
  addEventListener('hashchange', () => { if (!box) check(true); else if (chatOpen()) close(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !box) check(); });
  // riserva se il collegamento in tempo reale cade: il numero dei non letti (nbadge.js) è salito
  let last = null; setInterval(() => { const n = window.NB && NB.msgPair ? +NB.msgPair.total || 0 : 0; if (last != null && n > last && !document.hidden) check(true); last = n; }, 5000);
  if (window.DC) setTimeout(check, 600);
})();
