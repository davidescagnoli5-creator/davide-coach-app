-- Correzione link generico (2026-12-11): ac_attempts ereditata con scope/key NOT NULL senza default
-- bloccava ac_generic_claim (23502). Eseguita in produzione 2026-12-11 21:13 UTC.
alter table public.ac_attempts alter column scope drop not null;
alter table public.ac_attempts alter column key drop not null;
