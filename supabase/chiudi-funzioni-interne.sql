-- Applicata il 26/12/2026. Funzioni usate solo da altre funzioni SECURITY DEFINER: con la chiave pubblica chiunque
-- poteva mandare un avviso con testo a piacere (gami_notify) o leggere punteggi e piano di un id (le altre due).
-- Per tornare indietro: grant execute on function ... to anon, authenticated;
revoke execute on function public.gami_notify(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.gami_factors(uuid, date, date, boolean) from public, anon, authenticated;
revoke execute on function public.client_effective(uuid) from public, anon, authenticated;
