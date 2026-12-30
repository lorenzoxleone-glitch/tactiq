-- TACTIQ: account e sicurezza. Da eseguire una volta nel SQL Editor di Supabase. Si può rieseguire senza danni.
-- Aggiunge tre cose, tutte usate dall'app:
--  1. PASSWORD DIMENTICATA: l'amministratore imposta una password provvisoria a un utente
--     (Altro > Area amministratore > Password dimenticata da un utente).
--  2. ELIMINA ACCOUNT: "Elimina account e dati" cancella davvero anche l'account, non solo i dati.
--  3. CODICE D'INVITO: se l'amministratore ne sceglie uno, si può registrare solo chi lo conosce
--     (Altro > Area amministratore > Chi può registrarsi). Senza codice la registrazione resta libera.
--
-- Sicurezza:
--  - le funzioni riservate rispondono solo a chi è nella tabella public.admins;
--  - nessuno può leggere le password: quelle salvate sono cifrate e restano tali;
--  - il codice d'invito sta in una tabella che l'app non può leggere direttamente.

-- ============ 1. Password provvisoria ============

create extension if not exists pgcrypto with schema extensions;

create or replace function public.tactiq_admin_set_password(p_email text, p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    return 'non_admin';
  end if;
  if p_password is null or length(p_password) < 8 or length(p_password) > 72 then
    return 'password_non_valida';
  end if;

  select u.id into v_id from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_id is null then
    return 'utente_non_trovato';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where id = v_id;

  -- Chi stava usando l'account con la vecchia password deve rientrare (non vale per l'amministratore stesso).
  if v_id <> auth.uid() then
    begin
      delete from auth.sessions s where s.user_id = v_id;
    exception when others then
      null;
    end;
  end if;

  return 'ok';
end
$$;

revoke all on function public.tactiq_admin_set_password(text, text) from public;
revoke all on function public.tactiq_admin_set_password(text, text) from anon;
grant execute on function public.tactiq_admin_set_password(text, text) to authenticated;

-- ============ 2. Elimina account ============
-- Cancella i dati e l'account di chi la chiama. L'amministratore non può eliminarsi da qui,
-- altrimenti TACTIQ resterebbe senza nessuno che aggiorna listone e bollettino.

create or replace function public.tactiq_delete_me()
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
  if exists (select 1 from public.admins a where a.user_id = v_id) then
    return 'admin';
  end if;
  delete from public.docs d where d.path like 'data/users/' || v_id::text || '/%';
  delete from auth.users u where u.id = v_id;
  return 'ok';
end
$$;

revoke all on function public.tactiq_delete_me() from public;
revoke all on function public.tactiq_delete_me() from anon;
grant execute on function public.tactiq_delete_me() to authenticated;

-- ============ 3. Codice d'invito ============

create table if not exists public.tactiq_settings (
  k text primary key,
  v text
);
alter table public.tactiq_settings enable row level security;
-- Nessuna regola di accesso: l'app non può leggere né scrivere questa tabella, solo le funzioni qui sotto.
revoke all on public.tactiq_settings from anon, authenticated;

-- Legge il codice attuale (solo amministratore). Vuoto = registrazione libera.
create or replace function public.tactiq_get_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    return null;
  end if;
  return coalesce((select s.v from public.tactiq_settings s where s.k = 'invito'), '');
end
$$;

-- Imposta o toglie il codice (solo amministratore). Codice vuoto = registrazione libera.
create or replace function public.tactiq_set_invite(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := trim(coalesce(p_code, ''));
begin
  if auth.uid() is null or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    return 'non_admin';
  end if;
  if length(v_code) > 40 or (v_code <> '' and length(v_code) < 4) then
    return 'codice_non_valido';
  end if;
  insert into public.tactiq_settings (k, v) values ('invito', v_code)
  on conflict (k) do update set v = excluded.v;
  return 'ok';
end
$$;

revoke all on function public.tactiq_get_invite() from public;
revoke all on function public.tactiq_get_invite() from anon;
grant execute on function public.tactiq_get_invite() to authenticated;
revoke all on function public.tactiq_set_invite(text) from public;
revoke all on function public.tactiq_set_invite(text) from anon;
grant execute on function public.tactiq_set_invite(text) to authenticated;

-- Controllo alla registrazione: se c'è un codice, chi si registra deve averlo scritto giusto
-- (maiuscole e minuscole non contano). Se il codice non c'è, o se qualcosa va storto nel leggerlo,
-- la registrazione passa: questo controllo non deve mai bloccare tutti per errore.
create or replace function public.tactiq_check_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  begin
    select s.v into v_code from public.tactiq_settings s where s.k = 'invito';
  exception when others then
    return new;
  end;
  if v_code is null or trim(v_code) = '' then
    return new;
  end if;
  if lower(trim(coalesce(new.raw_user_meta_data ->> 'invito', ''))) = lower(trim(v_code)) then
    return new;
  end if;
  raise exception 'TACTIQ: codice di invito mancante o sbagliato';
end
$$;

drop trigger if exists tactiq_check_invite on auth.users;
create trigger tactiq_check_invite
  before insert on auth.users
  for each row execute function public.tactiq_check_invite();

-- Controllo: deve restituire quattro righe, una per funzione.
select p.proname as funzione, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('tactiq_admin_set_password', 'tactiq_delete_me', 'tactiq_get_invite', 'tactiq_set_invite')
order by 1;
