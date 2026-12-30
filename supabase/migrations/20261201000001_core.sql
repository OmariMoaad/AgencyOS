-- Core: tenancy, roles, permissions, audit, notifications.
create extension if not exists vector with schema extensions;
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  currency char(3) not null default 'USD',
  timezone text not null default 'UTC',
  monthly_revenue_target numeric(12,2) not null default 0 check (monthly_revenue_target >= 0),
  target_roas numeric(6,2) not null default 3 check (target_roas > 0),
  target_cpl numeric(10,2) not null default 60 check (target_cpl > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.roles (
  key text primary key,
  name text not null,
  description text not null
);

create table public.permissions (
  key text primary key,
  description text not null
);

create table public.role_permissions (
  role_key text not null references public.roles on delete cascade,
  permission_key text not null references public.permissions on delete cascade,
  primary key (role_key, permission_key)
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  organization_id uuid not null references public.organizations on delete cascade,
  department_id uuid references public.departments on delete set null,
  role_key text not null default 'employee' references public.roles,
  full_name text not null check (length(full_name) between 1 and 120),
  email text not null,
  job_title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.profiles (organization_id, role_key);
create index on public.profiles (department_id);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations on delete cascade,
  actor_id uuid references public.profiles on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text,
  changes jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (organization_id, created_at desc);
create index on public.audit_logs (actor_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  title text not null,
  body text,
  link text check (link is null or link ~ '^/[^/]'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

insert into public.roles (key, name, description) values
  ('admin', 'Admin', 'Full access, including people, integrations and settings'),
  ('manager', 'Manager', 'Sees all performance data and runs the business modules'),
  ('sales', 'Sales', 'Works their own deals, calls and coaching reports'),
  ('marketing', 'Marketing', 'Runs campaigns and lead attribution'),
  ('employee', 'Employee', 'Uses the knowledge assistant');

insert into public.permissions (key, description) values
  ('org.manage', 'Change organization settings and departments'),
  ('users.manage', 'Invite people and change roles'),
  ('audit.read', 'Read the activity history'),
  ('marketing.read', 'See campaign performance'),
  ('marketing.write', 'Edit campaigns'),
  ('sales.read', 'See own and unassigned deals'),
  ('sales.read_all', 'See every deal'),
  ('sales.write', 'Create and update deals'),
  ('leads.read', 'See leads and their attribution'),
  ('knowledge.read', 'Ask the knowledge assistant'),
  ('knowledge.manage', 'Upload, restrict and delete documents'),
  ('coaching.use', 'Submit calls and see own reports'),
  ('coaching.read_all', 'See every call report'),
  ('bi.read', 'See alerts, reports and the analyst'),
  ('bi.manage', 'Change rules and generate reports'),
  ('integrations.read', 'See integration status'),
  ('integrations.manage', 'Sync, connect and disconnect integrations');

insert into public.role_permissions (role_key, permission_key)
  select 'admin', key from public.permissions
  union all select 'manager', key from public.permissions where key not in ('org.manage', 'users.manage')
  union all select 'sales', unnest(array['sales.read','sales.write','leads.read','knowledge.read','coaching.use'])
  union all select 'marketing', unnest(array['marketing.read','marketing.write','leads.read','knowledge.read','integrations.read'])
  union all select 'employee', 'knowledge.read';

-- Identity helpers. SECURITY DEFINER so policies on profiles do not recurse.
-- Deactivated users resolve to NULL, which fails every policy.
create function private.org_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select organization_id from public.profiles where id = (select auth.uid()) and is_active
$$;

create function private.has_permission(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles pr
    join public.role_permissions rp on rp.role_key = pr.role_key
    where pr.id = (select auth.uid()) and pr.is_active and rp.permission_key = p
  )
$$;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- Generic audit trigger: argument is the column used as a readable label.
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  diff jsonb := '{}';
  org uuid := coalesce((r->>'organization_id')::uuid, (r->>'id')::uuid);
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(e.key, jsonb_build_object('from', o->e.key, 'to', e.value)), '{}') into diff
    from jsonb_each(n) e
    where e.value is distinct from o->e.key and e.key not in ('updated_at', 'last_activity_at', 'stage_changed_at');
    if diff = '{}' then return null; end if;
  end if;
  -- A cascading organization delete leaves nothing to attach the entry to.
  if not exists (select 1 from public.organizations where id = org) then return null; end if;
  insert into public.audit_logs (organization_id, actor_id, action, entity_type, entity_id, summary, changes)
  values (org, (select p.id from public.profiles p where p.id = auth.uid()),
          lower(tg_op), tg_table_name, r->>'id', r->>tg_argv[0], diff);
  return null;
end $$;

create trigger touch before update on public.organizations for each row execute function private.touch_updated_at();
create trigger touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger audit after update on public.organizations for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.profiles for each row execute function private.audit('full_name');
create trigger audit after insert or update or delete on public.departments for each row execute function private.audit('name');

-- An organization must always keep one active admin.
create function private.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role_key = 'admin' and old.is_active and (new.role_key <> 'admin' or not new.is_active)
     and not exists (select 1 from public.profiles where organization_id = old.organization_id
                     and role_key = 'admin' and is_active and id <> old.id) then
    raise exception 'The organization needs at least one active admin' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger keep_one_admin before update on public.profiles for each row execute function private.keep_one_admin();

alter table public.organizations enable row level security;
alter table public.departments enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

create policy read on public.organizations for select to authenticated using (id = (select private.org_id()));
create policy edit on public.organizations for update to authenticated
  using (id = (select private.org_id()) and (select private.has_permission('org.manage')))
  with check (id = (select private.org_id()));

create policy read on public.departments for select to authenticated using (organization_id = (select private.org_id()));
create policy manage on public.departments for all to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('org.manage')))
  with check (organization_id = (select private.org_id()) and (select private.has_permission('org.manage')));

create policy read on public.roles for select to authenticated using (true);
create policy read on public.permissions for select to authenticated using (true);
create policy read on public.role_permissions for select to authenticated using (true);

create policy read on public.profiles for select to authenticated using (organization_id = (select private.org_id()));
create policy manage on public.profiles for update to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('users.manage')))
  with check (organization_id = (select private.org_id()) and (select private.has_permission('users.manage')));

create policy read on public.audit_logs for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('audit.read')));

create policy own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Users may only flip read_at; everything else is written by the system.
revoke insert, update, delete on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated, anon;
