-- TACTIQ: statistiche sugli utenti per l'Area amministratore (Altro > Area amministratore > Statistiche utenti).
-- Copia della funzione già installata nel database, ricavata il 30/12/2026 con pg_get_functiondef.
-- Serve solo se si ricrea il progetto Supabase da zero: si può rieseguire senza danni.
-- Risponde soltanto a chi è amministratore e restituisce numeri, mai dati personali.

CREATE OR REPLACE FUNCTION public.tactiq_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'Solo per l''amministratore'; end if;
  with u as (
    select au.id, au.created_at,
           greatest(au.last_sign_in_at, (select max(d.updated_at) from public.docs d where d.path like 'data/users/' || au.id::text || '/%')) as seen
    from auth.users au
  ),
  t as (
    select e as team from public.docs d, jsonb_array_elements(coalesce(d.data->'list','[]'::jsonb)) e
    where d.path like 'data/users/%/teams'
  ),
  l as (select (x->>'g')::int as g from t, jsonb_array_elements(coalesce(team->'lineups','[]'::jsonb)) x),
  w as (select date_trunc('week', created_at)::date as wk, count(*) as n from u where created_at > now() - interval '12 weeks' group by 1)
  select jsonb_build_object(
    'utenti', (select count(*) from u),
    'nuovi7', (select count(*) from u where created_at > now() - interval '7 days'),
    'attivi7', (select count(*) from u where seen > now() - interval '7 days'),
    'attivi30', (select count(*) from u where seen > now() - interval '30 days'),
    'squadre', (select count(*) from t),
    'classic', (select count(*) from t where team->'league'->>'mode' = 'classic'),
    'mantra', (select count(*) from t where team->'league'->>'mode' = 'mantra'),
    'formazioni', (select count(*) from l),
    'perGiornata', coalesce((select jsonb_agg(jsonb_build_array(g, n) order by g) from (select g, count(*) n from l group by g order by g desc limit 8) s), '[]'::jsonb),
    'settimane', coalesce((select jsonb_agg(jsonb_build_array(wk, n) order by wk) from w), '[]'::jsonb),
    'at', now()
  ) into res;
  return res;
end $function$;

grant execute on function public.tactiq_stats() to authenticated;
