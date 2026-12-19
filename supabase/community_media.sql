-- Step 68: foto, video e vocali nella community (19/12).
-- Solo aggiunte: due colonne nuove, nessun dato toccato, nessuna regola di accesso cambiata.
-- com_posts.media: elenco degli allegati di un post [{path, type, name}] (il primo resta anche in media_path/media_type).
-- com_comments.media: allegati di un commento (foto, video, vocali), stesso formato.
-- I file stanno nel bucket 'community' in <coach>/<autore>/..., con le policy di storage già esistenti.
alter table public.com_posts add column if not exists media jsonb;
alter table public.com_comments add column if not exists media jsonb;
notify pgrst, 'reload schema';
