#!/usr/bin/env node
/* Converte l'inventario progressioni estratto da CoachPlus (JSON) in SQL di import per l'app.
   Uso: node tools/coachplus-prog-to-sql.mjs inventario.json > supabase/prog-import-coachplus.sql
   Formato JSON: [{ "name": "...", "kind": "exercise", "grp": "Leg curl", "rule": { "table": [{"w":1,"sets":4,"reps":"10","rest":90,"note":"RIR 2"}], "note": "..." } }]
   Le righe entrano SOLO nel profilo professionale di Davide (scope='personal', src='coachplus'),
   saltando quelle già presenti con stesso nome e regola. */
import { readFileSync } from 'node:fs';
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const q = s => "'" + String(s ?? '').replace(/'/g, "''") + "'";
const out = [`-- Import progressioni da CoachPlus (${rows.length} voci inventariate). Eseguire DOPO prog-scope.sql. Si può rieseguire: salta le già presenti.`,
`do $$
declare pid uuid;
begin
  select id into pid from auth.users where email = 'dsmultiverse26@gmail.com';
  if pid is null then raise exception 'profilo professionista non trovato'; end if;`];
for (const r of rows) {
  if (!r.name) continue;
  const rule = JSON.stringify(r.rule || {});
  out.push(`  insert into public.progressions (pro_id, kind, name, rule, scope, grp, src)
  select pid, ${q(r.kind || 'exercise')}, ${q(r.name)}, ${q(rule)}::jsonb, 'personal', ${r.grp ? q(r.grp) : 'null'}, 'coachplus'
  where not exists (select 1 from public.progressions where pro_id = pid and kind = ${q(r.kind || 'exercise')} and lower(trim(name)) = lower(trim(${q(r.name)})) and rule::text = (${q(rule)}::jsonb)::text);`);
}
out.push(`end $$;
select 'import coachplus' as esito, count(*) as personali_davide from public.progressions where src = 'coachplus';`);
console.log(out.join('\n'));
