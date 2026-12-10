-- Push: colonne last_seen_at e platform su push_subs (l'app le usa per ripulire le iscrizioni vecchie).
-- Idempotente: si può eseguire più volte. Dopo l'esecuzione il toast "Could not find the 'last_seen_at' column" sparisce.
-- (L'app ora ripiega da sola senza queste colonne, ma con lo SQL la pulizia delle iscrizioni vecchie torna completa.)

alter table public.push_subs add column if not exists platform text not null default '';
alter table public.push_subs add column if not exists last_seen_at timestamptz not null default now();

notify pgrst, 'reload schema';
