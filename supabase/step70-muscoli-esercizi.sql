-- Step 70 (20/12/2026): percentuale di coinvolgimento per gruppo muscolare su ogni esercizio.
-- Solo aggiunte: nessun dato esistente cambia.
-- Forma: [{"m":"Quadricipiti","p":45},{"m":"Glutei","p":30},...]  m = nome dalla lista fissa web/muscles.js, p = intero 1-100, somma 100.
alter table public.exercises add column if not exists muscles jsonb not null default '[]'::jsonb;
comment on column public.exercises.muscles is 'Coinvolgimento muscolare [{m,p}] somma 100 (lista in web/muscles.js). Usato dal builder per volume assoluto/relativo per muscolo.';
