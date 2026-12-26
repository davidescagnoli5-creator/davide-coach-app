-- coach_daily_jobs: si fermava ogni mattina con «record "r" is not assigned yet» e annullava tutto il giro
-- (questionari ricorrenti e automazioni comprese). Il riferimento ora è un testo semplice, mai un record vuoto.
-- Cambia solo la funzione: nessuna tabella e nessun dato toccato. Si può rilanciare.
-- Effetto: dal giro successivo (06:00 UTC) ripartono i messaggi automatici attivi e i questionari ricorrenti.
create or replace function public.coach_daily_jobs() returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare a record; c record; r record; v_ref text; n int := 0; msg text; today date := (now() at time zone 'Europe/Rome')::date;
begin
  for r in select fr.*, f.title, f.kind, f.intro, f.questions from public.form_recur fr join public.forms f on f.id = fr.form_id
           where fr.active and fr.next_on <= today loop
    for c in select p.id from public.profiles p where p.pro_id = r.pro_id and (p.id = r.client_id or (r.group_id is not null and p.id in (
               select gm.client_id from public.group_members gm where gm.group_id in (
                 with recursive g as (select id from public.client_groups where id = r.group_id union all select cg.id from public.client_groups cg join g on cg.parent_id = g.id)
                 select id from g)))) loop
      insert into public.form_assign (form_id, pro_id, client_id, title, kind, intro, questions, due_date)
      values (r.form_id, r.pro_id, c.id, r.title, r.kind, r.intro, r.questions, today + 3);
      n := n + 1;
    end loop;
    update public.form_recur set next_on = greatest(next_on, today) + every_days where id = r.id;
  end loop;
  for a in select * from public.automations where active and message <> '' loop
    for c in select p.id, p.name, p.created_at, p.info from public.profiles p
             left join public.coach_clients cc on cc.client_id = p.id
             where p.pro_id = a.pro_id and p.role is distinct from 'pro' and coalesce(cc.active, true) loop
      v_ref := null;
      if a.kind = 'welcome' and c.created_at > now() - interval '3 days' then
        v_ref := 'w';
      elsif a.kind = 'birthday' and c.info ? 'nascita' and to_char((c.info->>'nascita')::date, 'MM-DD') = to_char(today, 'MM-DD') then
        v_ref := to_char(today, 'YYYY');
      elsif a.kind = 'never_started' and c.created_at < now() - make_interval(days => a.days)
            and not exists (select 1 from public.workout_logs l where l.client_id = c.id)
            and not exists (select 1 from public.food_diary d where d.client_id = c.id) then
        v_ref := 'n';
      elsif a.kind = 'inactive' and c.created_at < now() - make_interval(days => a.days)
            and (exists (select 1 from public.workout_logs l where l.client_id = c.id) or exists (select 1 from public.food_diary d where d.client_id = c.id)) then
        v_ref := coalesce(greatest(
                 (select max(done_at) from public.workout_logs l where l.client_id = c.id),
                 (select max(day)::timestamptz from public.food_diary d where d.client_id = c.id),
                 (select max(created_at) from public.messages m where m.client_id = c.id and m.sender = c.id)), c.created_at)::date::text;
        if v_ref::date > today - a.days then v_ref := null; end if;
      elsif a.kind = 'program_end' then
        select (w.start_date + w.weeks * 7)::text into v_ref from public.workouts w
          where w.client_id = c.id and not coalesce(w.archived, false) and w.start_date is not null and coalesce(w.weeks, 0) > 0
            and w.start_date + w.weeks * 7 between today and today + a.days
          order by w.start_date + w.weeks * 7 limit 1;
      elsif a.kind = 'sub_end' then
        select s.end_date::text into v_ref from public.client_subs s
          where s.client_id = c.id and s.status = 'active' and s.end_date between today and today + a.days limit 1;
      end if;
      if v_ref is not null then
        insert into public.automation_runs (pro_id, client_id, kind, ref) values (a.pro_id, c.id, a.kind, v_ref) on conflict do nothing;
        if found then
          msg := public.msg_vars(a.message, c.id, a.pro_id);
          insert into public.messages (client_id, pro_id, sender, sender_type, body) values (c.id, a.pro_id, a.pro_id, 'ai', msg);
          n := n + 1;
        end if;
      end if;
    end loop;
  end loop;
  return n;
end $function$;
