-- TACTIQ: classifica della Sfida del giorno.
-- Da eseguire una volta in Supabase → SQL Editor. Si può rieseguire senza danni.
-- Finché non viene eseguito, l'app funziona come prima e la classifica semplicemente non compare.

-- ============ 1. Tabella ============
-- Una riga per utente e per giorno: il punteggio della sfida (da 0 a 10) e il nome allenatore mostrato agli altri.
create table if not exists public.tactiq_scores (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  score smallint not null check (score between 0 and 10),
  nick text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- Nessuno legge o scrive la tabella direttamente: si passa solo dalle funzioni qui sotto.
alter table public.tactiq_scores enable row level security;
revoke all on public.tactiq_scores from public;
revoke all on public.tactiq_scores from anon;
revoke all on public.tactiq_scores from authenticated;

-- ============ 2. Invio del punteggio ============
-- Vale il primo risultato della giornata: un secondo invio per lo stesso giorno viene ignorato.
create or replace function public.tactiq_score_put(p_day date, p_score integer, p_nick text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Rome')::date;
  v_nick text;
begin
  if v_id is null then
    return 'non_autenticato';
  end if;
  if p_score is null or p_score < 0 or p_score > 10 then
    return 'punteggio_non_valido';
  end if;
  if p_day is null or p_day < v_today - 1 or p_day > v_today then
    return 'giorno_non_valido';
  end if;
  v_nick := left(btrim(regexp_replace(coalesce(p_nick, ''), '[<>"`[:cntrl:]]', '', 'g')), 24);
  if v_nick = '' then
    v_nick := 'Allenatore';
  end if;
  insert into public.tactiq_scores (user_id, day, score, nick)
  values (v_id, p_day, p_score, v_nick)
  on conflict (user_id, day) do nothing;
  return 'ok';
end
$$;

revoke all on function public.tactiq_score_put(date, integer, text) from public;
revoke all on function public.tactiq_score_put(date, integer, text) from anon;
grant execute on function public.tactiq_score_put(date, integer, text) to authenticated;

-- ============ 3. Lettura della classifica ============
-- Restituisce la classifica del giorno e quella degli ultimi sette giorni: solo nome, punteggio e «sei tu».
create or replace function public.tactiq_score_board(p_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  res jsonb;
begin
  if v_id is null or p_day is null then
    return jsonb_build_object('today', '[]'::jsonb, 'week', '[]'::jsonb);
  end if;
  select jsonb_build_object(
    'today', coalesce((
      select jsonb_agg(jsonb_build_object('nick', a.nick, 'score', a.score, 'me', a.user_id = v_id) order by a.score desc, a.created_at asc)
      from (select s.user_id, s.nick, s.score, s.created_at from public.tactiq_scores s
            where s.day = p_day order by s.score desc, s.created_at asc limit 50) a), '[]'::jsonb),
    'week', coalesce((
      select jsonb_agg(jsonb_build_object('nick', w.nick, 'total', w.total, 'days', w.days, 'me', w.user_id = v_id) order by w.total desc, w.days asc, w.nick asc)
      from (select s.user_id, (array_agg(s.nick order by s.day desc))[1] as nick, sum(s.score)::int as total, count(*)::int as days
            from public.tactiq_scores s where s.day > p_day - 7 and s.day <= p_day
            group by s.user_id order by sum(s.score) desc, count(*) asc limit 50) w), '[]'::jsonb)
  ) into res;
  return res;
end
$$;

revoke all on function public.tactiq_score_board(date) from public;
revoke all on function public.tactiq_score_board(date) from anon;
grant execute on function public.tactiq_score_board(date) to authenticated;

-- ============ 4. Uscita dalla classifica ============
-- Cancella tutti i punteggi di chi la chiama.
create or replace function public.tactiq_score_del()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    return 'non_autenticato';
  end if;
  delete from public.tactiq_scores s where s.user_id = v_id;
  return 'ok';
end
$$;

revoke all on function public.tactiq_score_del() from public;
revoke all on function public.tactiq_score_del() from anon;
grant execute on function public.tactiq_score_del() to authenticated;
