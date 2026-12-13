// MAGPIE → phone notifications (Supabase Edge Function "notify").
// Called every hour by the database job (header x-magpie-cron) and by the app (signed-in user).
// Sends: price alerts reached (wishlist), big moves in the collection, the weekly summary, backup problems.
// Prices come from MAGPIE's nightly price history (hist-data branch on GitHub).
// Keys: the VAPID keys are created here on the first run and kept in the table notify_keys (no access from the app).
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const SUPA = Deno.env.get("SUPABASE_URL") || "https://rbvwojywfqdywjgislwf.supabase.co";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "sb_publishable_Lo4cmbarSTsUrByIH8qrWQ_tc4lib5D";
function serviceKey(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try { const j = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return j.default || Object.values(j)[0] as string || ""; } catch { return ""; }
}
const SKEY = serviceKey();
const HIST = "https://raw.githubusercontent.com/archmattete/magpie/hist-data/";
const APP = "https://archmattete.github.io/magpie/";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/* ---------- Database (service key: only on the server) ---------- */
function sh(extra: Record<string, string> = {}) {
  const h: Record<string, string> = { apikey: SKEY, ...extra };
  if (!SKEY.startsWith("sb_secret_")) h.Authorization = `Bearer ${SKEY}`;
  return h;
}
async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPA}/rest/v1/${path}`, { ...init, headers: { ...sh(), "Content-Type": "application/json", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`db ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}
const upsert = (table: string, row: unknown, conflict: string) =>
  db(`${table}?on_conflict=${conflict}`, { method: "POST", body: JSON.stringify(row), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });

async function userId(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+/i.test(auth)) return null;
  const r = await fetch(`${SUPA}/auth/v1/user`, { headers: { Authorization: auth, apikey: ANON } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u && typeof u.id === "string" ? u.id : null;
}

/* ---------- Push ---------- */
let server: webpush.ApplicationServer | null = null, publicKey = "", cronSecret = "";
async function keys() {
  if (server) return;
  const row = (await db("notify_keys?id=eq.1&select=vapid,cron_secret"))?.[0];
  cronSecret = row?.cron_secret || "";
  let exported = row?.vapid;
  if (!exported) {
    const k = await webpush.generateVapidKeys({ extractable: true });
    exported = await webpush.exportVapidKeys(k);
    await upsert("notify_keys", { id: 1, vapid: exported }, "id");
  }
  const vk = await webpush.importVapidKeys(exported, { extractable: false });
  publicKey = await webpush.exportApplicationServerKey(vk);
  server = await webpush.ApplicationServer.new({ contactInformation: APP, vapidKeys: vk });
}
type Msg = { title: string; body: string; url?: string; tag?: string; actions?: { action: string; title: string }[] };
async function send(uid: string, msg: Msg) {
  await keys();
  const subs = await db(`push_subs?user_id=eq.${uid}&select=endpoint,p256dh,auth`) || [];
  let ok = 0;
  for (const s of subs) {
    try {
      await server!.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(JSON.stringify(msg), { ttl: 86400 });
      ok++;
    } catch (e) {
      const st = (e as { response?: Response }).response?.status;
      if (st === 404 || st === 410) await db(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: "DELETE" }).catch(() => {});
    }
  }
  return ok;
}

/* ---------- Prices from the nightly history ---------- */
type Item = Record<string, any>;
const colorKey = (i: Item) => {
  const g = String(i.fields?.game || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return g.includes("magic") ? "magic" : g.includes("pokemon") ? "pokemon" : g.includes("yu-gi") || g.includes("yugi") ? "yugioh" : "";
};
const isFoil = (i: Item) => /foil|holo|reverse/i.test(i.fields?.finish || "");
const hnum = (s: string) => (/^\d+$/.test(String(s)) ? String(Number(s)) : String(s || "").toUpperCase());
const hnorm = (s: string) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function ref(i: Item, index: any): { pack: string; key: string } | null {
  const f = i.fields || {}, g = colorKey(i);
  if (g === "magic" && i.sref?.set && i.sref?.cn) return { pack: `magic-${String(i.sref.set).toLowerCase()}`, key: i.sref.cn };
  if (g === "pokemon") {
    const a = index.alias?.[`pokemon|${hnorm(f.set)}`];
    if (a && f.number) return { pack: a, key: hnum(String(f.number).split("/")[0]) };
    if (i.pref?.set && i.pref?.n) return { pack: `pokemon-${i.pref.set}`, key: hnum(i.pref.n) };
    const m = String(i.imageUrl || "").match(/assets\.tcgdex\.net\/en\/[^/]+\/([^/]+)\/([^/]+)\//);
    if (m) return { pack: `pokemon-${m[1]}`, key: hnum(m[2]) };
  }
  if (g === "yugioh") {
    const n = String(f.number || "").toUpperCase().trim(), m = n.match(/^([A-Z0-9]+)-/);
    if (m) return { pack: `yugioh-${m[1].toLowerCase()}`, key: n };
  }
  return null;
}
function series(i: Item, pack: any, e: any): number[] | null {
  if (!e) return null;
  if (pack.cur === "€") return isFoil(i) ? e.f || e.n : e.n || e.f;
  const f = i.fields || {};
  let subs = e;
  if (Array.isArray(e)) {
    const r = hnorm(f.rarity);
    subs = (r && e.find((x: any) => hnorm(x.r) === r) || r && e.find((x: any) => hnorm(x.r).includes(r) || r.includes(hnorm(x.r))) || e[0]).s;
  }
  const names = Object.keys(subs), first = /1st/i.test(f.edition || "");
  const pick = (re: RegExp) => names.find((n) => re.test(n) && (first ? /1st/i.test(n) : !/1st/i.test(n))) || names.find((n) => re.test(n));
  const n = /reverse/i.test(f.finish || "") ? pick(/reverse/i) : isFoil(i) ? pick(/holo|foil/i) : pick(/^(normal|unlimited|1st edition|limited)$/i) || pick(/normal|unlimited/i);
  return subs[n || names[0]];
}
function priceAt(pack: any, ser: number[], day: string): number | null {
  const vals = ser.slice(0, -1), last = ser[ser.length - 1];
  let j = -1;
  for (let k = 0; k < pack.days.length; k++) if (pack.days[k] <= day) j = k; else break;
  if (j >= 0 && j === pack.days.length - 1 && day > pack.days[j]) return last;
  for (let k = j; k >= 0; k--) if (vals[k] != null) return vals[k];
  return vals.find((v) => v != null) ?? null;
}
const addDays = (d: string, n: number) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const eur = (v: number) => "€" + (Math.round(v * 100) / 100).toFixed(2);
const pctTxt = (p: number) => `${p > 0 ? "▲" : "▼"} ${Math.round(Math.abs(p))}%`;

const packCache = new Map<string, Promise<any>>();
const getPack = (n: string) => {
  if (!packCache.has(n)) packCache.set(n, fetch(HIST + n + ".json").then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return packCache.get(n)!;
};
// Price trend of a card: latest price, price 7 days ago, and today's estimate for this copy
async function trend(i: Item, index: any) {
  const r = ref(i, index);
  if (!r || !index.packs.includes(r.pack)) return null;
  const pack = await getPack(r.pack);
  const ser = pack && series(i, pack, pack.cards[r.key]);
  if (!ser) return null;
  const last = ser[ser.length - 1], ago = priceAt(pack, ser, addDays(index.lastDay, -7));
  if (!last || !ago) return null;
  // value of this copy now: market moves applied to the value the app last saw
  const t = new Date(i.market?.at || i.updatedAt || Date.now());
  const seen = isNaN(t.getTime()) ? index.lastDay : t.toISOString().slice(0, 10);
  const atSeen = priceAt(pack, ser, seen) || last;
  const value = Number(i.value) > 0 ? Number(i.value) * last / atSeen : (pack.cur === "€" ? last : null);
  return { last, ago, ch: (last - ago) / ago * 100, value };
}

/* ---------- One user ---------- */
const DEF = { alerts: true, weekly: true, wday: 0, hour: 9, moves: true, movePct: 20, problems: true, tz: "Europe/Rome" };
function local(tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", weekday: "short", hourCycle: "h23" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), wday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
async function userItems(uid: string): Promise<Item[]> {
  const out: Item[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = await db(`items?user_id=eq.${uid}&deleted=eq.false&select=data`, { headers: { Range: `${from}-${from + 999}` } }) || [];
    out.push(...rows.map((r: any) => r.data).filter(Boolean));
    if (rows.length < 1000) break;
  }
  return out;
}
async function runUser(uid: string, prefsIn: any, index: any, force = "") {
  const prefs = { ...DEF, ...(prefsIn || {}) };
  const now = local(prefs.tz || DEF.tz);
  const st: any = (await db(`notify_state?user_id=eq.${uid}&select=state`))?.[0]?.state || {};
  const sent: string[] = [];
  const morning = force === "daily" || (now.hour >= 7 && st.daily !== now.date);
  const weekly = force === "weekly" || (prefs.weekly && now.wday === Number(prefs.wday) && now.hour >= Number(prefs.hour) && st.weekly !== now.date);
  if (!morning && !weekly) return sent;
  const list = await userItems(uid);
  const wish = list.filter((i) => i.wishlist && !i.sold && !i.gifted && !i.want);
  const owned = list.filter((i) => !i.wishlist && !i.sold && !i.gifted && !i.want && Number(i.value) > 0);

  if (morning && index.lastDay < addDays(now.date, -3)) st.daily = now.date;   // nightly prices are stale: nothing to compare today
  else if (morning) {
    st.daily = now.date;
    // 1) price alerts reached
    if (prefs.alerts) {
      const hitNow: Record<string, string> = {}, fresh: string[] = [];
      for (const i of wish) {
        const a = i.alert;
        if (!a || i.buy === "no") continue;
        const t = await trend(i, index);
        if (!t) continue;
        let line = "";
        if (a.mode === "drop") { if (t.ch <= -(Number(a.pct) || 20)) line = `${i.title} ${pctTxt(t.ch)} in 7 days`; }
        else if (a.price != null && t.value != null && t.value <= Number(a.price)) line = `${i.title}${isFoil(i) ? " ✦" : ""} ${eur(t.value)} (target ${eur(Number(a.price))})`;
        if (line) { hitNow[i.id] = now.date; if (!st.alerts?.[i.id]) fresh.push(line); }
      }
      st.alerts = Object.fromEntries(Object.keys(hitNow).map((id) => [id, st.alerts?.[id] || now.date]));
      if (fresh.length) {
        await send(uid, { title: `🔔 ${fresh.length} wishlist ${fresh.length === 1 ? "card" : "cards"} reached your price`, body: fresh.slice(0, 4).join(" · ") + (fresh.length > 4 ? ` · +${fresh.length - 4} more` : ""),
          url: APP + "?open=tobuy", tag: "alerts", actions: [{ action: "tobuy", title: "🛒 Open To buy" }, { action: "send", title: "Send to CardTrader" }] });
        sent.push("alerts");
      }
    }
    // 2) big moves in the collection
    if (prefs.moves) {
      const pct = Number(prefs.movePct) || 20, moved: string[] = [];
      st.moves = Object.fromEntries(Object.entries(st.moves || {}).filter(([, d]) => String(d) > addDays(now.date, -7)));
      for (const i of owned) {
        if (st.moves[i.id] || Number(i.value) < 1) continue;   // cents moving on cheap cards are just noise
        const t = await trend(i, index);
        if (!t || Math.abs(t.ch) < pct) continue;
        const v = Number(i.value);
        moved.push(`${i.title} ${pctTxt(t.ch)} this week: ${eur(v * t.ago / t.last)} → ${eur(v)}`);
        st.moves[i.id] = now.date;
      }
      if (moved.length) {
        await send(uid, { title: moved.length === 1 ? "📈 Big move in your collection" : `📈 ${moved.length} big moves in your collection`, body: moved.slice(0, 4).join("\n"), url: APP + "?open=value", tag: "moves" });
        sent.push("moves");
      }
    }
    // 3) backup problems: no new backup for more than 8 days
    if (prefs.problems) {
      const r = await fetch(`${SUPA}/storage/v1/object/list/backups`, { method: "POST", headers: { ...sh(), "Content-Type": "application/json" },
        body: JSON.stringify({ prefix: uid + "/", limit: 20, sortBy: { column: "name", order: "desc" } }) });
      const files = r.ok ? await r.json() : [];
      const newest = files.map((f: any) => f.name).filter((n: string) => /magpie-\d{4}-\d{2}-\d{2}/.test(n)).sort().pop();
      const day = newest?.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
      if (day && day < addDays(now.date, -8) && st.backupWarned !== day) {
        await send(uid, { title: "⚠️ Weekly backup missing", body: `The last cloud backup is from ${day.replace(/-/g, "/")}. Open MAGPIE to make a new one (menu → Weekly backup).`, url: APP + "?open=menu", tag: "backup" });
        st.backupWarned = day; sent.push("backup");
      }
    }
  }

  // 4) weekly summary
  if (weekly) {
    st.weekly = now.date;
    const hist = await db(`history?user_id=eq.${uid}&day=gte.${addDays(now.date, -10)}&day=lte.${addDays(now.date, -6)}&select=day,data&order=day.asc`) || [];
    const old = hist.find((h: any) => h.day >= addDays(now.date, -7)) || hist[hist.length - 1];
    const total = owned.reduce((s, i) => s + Number(i.value) * (Number(i.quantity) || 1), 0);
    const lines = [`Collection ${eur(total)}`];
    if (old?.data?.v) {
      const v = old.data.v;
      const before = owned.reduce((s, i) => s + (v[i.id] ? v[i.id][0] * v[i.id][1] : Number(i.value) * (Number(i.quantity) || 1)), 0);
      const d = total - before;
      lines[0] += ` · ${d >= 0 ? "▲" : "▼"} ${eur(Math.abs(d))} (${d >= 0 ? "+" : "−"}${before ? Math.abs(d / before * 100).toFixed(1) : "0"}%) this week`;
      const ch = owned.filter((i) => v[i.id]?.[0] > 0).map((i) => ({ i, p: (Number(i.value) - v[i.id][0]) / v[i.id][0] * 100 })).filter((x) => Math.abs(x.p) >= 1).sort((a, b) => b.p - a.p);
      const best = ch[0], worst = ch[ch.length - 1];
      const bw = [best && best.p > 0 ? `Best: ${best.i.title} ${pctTxt(best.p)}` : "", worst && worst.p < 0 ? `Worst: ${worst.i.title} ${pctTxt(worst.p)}` : ""].filter(Boolean);
      if (bw.length) lines.push(bw.join(" · "));
    }
    let cheaper = 0, dearer = 0;
    for (const i of wish) { const t = await trend(i, index); if (t) { if (t.ch <= -1) cheaper++; else if (t.ch >= 1) dearer++; } }
    if (wish.length) lines.push(`Wishlist: ${cheaper} ${cheaper === 1 ? "card" : "cards"} cheaper, ${dearer} more expensive`);
    await send(uid, { title: "📊 Your week in MAGPIE", body: lines.join("\n"), url: APP + "?open=value", tag: "weekly" });
    sent.push("weekly");
  }
  await upsert("notify_state", { user_id: uid, state: st }, "user_id");
  return sent;
}

/* ---------- Entry point ---------- */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!SKEY) return json({ error: "not configured" }, 500);
  try {
    const url = new URL(req.url);
    if (req.method === "GET" && url.searchParams.has("key")) { await keys(); return json({ publicKey }); }
    if (req.method !== "POST") return json({ error: "method" }, 405);
    const body = await req.json().catch(() => ({}));
    await keys();
    // hourly job
    if (body.run === "cron") {
      if (!cronSecret || req.headers.get("x-magpie-cron") !== cronSecret) return json({ error: "forbidden" }, 403);
      const index = await (await fetch(HIST + "index.json", { cache: "no-store" })).json();
      const subs = await db("push_subs?select=user_id") || [];
      const users: string[] = [...new Set<string>(subs.map((s: any) => s.user_id as string))];
      const prefs = Object.fromEntries((await db("notify_prefs?select=user_id,prefs") || []).map((p: any) => [p.user_id, p.prefs]));
      const done: Record<string, string[]> = {};
      for (const u of users) { try { done[u.slice(0, 8)] = await runUser(u, prefs[u], index); } catch (e) { done[u.slice(0, 8)] = ["error: " + (e as Error).message]; } }
      return json({ ok: true, done });
    }
    // from the app: signed-in user only
    const uid = await userId(req);
    if (!uid) return json({ error: "sign in" }, 401);
    if (body.run === "test") {
      const n = await send(uid, { title: "📨 MAGPIE test", body: "Notifications work on this device.", url: APP, tag: "test" });
      return json({ ok: true, devices: n });
    }
    if (body.run === "daily" || body.run === "weekly") {
      const index = await (await fetch(HIST + "index.json", { cache: "no-store" })).json();
      const p = (await db(`notify_prefs?user_id=eq.${uid}&select=prefs`))?.[0]?.prefs;
      return json({ ok: true, sent: await runUser(uid, p, index, body.run) });
    }
    return json({ error: "unknown" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
