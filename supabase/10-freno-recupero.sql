-- TACTIQ · 10: un freno ai tentativi sul codice di recupero
--
-- Da eseguire una volta nel SQL Editor di Supabase, DOPO il file 08. Si può rieseguire senza danni.
-- Se un giorno riesegui il file 08, riesegui anche questo subito dopo: il file 08 rimette la funzione senza freno.
--
-- Perché serve. «Nuova password con email + codice» deve rispondere anche a chi non ha fatto l'accesso, e ogni
-- tentativo costa al server un calcolo pesante (lo stesso che protegge le password). Indovinare un codice resta
-- impossibile: sono 16 caratteri, e dopo 5 errori quell'account si ferma per 15 minuti. Ma chi mandasse migliaia
-- di richieste al secondo potrebbe rallentare il database per tutti. Questo file mette un tetto: al massimo
-- 20 tentativi al minuto in tutto; oltre, la funzione risponde «affollato» senza fare il calcolo.
--
-- Il rovescio: chi manda 20 richieste al minuto può tenere fermo il recupero con codice finché insiste. Resta
-- comunque la password provvisoria impostata dall'amministratore (Altro > Area amministratore).

create table if not exists public.tactiq_recovery_rate (
  slot timestamptz primary key,          -- il minuto
  n integer not null default 0           -- quanti tentativi in quel minuto
);
alter table public.tactiq_recovery_rate enable row level security;
-- Nessuna regola di accesso: l'app non può leggere né scrivere questa tabella, solo la funzione qui sotto.
revoke all on public.tactiq_recovery_rate from public, anon, authenticated;

-- Uguale a quella del file 08, con il freno subito dopo il controllo sulla password.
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
  v_n integer;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if p_password is null or length(p_password) < 8 or length(p_password) > 72 then
    return 'password_non_valida';
  end if;

  -- il freno: si conta prima di qualsiasi calcolo pesante
  insert into public.tactiq_recovery_rate as t (slot, n)
  values (date_trunc('minute', now()), 1)
  on conflict (slot) do update set n = t.n + 1
  returning t.n into v_n;
  delete from public.tactiq_recovery_rate t where t.slot < now() - interval '1 hour';
  if v_n > 20 then
    return 'affollato';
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

revoke all on function public.tactiq_recovery_use(text, text, text) from public;
grant execute on function public.tactiq_recovery_use(text, text, text) to anon, authenticated;

-- Controllo finale: deve comparire una riga, con security_definer = true e freno = true.
select p.proname as funzione, p.prosecdef as security_definer,
       position('tactiq_recovery_rate' in p.prosrc) > 0 as freno
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'tactiq_recovery_use';
