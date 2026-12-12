// MAGPIE → online search proxy (Supabase Edge Function "lookup").
// Used by the "🔎 Search online" box when adding an item, for the sources that need a key:
//   src=tmdb   movies          (secret TMDB_TOKEN: TMDB "API Read Access Token", or the short API key)
//   src=bgg    board games     (secret BGG_TOKEN: BoardGameGeek application token)
//   src=gbooks books (optional)(secret GOOGLE_BOOKS_KEY: used when Google's free shared quota runs out)
// The keys live only in Supabase secrets. Only the account in MAGPIE_OWNER can use it. Read-only.
const SOURCES: Record<string, { base: string; paths: RegExp[] }> = {
  tmdb: { base: "https://api.themoviedb.org/3", paths: [/^search\/movie$/, /^movie\/\d+$/] },
  bgg: { base: "https://boardgamegeek.com/xmlapi2", paths: [/^search$/, /^thing$/] },
  gbooks: { base: "https://www.googleapis.com/books/v1", paths: [/^volumes$/] },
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
