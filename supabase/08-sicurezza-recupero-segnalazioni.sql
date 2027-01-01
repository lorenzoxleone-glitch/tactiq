-- TACTIQ: sicurezza più stretta, codice di recupero della password, segnalazioni degli utenti.
-- Da eseguire una volta nel SQL Editor di Supabase, dopo i file 01, 06 e 07. Si può rieseguire senza danni.
--
--  1. SICUREZZA: ognuno può salvare nel suo spazio solo i documenti che l'app usa davvero (profilo, squadre,
--     listone personale) e non più grandi di 2 MB; tolti i permessi che non servono a nessuno.
--  2. CODICE DI RECUPERO: ogni utente può crearsi un codice (Altro > Account e dati) e, se dimentica la
--     password, sceglierne una nuova da solo, senza email e senza l'amministratore.
--  3. SEGNALA UN PROBLEMA: le segnalazioni scritte dall'app arrivano in Area amministratore.
--
-- Finché questo file non viene eseguito l'app funziona come prima: le due funzioni nuove restano nascoste.

-- ============ 1. Sicurezza ============

-- Chi è amministratore: stessa risposta di prima, ma senza dipendere dal percorso di ricerca.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- Scrittura: nel proprio spazio solo i tre documenti dell'app; listone e calendario solo l'amministratore.
create or replace function public.tactiq_can_write(p text)
returns boolean language sql stable as $$
  select p in ('data/users/' || auth.uid()::text || '/profile',
               'data/users/' || auth.uid()::text || '/teams',
               'data/users/' || auth.uid()::text || '/listone')
      or ((p like 'listone/%' or p like 'calendario/%') and public.is_admin());
$$;

-- Un documento personale non può superare i 2 MB (oggi il più grande è sotto i 100 kB).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'docs_peso_massimo' and conrelid = 'public.docs'::regclass) then
    alter table public.docs add constraint docs_peso_massimo
      check (path not like 'data/users/%' or octet_length(data::text) <= 2000000);
  end if;
end $$;

-- Permessi che l'app non usa: svuotare le tabelle, creare vincoli o trigger.
revoke truncate, references, trigger on public.docs from anon, authenticated;
revoke truncate, references, trigger on public.admins from anon, authenticated;
revoke all on public.docs from anon;
revoke all on public.admins from anon;
revoke insert, update, delete on public.admins from authenticated;

-- Le funzioni di servizio non devono rispondere a chi non ha fatto l'accesso.
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.tactiq_can_read(text) from public, anon;
revoke execute on function public.tactiq_can_write(text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.tactiq_can_read(text) to authenticated;
grant execute on function public.tactiq_can_write(text) to authenticated;

-- ============ 2. Codice di recupero della password ============
-- Il codice vero non viene mai salvato: resta solo la sua impronta cifrata, come per le password.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.tactiq_recovery (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  fails smallint not null default 0,
  locked_until timestamptz
);
alter table public.tactiq_recovery enable row level security;
-- Nessuna regola di accesso: l'app non può leggere né scrivere questa tabella, solo le funzioni qui sotto.
revoke all on public.tactiq_recovery from public, anon, authenticated;

-- Crea (o rifà) il codice di chi ha fatto l'accesso e lo restituisce UNA volta: 16 caratteri scelti dal server.
create or replace function public.tactiq_recovery_new()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  v_abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_b bytea;
  v_code text := '';
begin
  if v_id is null then
    return null;
  end if;
  v_b := extensions.gen_random_bytes(16);
  for i in 0..15 loop
    v_code := v_code || substr(v_abc, (get_byte(v_b, i) % 32) + 1, 1);
  end loop;
  insert into public.tactiq_recovery (user_id, code_hash)
  values (v_id, extensions.crypt(v_code, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update
    set code_hash = excluded.code_hash, created_at = now(), fails = 0, locked_until = null;
  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4) || '-' || substr(v_code, 13, 4);
end
$$;

-- Quando è stato creato il codice di chi ha fatto l'accesso (vuoto = non ce l'ha).
create or replace function public.tactiq_recovery_has()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select r.created_at from public.tactiq_recovery r where r.user_id = auth.uid();
$$;

-- Toglie il codice di chi ha fatto l'accesso.
create or replace function public.tactiq_recovery_del()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return 'non_autenticato';
  end if;
  delete from public.tactiq_recovery r where r.user_id = auth.uid();
  return 'ok';
end
$$;

-- Nuova password con email + codice, senza accesso. Il codice vale una volta sola.
-- Dopo 5 codici sbagliati di fila, per quell'account il recupero si ferma 15 minuti.
create or replace function public.tactiq_recovery_use(p_email text, p_code text, p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_hash text;
  v_lock timestamptz;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if p_password is null or length(p_password) < 8 or length(p_password) > 72 then
    return 'password_non_valida';
  end if;

  select u.id into v_id from auth.users u where lower(u.email) = lower(trim(coalesce(p_email, ''))) limit 1;
  if v_id is not null then
    select r.code_hash, r.locked_until into v_hash, v_lock
      from public.tactiq_recovery r where r.user_id = v_id for update;
  end if;

  if v_id is null or v_hash is null then
    -- stesso lavoro di quando l'account esiste: dalla risposta non si capisce se l'email è registrata
    perform extensions.crypt(v_code, extensions.gen_salt('bf', 10));
    return 'non_valido';
  end if;

  if v_lock is not null and v_lock > now() then
    return 'bloccato';
  end if;

  if length(v_code) = 16 and v_hash = extensions.crypt(v_code, v_hash) then
    update auth.users
       set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
           updated_at = now()
     where id = v_id;
    delete from public.tactiq_recovery r where r.user_id = v_id;
    begin
      delete from auth.sessions s where s.user_id = v_id;
    exception when others then
      null;
    end;
    return 'ok';
  end if;

  update public.tactiq_recovery r
     set fails = case when r.fails + 1 >= 5 then 0 else r.fails + 1 end,
         locked_until = case when r.fails + 1 >= 5 then now() + interval '15 minutes' else null end
   where r.user_id = v_id;
  return 'non_valido';
end
$$;

revoke all on function public.tactiq_recovery_new() from public, anon;
revoke all on function public.tactiq_recovery_has() from public, anon;
revoke all on function public.tactiq_recovery_del() from public, anon;
grant execute on function public.tactiq_recovery_new() to authenticated;
grant execute on function public.tactiq_recovery_has() to authenticated;
grant execute on function public.tactiq_recovery_del() to authenticated;
-- Questa deve rispondere anche a chi non è entrato: è lì che serve.
revoke all on function public.tactiq_recovery_use(text, text, text) from public;
grant execute on function public.tactiq_recovery_use(text, text, text) to anon, authenticated;

-- ============ 3. Segnala un problema ============

create table if not exists public.tactiq_reports (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  nick text,
  version text,
  device text,
  view text,
  body text not null
);
alter table public.tactiq_reports enable row level security;
revoke all on public.tactiq_reports from public, anon, authenticated;

-- Invia una segnalazione: al massimo 5 al giorno per utente, testo tra 5 e 1500 caratteri.
create or replace function public.tactiq_report_put(p_body text, p_version text, p_device text, p_view text, p_nick text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
begin
  if v_id is null then
    return 'non_autenticato';
  end if;
  if length(v_body) < 5 or length(v_body) > 1500 then
    return 'testo_non_valido';
  end if;
  if (select count(*) from public.tactiq_reports r where r.user_id = v_id and r.created_at > now() - interval '24 hours') >= 5 then
    return 'troppe';
  end if;
  insert into public.tactiq_reports (user_id, nick, version, device, view, body)
  values (v_id, left(trim(coalesce(p_nick, '')), 24), left(coalesce(p_version, ''), 40), left(coalesce(p_device, ''), 200), left(coalesce(p_view, ''), 40), v_body);
  -- si tengono le ultime 500
  delete from public.tactiq_reports r where r.id in (select x.id from public.tactiq_reports x order by x.id desc offset 500);
  return 'ok';
end
$$;

-- Elenco per l'amministratore: le ultime 100, con l'email di chi ha scritto per potergli rispondere.
create or replace function public.tactiq_report_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    return null;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'at', x.created_at, 'nick', x.nick, 'email', x.email,
                                        'version', x.version, 'device', x.device, 'view', x.view, 'body', x.body) order by x.id desc)
    from (select r.*, u.email from public.tactiq_reports r left join auth.users u on u.id = r.user_id order by r.id desc limit 100) x
  ), '[]'::jsonb);
end
$$;

-- L'amministratore cancella una segnalazione letta.
create or replace function public.tactiq_report_del(p_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    return 'non_admin';
  end if;
  delete from public.tactiq_reports r where r.id = p_id;
  return 'ok';
end
$$;

revoke all on function public.tactiq_report_put(text, text, text, text, text) from public, anon;
revoke all on function public.tactiq_report_list() from public, anon;
revoke all on function public.tactiq_report_del(bigint) from public, anon;
grant execute on function public.tactiq_report_put(text, text, text, text, text) to authenticated;
grant execute on function public.tactiq_report_list() to authenticated;
grant execute on function public.tactiq_report_del(bigint) to authenticated;

-- "Elimina account e dati" porta via anche il codice di recupero; le segnalazioni restano, senza più il nome dell'account.
-- (Lo fanno da soli i collegamenti "on delete" delle due tabelle nuove.)

-- Controllo: deve restituire otto righe, una per funzione, tutte con security_definer = true.
select p.proname as funzione, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('is_admin', 'tactiq_recovery_new', 'tactiq_recovery_has', 'tactiq_recovery_del', 'tactiq_recovery_use',
                    'tactiq_report_put', 'tactiq_report_list', 'tactiq_report_del')
order by 1;
