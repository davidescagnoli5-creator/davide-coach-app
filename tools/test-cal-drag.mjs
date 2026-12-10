// Test trascinamento appuntamenti in Agenda (Pointer Events, come Google Calendar).
// Esegui: node tools/test-cal-drag.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const cv = readFileSync(new URL('../web/calview.js', import.meta.url), 'utf8');
const gc = readFileSync(new URL('../supabase/functions/gcal/index.ts', import.meta.url), 'utf8');

// 1) Pointer Events unificati: niente più listener touch/mouse separati (causa del mancato spostamento)
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) assert(cv.includes(`document.addEventListener('${t}'`), `listener ${t} assente`);
for (const t of ['touchstart', 'touchmove', 'mousedown', 'mousemove', 'mouseup']) assert(!cv.includes(`addEventListener('${t}'`), `vecchio listener ${t} ancora presente`);
assert(cv.includes('setPointerCapture'), 'pointer capture assente: i movimenti fuori dall\'evento si perderebbero');
assert(cv.includes('touch-action:none'), 'touch-action:none assente: il browser prenderebbe il gesto per lo scroll e cancellerebbe il trascinamento');

// 2) soglie: mouse trascina subito (>5px), touch long-press ~330ms con tolleranza 14px, resize 220ms
assert(cv.includes('const LONGPRESS = 330, LONGPRESS_RESIZE = 220, MOVE_MOUSE = 5, MOVE_TOUCH = 14'), 'soglie di attivazione cambiate');
assert(cv.includes('if (!D.touch) { if (dist > MOVE_MOUSE) dGo(p); return; }'), 'mouse: il trascinamento deve partire al movimento, senza attesa');
assert(cv.includes('D.t = setTimeout(() => dGo(pt(ev)), resize ? LONGPRESS_RESIZE : LONGPRESS)'), 'touch: long-press assente');
assert(cv.includes("D.src.classList.add('cvPress')"), 'feedback visivo di pressione prolungata assente');

// 3) swipe rapido touch prima del long-press = scroll della griglia (non trascinamento, non click)
assert(cv.includes('if (D.scroll) {'), 'ramo scroll touch assente');
assert(cv.includes('sc.scrollTop += dyy'), 'lo swipe non scorre la griglia oraria');
assert(cv.includes('if (scrolled > 6) D.quiet = Date.now();'), 'dopo uno scroll il click deve essere soppresso (niente editor a sorpresa)');

// 4) snap a 15 minuti e resize dal bordo basso (zona 14px, minimo 15 minuti)
assert(cv.includes('Math.round(top / HH * 4) * 15'), 'snap 15 minuti assente nello spostamento');
assert(cv.includes("Math.round((p.y - r.top) / HH * 4) * 15"), 'snap 15 minuti assente nel resize');
assert(cv.includes('p.y > r.bottom - 14'), 'zona resize bordo basso non a 14px');
assert(cv.includes('m = Math.max(sMin + 15,'), 'durata minima 15 minuti nel resize assente');

// 5) revert su errore di salvataggio (spostamento e resize)
assert((cv.match(/Object\.assign\(e, old\); draw\(\); toast\('Non spostato:/g) || []).length >= 2, 'revert su errore di spostamento assente');
assert(cv.includes("e.e = old; draw(); toast('Durata non aggiornata:"), 'revert su errore di resize assente');

// 6) ricorrenti Google: scelta "solo questo evento o tutta la serie", serie spostata per delta lato server
assert(cv.includes('Vuoi spostare solo questo evento o tutta la serie?'), 'dialogo serie/occorrenza assente');
assert(cv.includes("data-all>Tutta la serie</button>") && cv.includes('data-one>Solo questo evento</button>'), 'opzioni serie/occorrenza assenti');
assert(cv.includes('{ shiftMs: +t.s - +old.s }'), 'spostamento serie per delta assente lato client');
assert(cv.includes('{ endShiftMs: +ne - +old }'), 'resize serie per delta assente lato client');
assert(gc.includes('b.event.shiftMs != null || b.event.endShiftMs != null'), 'il server non gestisce shiftMs/endShiftMs');
assert(gc.includes('const shiftT = (t: any, ms: number)'), 'shiftT assente lato server');

// 7) writable: server manda il flag (calendario principale e calendario dell'app inclusi), client lo usa con fallback
assert(gc.includes("writable: c.accessRole === 'owner' || c.accessRole === 'writer' || !!c.primary"), 'flag writable assente nella lista calendari');
assert(gc.includes('if (c.id === L.calendar_id) c.writable = true;'), 'calendario dell\'app non marcato writable');
assert(gc.includes("if (!writable(c) && c.id !== L.calendar_id) return J({ error: 'questo calendario è in sola lettura' }, 403);\n    const series"), 'event_patch senza eccezione per il calendario dell\'app');
const m = cv.match(/const gWritable = c => [^;]+;/);
assert(m, 'gWritable non trovata');
const gWritable = eval('(' + m[0].replace('const gWritable = ', '').replace(/;$/, '') + ')');
assert(gWritable({ accessRole: 'owner' }) === true, 'owner deve essere writable');
assert(gWritable({ accessRole: 'reader', primary: true }) === true, 'calendario principale deve essere writable');
assert(gWritable({ accessRole: 'reader' }) === false, 'reader non principale deve restare in sola lettura');
assert(gWritable({ writable: true, accessRole: 'reader' }) === true, 'flag writable del server deve vincere');
assert(gWritable(null) === false, 'calendario assente non writable');

// 8) appuntamenti dell'app spostabili dal coach: riga appointments + copia Google
assert(cv.includes("(e.k === 'app' && isPro())"), 'canMove non include gli appuntamenti app per il coach');
assert(cv.includes("sb.from('appointments').update({ starts_at: ns.toISOString(), ends_at: ne2.toISOString() })"), 'aggiornamento appointments assente');
assert(cv.includes('gcalId: a.gcal_id'), 'gcal_id non conservato sull\'evento app');
assert(cv.includes('class="cvE${canMove(e._o) ? \' cvMov\' : \'\'}"'), 'classe cvMov (cursore grab) assente nella griglia');

// 9) viste: target copre griglia oraria, celle mese e riga tutto-il-giorno; annulla con Esc
assert(cv.includes("el.closest('.cvW [data-col]')"), 'target griglia oraria assente');
assert(cv.includes("el.closest('.cvW [data-day].cvC, .cvW [data-adday]')"), 'target mese/tutto-il-giorno assente');
assert(cv.includes("if (ev.key === 'Escape' && D.on) dEnd(true)"), 'annullamento con Esc assente');

console.log('test-cal-drag: OK');
