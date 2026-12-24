/* Guard statico r304nd (niente browser: verifica sorgente).
   Eliminazione singolo commento proprio nelle note esercizio:
   - UI train.js: tasto Elimina solo sender = utente corrente (mai marcatore
     [correzione archiviata]), conferma, delete Supabase per id+sender,
     verifica righe restituite, rilettura thread/badge.
   - Dave (assist.js + api/_assist.mjs): azione note_delete mirata per ID da
     DATI.note_esercizio (solo sender = professionista), conferma sempre,
     verifica sender prima, delete id+sender, rilettura dopo.
   - Popup news r304nd audience both, punti pro/client separati.
   - Policy RLS esistente in supabase/training.sql: delete solo sender=auth.uid()
     (verificata se il file è presente; in preparazione locale può mancare).
   node tools/screens/note-delete.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const web = p => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8');
const tr = web('train.js'), as = web('assist.js'), api = web('api/_assist.mjs');
const ix = web('index.html'), nw = web('news.js'), sw = web('sw.js'), ver = web('app-version.json');
const gt = fs.readFileSync(path.join(__dirname, '../guard-tests.txt'), 'utf8');

// UI: tasto solo sul proprio commento, mai sul marcatore di archiviazione
assert.ok(tr.includes("n.sender === me.id && !/^\\[correzione archiviata\\]/i.test(String(n.body || ''))"), 'tasto elimina solo sender=current user, marcatore escluso');
assert.ok(tr.includes('data-ndel="${n.id}"') && tr.includes('🗑 Elimina'), 'tasto Elimina con id del commento');
assert.strictEqual((tr.match(/data-ndel="/g) || []).length, 2, 'tasto renderizzato in un solo punto (guardato da sender) + query dc-note-delete');
// UI: conferma + delete mirata id+sender + verifica + rilettura
assert.ok(tr.includes("confirm('Eliminare questo tuo commento?"), 'conferma prima di eliminare');
assert.ok(tr.includes("sb.from('exercise_notes').delete().eq('id', id).eq('sender', me.id).select('id')"), 'delete Supabase per id+sender con righe restituite');
assert.ok(tr.includes('commento non eliminato: non risulta tuo'), 'zero righe = errore dichiarato, non successo');
assert.ok(tr.includes('NOTES = NOTES.filter(n => +n.id !== id); toast(\'Commento eliminato\'); await load();'), 'memoria/badge aggiornati e thread riletto');
// storage allegato non toccato dalla delete del commento (può stare anche nell'allenamento svolto)
assert.ok(!/data-ndel[\s\S]{0,1200}storage\.from\('files'\)\.remove/.test(tr), 'delete commento non cancella il file in storage');
// Dave elimina -> train aggiorna memoria/thread/badge
assert.ok(tr.includes("addEventListener('dc-note-delete'"), 'train ascolta dc-note-delete');
assert.ok(as.includes("dispatchEvent(new CustomEvent('dc-note-delete'"), 'assist emette dc-note-delete dopo verifica');

// Dave: DATI solo commenti propri con ID, azione mirata, conferma sempre
assert.ok(as.includes(".eq('sender', me.id).order('created_at', { ascending: false }).limit(30)"), 'DATI.note_esercizio solo sender=professionista');
assert.ok(as.includes('data.note_esercizio'), 'DATI.note_esercizio presente');
assert.ok(as.includes("if (a.t === 'note_delete') return true;"), 'note_delete conferma sempre, anche in autonomia');
assert.ok(as.includes("if (a.t === 'note_delete') return"), 'describe note_delete nella carta di conferma');
assert.ok(as.includes("if (a.t === 'note_delete') { done.push(await noteDelete(t, a));"), 'exec note_delete');
// Dave: verifica sender prima, delete id+sender, rilettura dopo, niente bulk
assert.ok(as.includes('if (r0.data.sender !== me.id) throw new Error('), 'sender verificato prima della delete');
assert.ok(as.includes("sb.from('exercise_notes').delete().eq('id', id).eq('sender', me.id).select('id')"), 'delete Dave per id+sender');
assert.ok(as.includes("const back = await sb.from('exercise_notes').select('id').eq('id', id).maybeSingle();"), 'rilettura dopo la delete');
assert.ok(as.includes('risulta ancora presente dopo la delete'), 'riga ancora presente = non dichiara fatto');
assert.ok(!/note_delete[\s\S]{0,400}\.in\('id'/.test(as), 'note_delete mai in blocco (.in)');
// prompt Dave: solo ID da DATI, mai cliente, mai inventati
assert.ok(api.includes('{"t":"note_delete","id":123'), 'azione note_delete nel prompt Dave');
assert.ok(api.includes('DATI.note_esercizio.commenti'), 'ID solo da DATI.note_esercizio');
assert.ok(api.includes('mai commenti del cliente'), 'prompt vieta commenti del cliente');

// popup ruoli + build/cache
assert.ok(nw.includes("id:'r304nd'") && nw.includes("audience:'both',proBoth:1"), 'popup r304nd proBoth');
assert.ok(nw.includes("id:'r303rm'") && nw.includes("audience:'both',proBoth:1"), 'popup r303rm corretto proBoth');
assert.ok(nw.includes("if(role==='pro'&&n.proBoth)return pts.map"), 'professionista vede entrambe le sezioni');
assert.ok(nw.includes("sec:x.a==='pro'?'Professionista':x.a==='client'?'Cliente'"), 'sezioni Professionista/Cliente etichettate');
assert.ok(nw.includes("return pts.filter(x=>x.a==='both'||x.a===role).map(x=>({sec:null,t:x.t}));"), 'cliente solo punti cliente senza intestazione');
assert.ok(nw.includes("const h=x.sec&&x.sec!==lastSec?"), 'intestazione solo quando sec presente (mai cliente)');
assert.ok(nw.includes("{a:'pro',t:'Note esercizio: ogni tuo commento") && nw.includes("{a:'client',t:'Note esercizio: ogni tuo commento"), 'punti pro e client separati');
// il numero di build sale a ogni pubblicazione (CLAUDE.md): vale r304 o successivo, mai più vecchio, e uguale tra sw e app-version
const nb = (txt, re) => { const m = txt.match(re); return m ? { v: m[1], ok: +m[2] >= 20261224 && +m[3] >= 304 } : { ok: false }; };
for (const f of ['train', 'assist', 'news']) assert.ok(nb(ix, new RegExp(`/${f}\\.js\\?v=((\\d{8})r(\\d+)\\w*)`)).ok, `cache bump ${f}.js r304 o successivo`);
const bSw = nb(sw, /const BUILD = '((\d{8})r(\d+)\w*)';/), bVer = nb(ver, /"web": "((\d{8})r(\d+)\w*)"/);
assert.ok(bSw.ok, 'sw BUILD r304 o successivo');
assert.ok(bVer.ok && bVer.v === bSw.v, 'app-version web r304 o successivo, uguale a sw');
assert.ok(gt.split('\n').includes('note-delete'), 'guard note-delete in guard-tests.txt');

// policy RLS esistente (repo completo): delete solo sender=auth.uid(), da preservare
const sqlPath = path.join(__dirname, '../../supabase/training.sql');
if (fs.existsSync(sqlPath)) {
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(sql.includes('create policy "note es: cancello le mie" on public.exercise_notes for delete to authenticated using (sender = auth.uid());'), 'policy delete sender=auth.uid() presente');
  assert.ok(sql.includes('grant select, insert, delete on public.exercise_notes to authenticated;'), 'grant delete authenticated presente');
} else console.log('nota: supabase/training.sql assente in locale, policy non verificata dal guard');
console.log('note-delete guard OK');
