-- 0001_initial_schema.sql
-- Foundation schema for the n8n workflow generator backend.
-- Idempotent: safe to run multiple times.
-- Source of truth: CLAUDE.md section 6.

-- =========================================================================
-- Extensions
-- =========================================================================
create extension if not exists pgcrypto;
create extension if not exists vector;

-- =========================================================================
-- Tables
-- =========================================================================

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade unique not null,
  full_name text,
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  title text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists conversations_user_updated_idx
  on conversations (user_id, updated_at desc);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations on delete cascade not null,
  role text check (role in ('user', 'assistant', 'system')) not null,
  content text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists messages_conversation_created_idx
  on messages (conversation_id, created_at);

create table if not exists workflows (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  description text,
  n8n_json jsonb not null,
  node_count int,
  integrations text[] default '{}',
  created_at timestamptz default now()
);
create index if not exists workflows_user_created_idx
  on workflows (user_id, created_at desc);

create table if not exists reference_workflows (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null,
  n8n_json jsonb not null,
  embedding vector(1536),
  integrations text[] default '{}',
  complexity int,
  created_at timestamptz default now()
);
create index if not exists reference_workflows_embedding_idx
  on reference_workflows using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade unique not null,
  plan text check (plan in ('free', 'pro')) default 'free',
  stripe_customer_id text,
  stripe_subscription_id text,
  status text,
  current_period_end timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  event_type text not null,
  tokens_input int default 0,
  tokens_output int default 0,
  cost_cents int default 0,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists usage_events_user_created_idx
  on usage_events (user_id, created_at desc);

-- =========================================================================
-- Row Level Security
-- Frontend uses the anon key and is enforced by these policies.
-- Backend uses the service_role key, which bypasses RLS — backend MUST
-- filter every query by user_id manually (see CLAUDE.md section 5).
-- =========================================================================

alter table profiles            enable row level security;
alter table conversations       enable row level security;
alter table messages            enable row level security;
alter table workflows           enable row level security;
alter table subscriptions       enable row level security;
alter table usage_events        enable row level security;
alter table reference_workflows enable row level security;

-- Drop-then-create for idempotent policy setup.
drop policy if exists "users read own profile"               on profiles;
drop policy if exists "users update own profile"             on profiles;
drop policy if exists "users read own conversations"         on conversations;
drop policy if exists "users read messages in own conversations" on messages;
drop policy if exists "users read own workflows"             on workflows;
drop policy if exists "users read own subscription"          on subscriptions;
drop policy if exists "users read own usage"                 on usage_events;
drop policy if exists "anyone reads reference workflows"     on reference_workflows;

create policy "users read own profile"
  on profiles for select using (auth.uid() = user_id);

create policy "users update own profile"
  on profiles for update using (auth.uid() = user_id);

create policy "users read own conversations"
  on conversations for select using (auth.uid() = user_id);

create policy "users read messages in own conversations"
  on messages for select using (
    exists (
      select 1 from conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

create policy "users read own workflows"
  on workflows for select using (auth.uid() = user_id);

create policy "users read own subscription"
  on subscriptions for select using (auth.uid() = user_id);

create policy "users read own usage"
  on usage_events for select using (auth.uid() = user_id);

create policy "anyone reads reference workflows"
  on reference_workflows for select using (true);

-- =========================================================================
-- Trigger: auto-create profile + subscription rows on new auth user
-- =========================================================================

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (user_id) values (new.id)
    on conflict (user_id) do nothing;
  insert into subscriptions (user_id) values (new.id)
    on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- =========================================================================
-- One-time backfill: profiles + subscriptions rows for users that existed
-- before this trigger was installed. Idempotent via on-conflict-do-nothing.
-- =========================================================================

insert into profiles (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into subscriptions (user_id)
select id from auth.users
on conflict (user_id) do nothing;
