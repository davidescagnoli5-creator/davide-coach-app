/* Home del cliente: "La tua situazione" in un colpo d'occhio, in cima a Oggi. Ogni riquadro porta alla sezione completa. */
(() => {
const view = document.getElementById('v-oggi'); if (!view) return;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const box = document.createElement('div'); box.id = 'hmBox'; box.setAttribute('data-sec', 'panoramica'); box.setAttribute('data-sec-l', 'La tua situazione'); box.hidden = true;
const sub = view.querySelector('p.sub'); (sub || view.querySelector('h1') || view.firstChild).after(box);
const st = document.createElement('style');
st.textContent = `#hmBox{margin:4px 0 18px}#hmBox h2{font-size:18px;margin:0 0 10px}
.hm-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
.hm-t{display:flex;flex-direction:column;gap:2px;text-align:left;border:1px solid var(--line);border-radius:16px;padding:12px 14px;background:var(--bg);color:inherit;text-decoration:none;min-height:92px;cursor:pointer;position:relative}
.hm-t:hover{border-color:var(--blu)}.hm-t .i{font-size:22px;line-height:1}.hm-t b{font-size:15px;margin-top:4px}.hm-t small{color:var(--mut);font-size:13px;line-height:1.3}
.hm-t.hot{border:2px solid var(--blu);background:var(--ice)}.hm-t .n{position:absolute;top:10px;right:10px;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:99px;min-width:24px;height:24px;display:grid;place-items:center;font-size:13px;font-weight:800;padding:0 7px}
.hm-new{display:flex;gap:12px;align-items:center;border-radius:16px;padding:14px 16px;background:var(--blu);color:var(--tx-onacc,#fff);margin-bottom:12px;cursor:pointer;text-decoration:none}
.hero.hmIn #hmBox{grid-column:1/-1;order:3;margin:6px 0 0}.hero.hmIn #stage{order:1}.hero.hmIn>[data-lay="oggiK"]{order:2}
@media(max-width:600px){.hero.hmIn #hmBox{order:2}.hero.hmIn>[data-lay="oggiK"]{order:3}.hero.hmIn .cvb{height:min(52vh,420px)}.hero.hmIn .hm-g{grid-template-columns:repeat(auto-fit,minmax(min(128px,100%),1fr))}.hm-t{min-width:0;overflow-wrap:anywhere}}
.stbot.hmFold{display:none}.stbot.hmFold.hmOpen{display:flex}
.hmAvB{position:absolute;right:12px;bottom:12px;z-index:5;border:0;border-radius:99px;padding:9px 14px;font-weight:800;background:color-mix(in srgb,var(--bg) 92%,transparent);color:var(--tx-body,var(--ink));cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.stbot.hmOpen~.hmAvB{position:static;margin:0 16px 16px;align-self:flex-start}
.hm-new b{display:block;font-size:16px}.hm-new small{opacity:.9;font-size:13px}.hm-new .i{font-size:28px}`;
st.textContent += st.textContent.replace(/#(hmBox|stage)\b/g, '[data-snap-id="$1"]'); // r358: stessa forma nella copia mostrata all'apertura (perf.js)
document.head.appendChild(st);
const dc = () => window.DC || {};
const fmt = d => new Date(d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
const n0 = r => (r && r.data) || [];
let busy = false;
async function draw() {
  const { sb, me, prof } = dc();
  const h1 = document.getElementById('oH');
  if (!sb || !me || !prof || prof.role === 'pro' || !prof.pro_id) { if (h1 && /Marco/.test(h1.textContent)) h1.textContent = saluto(); box.hidden = true; return; }
  /* saluto subito dal profilo caricato, prima delle query: mai un nome di esempio o di un altro utente */
  if (h1) { const nm0 = String(prof.name || '').trim().split(/\s+/)[0] || ''; const t0 = saluto() + (nm0 ? ' ' + nm0 : ''); if (!h1.textContent.startsWith(t0)) h1.textContent = t0; }
  /* apertura istantanea: l'ultima Home vista (IndexedDB) compare subito, quella aggiornata arriva in sottofondo */
  const ck = 'home:' + me.id;
  if (window.SWR && (box.hidden || !box.innerHTML)) { try { const c = await window.SWR.get(ck); if (c && c.html && box.hidden && dc().me && dc().me.id === me.id) { box.innerHTML = c.html; box.hidden = false; head(prof, c.wn ? [{ name: c.wn }] : [], null, c.kcal ? { kcal: c.kcal } : null); } } catch (e) {} }
  if (busy) return; busy = true;
  try {
    const safe = p => p.then(r => r, e => ({ data: null, error: e || 'rete' }));
    const [msg, wk, lg, mp, sp, fa, po] = await Promise.all([
      safe(sb.from('messages').select('id,read_at,sender').eq('client_id', me.id).neq('sender', me.id).is('read_at', null).limit(99)),
      safe(sb.from('workouts').select('id,name,items,weeks,start_date,cycle').eq('client_id', me.id).eq('archived', false).order('pos')),
      safe(sb.from('workout_logs').select('name,done_at').eq('client_id', me.id).order('done_at', { ascending: false }).limit(1)),
      safe(sb.from('meal_plans').select('plan').eq('client_id', me.id).maybeSingle()),
      safe(sb.from('supp_plans').select('plan').eq('client_id', me.id).maybeSingle()),
      safe(sb.from('form_assign').select('id,title,status,period_key,cadence').eq('client_id', me.id).neq('status', 'done')),
      safe(sb.from('posts').select('id,title,created_at').eq('pro_id', prof.pro_id).order('created_at', { ascending: false }).limit(20))
    ]);
    // server lento o non raggiungibile: resta l'ultima Home vista invece di «Nessuna scheda» / «Piano non assegnato» falsi
    if ([wk, mp, sp, fa].some(r => r && r.error) && !box.hidden && box.innerHTML) return;
    const seen = localStorage.getItem('boardSeen:' + me.id) || '';
    const newPosts = n0(po).filter(p => p.created_at > seen);
    const Wall = n0(wk), last = n0(lg)[0], P = mp.data && mp.data.plan, S = sp.data && sp.data.plan, F = n0(fa).filter(a => a.status !== 'done' && !a.period_key), CK = n0(fa).filter(a => a.status !== 'done' && a.period_key && (!window.COMPITI || window.COMPITI.isPending(a))), M = n0(msg);
    /* coerenza con Allenamento/compiti: conta solo il programma in corso (start_date + weeks); concluso/futuro non è "da fare oggi" */
    const t0 = new Date(); t0.setHours(12,0,0,0);
    const W = Wall.filter(w => { if (!w.start_date) return true; const st = new Date(String(w.start_date).slice(0,10)+'T12:00:00'); const days = Math.floor((t0-st)/864e5); return days >= 0 && Math.floor(days/7) < Math.max(1, w.weeks|0); });
    const wDone = !W.length && Wall.some(w => w.start_date && Math.floor((t0-new Date(String(w.start_date).slice(0,10)+'T12:00:00'))/864e5) >= Math.max(1,w.weeks|0)*7);
    const stale = k => { try { return !!(window.trDraftStale && trDraftStale(JSON.parse(localStorage.getItem(k) || '{}'))); } catch (e) { return false; } }; // rimasta aperta da un altro giorno: non è «In corso»
    const draft = W.find(w => Object.keys(localStorage).some(k => k.startsWith('trDraft:' + me.id + ':' + w.id) && !stale(k)));
    let draftInfo=''; if(draft){try{const k=Object.keys(localStorage).find(x=>x.startsWith('trDraft:'+me.id+':'+draft.id)&&!stale(x));const d=JSON.parse(localStorage.getItem(k)||'{}');const dn=(d.items||[]).reduce((a,x)=>a+(x.sets||[]).filter(y=>y.done).length,0),tot=(d.items||[]).reduce((a,x)=>a+(x.sets||[]).length,0);const sec=d.startedAt?Math.round((d.elapsedBase||0)+(d.pausedAt?0:(Date.now()-d.startedAt)/1000)):(d.elapsedBase||0);draftInfo=` · ${dn}/${tot} serie${sec?' · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):''} · Riprendi`}catch(e){}}
    const T = [];
    T.push({ k: 'allenamento', i: '🏋️', t: 'Allenamento', s: draft && W.some(w=>w.id===draft.id) ? `In corso: ${draft.name}${draftInfo}` : W.length ? `${W.length} ${W.length === 1 ? 'scheda' : 'schede'} del programma in corso${last ? ' · ultimo ' + fmt(last.done_at) : ''}` : wDone ? 'Programma concluso · il coach prepara il prossimo' : Wall.length ? 'Nessuna scheda attiva oggi' : 'Nessuna scheda ancora', hot: !!(draft && W.some(w=>w.id===draft.id)) });
    T.push({ k: 'nutrizione', i: '🍽️', t: 'Alimentazione', s: P ? [P.kcal ? Math.round(P.kcal) + ' kcal' : '', P.p ? `P ${Math.round(P.p)} · C ${Math.round(P.c || 0)} · G ${Math.round(P.f || 0)}` : '', (P.meals || []).length ? P.meals.length + ' pasti' : ''].filter(Boolean).join(' · ') : 'Piano non ancora assegnato' });
    T.push({ k: 'integrazione', i: '💊', t: 'Integrazione', s: S && (S.items || []).length ? S.items.slice(0, 3).map(x => x.name).join(', ') + (S.items.length > 3 ? '…' : '') : 'Nessun protocollo' });
    T.push({ k: 'messaggi', i: '💬', t: 'Messaggi', s: M.length ? `${M.length} da leggere` : 'Tutto letto', n: M.length, hot: M.length > 0 });
    T.push({ k: 'bacheca', i: '📣', t: 'Bacheca', s: newPosts.length ? newPosts[0].title : n0(po)[0] ? 'Ultimo: ' + n0(po)[0].title : 'Nessun aggiornamento', n: newPosts.length, hot: newPosts.length > 0 });
    T.push({ k: 'anamnesi', i: '📝', t: 'Questionari', s: F.length ? F.map(x => x.title).slice(0, 2).join(', ') : 'Niente da compilare', n: F.length, hot: F.length > 0 });
    if (CK.length) T.push({ k: 'checkin', i: '✅', t: 'Check-in', s: 'Da compilare per questo periodo', n: CK.length, hot: true });
    T.push({ k: 'progressi', i: '📈', t: 'Progressi', s: 'Peso, sonno, allenamento e diario' });
    T.push({ k: 'mappa', i: '🗺️', t: 'Mappa', s: 'Il tuo percorso e la fase attuale' });
    box.innerHTML = `${newPosts.length ? `<a class="hm-new" href="#bacheca"><span class="i">📣</span><span><b>Novità dal tuo coach: ${esc(newPosts[0].title)}</b><small>${newPosts.length > 1 ? newPosts.length + ' aggiornamenti nuovi in bacheca' : 'Tocca per leggerlo in bacheca'}</small></span></a>` : ''}
      <h2>La tua situazione</h2><div class="hm-g">${T.map(x => `<a class="hm-t ${x.hot ? 'hot' : ''}" href="#${x.k}"><span class="i">${x.i}</span><b>${x.t}</b><small>${esc(x.s)}</small>${x.n ? `<span class="n">${x.n}</span>` : ''}</a>`).join('')}</div>`;
    box.hidden = false;
    head(prof, W, last, P);
    if (window.SWR) window.SWR.set(ck, { html: box.innerHTML, wn: W[0] ? W[0].name : '', kcal: P && P.kcal ? P.kcal : 0 });
    if (window.REMIND && REMIND.tile) REMIND.tile();
    if (window.SEGNATO) SEGNATO.tile();
  } finally { busy = false; }
}
/* intestazione vera (nome e data di oggi) e immagine del cliente in alto, prima del riepilogo */
const saluto = () => { const h = new Date().getHours(); return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera'; };
function head(prof, W, last, P) {
  const nm = String(prof.name || '').trim().split(/\s+/)[0] || '';
  const h1 = document.getElementById('oH'), sub = view.querySelector('p.sub');
  const rec = (h1.textContent.match(/recupero [a-zà ]+/i) || [])[0];
  const t = `${saluto()}${nm ? ' ' + nm : ''}${rec && !document.getElementById('oDemo')?.offsetParent ? ', oggi ' + rec.toLowerCase() : ''}`;
  if (h1.textContent !== t) h1.textContent = t;
  const d = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const next = W[0] ? W[0].name : ''; const kc = P && P.kcal ? Math.round(P.kcal).toLocaleString('it-IT') + ' kcal' : '';
  const st = d.charAt(0).toUpperCase() + d.slice(1) + '.' + (next || kc ? ` Oggi: ${[next, kc].filter(Boolean).join(' + ')}.` : '');
  if (sub && sub.textContent !== st) sub.textContent = st;
  // immagine del corpo in alto, riepilogo subito sotto (su telefono), strumenti dell'avatar dietro un tasto
  const hero = view.querySelector('.hero'), stage = document.getElementById('stage');
  if (hero && stage && box.parentNode !== hero) { hero.insertBefore(box, stage.nextSibling); hero.classList.add('hmIn'); }
  const bot = stage && stage.querySelector('.stbot');
  if (bot && !document.getElementById('hmAv')) {
    bot.classList.add('hmFold'); const b = document.createElement('button'); b.type = 'button'; b.id = 'hmAv'; b.className = 'hmAvB'; b.textContent = '✎ La tua immagine';
    b.onclick = () => { const o = bot.classList.toggle('hmOpen'); b.textContent = o ? '× Chiudi' : '✎ La tua immagine'; }; stage.appendChild(b);
  }
}
window.HOMEDRAW = draw;
addEventListener('dc-auth', draw);
addEventListener('dc-forms', () => draw()); // r145: questionario appena inviato
addEventListener('hashchange', () => { if (location.hash === '#oggi' || location.hash === '') draw(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && (location.hash === '#oggi' || location.hash === '')) draw(); });
if (window.DC) draw();
})();
