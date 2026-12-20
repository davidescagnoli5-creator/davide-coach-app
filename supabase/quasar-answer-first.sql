-- Quasar answer-first (20/12/2026): disattiva, senza cancellare lo storico,
-- le regole salvate per errore da domande pratiche e in conflitto con la precedenza answer-first.
-- Il codice filtra già queste regole dal prompt; questo SQL allinea anche elenco/conteggio UI.
update public.ai_evals
set active = false
where category = 'feedback'
  and active
  and (
    expected->>'correzione' ilike '%formula di cortesia%sono qui per aiutarti%'
    or expected->>'correzione' ilike '%niente consigli pratici%finché non si è ripreso%'
    or expected->>'correzione' ilike '%1-3 frasi brevi%30-40 parole%'
  );

update public.quasar_rules
set active = false
where active
  and (
    regola ilike '%formula di cortesia%sono qui per aiutarti%'
    or regola ilike '%niente consigli pratici%finché non si è ripreso%'
    or regola ilike '%1-3 frasi brevi%30-40 parole%'
  );
