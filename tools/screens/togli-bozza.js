// "BOZZA" via dai titoli quando il piano diventa visibile al cliente (Davide 24/12).   node tools/screens/togli-bozza.js
// Controlla il file SQL e, se Postgres è installato, lo esegue davvero su un database temporaneo.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawnSync } = require('child_process');
const F = path.join(__dirname, '../../supabase/togli-bozza.sql'), sql = fs.readFileSync(F, 'utf8'); let bad = 0;
const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (c || x == null ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
for (const t of ['workouts', 'meal_plans', 'supp_plans', 'messages']) chk('trigger su ' + t, new RegExp('trigger aa_togli_bozza before insert[^;]* on public\\.' + t + ' ').test(sql));
chk('le bozze non inviate restano come sono', /not coalesce\(new\.archived,false\) or new\.cycle->>'st'='arch'/.test(sql));
const root = '/usr/lib/postgresql', v = fs.existsSync(root) && fs.readdirSync(root).sort().pop(), bin = v && path.join(root, v, 'bin');
if (!bin || !fs.existsSync(bin + '/initdb')) console.log('Postgres non installato: eseguito solo il controllo del file');
else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bozza-')), su = process.getuid() === 0;
  if (su) execFileSync('chown', ['postgres', dir]);
  const run = (c, a, input) => { const r = su ? spawnSync('runuser', ['-u', 'postgres', '--', c, ...a], { input, encoding: 'utf8', cwd: dir }) : spawnSync(c, a, { input, encoding: 'utf8', cwd: dir }); if (r.status) throw new Error(r.stderr || String(r.error)); return r.stdout; };
  const data = dir + '/d';
  try {
    run(bin + '/initdb', ['-D', data, '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']);
    run(bin + '/pg_ctl', ['-D', data, '-w', '-l', dir + '/log', '-o', `-k ${dir} -c listen_addresses=`, 'start']);
    const q = s => run(bin + '/psql', ['-h', dir, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], s).trim();
    q('create table workouts(id int,name text,note text,archived boolean,cycle jsonb);create table meal_plans(id int,plan jsonb);create table supp_plans(id int,plan jsonb);create table messages(id int,body text,file_type text,file_name text);\n' + sql);
    q(sql); // rieseguibile
    const is = (n, s, want) => { const g = q(s); chk(n, g === want, g); };
    is('bozza non inviata intatta', `insert into workouts values(1,'BOZZA - A','BOZZA non inviata. Nota',true,'{"st":"draft","prog":"BOZZA - Forza"}') returning name||'/'||(cycle->>'prog')`, 'BOZZA - A/BOZZA - Forza');
    is('invio: titolo, nota e programma puliti', `update workouts set archived=false,cycle=cycle||'{"st":"ok"}' where id=1 returning name||'/'||note||'/'||(cycle->>'prog')||'/'||(cycle->>'st')`, 'A/Nota/Forza/ok');
    is('nuova scheda già attiva', `insert into workouts values(2,'Settembre (BOZZA) · Full Body','',false,null) returning name`, 'Settembre · Full Body');
    is('archivio del cliente', `insert into workouts values(3,'bozza: Forza','',true,'{"st":"arch"}') returning name`, 'Forza');
    is('piano alimentare', `insert into meal_plans values(1,'{"name":"BOZZA - Mini Cut","kcal":2000}') returning (plan->>'name')||(plan->>'kcal')`, 'Mini Cut2000');
    is('integrazione', `insert into supp_plans values(1,'{"name":"X","prog":"Integrazione - BOZZA"}') returning plan->>'prog'`, 'Integrazione');
    is('messaggio col piano', `insert into messages values(1,'Ciao','plan/wk','{"wk": "BOZZA - Forza", "ids": [1]}') returning file_name::jsonb->>'wk'`, 'Forza');
    is('messaggi normali intatti', `insert into messages values(2,'BOZZA - contratto',null,null) returning body`, 'BOZZA - contratto');
    is('parole simili intatte', `select senza_bozza('Bozzali Forza')||senza_bozza('Ti mando la bozza domani')||senza_bozza('BOZZA')`, 'Bozzali ForzaTi mando la bozza domaniBOZZA');
  } catch (e) { chk('Postgres di prova', false, String(e.message).slice(0, 400)); }
  finally { try { run(bin + '/pg_ctl', ['-D', data, '-m', 'immediate', 'stop']); } catch (e) {} fs.rmSync(dir, { recursive: true, force: true }); }
}
console.log(bad ? 'ERR ' + bad + ' controlli falliti' : 'Tutto ok'); process.exit(bad ? 1 : 0);
