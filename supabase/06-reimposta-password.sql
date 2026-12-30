-- TACTIQ: password dimenticata.
-- Permette all'amministratore di impostare una password provvisoria a un utente che l'ha dimenticata,
-- dall'app: Altro > Area amministratore > Password dimenticata da un utente.
-- Da eseguire una volta nel SQL Editor di Supabase. Si puo' rieseguire senza danni.
--
-- Sicurezza:
--  - funziona solo per chi e' nella tabella public.admins (gli altri ricevono 'non_admin');
--  - non permette di leggere nessuna password: quelle salvate sono cifrate e restano tali;
--  - chiude le sessioni aperte dell'utente, che deve rientrare con la password nuova.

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

-- Controllo: deve restituire una riga con il nome della funzione.
select p.proname as funzione, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'tactiq_admin_set_password';
