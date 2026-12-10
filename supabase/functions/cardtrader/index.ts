// MAGPIE → CardTrader proxy (Supabase Edge Function).
// The CardTrader token lives only in the Supabase secret CARDTRADER_TOKEN.
// Only the account whose user id is in the secret MAGPIE_OWNER can use it.
const API = "https://api.cardtrader.com/api/v2";
const ALLOWED = [
  /^info$/, /^games$/, /^expansions$/, /^expansions\/export$/,
  /^blueprints\/export$/, /^marketplace\/products$/,
  /^orders$/, /^orders\/\d+$/, /^wishlists$/, /^wishlists\/\d+$/,
];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function userId(req: Request): string | null {
  // The gateway has already verified the JWT signature (verify_jwt on).
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  try {
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return p.role === "authenticated" ? p.sub : null;
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "method" }, 405);
  const owner = Deno.env.get("MAGPIE_OWNER"), token = Deno.env.get("CARDTRADER_TOKEN");
  if (!owner || !token) return json({ error: "not configured" }, 500);
  if (userId(req) !== owner) return json({ error: "forbidden" }, 403);
  const url = new URL(req.url);
  const path = (url.searchParams.get("path") || "").replace(/^\/+/, "");
  if (!ALLOWED.some((r) => r.test(path))) return json({ error: "path not allowed" }, 400);
  url.searchParams.delete("path");
  const r = await fetch(`${API}/${path}?${url.searchParams}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  return new Response(await r.text(), {
    status: r.status,
    headers: { ...cors, "Content-Type": r.headers.get("content-type") || "application/json" },
  });
});
