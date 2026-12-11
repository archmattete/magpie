// MAGPIE → CardTrader proxy (Supabase Edge Function).
// The CardTrader token lives only in the Supabase secret CARDTRADER_TOKEN.
// Only the account whose user id is in the secret MAGPIE_OWNER can use it.
// Writing is limited to wishlists: POST /wishlists (create) and DELETE /wishlists/:id,
// and only wishlists whose name starts with "MAGPIE" can be deleted.
const API = "https://api.cardtrader.com/api/v2";
const ALLOWED = [
  /^info$/, /^games$/, /^expansions$/, /^expansions\/export$/,
  /^blueprints\/export$/, /^marketplace\/products$/,
  /^orders$/, /^orders\/\d+$/, /^wishlists$/, /^wishlists\/\d+$/,
];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Verify the caller with Supabase Auth itself (works with any JWT signing keys).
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
  if (!["GET", "POST", "DELETE"].includes(req.method)) return json({ error: "method" }, 405);
  const owner = Deno.env.get("MAGPIE_OWNER"), token = Deno.env.get("CARDTRADER_TOKEN");
  if (!owner || !token) return json({ error: "not configured" }, 500);
  if ((await userId(req)) !== owner) return json({ error: "forbidden" }, 403);
  const url = new URL(req.url);
  const path = (url.searchParams.get("path") || "").replace(/^\/+/, "");
  if (!ALLOWED.some((r) => r.test(path))) return json({ error: "path not allowed" }, 400);
  url.searchParams.delete("path");
  const ct = { Authorization: `Bearer ${token}`, Accept: "application/json" };
  if (req.method === "POST" && path !== "wishlists") return json({ error: "write not allowed" }, 400);
  if (req.method === "DELETE") {
    if (!/^wishlists\/\d+$/.test(path)) return json({ error: "write not allowed" }, 400);
    const w = await fetch(`${API}/${path}`, { headers: ct }).then((x) => x.json()).catch(() => null);
    if (!w || !/^MAGPIE/.test(String(w.name || ""))) return json({ error: "only MAGPIE wishlists can be deleted" }, 403);
  }
  const r = await fetch(`${API}/${path}?${url.searchParams}`, {
    method: req.method,
    headers: req.method === "POST" ? { ...ct, "Content-Type": "application/json" } : ct,
    body: req.method === "POST" ? await req.text() : undefined,
  });
  return new Response(await r.text(), {
    status: r.status,
    headers: { ...cors, "Content-Type": r.headers.get("content-type") || "application/json" },
  });
});
