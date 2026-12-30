// @ts-nocheck
// TACTIQ: aggiornamento automatico di risultati, calendario, classifica, gol e assist.
// Funzione per Supabase Edge Functions. Dati gratuiti da football-data.org (Serie A).
import { createClient } from "jsr:@supabase/supabase-js@2";

// ---- Trasformazione dei dati ----
// deno-lint-ignore-file no-explicit-any
// Logica di trasformazione (condivisa tra la funzione e i test).
const TEAMS = [
  ['Inter', ['internazionale', 'inter']], ['Milan', ['milan']], ['Atalanta', ['atalanta']], ['Bologna', ['bologna']],
  ['Cagliari', ['cagliari']], ['Como', ['como']], ['Fiorentina', ['fiorentina']], ['Frosinone', ['frosinone']],
  ['Genoa', ['genoa']], ['Juventus', ['juventus']], ['Lazio', ['lazio']], ['Lecce', ['lecce']], ['Monza', ['monza']],
  ['Napoli', ['napoli']], ['Parma', ['parma']], ['Roma', ['roma']], ['Sassuolo', ['sassuolo']], ['Torino', ['torino']],
  ['Udinese', ['udinese']], ['Venezia', ['venezia']], ['Verona', ['verona']], ['Empoli', ['empoli']], ['Pisa', ['pisa']],
  ['Cremonese', ['cremonese']], ['Salernitana', ['salernitana']], ['Sampdoria', ['sampdoria']], ['Spezia', ['spezia']],
  ['Palermo', ['palermo']], ['Bari', ['bari']], ['Catanzaro', ['catanzaro']], ['Cesena', ['cesena']], ['Modena', ['modena']]
];
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
function teamName(t) {
  const full = norm(((t && t.name) || '') + ' ' + ((t && t.shortName) || ''));
  for (const [name, keys] of TEAMS) if (keys.some((k) => new RegExp('(^| )' + k + '( |$)').test(full))) return name;
  return (t && (t.shortName || t.name)) || '?';
}

// Calendario: tutte le giornate, unendo i risultati inseriti a mano se l'API non li ha ancora.
function buildCalendar(matchesResp, previous, stamp) {
  const prevMap = new Map();
  for (const g of (previous && previous.giornate) || []) for (const m of g.matches) prevMap.set(m.h + '|' + m.a, m);
  const byRound = new Map();
  for (const x of matchesResp.matches || []) {
    if (!x.matchday) continue;
    const h = teamName(x.homeTeam), a = teamName(x.awayTeam);
    const m = { h, a, d: x.utcDate };
    if (x.status === 'SCHEDULED') m.tbc = true; // data nota, orario non ancora fissato
    if (x.status === 'POSTPONED') m.note = 'Rinviata';
    if (x.status === 'SUSPENDED') m.note = 'Sospesa';
    if (x.status === 'CANCELLED') m.note = 'Annullata';
    if (x.status === 'IN_PLAY' || x.status === 'PAUSED') m.live = true;
    const ft = (x.score && x.score.fullTime) || {};
    if (x.status === 'FINISHED' && ft.home != null && ft.away != null) { m.hs = ft.home; m.as = ft.away; }
    else if (m.live && ft.home != null && ft.away != null) { m.lhs = ft.home; m.las = ft.away; }
    else { const p = prevMap.get(h + '|' + a); if (p && p.hs != null && p.as != null && x.status !== 'POSTPONED') { m.hs = p.hs; m.as = p.as; m.manual = true; } }
    // Data o orario cambiati a mano dall'amministratore (dman): restano finché la fonte ufficiale non cambia la sua data,
    // finché non coincide con quella scelta a mano, o finché la partita non viene giocata. "od" è la data ufficiale, "otbc" dice che il suo orario è da confermare.
    const pm = prevMap.get(h + '|' + a);
    if (pm && pm.dman && pm.d && x.status !== 'FINISHED' && !m.live) {
      const changed = pm.od && Date.parse(pm.od) !== Date.parse(x.utcDate);
      const same = Date.parse(pm.d) === Date.parse(x.utcDate) && !!pm.tbc === !!m.tbc;
      if (!changed && !same) { m.od = x.utcDate; if (m.tbc) m.otbc = true; m.d = pm.d; m.dman = true; if (pm.tbc) m.tbc = true; else delete m.tbc; if (m.note === 'Rinviata') delete m.note; }
    }
    if (!byRound.has(x.matchday)) byRound.set(x.matchday, []);
    byRound.get(x.matchday).push(m);
  }
  const giornate = [...byRound.entries()].sort((a, b) => a[0] - b[0]).map(([n, ms]) => {
    ms.sort((p, q) => String(p.d).localeCompare(String(q.d)));
    // Recupero: partita giocata molto dopo il resto della giornata.
    const days = ms.filter((m) => !m.note).map((m) => Date.parse(m.d)).sort((a, b) => a - b);
    const median = days.length ? days[Math.floor(days.length / 2)] : 0;
    for (const m of ms) if (!m.note && median && Date.parse(m.d) - median > 6 * 864e5) m.note = 'Recupero';
    return { n, matches: ms };
  });
  return { giornate, source: 'Fonte: football-data.org, aggiornamento automatico.', updated: stamp, auto: true };
}

function buildStandings(resp, stamp) {
  const total = (resp.standings || []).find((s) => s.type === 'TOTAL') || (resp.standings || [])[0] || { table: [] };
  return {
    updated: stamp, source: 'Fonte: football-data.org.',
    table: total.table.map((r) => ({ pos: r.position, t: teamName(r.team), pg: r.playedGames, v: r.won, n: r.draw, p: r.lost, gf: r.goalsFor, gs: r.goalsAgainst, pt: r.points }))
  };
}

// Marcatori: gol e assist stagionali e una storia per giornata, per sapere chi ha segnato nell'ultimo turno.
function buildScorers(resp, previous, stamp) {
  const md = (resp.season && resp.season.currentMatchday) || null;
  const list = (resp.scorers || []).map((s) => ({ n: s.player && s.player.name, t: teamName(s.team), g: s.goals || 0, a: s.assists || 0, r: s.penalties || 0, pm: s.playedMatches || 0 }));
  const snap = {}; for (const p of list) snap[p.n + '|' + p.t] = [p.g, p.a];
  let storia = ((previous && previous.storia) || []).filter((x) => x.md !== md);
  storia.push({ md, at: Date.now(), s: snap });
  storia = storia.sort((a, b) => (a.md || 0) - (b.md || 0)).slice(-6);
  return { updated: stamp, md, list, storia, source: 'Fonte: football-data.org.' };
}

function stampNow(d) {
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d || new Date());
}
function seasonStart(d) { d = d || new Date(); return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; }
function calendarPath(season) { return 'calendario/serie-a-' + season + '-' + String((season + 1) % 100).padStart(2, '0'); }

// ---- Funzione ----
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let adminKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try { const ks = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const v = Object.values(ks)[0]; if (v) adminKey = String(v); } catch (_) { /* chiavi legacy */ }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, adminKey);

  // Chi può avviare l'aggiornamento: il programma automatico (con il codice segreto) o un amministratore dall'app.
  const secret = Deno.env.get("SYNC_SECRET") || "";
  const url = new URL(req.url);
  let ok = secret.length >= 12 && url.searchParams.get("k") === secret;
  if (!ok) {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (token) {
      const { data } = await sb.auth.getUser(token);
      if (data && data.user) {
        const { data: adm } = await sb.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
        ok = !!adm;
      }
    }
  }
  if (!ok) return json({ ok: false, errore: "Non autorizzato" }, 401);

  const fdToken = Deno.env.get("FOOTBALL_DATA_TOKEN");
  if (!fdToken) return json({ ok: false, errore: "Manca il segreto FOOTBALL_DATA_TOKEN" }, 500);
  const get = async (path: string) => {
    const r = await fetch("https://api.football-data.org/v4" + path, { headers: { "X-Auth-Token": fdToken } });
    if (!r.ok) throw new Error(`football-data.org ${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  const readDoc = async (path: string) => {
    const { data } = await sb.from("docs").select("data").eq("path", path).maybeSingle();
    return data ? data.data : null;
  };
  const writeDoc = async (path: string, data: unknown) => {
    const { error } = await sb.from("docs").upsert({ path, data, updated_at: new Date().toISOString() });
    if (error) throw new Error(`Salvataggio ${path}: ${error.message}`);
  };

  try {
    const season = Number(Deno.env.get("SEASON")) || seasonStart(new Date());
    const stamp = stampNow(new Date());
    const [matches, standings, scorers] = await Promise.all([
      get(`/competitions/SA/matches?season=${season}`),
      get(`/competitions/SA/standings?season=${season}`),
      get(`/competitions/SA/scorers?season=${season}&limit=300`),
    ]);
    const calPath = calendarPath(season);
    const cal = buildCalendar(matches, await readDoc(calPath), stamp);
    await writeDoc(calPath, cal);
    await writeDoc("calendario/classifica", buildStandings(standings, stamp));
    await writeDoc("listone/marcatori", buildScorers(scorers, await readDoc("listone/marcatori"), stamp));
    const finite = cal.giornate.reduce((s: number, g: any) => s + g.matches.filter((m: any) => m.hs != null).length, 0);
    return json({ ok: true, aggiornato: stamp, giornate: cal.giornate.length, partiteConRisultato: finite, marcatori: (scorers.scorers || []).length });
  } catch (e) {
    return json({ ok: false, errore: String((e as Error).message || e) }, 502);
  }
});
