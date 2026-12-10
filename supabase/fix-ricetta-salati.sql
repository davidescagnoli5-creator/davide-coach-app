-- Refuso nel nome di una ricetta: "Slati" -> "Salati" (verifica browser 2026-12-10).
-- Idempotente: aggiorna solo la riga con il nome errato; se già corretta, 0 righe.
update public.custom_foods
set name = 'Pancake o Crepes Salati Chetogenici'
where name = 'Pancake o Crepes Slati Chetogenici';

select id, name from public.custom_foods where name ilike '%chetogenici%';
