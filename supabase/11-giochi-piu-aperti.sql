-- TACTIQ: quali giochi vengono aperti di più (Altro > Area amministratore > Statistiche utenti).
-- L'app segna nel profilo di ognuno quante volte apre ciascun gioco; questa funzione somma quei numeri
-- per tutti gli iscritti. Risponde soltanto all'amministratore e restituisce solo totali: per ogni gioco
-- quante aperture e quante persone diverse, mai chi.
-- Non tocca nessun dato e si può rieseguire senza danni. Finché non è installata, l'app nasconde il riquadro.

create or replace function public.tactiq_game_stats()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'Solo per l''amministratore'; end if;
  with righe as (
    -- una riga per profilo e per gioco; si accettano solo nomi di gioco ben fatti e numeri veri
    select d.path, e.key as k,
           case when jsonb_typeof(e.value) = 'number' then least(99999, floor((e.value #>> '{}')::numeric)) else 0 end as n
    from public.docs d
    cross join lateral jsonb_each(case when jsonb_typeof(d.data->'g'->'n') = 'object' then d.data->'g'->'n' else '{}'::jsonb end) e
    where d.path like 'data/users/%/profile' and e.key ~ '^g-[a-z0-9]{1,20}$'
  ),
  buone as (
    -- al massimo 40 giochi per profilo: un profilo gonfiato a mano non può riempire la classifica
    select path, k, n from (select path, k, n, row_number() over (partition by path order by k) as pos from righe where n >= 1) x where pos <= 40
  ),
  somma as (select k, sum(n)::bigint as n, count(*)::int as u from buone group by k order by sum(n) desc, k limit 60)
  select jsonb_build_object(
    'giochi', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n, 'u', u) order by n desc, k) from somma), '[]'::jsonb),
    'giocatori', (select count(distinct path) from buone),
    'at', now()
  ) into res;
  return res;
end $function$;

revoke all on function public.tactiq_game_stats() from public, anon;
grant execute on function public.tactiq_game_stats() to authenticated;

-- Controllo finale: deve comparire una riga con security_definer = true.
select p.proname as funzione, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'tactiq_game_stats';
