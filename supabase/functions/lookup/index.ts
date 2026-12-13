// MAGPIE → online search proxy (Supabase Edge Function "lookup").
// Used by the "🔎 Search online" box when adding an item, for the sources that need a key:
//   src=tmdb   movies          (secret TMDB_TOKEN: TMDB "API Read Access Token", or the short API key)
//   src=bgg    board games     (secret BGG_TOKEN: BoardGameGeek application token)
//   src=gbooks books (optional)(secret GOOGLE_BOOKS_KEY: used when Google's free shared quota runs out)
//   src=igdb   video games     (secrets IGDB_CLIENT_ID + IGDB_CLIENT_SECRET: a free Twitch developer application)
// The keys live only in Supabase secrets. Only the account in MAGPIE_OWNER can use it. Read-only.
const SOURCES: Record<string, { base: string; paths: RegExp[] }> = {
  tmdb: { base: "https://api.themoviedb.org/3", paths: [/^search\/movie$/, /^movie\/\d+$/] },
  bgg: { base: "https://boardgamegeek.com/xmlapi2", paths: [/^search$/, /^thing$/] },
  gbooks: { base: "https://www.googleapis.com/books/v1", paths: [/^volumes$/] },
  igdb: { base: "https://api.igdb.com/v4", paths: [/^games$/] },
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SUPA = Deno.env.get("SUPABASE_URL") || "https://rbvwojywfqdywjgislwf.supabase.co";
const KEY = Deno.env.get("SUPABASE_ANON_KEY") || "sb_publishable_Lo4cmbarSTsUrByIH8qrWQ_tc4lib5D";
async function userId(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+/i.test(auth)) return null;
  const r = await fetch(`${SUPA}/auth/v1/user`, { headers: { Authorization: auth, apikey: KEY } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u && typeof u.id === "string" ? u.id : null;
}

// IGDB: token dell'app Twitch (dura circa 60 giorni), tenuto in memoria e rinnovato quando scade
let igdbTok: { v: string; until: number } | null = null;
async function igdbToken(id: string, secret: string, fresh = false): Promise<string | null> {
  if (!fresh && igdbTok && Date.now() < igdbTok.until) return igdbTok.v;
  const r = await fetch(`https://id.twitch.tv/oauth2/token?${new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" })}`, { method: "POST" });
  if (!r.ok) return null;
  const j = await r.json();
  igdbTok = { v: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 - 3600_000 };
  return igdbTok.v;
}
async function igdbSearch(q: string): Promise<Response> {
  const id = Deno.env.get("IGDB_CLIENT_ID"), secret = Deno.env.get("IGDB_CLIENT_SECRET");
  if (!id || !secret) return json({ error: "no key", src: "igdb" }, 503);
  const text = q.replace(/["\\]/g, " ").trim().slice(0, 100);
  if (!text) return json([]);
  const body = `search "${text}"; fields name,first_release_date,cover.image_id,platforms.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name; limit 20;`;
  for (const fresh of [false, true]) {
    const tok = await igdbToken(id, secret, fresh);
    if (!tok) return json({ error: "no key", src: "igdb" }, 503);
    const r = await fetch("https://api.igdb.com/v4/games", { method: "POST", headers: { "Client-ID": id, Authorization: `Bearer ${tok}`, Accept: "application/json" }, body });
    if (r.status === 401 && !fresh) continue;   // token scaduto: ne chiede uno nuovo
    return new Response(await r.text(), { status: r.status, headers: { ...cors, "Content-Type": "application/json" } });
  }
  return json({ error: "igdb" }, 502);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "method" }, 405);
  const owner = Deno.env.get("MAGPIE_OWNER");
  if (!owner) return json({ error: "not configured" }, 500);
  if ((await userId(req)) !== owner) return json({ error: "forbidden" }, 403);
  const url = new URL(req.url);
  const src = url.searchParams.get("src") || "";
  const s = SOURCES[src];
  const path = (url.searchParams.get("path") || "").replace(/^\/+/, "");
  if (!s || !s.paths.some((r) => r.test(path))) return json({ error: "path not allowed" }, 400);
  if (src === "igdb") return igdbSearch(url.searchParams.get("q") || "");
  url.searchParams.delete("src");
  url.searchParams.delete("path");
  const headers: Record<string, string> = { Accept: "application/json, text/xml" };
  if (src === "tmdb") {
    const t = Deno.env.get("TMDB_TOKEN");
    if (!t) return json({ error: "no key", src }, 503);
    if (/^[0-9a-f]{32}$/i.test(t)) url.searchParams.set("api_key", t); else headers.Authorization = `Bearer ${t}`;
  }
  if (src === "bgg") {
    const t = Deno.env.get("BGG_TOKEN");
    if (!t) return json({ error: "no key", src }, 503);
    headers.Authorization = `Bearer ${t}`;
  }
  if (src === "gbooks") {
    const t = Deno.env.get("GOOGLE_BOOKS_KEY");
    if (!t) return json({ error: "no key", src }, 503);
    url.searchParams.set("key", t);
  }
  const r = await fetch(`${s.base}/${path}?${url.searchParams}`, { headers });
  return new Response(await r.text(), {
    status: r.status,
    headers: { ...cors, "Content-Type": r.headers.get("content-type") || "application/json" },
  });
});
