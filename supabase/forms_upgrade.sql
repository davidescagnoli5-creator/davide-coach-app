-- Questionari importati: aggiornamento al nuovo motore (web/forms2.js). Solo i modelli del coach indicato e le
-- assegnazioni non ancora inviate. Non tocca le risposte. Retrocompatibile: le versioni vecchie dell'app ignorano i campi nuovi.
-- 1) scale "da 1 a 10" salvate come Scala 1-5 o Numero -> scelta 1…10 (si riempie come una barra)
-- 2) "Grado medio del/dei disagio/i che hai segnato sopra" -> una risposta 1-10 per ogni disturbo scelto in "Digestione"
-- 3) domanda "Alvo" -> immagine Bristol Stool Chart dentro la domanda
-- 4) domande "Allega…" -> il cliente può allegare foto e file
-- 5) "Se non hai risposto la 1 alla domanda precedente" -> compare solo se la risposta precedente non è la prima opzione
create or replace function pg_temp.qx_mig(e jsonb, qs jsonb, ord int, ans jsonb) returns jsonb language plpgsql as $$
declare q text := coalesce(e->>'q',''); t text := e->>'t'; src jsonb; prev jsonb; cs jsonb;
  ten jsonb := '["1","2","3","4","5","6","7","8","9","10"]';
begin
  if (t in ('scale','number') and q ~* '(da|tra) ?1 (a|e) ?10') or (t = 'scale' and q ~* '^(grado medio del/dei disagio|quanto è marcato)') then
    e := e || jsonb_build_object('t','choice','opts',ten);
  end if;
  if q ~* '^grado medio del/dei disagio' and not e ? 'per' and jsonb_typeof(coalesce(ans->(e->>'id'),'{}'::jsonb)) = 'object' then
    select x into src from jsonb_array_elements(qs) x where x->>'q' = 'Digestione' and x->>'t' = 'multi' limit 1;
    if src is not null then
      e := e || jsonb_build_object('per', jsonb_build_object('qid', src->>'id', 'ex', jsonb_build_array('Eccellente o Buona senza disturbi specifici')),
        'help', 'Dai un voto da 1 a 10 a ciascun disturbo che hai segnato');
    end if;
  end if;
  if q ~* '^alvo:' and not e ? 'media' then
    e := e || '{"media":["https://drive.google.com/file/d/1T7e14_7TSXR_a4ug2zZWYZO7GBlkCMNI/view?usp=sharing"],"help":"Tocca l''immagine qui sotto: la Bristol Stool Chart si apre dentro l''app."}'::jsonb;
  end if;
  if t = 'long' and q ~* '^(allega|se vuoi, puoi allegare|qui, se vuoi, puoi allegare|se hai referti)' then
    e := e || '{"attach":true}'::jsonb;
  end if;
  if q ~* '^se non hai risposto la 1 alla domanda precedente' and not e ? 'cond' and ord > 1 then
    prev := qs->(ord - 2);
    if prev->>'t' in ('multi','choice') then
      cs := jsonb_build_array(jsonb_build_object('qid', prev->>'id', 'op', case when prev->>'t' = 'multi' then 'hasnt' else 'neq' end, 'val', prev->'opts'->>0));
      if prev->'opts' ? 'Non era prevista nessuna integrazione alimentare' then
        cs := cs || jsonb_build_array(jsonb_build_object('qid', prev->>'id', 'op', case when prev->>'t' = 'multi' then 'hasnt' else 'neq' end, 'val', 'Non era prevista nessuna integrazione alimentare'));
        e := e || jsonb_build_object('conds', cs, 'logic', 'all');
      end if;
      e := e || jsonb_build_object('cond', cs->0);
    end if;
  end if;
  return e;
end $$;

update public.forms f set questions = (select jsonb_agg(pg_temp.qx_mig(e, f.questions, o::int, '{}'::jsonb) order by o) from jsonb_array_elements(f.questions) with ordinality t(e, o)), updated_at = now()
where f.pro_id = 'e735d679-f0ec-4450-87fd-7bc1d96fbcf9' and jsonb_typeof(f.questions) = 'array'
  and f.questions is distinct from (select jsonb_agg(pg_temp.qx_mig(e, f.questions, o::int, '{}'::jsonb) order by o) from jsonb_array_elements(f.questions) with ordinality t(e, o));

update public.form_assign a set questions = (select jsonb_agg(pg_temp.qx_mig(e, a.questions, o::int, coalesce(a.answers,'{}'::jsonb)) order by o) from jsonb_array_elements(a.questions) with ordinality t(e, o))
where a.pro_id = 'e735d679-f0ec-4450-87fd-7bc1d96fbcf9' and a.status <> 'done' and jsonb_typeof(a.questions) = 'array'
  and a.questions is distinct from (select jsonb_agg(pg_temp.qx_mig(e, a.questions, o::int, coalesce(a.answers,'{}'::jsonb)) order by o) from jsonb_array_elements(a.questions) with ordinality t(e, o));
