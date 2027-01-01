-- TACTIQ: classifica tra amici della Sfida del giorno.
-- Da eseguire una volta in Supabase → SQL Editor, dopo il file 07. Si può rieseguire senza danni.
-- Un gruppo è privato: ci entra solo chi ha il codice. La classifica mostra solo gli iscritti al gruppo.
-- Finché non viene eseguito, nell'app la classifica semplicemente non compare.

create extension if not exists pgcrypto with schema extensions;

-- ============ 1. Tabelle ============
create table if not exists public.tactiq_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  owner uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.tactiq_group_members (
  group_id uuid not null references public.tactiq_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists tactiq_group_members_user on public.tactiq_group_members (user_id);

-- Nessuno legge o scrive le tabelle direttamente: si passa solo dalle funzioni qui sotto.
alter table public.tactiq_groups enable row level security;
alter table public.tactiq_group_members enable row level security;
revoke all on public.tactiq_groups from public, anon, authenticated;
revoke all on public.tactiq_group_members from public, anon, authenticated;

-- ============ 2. Creare un gruppo ============
-- Il codice lo sceglie il server: sei caratteri senza lettere ambigue (niente 0, O, 1, I). Al massimo cinque gruppi a testa.
create or replace function public.tactiq_group_new(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  v_abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '[<>"`[:cntrl:]]', '', 'g')), 30);
  v_code text;
  v_b bytea;
  v_gid uuid;
begin
  if v_id is null then
    return jsonb_build_object('r', 'non_autenticato');
  end if;
  if length(v_name) < 2 then
    return jsonb_build_object('r', 'nome');
  end if;
  if (select count(*) from public.tactiq_group_members m where m.user_id = v_id) >= 5 then
    return jsonb_build_object('r', 'troppi');
  end if;
  for i in 1..20 loop
    v_b := extensions.gen_random_bytes(6);
    v_code := '';
    for j in 0..5 loop
      v_code := v_code || substr(v_abc, (get_byte(v_b, j) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.tactiq_groups g where g.code = v_code);
    v_code := null;
  end loop;
  if v_code is null then
    return jsonb_build_object('r', 'riprova');
  end if;
  insert into public.tactiq_groups (code, name, owner) values (v_code, v_name, v_id) returning id into v_gid;
  insert into public.tactiq_group_members (group_id, user_id) values (v_gid, v_id);
  return jsonb_build_object('r', 'ok', 'id', v_gid, 'code', v_code);
end
$$;

-- ============ 3. Entrare con il codice ============
-- Al massimo 50 iscritti per gruppo e cinque gruppi a testa.
create or replace function public.tactiq_group_join(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_gid uuid;
begin
  if v_id is null then
    return jsonb_build_object('r', 'non_autenticato');
  end if;
  select g.id into v_gid from public.tactiq_groups g where g.code = v_code;
  if v_gid is null then
    return jsonb_build_object('r', 'non_trovato');
  end if;
  if exists (select 1 from public.tactiq_group_members m where m.group_id = v_gid and m.user_id = v_id) then
    return jsonb_build_object('r', 'ok', 'id', v_gid);
  end if;
  if (select count(*) from public.tactiq_group_members m where m.user_id = v_id) >= 5 then
    return jsonb_build_object('r', 'troppi');
  end if;
  if (select count(*) from public.tactiq_group_members m where m.group_id = v_gid) >= 50 then
    return jsonb_build_object('r', 'pieno');
  end if;
  insert into public.tactiq_group_members (group_id, user_id) values (v_gid, v_id) on conflict do nothing;
  return jsonb_build_object('r', 'ok', 'id', v_gid);
end
$$;

-- ============ 4. Uscire ============
-- Quando esce l'ultimo iscritto il gruppo viene cancellato.
create or replace function public.tactiq_group_leave(p_id uuid)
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
  delete from public.tactiq_group_members m where m.group_id = p_id and m.user_id = v_id;
  delete from public.tactiq_groups g where g.id = p_id
    and not exists (select 1 from public.tactiq_group_members m where m.group_id = g.id);
  return 'ok';
end
$$;

-- ============ 5. I miei gruppi ============
create or replace function public.tactiq_group_list()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'code', g.code,
           'n', (select count(*) from public.tactiq_group_members x where x.group_id = g.id)) order by me.joined_at), '[]'::jsonb)
  from public.tactiq_group_members me join public.tactiq_groups g on g.id = me.group_id
  where me.user_id = auth.uid();
$$;

-- ============ 6. La classifica di un gruppo ============
-- Solo per chi è iscritto al gruppo: gli altri ricevono una classifica vuota.
create or replace function public.tactiq_group_board(p_group uuid, p_day date)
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
  if v_id is null or p_day is null or p_group is null
     or not exists (select 1 from public.tactiq_group_members m where m.group_id = p_group and m.user_id = v_id) then
    return jsonb_build_object('today', '[]'::jsonb, 'week', '[]'::jsonb);
  end if;
  select jsonb_build_object(
    'today', coalesce((
      select jsonb_agg(jsonb_build_object('nick', a.nick, 'score', a.score, 'me', a.user_id = v_id) order by a.score desc, a.created_at asc)
      from (select s.user_id, s.nick, s.score, s.created_at from public.tactiq_scores s
            join public.tactiq_group_members m on m.user_id = s.user_id and m.group_id = p_group
            where s.day = p_day order by s.score desc, s.created_at asc limit 50) a), '[]'::jsonb),
    'week', coalesce((
      select jsonb_agg(jsonb_build_object('nick', w.nick, 'total', w.total, 'days', w.days, 'me', w.user_id = v_id) order by w.total desc, w.days asc, w.nick asc)
      from (select s.user_id, (array_agg(s.nick order by s.day desc))[1] as nick, sum(s.score)::int as total, count(*)::int as days
            from public.tactiq_scores s
            join public.tactiq_group_members m on m.user_id = s.user_id and m.group_id = p_group
            where s.day > p_day - 7 and s.day <= p_day
            group by s.user_id order by sum(s.score) desc, count(*) asc limit 50) w), '[]'::jsonb)
  ) into res;
  return res;
end
$$;

revoke all on function public.tactiq_group_new(text) from public, anon;
revoke all on function public.tactiq_group_join(text) from public, anon;
revoke all on function public.tactiq_group_leave(uuid) from public, anon;
revoke all on function public.tactiq_group_list() from public, anon;
revoke all on function public.tactiq_group_board(uuid, date) from public, anon;
grant execute on function public.tactiq_group_new(text) to authenticated;
grant execute on function public.tactiq_group_join(text) to authenticated;
grant execute on function public.tactiq_group_leave(uuid) to authenticated;
grant execute on function public.tactiq_group_list() to authenticated;
grant execute on function public.tactiq_group_board(uuid, date) to authenticated;

-- ============ 7. La classifica di tutti gli utenti non c'è più ============
-- La funzione del file 07 resta, perché la versione vecchia dell'app la chiama ancora, ma ora restituisce solo
-- la riga di chi la chiede: nessuno vede più nome e punteggio di chi non è in un gruppo con lui.
-- Attenzione: se un giorno si riesegue il file 07, dopo va rieseguito anche questo.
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
      select jsonb_agg(jsonb_build_object('nick', s.nick, 'score', s.score, 'me', true))
      from public.tactiq_scores s where s.user_id = v_id and s.day = p_day), '[]'::jsonb),
    'week', coalesce((
      select jsonb_agg(jsonb_build_object('nick', w.nick, 'total', w.total, 'days', w.days, 'me', true))
      from (select (array_agg(s.nick order by s.day desc))[1] as nick, sum(s.score)::int as total, count(*)::int as days
            from public.tactiq_scores s where s.user_id = v_id and s.day > p_day - 7 and s.day <= p_day
            having count(*) > 0) w), '[]'::jsonb)
  ) into res;
  return res;
end
$$;
revoke all on function public.tactiq_score_board(date) from public, anon;
grant execute on function public.tactiq_score_board(date) to authenticated;

-- "Elimina account e dati" porta via anche le iscrizioni ai gruppi (collegamento "on delete").

-- Controllo: deve restituire sei righe, tutte con security_definer = true.
select p.proname as funzione, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('tactiq_group_new', 'tactiq_group_join', 'tactiq_group_leave', 'tactiq_group_list', 'tactiq_group_board', 'tactiq_score_board')
order by 1;
