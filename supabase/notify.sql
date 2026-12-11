-- MAGPIE · phone notifications (run once in Supabase → SQL Editor)
-- Devices that receive notifications, your notification settings, and an hourly job that calls the "notify" function.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Devices (one row per phone / browser): each account sees only its own
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "push_subs: read own" on public.push_subs;
create policy "push_subs: read own" on public.push_subs for select to authenticated using (user_id = auth.uid());
drop policy if exists "push_subs: add own" on public.push_subs;
create policy "push_subs: add own" on public.push_subs for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "push_subs: change own" on public.push_subs;
create policy "push_subs: change own" on public.push_subs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "push_subs: remove own" on public.push_subs;
create policy "push_subs: remove own" on public.push_subs for delete to authenticated using (user_id = auth.uid());

-- Settings (which notifications, day and time of the summary, % of big moves)
create table if not exists public.notify_prefs (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.notify_prefs enable row level security;
drop policy if exists "notify_prefs: read own" on public.notify_prefs;
create policy "notify_prefs: read own" on public.notify_prefs for select to authenticated using (user_id = auth.uid());
drop policy if exists "notify_prefs: add own" on public.notify_prefs;
create policy "notify_prefs: add own" on public.notify_prefs for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "notify_prefs: change own" on public.notify_prefs;
create policy "notify_prefs: change own" on public.notify_prefs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- What was already sent (only the server function reads and writes it: no policies)
create table if not exists public.notify_state (
  user_id uuid primary key references auth.users on delete cascade,
  state jsonb not null default '{}'::jsonb
);
alter table public.notify_state enable row level security;

-- Server keys: created by the function itself, never readable from the app (no policies)
create table if not exists public.notify_keys (
  id int primary key default 1,
  vapid jsonb,
  cron_secret text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);
alter table public.notify_keys enable row level security;
insert into public.notify_keys (id) values (1) on conflict (id) do nothing;

-- Every hour at minute 41: the function decides what to send (morning check, Sunday summary…)
select cron.schedule('magpie-notify', '41 * * * *', $$
  select net.http_post(
    url := 'https://rbvwojywfqdywjgislwf.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-magpie-cron', (select cron_secret from public.notify_keys where id = 1)),
    body := '{"run":"cron"}'::jsonb,
    timeout_milliseconds := 60000)
$$);
