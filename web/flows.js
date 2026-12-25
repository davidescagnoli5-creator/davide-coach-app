/* Automazioni costruibili dal coach, con vista a mappa (step 18: supabase/flows.sql + Edge Function "flows").
   Un flusso = innesco + passi in colonna (attesa, messaggio, questionario, azione per il coach, nota, tipologia,
   condizione con rami Sì/No). Si apre dentro Automazioni (coachpro.js chiama FLOWS.draw); gli esempi fissi restano. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  async function q(p) { try { const r = await p; return r.error ? null : r.data; } catch (e) { return null; } }
    function flConfirm(msg, okLabel) { // conferma in-app: il confirm() nativo in alcune sessioni viene annullato in automatico
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'plO'; o.innerHTML = `<div class="plB"><h2>Confermi?</h2><p>${esc(msg)}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" data-c="no">Annulla</button><button type="button" class="btn" data-c="ok" style="background:#c62828;border-color:#c62828">${esc(okLabel || 'Elimina')}</button></div></div>`; document.body.appendChild(o);
      o.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (e.target === o) { o.remove(); return res(false); } if (!b) return; o.remove(); res(b.dataset.c === 'ok'); });
    });
  }
  async function w(p) { const r = await p; if (r.error) throw r.error; return r.data; }
  const CP = () => window.COACHPRO || {};
  const DD = () => (CP().data && CP().data()) || { cl: [], forms: [], groups: [], members: [] };
  const nm = id => (DD().cl.find(c => c.id === id) || {}).name || 'Cliente';
  const fmtDT = d => new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const clone = o => JSON.parse(JSON.stringify(o));

  const TRIG = {
    manual: ['Avvio a mano', 'Lo fai partire tu, per i clienti che scegli.'],
    new_client: ['Nuovo cliente', 'Quando un cliente si iscrive con il tuo link.'],
    birthday: ['Compleanno', 'Il giorno del compleanno del cliente.'],
    workout_done: ['Allenamento completato', 'Ogni volta che il cliente chiude un allenamento.'],
    form_done: ['Questionario compilato', 'Quando il cliente compila un questionario (tutti o uno preciso).'],
    photo_added: ['Foto progressi caricate', 'Quando il cliente carica nuove foto.'],
    inactive: ['Cliente sparito', 'Nessun allenamento, diario o messaggio da N giorni.', 7],
    never_started: ['Cliente mai partito', 'N giorni dopo l\'iscrizione senza allenamenti né diario.', 3],
    program_end: ['Programma in scadenza', 'N giorni prima della fine di una scheda a settimane.', 5],
    sub_end: ['Abbonamento in scadenza', 'N giorni prima della fine dell\'abbonamento.', 7]
  };
  const NODE = {
    msg: ['Messaggio', '💬', 'Scrive al cliente in chat a nome tuo.'],
    wait: ['Attesa', '⏳', 'Aspetta prima del passo successivo.'],
    form: ['Questionario', '📋', 'Assegna un questionario (scadenza 3 giorni).'],
    task: ['Azione per te', '✅', 'Ti crea un\'azione da fare sulla scheda del cliente.'],
    note: ['Nota in scheda', '📝', 'Scrive un evento nello storico del cliente.'],
    tag: ['Cambia tipologia', '🏷️', 'Imposta la tipologia del cliente.'],
    if: ['Condizione', '🔀', 'Divide il percorso in Sì e No.'],
    voice: ['Messaggio vocale', '🎙️', 'Manda al cliente un vocale registrato da te.'],
    ai: ['Messaggio scritto dall\'AI', '✨', 'L\'AI scrive un messaggio personale sui dati del cliente seguendo le tue istruzioni.']
  };
  const COND = {
    workout_in: ['ha fatto almeno N allenamenti negli ultimi X giorni', 1],
    diary_in: ['ha compilato il diario almeno N giorni negli ultimi X giorni', 1],
    replied: ['ha scritto in chat negli ultimi X giorni'],
    form_done: ['ha compilato un questionario negli ultimi X giorni'],
    ctype: ['ha la tipologia…'],
    sub_active: ['ha un abbonamento attivo'],
    has_plan: ['ha un piano alimentare'],
    msg_contains: ['ha scritto in chat una di queste parole negli ultimi X giorni'],
    ai_decide: ['secondo l\'AI, leggendo gli ultimi X giorni…']
  };
  const NEW = {
    msg: () => ({ t: 'msg', text: 'Ciao {nome}, ' }), wait: () => ({ t: 'wait', days: 1, hours: 0 }), form: () => ({ t: 'form', form_id: (DD().forms[0] || {}).id || '' }),
    task: () => ({ t: 'task', text: 'Chiamare {nome}', due_days: 1 }), note: () => ({ t: 'note', text: '' }), tag: () => ({ t: 'tag', ctype: '' }),
    if: () => ({ t: 'if', cond: { type: 'replied', days: 3 }, yes: [], no: [] }),
    voice: () => ({ t: 'voice', audio: '', mime: '', dur: 0 }),
    ai: () => ({ t: 'ai', prompt: 'Scrivi a {nome} due righe sui suoi allenamenti di questa settimana e chiedigli come si sente.', fallback: 'Ciao {nome}, come sta andando questa settimana?', mode: 'send' })
  };
  const firstForm = () => (DD().forms[0] || {}).id || '';
  const EX = [
    ['Accoglienza nuovo cliente', 'Benvenuto, anamnesi, promemoria se non la compila, e un\'azione per te.', () => ({ type: 'new_client' }), () => [
      { t: 'msg', text: 'Ciao {nome}, benvenuto! Da oggi mi trovi qui in chat. Il primo passo è l\'anamnesi: te la mando tra poco.' }, { t: 'wait', days: 0, hours: 2 },
      { t: 'form', form_id: firstForm() }, { t: 'wait', days: 3, hours: 0 },
      { t: 'if', cond: { type: 'form_done', days: 4 }, yes: [{ t: 'msg', text: 'Grazie {nome}, ho ricevuto l\'anamnesi. Entro 48 ore preparo il tuo piano.' }, { t: 'task', text: 'Preparare piano e scheda per {nome}', due_days: 2 }],
        no: [{ t: 'msg', text: '{nome}, mi manca ancora l\'anamnesi: senza quella non posso partire. Ci metti 10 minuti.' }, { t: 'task', text: 'Sentire {nome}: anamnesi non compilata', due_days: 1 }] }]],
    ['Recupero cliente sparito', 'Messaggio dopo 7 giorni di silenzio; se non risponde in 2 giorni ti ricorda di chiamarlo.', () => ({ type: 'inactive', days: 7 }), () => [
      { t: 'msg', text: 'Ciao {nome}, è qualche giorno che non ti sento. Tutto bene? Scrivimi due righe su come sta andando.' }, { t: 'wait', days: 2, hours: 0 },
      { t: 'if', cond: { type: 'replied', days: 2 }, yes: [{ t: 'note', text: 'Ha risposto al messaggio di recupero' }], no: [{ t: 'task', text: 'Chiamare {nome}: sparito e non risponde', due_days: 0 }, { t: 'tag', ctype: 'Da recuperare' }] }]],
    ['Complimenti dopo l\'allenamento', 'Due ore dopo ogni allenamento chiuso, un messaggio di rinforzo.', () => ({ type: 'workout_done' }), () => [
      { t: 'wait', days: 0, hours: 2 }, { t: 'msg', text: 'Grande {nome}, allenamento registrato 💪 Com\'è andata? Se un esercizio ti ha dato fastidio dimmelo.' }]],
    ['Rinnovo abbonamento', '7 giorni prima della scadenza propone il rinnovo; se dopo 4 giorni non è rinnovato, azione per te.', () => ({ type: 'sub_end', days: 7 }), () => [
      { t: 'msg', text: 'Ciao {nome}, il tuo pacchetto scade tra una settimana. Vuoi continuare? Ti preparo già il prossimo blocco.' }, { t: 'wait', days: 4, hours: 0 },
      { t: 'if', cond: { type: 'sub_active' }, yes: [], no: [{ t: 'task', text: 'Rinnovo di {nome} da chiudere', due_days: 0 }] }]],
    ['Foto progressi', 'Quando arrivano foto nuove ti crea l\'azione di guardarle e rispondere.', () => ({ type: 'photo_added' }), () => [
      { t: 'task', text: 'Guardare le foto di {nome} e rispondere', due_days: 1 }, { t: 'msg', text: 'Foto ricevute {nome}, grazie! Le guardo e ti rispondo entro domani.' }]]
  ];

  document.head.insertAdjacentHTML('beforeend', `<style>
#flBox .flC{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--bg)}
.flPn .chip.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
#flBox .flC .g{flex:1;min-width:180px;display:grid;gap:2px}#flBox .flC small{color:var(--mut)}
.flOn{display:inline-block;width:8px;height:8px;border-radius:50%;background:#9aa3ad;margin-right:6px}.flOn.on{background:#22a06b}
.flEd{position:fixed;inset:0;z-index:70;background:var(--bg);display:grid;grid-template-rows:auto auto minmax(0,1fr)}
.flTop{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px calc(10px);border-bottom:1px solid var(--line)}
.flTop input[data-f=name]{flex:1;min-width:160px;font-size:17px;font-weight:700;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit}
.flBar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 12px;border-bottom:1px solid var(--line);font-size:13px;color:var(--mut)}
.flCv{position:relative;overflow:hidden;background:radial-gradient(circle,color-mix(in srgb,var(--mut) 35%,transparent) 1px,transparent 1.2px) 0 0/22px 22px,var(--ice);touch-action:none;cursor:grab}
.flCv.drag{cursor:grabbing}.flCv .flIn{user-select:none;-webkit-user-select:none}
.flIn{position:absolute;left:0;top:0;transform-origin:0 0;padding:30px 40px 120px;display:flex;justify-content:center;min-width:100%}
.flL{display:flex;flex-direction:column;align-items:center}
.flN{width:230px;box-sizing:border-box;background:var(--bg);border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;cursor:pointer;box-shadow:0 2px 8px rgba(11,13,18,.06);position:relative}
.flN:hover{border-color:var(--blu)}.flN.sel{border-color:var(--blu);box-shadow:0 0 0 3px color-mix(in srgb,var(--blu) 25%,transparent)}
.flN b{display:flex;gap:6px;align-items:center;font-size:14px}.flN p{margin:4px 0 0;font-size:12.5px;color:var(--mut);overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;white-space:pre-line}
.flN.trig{background:var(--blk);color:var(--tx-onacc,#fff);border-color:var(--blk)}.flN.trig p{color:color-mix(in srgb,#fff 70%,var(--blk))}
.flN.if{border-style:dashed}.flN.end{width:auto;padding:6px 14px;border-radius:999px;cursor:default;font-size:12px;color:var(--mut)}
.flN .cnt{position:absolute;top:-9px;right:-9px;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:999px;font-size:11px;font-weight:700;padding:1px 7px}
.flK{width:2px;background:color-mix(in srgb,var(--mut) 60%,transparent);height:14px}
.flP{all:unset;cursor:pointer;width:24px;height:24px;border-radius:50%;background:var(--bg);border:1.5px solid var(--blu);color:var(--blu);display:grid;place-items:center;font-weight:800;font-size:15px;line-height:1}
.flP:hover,.flP:focus-visible{background:var(--blu);color:var(--tx-onacc,#fff)}
.flBr{display:flex;gap:26px;align-items:flex-start;position:relative;padding-top:14px}
.flBr:before{content:"";position:absolute;top:0;left:25%;right:25%;height:14px;border:2px solid color-mix(in srgb,var(--mut) 60%,transparent);border-bottom:0;border-radius:10px 10px 0 0}
.flBr>.flL{min-width:240px;padding-top:4px}
.flTg{font-size:11px;font-weight:800;letter-spacing:.06em;padding:2px 10px;border-radius:999px;background:#22a06b;color:var(--tx-onacc,#fff);margin-bottom:2px}.flTg.no{background:#e5484d}
.flMg{width:60%;height:14px;border:2px solid color-mix(in srgb,var(--mut) 60%,transparent);border-top:0;border-radius:0 0 10px 10px}
.flPn{position:absolute;right:12px;top:12px;width:min(360px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 30px rgba(11,13,18,.18);padding:14px;display:grid;gap:8px;z-index:3;cursor:auto}
.flPn h3{margin:0;font-size:16px}.flPn label{font-size:13px;color:var(--mut);display:grid;gap:4px}
.flPn :is(input,select,textarea),.flTop select,.flBar :is(input,select){border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit;font-size:15px;box-sizing:border-box;min-height:40px}
.flBar input[type=number]{width:70px}.flPn textarea{min-height:90px;resize:vertical}
.flMenu{display:grid;grid-template-columns:1fr 1fr;gap:6px}.flMenu button{all:unset;cursor:pointer;border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;display:grid;gap:2px}
.flMenu button:hover,.flMenu button:focus-visible{border-color:var(--blu);background:var(--ice)}.flMenu small{color:var(--mut);font-size:11.5px}
.flZ{position:absolute;left:12px;bottom:12px;display:flex;gap:6px;z-index:2}.flZ button{all:unset;cursor:pointer;min-width:40px;height:40px;border-radius:12px;background:var(--bg);border:1px solid var(--line);display:grid;place-items:center;font-weight:800;padding:0 8px;box-shadow:0 2px 8px rgba(11,13,18,.08)}
.flRuns{display:grid;gap:6px}.flRuns .r{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:13px}.flRuns .r small{color:var(--mut);display:block}
@media(max-width:700px){.flBar>span,.flDirty{display:none}.flTop{gap:6px;padding:8px}.flTop input[data-f=name]{flex-basis:100%;order:-1}.flTop .btn{padding:8px 12px;min-height:40px}.flPn{left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:62%}.flTop input[data-f=name]{font-size:16px}}
</style>`);

  let F = [], RUNS = [], box = null, ed = null; // ed = { f, sel: path|null, add: {list,idx}|null, z, x, y }

  async function draw(el) {
    box = el; if (!box) return; const { sb, me } = dc(); if (!sb || !me) return;
    const [fl, rr] = await Promise.all([q(sb.from('flows').select('*').eq('pro_id', me.id).order('created_at')), q(sb.from('flow_runs').select('id,flow_id,client_id,status,pos,wake_at,log,updated_at,created_at').eq('pro_id', me.id).order('updated_at', { ascending: false }).limit(500))]);
    if (!box.isConnected) box = $('flBox'); if (!box) return;
    if (fl === null) { box.innerHTML = `<h2 style="font-size:18px">I tuoi flussi</h2><div class="caBan"><span>I flussi costruiti da te si attivano con l'aggiornamento del database (step 18). Gli esempi qui sotto funzionano già.</span></div>`; return; }
    F = fl; RUNS = rr || [];
    const cnt = (id, s) => RUNS.filter(r => r.flow_id === id && r.status === s).length;
    box.innerHTML = `<h2 style="font-size:18px">I tuoi flussi</h2><p class="note">Costruisci un percorso a mappa: un evento lo fa partire, poi messaggi, attese, questionari, azioni per te e condizioni Sì/No. Il motore controlla ogni 10 minuti.</p>
      <div class="cpRow"><button class="btn" data-fl="new">+ Nuovo flusso</button><select data-fl-ex aria-label="Crea da esempio"><option value="">Crea da un esempio…</option>${EX.map((x, i) => `<option value="${i}">${esc(x[0])}</option>`).join('')}</select></div>
      <div class="cpL">${F.map(f => `<div class="flC"><div class="g"><b><span class="flOn ${f.active ? 'on' : ''}"></span>${esc(f.name)}</b><small>${esc((TRIG[(f.trigger || {}).type] || TRIG.manual)[0])}${(TRIG[(f.trigger || {}).type] || [])[2] ? ' · ' + ((f.trigger || {}).days || TRIG[f.trigger.type][2]) + ' giorni' : ''} · ${countNodes(f.steps)} passi · ${cnt(f.id, 'running')} in corso · ${cnt(f.id, 'done')} completati${cnt(f.id, 'failed') ? ' · ' + cnt(f.id, 'failed') + ' con errore' : ''}</small></div>
        <div class="ac" style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-fl="edit:${f.id}">Apri la mappa</button><button class="chip" data-fl="tog:${f.id}">${f.active ? 'Metti in pausa' : 'Attiva'}</button><button class="chip" data-fl="start:${f.id}">Avvia per…</button><button class="chip" data-fl="dup:${f.id}">Duplica</button><button class="chip" data-fl="del:${f.id}">Elimina</button></div></div>`).join('') || '<p class="note">Nessun flusso ancora. Parti da un esempio e modificalo.</p>'}</div>`;
  }
  const countNodes = L => (L || []).reduce((n, x) => n + 1 + (x.t === 'if' ? countNodes(x.yes) + countNodes(x.no) : 0), 0);

  async function save(f, patch) {
    const { sb } = dc(); const row = Object.assign({ name: f.name, trigger: f.trigger, steps: f.steps, updated_at: new Date().toISOString() }, patch || {});
    if (patch && 'active' in patch && patch.active) row.activated_at = new Date().toISOString();
    if (f.id) return w(sb.from('flows').update(row).eq('id', f.id).select().single());
    return w(sb.from('flows').insert(Object.assign({ pro_id: dc().me.id, active: false }, row)).select().single());
  }

  async function startFor(f) {
    const pick = CP().pickClients; if (!pick) return toast('Clienti non ancora caricati');
    pick('Avvia «' + f.name + '» per…', async ids => {
      const { sb, me } = dc(); const ref = 'm' + Date.now();
      await w(sb.from('flow_runs').insert(ids.map(id => ({ flow_id: f.id, pro_id: me.id, client_id: id, ref, pos: [0], status: 'running', wake_at: new Date().toISOString() }))));
      if (!f.active) { await save(f, { active: true }); }
      let ok = true; try { const r = await sb.functions.invoke('flows', { body: { action: 'run' } }); if (r.error) ok = false; } catch (e) { ok = false; }
      toast(ok ? `Partito per ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}` : 'Messo in coda: parte entro 10 minuti');
      draw(box);
    }, { chat: false, btn: 'Avvia' });
  }

  /* ---------------- editor a mappa ---------------- */
  const listOf = (steps, lp) => { let L = steps; for (let i = 0; i < lp.length; i += 2) L = L[lp[i]][lp[i + 1]]; return L; }; // lp = [i,'yes',j,'no',...]
  const nodeOf = (steps, p) => listOf(steps, p.slice(0, -1))[p[p.length - 1]];
  const posKey = p => JSON.stringify(p);

  function nodeTxt(n) {
    const D = DD();
    if (n.t === 'msg') return n.mode === 'voice' ? (n.audio ? `🎙️ Vocale di ${Math.round(+n.dur || 0)} s` + (String(n.text || '').trim() ? ' · ' + n.text : '') : '🎙️ Registra il vocale') : (n.text || '(vuoto)');
    if (n.t === 'wait') return ([n.days ? n.days + (n.days == 1 ? ' giorno' : ' giorni') : '', n.hours ? n.hours + (n.hours == 1 ? ' ora' : ' ore') : ''].filter(Boolean).join(' e ') || (n.at ? '' : 'subito')) + (n.at ? (n.days || n.hours ? ', poi ' : '') + 'alle ' + n.at : '');
    if (n.t === 'voice') return n.audio ? `Vocale di ${Math.round(+n.dur || 0)} s` : 'Registra il vocale';
    if (n.t === 'ai') return (n.mode === 'task' ? 'Bozza per te: ' : '') + (n.prompt || '(scrivi le istruzioni)');
    if (n.t === 'form') return (D.forms.find(f => f.id == n.form_id) || {}).title || 'Scegli il questionario';
    if (n.t === 'task') return (n.text || '') + (n.due_days !== '' && n.due_days != null ? ` · entro ${n.due_days} g` : '');
    if (n.t === 'note') return n.text || '(vuota)';
    if (n.t === 'tag') return n.ctype ? '→ ' + n.ctype : 'Scegli la tipologia';
    if (n.t === 'if') return condTxt(n.cond || {});
    return '';
  }
  function condTxt(c) {
    const b = (COND[c.type] || ['?'])[0];
    if (c.type === 'ai_decide') return 'Secondo l\'AI: ' + (c.question || '(scrivi la domanda)');
    if (c.type === 'msg_contains') return `Il cliente ha scritto «${c.value || '…'}» negli ultimi ${c.days || 7} giorni?`;
    return 'Il cliente ' + b.replace(/\bN\b/, c.min || 1).replace(/\bX\b/, c.days || 7).replace('…', ' «' + (c.value || '') + '»') + (c.type === 'form_done' && c.form_id ? ` («${(DD().forms.find(f => f.id == c.form_id) || {}).title || ''}»)` : '') + '?';
  }
  function trigTxt(t) { const T = TRIG[t.type] || TRIG.manual; return T[1].replace(/\bN\b/, t.days || T[2]) + (t.type === 'form_done' && t.form_id ? ` Solo «${(DD().forms.find(f => f.id == t.form_id) || {}).title || ''}».` : ''); }

  function here(p) { if (!ed.f.id) return 0; const k = posKey(p); return RUNS.filter(r => r.flow_id === ed.f.id && r.status === 'running' && posKey(r.pos) === k).length; }
  function plus(lp, i) { return `<button class="flP" data-ad='${esc(JSON.stringify([lp, i]))}' aria-label="Aggiungi un passo" title="Aggiungi un passo">+</button>`; }
  function listHtml(L, lp) {
    let h = `<div class="flK"></div>${plus(lp, 0)}`;
    L.forEach((n, i) => {
      const p = [...lp, i], sel = ed.sel && posKey(ed.sel) === posKey(p), c = here(p);
      h += `<div class="flK"></div><div class="flN ${n.t === 'if' ? 'if' : ''} ${sel ? 'sel' : ''}" data-nd='${esc(JSON.stringify(p))}' tabindex="0" role="button"><b>${NODE[n.t][1]} ${NODE[n.t][0]}</b><p>${esc(nodeTxt(n))}</p>${c ? `<span class="cnt" title="Clienti fermi qui">${c}</span>` : ''}</div>`;
      if (n.t === 'if') h += `<div class="flK"></div><div class="flBr">${['yes', 'no'].map(b => `<div class="flL"><span class="flTg ${b}">${b === 'yes' ? 'SÌ' : 'NO'}</span>${listHtml(n[b] || (n[b] = []), [...p, b])}</div>`).join('')}</div><div class="flMg"></div>`;
      h += `<div class="flK"></div>${plus(lp, i + 1)}`;
    });
    return h;
  }
  function panelHtml() {
    const f = ed.f, D = DD();
    if (ed.add) return `<div class="flPn"><h3>Aggiungi un passo</h3><div class="flMenu">${Object.keys(NODE).map(k => `<button data-nw="${k}"><b>${NODE[k][1]} ${NODE[k][0]}</b><small>${NODE[k][2]}</small></button>`).join('')}</div><button class="btn ghost" data-x="close">Annulla</button></div>`;
    if (ed.sel === 'trig') {
      const t = f.trigger; const T = TRIG[t.type] || TRIG.manual;
      return `<div class="flPn"><h3>⚡ Quando parte</h3><label>Evento<select data-tf="type">${Object.keys(TRIG).map(k => `<option value="${k}" ${k === t.type ? 'selected' : ''}>${TRIG[k][0]}</option>`).join('')}</select></label><p class="note" style="margin:0">${esc(T[1])}</p>
        ${T[2] ? `<label>Giorni (N)<input type="number" min="1" max="120" data-tf="days" value="${t.days || T[2]}"></label>` : ''}
        ${t.type === 'form_done' ? `<label>Quale questionario<select data-tf="form_id"><option value="">Tutti</option>${D.forms.map(x => `<option value="${x.id}" ${x.id == t.form_id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>` : ''}
        <p class="note" style="margin:0">Ogni cliente entra una sola volta per lo stesso evento. Gli eventi contano solo da quando attivi il flusso.</p><button class="btn ghost" data-x="close">Chiudi</button></div>`;
    }
    if (!ed.sel) return '';
    const n = nodeOf(f.steps, ed.sel); if (!n) return '';
    let fl = '';
    if (n.t === 'msg') { const vm = n.mode === 'voice';
      fl = `<div class="cpRow" style="margin:0" role="group" aria-label="Tipo di messaggio"><button class="chip ${vm ? '' : 'on'}" data-x="mtext" aria-pressed="${!vm}">💬 Testo</button><button class="chip ${vm ? 'on' : ''}" data-x="mvoice" aria-pressed="${vm}">🎙️ Vocale</button></div>` + (vm
        ? `<p class="note" style="margin:0">Registra la tua voce (massimo 90 secondi) o carica un file audio: ogni cliente che arriva qui riceve il vocale in chat.</p>
      <div class="cpRow" style="margin:0"><button class="chip" data-x="mvrec">${REC ? '■ Ferma e salva' : '● ' + (n.audio ? 'Registra di nuovo' : 'Registra')}</button><label class="chip" style="cursor:pointer">Carica file<input type="file" accept="audio/*" data-mvf hidden></label>${n.audio ? '<button class="chip" data-x="mvrm">Elimina vocale</button>' : ''}</div>
      ${n.audio ? '<audio controls preload="none" data-mvau style="width:100%"></audio>' : ''}<span class="note flVst" style="margin:0"></span>
      <label>Testo di accompagnamento (facoltativo)<textarea data-nf="text" placeholder="es. Ciao {nome}, ascolta questo vocale">${esc(n.text)}</textarea></label><p class="note" style="margin:0">Compare sotto il vocale in chat. Con i pulsanti sotto il testo inserisci nome, cognome e gli altri dati del cliente.</p>`
        : `<label>Testo del messaggio<textarea data-nf="text">${esc(n.text)}</textarea></label><p class="note" style="margin:0">Con i pulsanti sotto il testo inserisci nome, cognome e gli altri dati del cliente: all'invio diventano i suoi.</p>`); }
    if (n.t === 'wait') fl = `<div class="cpF" style="margin:0"><label>Giorni<input type="number" min="0" max="365" data-nf="days" value="${+n.days || 0}"></label><label>Ore<input type="number" min="0" max="23" data-nf="hours" value="${+n.hours || 0}"></label></div><label>All'ora (facoltativo)<input type="time" data-nf="at" value="${esc(n.at || '')}"></label><p class="note" style="margin:0">Con l'ora, dopo l'attesa parte alla prima occorrenza di quell'ora (ora italiana). Il motore controlla ogni 10 minuti: può partire qualche minuto dopo.</p>`;
    if (n.t === 'voice') fl = `<p class="note" style="margin:0">Registra la tua voce (massimo 90 secondi) o carica un file audio: ogni cliente che arriva qui riceve il vocale in chat.</p>
      <div class="cpRow" style="margin:0"><button class="chip" data-x="vrec">${REC ? '■ Ferma e salva' : '● ' + (n.audio ? 'Registra di nuovo' : 'Registra')}</button><label class="chip" style="cursor:pointer">Carica file<input type="file" accept="audio/*" data-vf hidden></label></div>
      ${n.audio ? `<audio controls preload="none" src="data:${esc(String(n.mime || 'audio/webm').split(';')[0])};base64,${n.audio}" style="width:100%"></audio>` : ''}<span class="note flVst" style="margin:0"></span>`;
    if (n.t === 'ai') fl = `<label>Cosa deve scrivere l'AI<textarea data-nf="prompt" placeholder="es. Fai i complimenti per gli allenamenti fatti e ricordagli il diario">${esc(n.prompt)}</textarea></label>
      <label>Cosa fare con il testo<select data-nf="mode"><option value="send" ${n.mode !== 'task' ? 'selected' : ''}>Invialo subito al cliente</option><option value="task" ${n.mode === 'task' ? 'selected' : ''}>Mettilo nelle mie azioni da rivedere</option></select></label>
      <label>Testo di riserva<textarea data-nf="fallback" placeholder="Usato se il cliente non ha dato il consenso AI o se l'AI non risponde">${esc(n.fallback)}</textarea></label>
      <p class="note" style="margin:0">L'AI legge chat, allenamenti e diario degli ultimi 14 giorni e scrive con il tuo tono (La mia AI). Solo per i clienti che hanno dato il consenso all'AI; per gli altri parte il testo di riserva. I segnaposto come {nome} diventano i dati del cliente.</p>`;
    if (n.t === 'form') fl = D.forms.length ? `<label>Questionario<select data-nf="form_id">${D.forms.map(x => `<option value="${x.id}" ${x.id == n.form_id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>` : '<p class="note">Crea prima un questionario nella sezione Questionari.</p>';
    if (n.t === 'task') fl = `<label>Cosa devi fare<input data-nf="text" value="${esc(n.text)}" maxlength="200"></label><label>Scadenza tra (giorni)<input type="number" min="0" max="60" data-nf="due_days" value="${n.due_days ?? ''}"></label>`;
    if (n.t === 'note') fl = `<label>Testo della nota<input data-nf="text" value="${esc(n.text)}" maxlength="200"></label>`;
    if (n.t === 'tag') fl = `<label>Nuova tipologia<input data-nf="ctype" value="${esc(n.ctype)}" maxlength="60" list="flTypes" placeholder="es. Da recuperare"></label><datalist id="flTypes">${((CP().types && CP().types()) || []).map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
    if (n.t === 'if') { const c = n.cond || (n.cond = { type: 'replied', days: 3 });
      fl = `<label>Il cliente…<select data-cf="type">${Object.keys(COND).map(k => `<option value="${k}" ${k === c.type ? 'selected' : ''}>${COND[k][0]}</option>`).join('')}</select></label>
        <div class="cpF" style="margin:0">${COND[c.type][1] ? `<label>Almeno (N)<input type="number" min="1" max="30" data-cf="min" value="${c.min || 1}"></label>` : ''}${/X/.test(COND[c.type][0]) ? `<label>Ultimi giorni (X)<input type="number" min="1" max="120" data-cf="days" value="${c.days || 7}"></label>` : ''}</div>
        ${c.type === 'msg_contains' ? `<label>Parole o frasi, separate da virgola<input data-cf="value" value="${esc(c.value)}" maxlength="200" placeholder="es. dolore, stanco, non riesco"></label>` : ''}
        ${c.type === 'ai_decide' ? `<label>Domanda per l'AI (risponde sì o no)<input data-cf="question" value="${esc(c.question)}" maxlength="300" placeholder="es. Il cliente sembra demotivato o in difficoltà?"></label><p class="note" style="margin:0">Legge chat, allenamenti e diario del periodo. Senza consenso AI del cliente va nel ramo No.</p>` : ''}
        ${c.type === 'ctype' ? `<label>Tipologia<input data-cf="value" value="${esc(c.value)}" maxlength="60"></label>` : ''}
        ${c.type === 'form_done' ? `<label>Quale questionario<select data-cf="form_id"><option value="">Qualsiasi</option>${D.forms.map(x => `<option value="${x.id}" ${x.id == c.form_id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>` : ''}
        <p class="note" style="margin:0">Se è vero il cliente prosegue nel ramo Sì, altrimenti nel ramo No. Poi i due rami si riuniscono.</p>`; }
    const L = listOf(f.steps, ed.sel.slice(0, -1)), i = ed.sel[ed.sel.length - 1];
    return `<div class="flPn"><h3>${NODE[n.t][1]} ${NODE[n.t][0]}</h3>${fl}
      <div class="cpRow" style="margin:0"><button class="chip" data-x="up" ${i ? '' : 'disabled'}>↑ Su</button><button class="chip" data-x="down" ${i < L.length - 1 ? '' : 'disabled'}>↓ Giù</button><button class="chip" data-x="copy">Duplica</button><button class="chip" data-x="rm">Elimina</button></div>
      <button class="btn ghost" data-x="close">Chiudi</button></div>`;
  }
  function paintCanvas() {
    const o = ed.el, f = ed.f;
    o.querySelector('.flIn').innerHTML = `<div class="flL"><div class="flN trig ${ed.sel === 'trig' ? 'sel' : ''}" data-nd='"trig"' tabindex="0" role="button"><b>⚡ ${esc((TRIG[f.trigger.type] || TRIG.manual)[0])}</b><p>${esc(trigTxt(f.trigger))}</p></div>${listHtml(f.steps, [])}<div class="flK"></div><div class="flN end">Fine</div></div>`;
    applyZ();
  }
  function paint() {
    const o = ed.el, f = ed.f; paintCanvas();
    o.querySelector('.flPh').innerHTML = panelHtml();
    const mva = o.querySelector('[data-mvau]'); if (mva && ed.sel && ed.sel !== 'trig') { const mn = nodeOf(f.steps, ed.sel); if (mn && mn.audio) dc().sb.storage.from('voice').createSignedUrl(mn.audio, 3600).then(r => { if (r.data && r.data.signedUrl && mva.isConnected) mva.src = r.data.signedUrl; }).catch(() => {}); }
    o.querySelector('[data-x=act]').textContent = f.active ? 'Attivo · Metti in pausa' : 'Spento · Attiva';
    o.querySelector('[data-x=act]').className = f.active ? 'btn' : 'btn ghost';
    o.querySelector('.flDirty').textContent = ed.dirty ? 'Modifiche non salvate' : (f.id ? 'Salvato' : 'Nuovo');
    applyZ();
  }
  function applyZ() { const i = ed.el.querySelector('.flIn'); i.style.transform = `translate(${ed.x}px,${ed.y}px) scale(${ed.z})`; ed.el.querySelector('.flZv').textContent = Math.round(ed.z * 100) + '%'; }
  function zoom(k, cx, cy) {
    const cv = ed.el.querySelector('.flCv'), r = cv.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 3;
    const nz = Math.min(2, Math.max(0.3, ed.z * k)); ed.x = cx - (cx - ed.x) * nz / ed.z; ed.y = cy - (cy - ed.y) * nz / ed.z; ed.z = nz; applyZ();
  }
  function fit() { const cv = ed.el.querySelector('.flCv'), i = ed.el.querySelector('.flIn'); const W = cv.clientWidth, w0 = i.scrollWidth, h0 = i.scrollHeight; ed.z = Math.min(1, Math.max(0.45, (W - 16) / w0)); ed.x = (W - w0 * ed.z) / 2; ed.y = 0; applyZ(); }

  function openEditor(f) {
    const o = document.createElement('div'); o.className = 'flEd'; o.__ocGuard = () => !!(ed && ed.dirty); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Editor del flusso');
    ed = { f: clone(f), sel: null, add: null, z: 1, x: 0, y: 0, el: o, dirty: !f.id };
    ed.f.trigger = ed.f.trigger || { type: 'manual' }; ed.f.steps = ed.f.steps || [];
    o.innerHTML = `<div class="flTop"><button class="chip" data-x="back" aria-label="Chiudi l'editor">‹ Flussi</button><input data-f="name" value="${esc(ed.f.name)}" maxlength="120" aria-label="Nome del flusso"><span class="note flDirty"></span><button class="btn ghost" data-x="act"></button><button class="btn" data-x="save">Salva</button></div>
      <div class="flBar"><span>Tocca un blocco per modificarlo, il + per aggiungere un passo. Trascina per spostarti; zoom con i tasti in basso, Ctrl+rotellina o due dita. Con l'icona del tuo assistente in alto puoi costruire o cambiare il flusso a parole.</span>${ed.f.id ? `<button class="chip" data-x="runs" style="margin-left:auto">Clienti nel flusso</button>` : ''}</div>
      <div class="flCv"><div class="flIn"></div><div class="flZ"><button data-x="zo" aria-label="Riduci">−</button><button data-x="fit" class="flZv" aria-label="Adatta allo schermo">100%</button><button data-x="zi" aria-label="Ingrandisci">+</button></div><div class="flPh"></div></div>`;
    document.body.appendChild(o); paint(); requestAnimationFrame(fit);
    const cv = o.querySelector('.flCv'); const set = () => { ed.dirty = true; o.querySelector('.flDirty').textContent = 'Modifiche non salvate'; };

    o.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.f === 'name') { ed.f.name = t.value; set(); return; }
      if (t.dataset.mvf != null) { const fl = t.files && t.files[0]; if (!fl) return; if (fl.size > 10485760) return toast('File troppo grande: massimo 10 MB'); const n = nodeOf(ed.f.steps, ed.sel); const a = new Audio(URL.createObjectURL(fl)); a.onloadedmetadata = async () => { await mvUpload(n, fl, fl.type || 'audio/mpeg', Math.round(a.duration || 0), set); }; a.onerror = async () => { await mvUpload(n, fl, fl.type || 'audio/mpeg', 0, set); }; return; }
      if (t.dataset.vf != null) { const fl = t.files && t.files[0]; if (!fl) return; if (fl.size > 1100000) return toast('File troppo grande: massimo 1 MB (circa 90 secondi)'); const n = nodeOf(ed.f.steps, ed.sel); const rd = new FileReader(); rd.onload = () => { n.audio = String(rd.result).split(',')[1]; n.mime = fl.type || 'audio/mpeg'; const a = new Audio(rd.result); a.onloadedmetadata = () => { n.dur = Math.round(a.duration || 0); repaintCanvas(); }; set(); paint(); }; rd.readAsDataURL(fl); return; }
      if (t.dataset.nf != null) { const n = nodeOf(ed.f.steps, ed.sel); const k = t.dataset.nf; n[k] = t.type === 'number' ? (t.value === '' ? '' : +t.value) : (k === 'form_id' ? +t.value : t.value); set(); repaintCanvas(); }
      if (t.dataset.tf != null) { const k = t.dataset.tf; if (k === 'type') ed.f.trigger = { type: t.value, days: TRIG[t.value][2] || undefined }; else ed.f.trigger[k] = t.value === '' ? undefined : +t.value; set(); if (k === 'type') paint(); else repaintCanvas(); }
      if (t.dataset.cf != null) { const n = nodeOf(ed.f.steps, ed.sel); const k = t.dataset.cf; if (k === 'type') n.cond = { type: t.value, days: n.cond.days || 7 }; else n.cond[k] = t.type === 'number' || k === 'form_id' ? (t.value === '' ? undefined : +t.value) : t.value; set(); if (k === 'type') paint(); else repaintCanvas(); }
    });
    const repaintCanvas = () => paintCanvas();
    o.addEventListener('click', async e => {
      const x = e.target.closest('[data-x]'), nd = e.target.closest('[data-nd]'), ad = e.target.closest('[data-ad]'), nw = e.target.closest('[data-nw]');
      if (ad) { ed.add = JSON.parse(ad.dataset.ad); ed.sel = null; paint(); return; }
      if (nw && ed.add) { const [lp, i] = ed.add; const L = listOf(ed.f.steps, lp); L.splice(i, 0, NEW[nw.dataset.nw]()); ed.sel = [...lp, i]; ed.add = null; set(); paint(); return; }
      if (nd) { const p = JSON.parse(nd.dataset.nd); ed.sel = p; ed.add = null; paint(); return; }
      if (!x) return; const k = x.dataset.x;
      if (k === 'close') { ed.sel = null; ed.add = null; paint(); }
      if (k === 'zi') zoom(1.2); if (k === 'zo') zoom(1 / 1.2); if (k === 'fit') fit();
      if (k === 'rm' || k === 'up' || k === 'down' || k === 'copy') {
        const L = listOf(ed.f.steps, ed.sel.slice(0, -1)), i = ed.sel[ed.sel.length - 1];
        if (k === 'rm') { if (L[i].t === 'if' && countNodes([L[i]]) > 1 && !await confirmBox()) return; L.splice(i, 1); ed.sel = null; }
        if (k === 'up' && i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; ed.sel = [...ed.sel.slice(0, -1), i - 1]; }
        if (k === 'down' && i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; ed.sel = [...ed.sel.slice(0, -1), i + 1]; }
        if (k === 'copy') { L.splice(i + 1, 0, clone(L[i])); ed.sel = [...ed.sel.slice(0, -1), i + 1]; }
        set(); paint();
      }
      if (k === 'save' || k === 'act') {
        const err = check(ed.f); if (err) return toast(err);
        x.disabled = true;
        try { const patch = k === 'act' ? { active: !ed.f.active } : null; const r = await save(ed.f, patch); ed.f.id = r.id; ed.f.active = r.active; ed.dirty = false; paint(); toast(k === 'act' ? (r.active ? 'Flusso attivo' : 'Flusso in pausa') : 'Flusso salvato'); draw(box); }
        catch (er) { toast('Non salvato: ' + (er.message || er)); } x.disabled = false;
      }
      if (k === 'runs') showRuns();
      if (k === 'mtext' || k === 'mvoice') { const n = nodeOf(ed.f.steps, ed.sel); n.mode = k === 'mvoice' ? 'voice' : 'text'; set(); paint(); }
      if (k === 'mvrec') recMsgVoice(nodeOf(ed.f.steps, ed.sel), set);
      if (k === 'mvrm') { const n = nodeOf(ed.f.steps, ed.sel); if (n.audio) dc().sb.storage.from('voice').remove([n.audio]).catch(() => {}); n.audio = ''; n.dur = 0; n.mime = ''; set(); paint(); }
      if (k === 'vrec') recVoice(nodeOf(ed.f.steps, ed.sel), set);
      if (k === 'back') { if (ed.dirty && !await confirmLeave()) return; o.remove(); ed = null; }
    });
    o.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-nd]')) { e.preventDefault(); e.target.click(); } if (e.key === 'Escape') { if (ed.sel || ed.add) { ed.sel = ed.add = null; paint(); } } });
    // pan + zoom
    let drag = null; const pts = new Map();
    cv.addEventListener('pointerdown', e => { if (e.target.closest('.flN,.flP,.flPn,.flZ')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (pts.size === 1) { drag = { x: e.clientX - ed.x, y: e.clientY - ed.y }; cv.classList.add('drag'); } else drag = null; });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const pa = e.pointerId === [...pts.keys()][0] ? prev : a, pb = e.pointerId === [...pts.keys()][1] ? prev : b; const d0 = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]), d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); const r = cv.getBoundingClientRect(); if (d0 > 0) zoom(d1 / d0, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); return; }
      if (drag) { ed.x = e.clientX - drag.x; ed.y = e.clientY - drag.y; applyZ(); }
    });
    const up = e => { pts.delete(e.pointerId); if (!pts.size) { drag = null; cv.classList.remove('drag'); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { if (e.target.closest('.flPn')) return; e.preventDefault(); const r = cv.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey || e.altKey) zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top); else { ed.x -= e.deltaX; ed.y -= e.deltaY; applyZ(); } }, { passive: false });
  }
  let REC = null; // registrazione del vocale di un passo
  async function recVoice(n, set) {
    if (REC) { REC.stop(); return; }
    if (!(navigator.mediaDevices && window.MediaRecorder)) return toast('Il microfono non è disponibile qui: carica un file audio');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const mr = new MediaRecorder(stream); const ch = []; const t0 = Date.now(); REC = mr; paint();
      const st = () => { const e = ed && ed.el.querySelector('.flVst'); if (e) e.textContent = REC ? 'Registro… ' + Math.round((Date.now() - t0) / 1000) + ' s' : ''; };
      const iv = setInterval(() => { st(); if (Date.now() - t0 > 90e3) mr.stop(); }, 300);
      mr.ondataavailable = e => e.data.size && ch.push(e.data);
      mr.onstop = () => { clearInterval(iv); REC = null; stream.getTracks().forEach(x => x.stop()); const b = new Blob(ch, { type: mr.mimeType || 'audio/webm' }); const rd = new FileReader();
        rd.onload = () => { n.audio = String(rd.result).split(',')[1]; n.mime = b.type; n.dur = Math.round((Date.now() - t0) / 1000); set(); if (ed) paint(); toast('Vocale salvato nel passo: ricordati di salvare il flusso'); }; rd.readAsDataURL(b); };
      mr.start();
    } catch (e) { REC = null; toast('Microfono non disponibile: ' + (e.message || e)); }
  }
  async function mvUpload(n, blob, mime, dur, set) {
    const { sb, me } = dc(); const m = String(mime || 'audio/webm').split(';')[0];
    const ext = /mp4|m4a|aac/.test(m) ? 'm4a' : /ogg/.test(m) ? 'ogg' : /mpeg|mp3/.test(m) ? 'mp3' : /wav/.test(m) ? 'wav' : 'webm';
    const path = `flows/${me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const up = await sb.storage.from('voice').upload(path, blob, { contentType: m === 'audio/m4a' ? 'audio/mp4' : m, upsert: false });
    if (up.error) return toast('Vocale non caricato: ' + up.error.message);
    if (n.audio) sb.storage.from('voice').remove([n.audio]).catch(() => {});
    n.audio = path; n.mime = m; n.dur = Math.round(+dur || 0); set(); if (ed) paint(); toast('Vocale salvato nel passo: ricordati di salvare il flusso');
  }
  async function recMsgVoice(n, set) {
    if (REC) { REC.stop(); return; }
    if (!(navigator.mediaDevices && window.MediaRecorder)) return toast('Il microfono non è disponibile qui: carica un file audio');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const mr = new MediaRecorder(stream); const ch = []; const t0 = Date.now(); REC = mr; paint();
      const st = () => { const e = ed && ed.el.querySelector('.flVst'); if (e) e.textContent = REC ? 'Registro… ' + Math.round((Date.now() - t0) / 1000) + ' s' : ''; };
      const iv = setInterval(() => { st(); if (Date.now() - t0 > 90e3) mr.stop(); }, 300);
      mr.ondataavailable = e => e.data.size && ch.push(e.data);
      mr.onstop = () => { clearInterval(iv); REC = null; stream.getTracks().forEach(x => x.stop()); const b = new Blob(ch, { type: mr.mimeType || 'audio/webm' }); mvUpload(n, b, b.type, (Date.now() - t0) / 1000, set); };
      mr.start();
    } catch (e) { REC = null; toast('Microfono non disponibile: ' + (e.message || e)); }
  }
  const confirmBox = () => flConfirm('Eliminare la condizione con tutti i passi dei due rami?');
  const confirmLeave = () => flConfirm('Ci sono modifiche non salvate. Uscire comunque?', 'Esci');
  function check(f) {
    if (!String(f.name || '').trim()) return 'Dai un nome al flusso';
    let bad = '';
    const walk = L => L.forEach(n => { if (bad) return; if (n.t === 'msg' && n.mode === 'voice' && !n.audio) bad = 'C\'è un messaggio vocale da registrare'; if (n.t === 'msg' && n.mode !== 'voice' && !String(n.text || '').trim()) bad = 'C\'è un messaggio vuoto'; if (n.t === 'form' && !n.form_id) bad = 'Scegli il questionario da inviare'; if (n.t === 'task' && !String(n.text || '').trim()) bad = 'C\'è un\'azione senza testo'; if (n.t === 'voice' && !n.audio) bad = 'C\'è un messaggio vocale da registrare'; if (n.t === 'ai' && !String(n.prompt || '').trim()) bad = 'Scrivi le istruzioni del messaggio AI'; if (n.t === 'if' && n.cond && n.cond.type === 'ai_decide' && !String(n.cond.question || '').trim()) bad = 'Scrivi la domanda per l\'AI nella condizione'; if (n.t === 'if' && n.cond && n.cond.type === 'msg_contains' && !String(n.cond.value || '').trim()) bad = 'Scrivi le parole da cercare nella condizione'; if (n.t === 'if') { walk(n.yes || []); walk(n.no || []); } });
    walk(f.steps); if (!bad && !f.steps.length) bad = 'Aggiungi almeno un passo con il +'; return bad;
  }
  function stepLabel(steps, pos) { try { const n = nodeOf(steps, pos); return n ? NODE[n.t][0] + ': ' + nodeTxt(n).slice(0, 50) : 'fine'; } catch (e) { return '–'; } }
  function showRuns() {
    const R = RUNS.filter(r => r.flow_id === ed.f.id); const o = document.createElement('div'); o.className = 'pshO'; o.style.zIndex = 80;
    const st = { running: 'in corso', done: 'completato', stopped: 'fermato', failed: 'errore' };
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Clienti nel flusso" style="max-height:80vh;overflow:auto"><b>Clienti nel flusso</b><div class="flRuns">${R.map(r => `<div class="r"><b>${esc(nm(r.client_id))}</b> · ${st[r.status] || r.status}${r.status === 'running' ? ` · prossimo passo ${new Date(r.wake_at) > new Date() ? fmtDT(r.wake_at) : 'a breve'}` : ''}
      <small>${r.status === 'running' ? 'Ora: ' + esc(stepLabel(ed.f.steps, r.pos)) : ''}</small><small>${(r.log || []).slice(-4).map(l => fmtDT(l.at) + ' ' + esc(l.r)).join('<br>')}</small>${r.status === 'running' ? `<button class="chip" data-now="${r.id}" style="margin-top:4px">Fai partire ora</button> <button class="chip" data-stop="${r.id}" style="margin-top:4px">Ferma per questo cliente</button>` : ''}</div>`).join('') || '<p>Ancora nessun cliente è entrato in questo flusso.</p>'}</div>
      <button class="btn ghost" data-x="no">Chiudi</button></div>`;
    document.body.appendChild(o);
    o.onclick = async e => { if (e.target === o || e.target.dataset.x === 'no') return o.remove();
      const nw = e.target.dataset.now; if (nw) { const { sb } = dc(); e.target.disabled = true;
        const r = await q(sb.from('flow_runs').update({ wake_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', +nw).eq('status', 'running').select());
        if (!r) { e.target.disabled = false; return toast('Non riuscito'); }
        try { await sb.functions.invoke('flows', { body: { action: 'run' } }); } catch (x) {}
        toast('Passo fatto partire ora'); await draw(box); o.remove(); showRuns(); paint(); return; }
      const s = e.target.dataset.stop; if (s) { const { sb } = dc(); const r = await q(sb.from('flow_runs').update({ status: 'stopped', updated_at: new Date().toISOString() }).eq('id', +s).select()); if (r) { const x = RUNS.find(y => y.id === +s); if (x) x.status = 'stopped'; o.remove(); showRuns(); paint(); } else toast('Non riuscito'); } };
  }

  document.addEventListener('change', e => {
    const s = e.target.closest('[data-fl-ex]'); if (!s || s.value === '') return; const x = EX[+s.value]; s.value = '';
    openEditor({ name: x[0], trigger: x[2](), steps: x[3](), active: false });
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-fl]'); if (!b) return; const [k, id] = b.dataset.fl.split(':'); const f = F.find(x => x.id === +id);
    const { sb } = dc();
    try {
      if (k === 'new') openEditor({ name: 'Nuovo flusso', trigger: { type: 'manual' }, steps: [], active: false });
      if (k === 'edit' && f) openEditor(f);
      if (k === 'tog' && f) { if (!f.active) { const er = check(f); if (er) return toast(er); } await save(f, { active: !f.active }); toast(f.active ? 'Flusso in pausa' : 'Flusso attivo'); draw(box); }
      if (k === 'dup' && f) { await save({ name: (f.name + ' (copia)').slice(0, 120), trigger: f.trigger, steps: f.steps }, { active: false }); draw(box); }
      if (k === 'del' && f) { if (!await flConfirm(`Eliminare «${f.name}»? I clienti dentro il flusso si fermano e i vocali dei passi vengono rimossi.`)) return; await w(sb.from('flows').delete().eq('id', f.id)); const audios = []; (function walk(L) { (L || []).forEach(n => { if (!n) return; if ((n.t === 'msg' && n.mode === 'voice' && n.audio) || n.t === 'voice') { if (n.audio && String(n.audio).startsWith('flows/')) audios.push(n.audio); } walk(n.yes); walk(n.no); }); })(f.steps); if (audios.length) sb.storage.from('voice').remove(audios).catch(() => {}); toast('Flusso eliminato'); draw(box); }
      if (k === 'start' && f) { const er = check(f); if (er) return toast(er); startFor(f); }
    } catch (er) { toast('Non riuscito: ' + (er.message || er)); }
  });

  // per l'assistente: legge e riscrive il flusso aperto (il coach poi salva)
  const OKN = new Set(Object.keys(NODE));
  const sane = L => (Array.isArray(L) ? L : []).filter(n => n && OKN.has(n.t)).map(n => { const x = clone(n); if (x.t === 'if') { x.cond = x.cond && COND[x.cond.type] ? x.cond : { type: 'replied', days: 3 }; x.yes = sane(x.yes); x.no = sane(x.no); } if (x.t === 'voice') { x.audio = x.audio || ''; } if (x.t === 'msg' && x.mode === 'voice') { x.audio = x.audio || ''; x.dur = +x.dur || 0; } return x; });
  function editor() {
    if (!ed || !ed.el || !ed.el.isConnected) return null;
    return { get: () => { const f = clone(ed.f); const strip = L => L.forEach(n => { if (n.t === 'voice' && n.audio) n.audio = '(registrato)'; if (n.t === 'if') { strip(n.yes || []); strip(n.no || []); } }); strip(f.steps || []); return { name: f.name, trigger: f.trigger, steps: f.steps }; },
      set: x => { const keepAudio = []; const walk = L => L.forEach(n => { if ((n.t === 'voice' || (n.t === 'msg' && n.mode === 'voice')) && n.audio) keepAudio.push(n); if (n.t === 'if') { walk(n.yes || []); walk(n.no || []); } }); walk(ed.f.steps);
        if (x.name) ed.f.name = String(x.name).slice(0, 120); if (x.trigger && TRIG[x.trigger.type]) ed.f.trigger = x.trigger;
        if (Array.isArray(x.steps)) { ed.f.steps = sane(x.steps); let i = 0; const fill = L => L.forEach(n => { const isV = n.t === 'voice' || (n.t === 'msg' && n.mode === 'voice'); if (isV && (!n.audio || n.audio === '(registrato)') && keepAudio[i]) Object.assign(n, { audio: keepAudio[i].audio, mime: keepAudio[i].mime, dur: keepAudio[i++].dur }); else if (isV && n.audio === '(registrato)') n.audio = ''; if (n.t === 'if') { fill(n.yes); fill(n.no); } }); fill(ed.f.steps); }
        ed.sel = null; ed.add = null; ed.dirty = true; const dd = ed.el.querySelector('.flDirty'); if (dd) dd.textContent = 'Modifiche non salvate'; const inp = ed.el.querySelector('[data-f=name]'); if (inp) inp.value = ed.f.name; paint(); requestAnimationFrame(fit); } };
  }
  const kinds = () => ({ passi: Object.fromEntries(Object.entries(NODE).map(([k, v]) => [k, v[0] + ': ' + v[2]])), forma: { msg: '{t:"msg",text} oppure vocale {t:"msg",mode:"voice",text:"testo di accompagnamento facoltativo"} (il coach registra poi la voce)', wait: '{t:"wait",days,hours,at:"HH:MM" facoltativo}', form: '{t:"form",form_id}', task: '{t:"task",text,due_days}', note: '{t:"note",text}', tag: '{t:"tag",ctype}', if: '{t:"if",cond:{type,days,min,value,question,form_id},yes:[],no:[]}', voice: '{t:"voice"} (il coach registra poi la voce)', ai: '{t:"ai",prompt,fallback,mode:"send"|"task"}' },
    condizioni: Object.fromEntries(Object.entries(COND).map(([k, v]) => [k, v[0]])), inneschi: Object.fromEntries(Object.entries(TRIG).map(([k, v]) => [k, v[0] + ': ' + v[1]])), questionari: DD().forms.map(f => ({ id: f.id, title: f.title })), segnaposto: '{nome}, {cognome}, {nome_completo}, {eta}, {peso}, {altezza}, {scadenza} (abbonamento), {coach}, {coach_nome}, {oggi}, {giorno}: diventano i dati del cliente all\'invio' });
  window.FLOWS = { draw, editor, kinds, _ex: EX, _cond: condTxt };
  // coachpro può aver disegnato Automazioni prima che questo file fosse caricato
  const fb = $('flBox'); if (fb && !fb.childElementCount) draw(fb);
})();
