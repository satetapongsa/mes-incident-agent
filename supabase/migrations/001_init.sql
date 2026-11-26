-- 001_init.sql : Supabase (Postgres) schema for users, departments, AI tasks, chat and activity history.
-- Oracle keeps the simulated MES + Remedy data; this database holds the people side of the system.
--
-- Run once in the Supabase dashboard: SQL Editor -> paste this file -> Run.
-- Security model:
--   * The browser never talks to Supabase. Only the Next.js server (web) and the agent do, with keys from .env.
--   * Row Level Security is on for every table. Signed-in users may READ (policies below).
--   * There are NO insert/update/delete policies: every write goes through the server with the service role key,
--     after the server checked the user's role. A leaked anon key therefore cannot change anything.
--   * activity_log is append-only: a trigger refuses UPDATE and DELETE, even for the service role.

------------------------------------------------------------------
-- Types
------------------------------------------------------------------
create type public.app_role as enum ('operator', 'engineer', 'supervisor', 'admin');
create type public.dept_role as enum ('member', 'lead');
create type public.task_status as enum ('waiting_approval', 'todo', 'in_progress', 'done', 'cancelled');

------------------------------------------------------------------
-- Profiles: one row per auth user (created by a trigger on sign-up)
------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null unique check (char_length(email) <= 254),
  full_name   text not null default '' check (char_length(full_name) <= 80),
  app_role    public.app_role not null default 'operator',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- New auth user -> profile. The very first user becomes admin so somebody can manage roles.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, app_role)
  values (
    new.id,
    lower(new.email),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    case when exists (select 1 from public.profiles) then 'operator'::public.app_role else 'admin'::public.app_role end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

------------------------------------------------------------------
-- Departments and members
------------------------------------------------------------------
create table public.departments (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique check (code ~ '^[A-Z0-9_-]{2,20}$'),
  name          text not null check (char_length(name) between 2 and 80),
  remedy_group  text unique check (char_length(remedy_group) <= 60),  -- Remedy support group the agent assigns
  description   text check (char_length(description) <= 500),
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create table public.department_members (
  department_id  uuid not null references public.departments (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  dept_role      public.dept_role not null default 'member',
  added_by       uuid references public.profiles (id) on delete set null,
  added_at       timestamptz not null default now(),
  primary key (department_id, user_id)
);
create index ix_members_user on public.department_members (user_id);

-- The support groups the agent already uses (mcp-server/validation.py SUPPORT_GROUPS)
insert into public.departments (code, name, remedy_group, description) values
  ('MES-APP',  'MES Application Support', 'MES Application Support', 'Lots, track-in, MES transactions'),
  ('EQ-AUTO',  'Equipment Automation',    'Equipment Automation',    'SECS/GEM interfaces, heartbeats, recipes'),
  ('EQ-ENG',   'Equipment Engineering',   'Equipment Engineering',   'Machine hardware and alarms'),
  ('QE',       'Quality Engineering',     'Quality Engineering',     'SPC holds and lot disposition'),
  ('DBA',      'IT Database (DBA)',       'IT Database (DBA)',       'Database performance and changes'),
  ('MES-SEC',  'MES Security Admin',      'MES Security Admin',      'User roles and access'),
  ('IT-FIELD', 'IT Field Support',        'IT Field Support',        'PCs, printers, scanners');

------------------------------------------------------------------
-- Tasks: work the agent creates from tickets; people approve, start and finish them
--   waiting_approval : agent proposed a fix, a person must Approve/Reject (Oracle ACTION_REQUESTS.id = action_id)
--   todo             : escalated to a department, nobody started yet
--   in_progress      : somebody pressed Start (assignee)
--   done / cancelled : finished (fix verified, or person pressed Done) / rejected
------------------------------------------------------------------
create table public.tasks (
  id             uuid primary key default gen_random_uuid(),
  incident_id    text not null check (incident_id ~ '^INC[0-9]{9}$'),
  action_id      integer unique,               -- one task per Oracle action request
  action_type    text check (char_length(action_type) <= 30),
  department_id  uuid references public.departments (id) on delete set null,
  title          text not null check (char_length(title) <= 200),
  ai_summary     text check (char_length(ai_summary) <= 4000),   -- root cause + next step written by the agent
  risk           text check (risk in ('low', 'medium', 'high')),
  priority       smallint not null default 3 check (priority between 1 and 4),
  status         public.task_status not null default 'todo',
  assignee_id    uuid references public.profiles (id) on delete set null,
  done_note      text check (char_length(done_note) <= 2000),
  created_by     text not null default 'agent' check (char_length(created_by) <= 60),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  started_at     timestamptz,
  done_at        timestamptz
);
create index ix_tasks_status on public.tasks (status);
create index ix_tasks_dept on public.tasks (department_id, status);
create index ix_tasks_incident on public.tasks (incident_id);

------------------------------------------------------------------
-- Activity history: who did what, on which part of the system (append-only)
------------------------------------------------------------------
create table public.activity_log (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,   -- null = agent / system
  actor_label  text not null check (char_length(actor_label) <= 254),     -- email or 'agent'
  action       text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),       -- e.g. task.start, action.approve
  entity_type  text not null check (char_length(entity_type) <= 30),      -- task, incident, department, profile ...
  entity_id    text check (char_length(entity_id) <= 100),
  detail       jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index ix_activity_created on public.activity_log (created_at desc);
create index ix_activity_actor on public.activity_log (actor_id, created_at desc);
create index ix_activity_entity on public.activity_log (entity_type, entity_id);

create or replace function public.activity_log_is_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'activity_log is append-only';
end $$;

create trigger activity_log_no_change
  before update or delete on public.activity_log
  for each row execute function public.activity_log_is_append_only();

------------------------------------------------------------------
-- Assistant chat history (per user; the user can clear it)
------------------------------------------------------------------
create table public.chat_messages (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null check (char_length(content) <= 8000),
  created_at  timestamptz not null default now()
);
create index ix_chat_user on public.chat_messages (user_id, created_at);

------------------------------------------------------------------
-- updated_at maintenance
------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger tasks_touch before update on public.tasks for each row execute function public.touch_updated_at();

------------------------------------------------------------------
-- Row Level Security: read-only policies for signed-in users, no write policies
------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.departments         enable row level security;
alter table public.department_members  enable row level security;
alter table public.tasks               enable row level security;
alter table public.activity_log        enable row level security;
alter table public.chat_messages       enable row level security;

create policy "signed-in users read profiles"     on public.profiles           for select to authenticated using (true);
create policy "signed-in users read departments"  on public.departments        for select to authenticated using (true);
create policy "signed-in users read members"      on public.department_members for select to authenticated using (true);
create policy "signed-in users read tasks"        on public.tasks              for select to authenticated using (true);
create policy "signed-in users read activity"     on public.activity_log       for select to authenticated using (true);
create policy "users read their own chat"         on public.chat_messages      for select to authenticated using (user_id = auth.uid());

-- Nothing for the anonymous role
revoke all on public.profiles, public.departments, public.department_members, public.tasks,
              public.activity_log, public.chat_messages from anon;
