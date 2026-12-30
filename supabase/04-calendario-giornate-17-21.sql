-- TACTIQ: aggiunge al calendario le giornate dalla 17 alla 21 (gennaio 2027).
-- Da eseguire nel SQL Editor di Supabase. Si puo' rieseguire senza danni:
-- le giornate 17-21 vengono sostituite, quelle gia' presenti (13-16) restano come sono, risultati compresi.
-- In piu' fissa data e ora di Frosinone-Lazio della 16a giornata, che era rimasta "da confermare".

with nuove as (
  select $tq$[{"n":17,"matches":[{"h":"Cagliari","a":"Genoa","d":"2027-01-02T12:30:00+01:00"},{"h":"Fiorentina","a":"Lazio","d":"2027-01-02T15:00:00+01:00"},{"h":"Torino","a":"Venezia","d":"2027-01-02T15:00:00+01:00"},{"h":"Roma","a":"Frosinone","d":"2027-01-02T18:00:00+01:00"},{"h":"Monza","a":"Milan","d":"2027-01-02T20:45:00+01:00"},{"h":"Inter","a":"Sassuolo","d":"2027-01-03T12:30:00+01:00"},{"h":"Como","a":"Lecce","d":"2027-01-03T15:00:00+01:00"},{"h":"Udinese","a":"Atalanta","d":"2027-01-03T15:00:00+01:00"},{"h":"Parma","a":"Napoli","d":"2027-01-03T18:00:00+01:00"},{"h":"Bologna","a":"Juventus","d":"2027-01-03T20:45:00+01:00"}]},{"n":18,"matches":[{"h":"Genoa","a":"Monza","d":"2027-01-05T18:30:00+01:00"},{"h":"Venezia","a":"Roma","d":"2027-01-05T18:30:00+01:00"},{"h":"Milan","a":"Fiorentina","d":"2027-01-05T20:45:00+01:00"},{"h":"Juventus","a":"Torino","d":"2027-01-06T12:30:00+01:00"},{"h":"Frosinone","a":"Bologna","d":"2027-01-06T15:00:00+01:00"},{"h":"Lecce","a":"Parma","d":"2027-01-06T15:00:00+01:00"},{"h":"Atalanta","a":"Como","d":"2027-01-06T18:00:00+01:00"},{"h":"Lazio","a":"Inter","d":"2027-01-06T20:45:00+01:00"},{"h":"Sassuolo","a":"Udinese","d":"2027-01-07T18:30:00+01:00"},{"h":"Napoli","a":"Cagliari","d":"2027-01-07T20:45:00+01:00"}]},{"n":19,"matches":[{"h":"Monza","a":"Frosinone","d":"2027-01-09T15:00:00+01:00"},{"h":"Roma","a":"Milan","d":"2027-01-09T18:00:00+01:00"},{"h":"Bologna","a":"Genoa","d":"2027-01-09T20:45:00+01:00"},{"h":"Como","a":"Lazio","d":"2027-01-10T12:30:00+01:00"},{"h":"Fiorentina","a":"Lecce","d":"2027-01-10T15:00:00+01:00"},{"h":"Parma","a":"Venezia","d":"2027-01-10T15:00:00+01:00"},{"h":"Torino","a":"Atalanta","d":"2027-01-10T18:00:00+01:00"},{"h":"Inter","a":"Juventus","d":"2027-01-10T20:45:00+01:00"},{"h":"Cagliari","a":"Sassuolo","d":"2027-01-11T18:30:00+01:00"},{"h":"Udinese","a":"Napoli","d":"2027-01-11T20:45:00+01:00"}]},{"n":20,"matches":[{"h":"Parma","a":"Inter","d":"2027-01-15T18:30:00+01:00"},{"h":"Atalanta","a":"Roma","d":"2027-01-15T20:45:00+01:00"},{"h":"Cagliari","a":"Como","d":"2027-01-16T15:00:00+01:00"},{"h":"Lazio","a":"Bologna","d":"2027-01-16T18:00:00+01:00"},{"h":"Napoli","a":"Fiorentina","d":"2027-01-16T20:45:00+01:00"},{"h":"Lecce","a":"Udinese","d":"2027-01-17T12:30:00+01:00"},{"h":"Sassuolo","a":"Monza","d":"2027-01-17T15:00:00+01:00"},{"h":"Milan","a":"Torino","d":"2027-01-17T18:00:00+01:00"},{"h":"Juventus","a":"Genoa","d":"2027-01-17T20:45:00+01:00"},{"h":"Venezia","a":"Frosinone","d":"2027-01-18T20:45:00+01:00"}]},{"n":21,"matches":[{"h":"Bologna","a":"Atalanta","d":"2027-01-22T20:45:00+01:00"},{"h":"Fiorentina","a":"Sassuolo","d":"2027-01-23T15:00:00+01:00"},{"h":"Lecce","a":"Torino","d":"2027-01-23T15:00:00+01:00"},{"h":"Inter","a":"Venezia","d":"2027-01-23T18:00:00+01:00"},{"h":"Roma","a":"Udinese","d":"2027-01-23T20:45:00+01:00"},{"h":"Genoa","a":"Parma","d":"2027-01-24T12:30:00+01:00"},{"h":"Como","a":"Napoli","d":"2027-01-24T15:00:00+01:00"},{"h":"Frosinone","a":"Milan","d":"2027-01-24T18:00:00+01:00","tbc":true},{"h":"Juventus","a":"Cagliari","d":"2027-01-24T20:45:00+01:00"},{"h":"Monza","a":"Lazio","d":"2027-01-25T20:45:00+01:00"}]}]$tq$::jsonb as j
),
vecchie as (
  select case when (g.val->>'n')::int = 16 then jsonb_set(g.val, '{matches}', (
           select jsonb_agg(case when x.m->>'h' = 'Frosinone' and x.m->>'a' = 'Lazio'
                                 then (x.m - 'tbc') || '{"d":"2026-12-18T18:30:00+01:00"}'::jsonb else x.m end order by x.o)
           from jsonb_array_elements(g.val->'matches') with ordinality as x(m, o)))
         else g.val end as val
  from public.docs d, jsonb_array_elements(d.data->'giornate') as g(val)
  where d.path = 'calendario/serie-a-2026-27'
    and (g.val->>'n')::int not in (select (n.val->>'n')::int from nuove, jsonb_array_elements(nuove.j) as n(val))
),
tutte as (
  select val from vecchie
  union all
  select n.val from nuove, jsonb_array_elements(nuove.j) as n(val)
)
update public.docs d
set data = d.data || jsonb_build_object(
      'giornate', (select jsonb_agg(val order by (val->>'n')::int) from tutte),
      'source', $tq$Fonte: date e orari ufficiali della Lega Serie A 2026/27 per le giornate 13–21, come riportati da DAZN, Sky Sport, Corriere dello Sport, MilanNews, Tuttofantacalcio ed Eurosport.$tq$::text,
      'updated', '30/12/2026'),
    updated_at = now()
where d.path = 'calendario/serie-a-2026-27';

-- Controllo: deve elencare le giornate dalla 13 alla 21, ognuna con 10 partite.
select (g->>'n')::int as giornata, jsonb_array_length(g->'matches') as partite
from public.docs d, jsonb_array_elements(d.data->'giornate') g
where d.path = 'calendario/serie-a-2026-27' order by 1;
