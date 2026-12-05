-- Fine Print: initial schema
-- Every row belongs to one user and row-level security keeps it private to them.

create extension if not exists pgcrypto;

-- One profile per signed-in user, created automatically at sign-up.
create table public.profiles (
  id             uuid primary key references auth.users on delete cascade,
  -- Local part of the user's forwarding address: <inbox_token>@<INBOUND_DOMAIN>
  inbox_token    text not null unique default lower(encode(gen_random_bytes(5), 'hex')),
  -- Secret in the private calendar feed URL. Rotate it to revoke old subscriptions.
  calendar_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  timezone       text not null default 'America/New_York',
  push_token     text,
  created_at     timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Everything a user has agreed to, is owed, or has to show up for.
create table public.items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  title       text not null check (char_length(title) <= 200),
  vendor      text,
  cat         text not null,
  amount      numeric(12,2) not null default 0,
  per         text check (per in ('mo', 'yr')),
  dir         text not null default 'none' check (dir in ('owed', 'cost', 'none')),
  deadline    date,
  -- Wall-clock times in the user's time zone (profiles.timezone).
  starts_at   timestamp,
  ends_at     timestamp,
  location    text,
  who         text,
  rrule       text,
  step        text,
  status      text not null default 'open' check (status in ('open', 'done', 'dismissed')),
  recovered   numeric(12,2) not null default 0,
  source      text,           -- 'email' | 'paste' | 'manual' | 'sample'
  source_ref  text,           -- e.g. the email's Message-ID, for de-duplication
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index items_user_open on public.items (user_id, status);
create unique index items_dedupe on public.items (user_id, source_ref, lower(title)) where source_ref is not null;

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger items_touch before update on public.items
  for each row execute function public.touch_updated_at();

-- A log of forwarded emails. The email body is NOT stored: it is read, turned into items, and discarded.
create table public.inbound_emails (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users on delete cascade,
  message_id   text,
  from_address text,
  subject      text,
  items_found  int not null default 0,
  status       text not null default 'processed', -- 'processed' | 'failed' | 'gmail_confirmation'
  note         text,          -- e.g. Gmail's forwarding confirmation code, shown in the app
  error        text,
  received_at  timestamptz not null default now()
);
create index inbound_emails_user on public.inbound_emails (user_id, received_at desc);

-- Row-level security
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.inbound_emails enable row level security;

create policy "own profile: read"   on public.profiles for select using (auth.uid() = id);
create policy "own profile: update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "own items" on public.items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own inbound log" on public.inbound_emails for select using (auth.uid() = user_id);

-- Users may change their time zone and push token, not their tokens.
revoke update on public.profiles from authenticated;
grant update (timezone, push_token) on public.profiles to authenticated;

-- Let a user get a fresh forwarding address or calendar link (revokes the old one).
create function public.rotate_token(which text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if which = 'inbox' then
    update profiles set inbox_token = lower(encode(gen_random_bytes(5), 'hex')) where id = auth.uid();
  elsif which = 'calendar' then
    update profiles set calendar_token = encode(gen_random_bytes(18), 'hex') where id = auth.uid();
  else
    raise exception 'unknown token %', which;
  end if;
end $$;
revoke execute on function public.rotate_token(text) from public, anon;
grant execute on function public.rotate_token(text) to authenticated;

-- Live updates in the app
alter publication supabase_realtime add table public.items;
