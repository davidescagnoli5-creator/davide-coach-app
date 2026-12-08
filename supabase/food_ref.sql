-- Tabelle CREA (alimentinutrizione.it, ultimo aggiornamento del sito dicembre 2019): 900 alimenti, valori per 100 g di parte edibile.
-- Già applicato l'8/12/2026 (i dati sono stati caricati dal browser con una funzione temporanea, poi disattivata).
create table if not exists public.food_ref (
  id bigserial primary key, src text not null default 'crea', code text not null, name text not null, cat text,
  kcal numeric, p numeric, c numeric, f numeric, micro jsonb not null default '{}'::jsonb, por numeric,
  updated_at timestamptz not null default now(), unique (src, code));
alter table public.food_ref enable row level security;
create policy food_ref_read on public.food_ref for select using (true);
grant select on public.food_ref to anon, authenticated;
create index if not exists food_ref_name_idx on public.food_ref (lower(name));
-- micro: fiber, sugar, chol, sodium, k, ca, mg, phos, fe, zn, cu, se (µg), b1, b2, b3, b6, b12 (µg), fol (µg), vitc, vita (µg RE), vitd (µg), vite, water
