// MAGPIE → Commander Spellbook proxy (Supabase Edge Function).
// Commander Spellbook does not allow calls straight from a web page, so the app asks through here.
// No secrets needed: only the MAGPIE account in MAGPIE_OWNER (already set for CardTrader) can use it.
const API = "https://backend.commanderspellbook.com/find-my-combos";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const owner = Deno.env.get("MAGPIE_OWNER");
  if (!owner) return json({ error: "not configured" }, 500);
  if ((await userId(req)) !== owner) return json({ error: "forbidden" }, 403);
  const body = await req.text();
  if (body.length > 200_000) return json({ error: "too big" }, 413);
  const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body });
  return new Response(await r.text(), { status: r.status, headers: { ...cors, "Content-Type": "application/json" } });
});
