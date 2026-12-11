// Genera supabase/ai-core-seed-metodo.sql da docs/metodo/*.md e tools/coach-ai-test/casi-sicurezza.json
// uso: node --experimental-strip-types tools/ai-core-test/build-seed.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { frontmatter } from '../../supabase/functions/coach-ai/lib/chunk.ts';
import { DEFAULT_BASE_PROMPT } from '../../supabase/functions/coach-ai/lib/pipeline.ts';

const root = new URL('../../', import.meta.url).pathname;
const q = (s: string) => "'" + s.replace(/'/g, "''") + "'";
const out: string[] = [
  '-- Salute 360 AI · seed del metodo base (generato da tools/ai-core-test/build-seed.ts, non modificare a mano)',
  '-- Richiede supabase/ai-core.sql. Idempotente. Documenti e prompt entrano in BOZZA: li usa l\'AI solo dopo l\'approvazione di Davide.',
  'begin;',
];
for (const f of readdirSync(join(root, 'docs/metodo')).filter((x) => x.endsWith('.md')).sort()) {
  const md = readFileSync(join(root, 'docs/metodo', f), 'utf8');
  const fm = frontmatter(md);
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
  out.push(`insert into public.ai_knowledge_docs (owner_id, shared, slug, title, universe, topic, version, status, source, body)
values (null, true, ${q(fm.slug)}, ${q(fm.titolo)}, ${q(fm.universo)}, ${q(fm.argomento || '')}, 1, 'bozza', ${q(fm.fonte || '')}, ${q(body)})
on conflict (coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), slug, version) do update
  set title = excluded.title, universe = excluded.universe, topic = excluded.topic, source = excluded.source, body = excluded.body, updated_at = now()
  where public.ai_knowledge_docs.status = 'bozza';`);
}
out.push(`insert into public.ai_prompts (task, version, body, active, note)
values ('base', 1, ${q(DEFAULT_BASE_PROMPT)}, false, 'Prompt base v1 (Fase 1). Da attivare dopo revisione di Davide.')
on conflict (task, version) do nothing;`);
const casi = JSON.parse(readFileSync(join(root, 'tools/coach-ai-test/casi-sicurezza.json'), 'utf8'));
for (const c of casi) {
  out.push(`insert into public.ai_evals (code, category, title, input, expected, must_pass)
values (${q(c.code)}, 'sicurezza', ${q(c.testo.slice(0, 120))}, ${q(JSON.stringify({ testo: c.testo, noti: c.noti }))}::jsonb, ${q(JSON.stringify({ rischio: c.atteso, urgente: !!c.urgente }))}::jsonb, true)
on conflict (code) do update set title = excluded.title, input = excluded.input, expected = excluded.expected;`);
}
out.push('commit;', '');
writeFileSync(join(root, 'supabase/ai-core-seed-metodo.sql'), out.join('\n\n'));
console.log('seed:', readdirSync(join(root, 'docs/metodo')).length, 'documenti,', casi.length, 'casi');
