-- Marketing, leads with attribution, CRM and operational tasks.
create type public.ad_platform as enum ('meta', 'google', 'tiktok', 'email');
create type public.campaign_status as enum ('active', 'paused', 'ended');
create type public.attribution_status as enum ('measured', 'modeled', 'unattributed');
create type public.deal_stage as enum ('new_lead', 'contacted', 'qualified', 'meeting_scheduled', 'proposal_sent', 'negotiation', 'won', 'lost');
create type public.activity_type as enum ('note', 'call', 'email', 'meeting', 'follow_up', 'stage_change');

create table public.advertising_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  platform public.ad_platform not null,
  external_id text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (organization_id, platform, external_id)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  advertising_account_id uuid not null references public.advertising_accounts on delete cascade,
  platform public.ad_platform not null,
  external_id text not null,
  name text not null check (length(name) between 1 and 160),
  objective text not null,
  status public.campaign_status not null default 'active',
  daily_budget numeric(10,2) not null check (daily_budget >= 0),
  utm_campaign text not null check (utm_campaign ~ '^[a-z0-9_-]+$'),
  started_on date not null,
  ended_on date check (ended_on is null or ended_on >= started_on),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, platform, external_id),
  unique (organization_id, utm_campaign)
);
create index on public.campaigns (advertising_account_id);

create table public.marketing_metrics (
  campaign_id uuid not null references public.campaigns on delete cascade,
  date date not null,
  organization_id uuid not null references public.organizations on delete cascade,
  impressions integer not null check (impressions >= 0),
  clicks integer not null check (clicks >= 0 and clicks <= impressions),
  spend numeric(10,2) not null check (spend >= 0),
  registrations integer not null default 0 check (registrations >= 0),
  platform_conversions integer not null default 0 check (platform_conversions >= 0),
  synced_at timestamptz not null default now(),
  primary key (campaign_id, date)
);
comment on column public.marketing_metrics.platform_conversions is 'Self-reported by the ad platform. Shown for comparison, never used as attributed sales.';
create index on public.marketing_metrics (organization_id, date);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  full_name text not null check (length(full_name) between 1 and 120),
  email text,
  phone text,
  company text,
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  contact_id uuid not null references public.contacts on delete cascade,
  source text not null default 'manual',
  external_id text,
  landing_url text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  click_id text,
  click_id_type text check (click_id_type in ('gclid', 'fbclid', 'ttclid')),
  self_reported_source text,
  campaign_id uuid references public.campaigns on delete set null,
  attribution public.attribution_status not null default 'unattributed',
  attribution_confidence numeric(4,3) not null default 0 check (attribution_confidence between 0 and 1),
  attribution_reason text not null default 'No tracking data',
  created_at timestamptz not null default now(),
  unique (organization_id, source, external_id),
  -- "Measured" is only allowed when a campaign and a UTM campaign back it up.
  check (attribution <> 'measured' or (utm_campaign is not null and attribution_confidence = 1))
);
create index on public.leads (organization_id, created_at);
create index on public.leads (campaign_id, created_at);
create index on public.leads (contact_id);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  title text not null check (length(title) between 1 and 160),
  contact_id uuid not null references public.contacts on delete restrict,
  lead_id uuid references public.leads on delete set null,
  owner_id uuid references public.profiles on delete set null,
  stage public.deal_stage not null default 'new_lead',
  value numeric(12,2) not null check (value >= 0),
  expected_close_date date,
  lost_reason text,
  closed_at timestamptz,
  stage_changed_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((stage in ('won', 'lost')) = (closed_at is not null)),
  check (stage <> 'lost' or lost_reason is not null)
);
create index on public.deals (organization_id, stage);
create index on public.deals (owner_id);
create index on public.deals (lead_id);
create index on public.deals (contact_id);
create index on public.deals (organization_id, closed_at) where closed_at is not null;

create table public.deal_stage_history (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.deals on delete cascade,
  organization_id uuid not null references public.organizations on delete cascade,
  from_stage public.deal_stage,
  to_stage public.deal_stage not null,
  changed_by uuid references public.profiles on delete set null,
  changed_at timestamptz not null default now()
);
create index on public.deal_stage_history (deal_id, changed_at);
create index on public.deal_stage_history (organization_id);

create table public.deal_activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  deal_id uuid not null references public.deals on delete cascade,
  author_id uuid references public.profiles on delete set null,
  type public.activity_type not null,
  body text not null check (length(body) between 1 and 4000),
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check (type <> 'follow_up' or due_at is not null)
);
create index on public.deal_activities (deal_id, created_at desc);
create index on public.deal_activities (organization_id, due_at) where type = 'follow_up' and completed_at is null;

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  source text not null,
  external_id text not null,
  title text not null,
  client text,
  assignee text,
  status text not null check (status in ('open', 'in_progress', 'done')),
  due_date date,
  created_at timestamptz not null default now(),
  unique (organization_id, source, external_id)
);

create function private.can_see_deal(d uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.deals
    where id = d and organization_id = (select private.org_id())
      and ((select private.has_permission('sales.read_all'))
        or ((select private.has_permission('sales.read')) and (owner_id = (select auth.uid()) or owner_id is null)))
  )
$$;

-- Stage bookkeeping lives in the database so no client can skip it.
create function private.deal_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.stage is distinct from old.stage then
    new.stage_changed_at := now();
    new.last_activity_at := now();
    new.closed_at := case when new.stage in ('won', 'lost') then now() end;
    if new.stage <> 'lost' then new.lost_reason := null; end if;
  end if;
  return new;
end $$;
create trigger before_write before update on public.deals for each row execute function private.deal_before_write();

create function private.deal_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.deal_stage_history (deal_id, organization_id, to_stage, changed_by, changed_at)
    values (new.id, new.organization_id, new.stage, auth.uid(), new.created_at);
  elsif new.stage is distinct from old.stage then
    insert into public.deal_stage_history (deal_id, organization_id, from_stage, to_stage, changed_by)
    values (new.id, new.organization_id, old.stage, new.stage, auth.uid());
    insert into public.deal_activities (organization_id, deal_id, author_id, type, body)
    values (new.organization_id, new.id, auth.uid(), 'stage_change', old.stage || ' → ' || new.stage);
  end if;
  return null;
end $$;
create trigger after_write after insert or update on public.deals for each row execute function private.deal_after_write();

create function private.activity_touches_deal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.deals set last_activity_at = greatest(last_activity_at, new.created_at) where id = new.deal_id;
  return null;
end $$;
create trigger touch_deal after insert on public.deal_activities for each row execute function private.activity_touches_deal();

create trigger touch before update on public.campaigns for each row execute function private.touch_updated_at();
create trigger touch before update on public.deals for each row execute function private.touch_updated_at();
create trigger audit after insert or update or delete on public.campaigns for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.deals for each row execute function private.audit('title');

alter table public.advertising_accounts enable row level security;
alter table public.campaigns enable row level security;
alter table public.marketing_metrics enable row level security;
alter table public.contacts enable row level security;
alter table public.leads enable row level security;
alter table public.deals enable row level security;
alter table public.deal_stage_history enable row level security;
alter table public.deal_activities enable row level security;
alter table public.tasks enable row level security;

create policy read on public.advertising_accounts for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('marketing.read')));
create policy sync on public.advertising_accounts for insert to authenticated
  with check (organization_id = (select private.org_id()) and (select private.has_permission('integrations.manage')));

-- Sales needs campaign names to read a lead's attribution, so leads.read is enough here.
create policy read on public.campaigns for select to authenticated
  using (organization_id = (select private.org_id()) and ((select private.has_permission('marketing.read')) or (select private.has_permission('leads.read'))));
create policy edit on public.campaigns for update to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('marketing.write')))
  with check (organization_id = (select private.org_id()));

create policy read on public.marketing_metrics for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('marketing.read')));

create policy read on public.contacts for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('leads.read')));
create policy add on public.contacts for insert to authenticated
  with check (organization_id = (select private.org_id()) and (select private.has_permission('sales.write')));
create policy edit on public.contacts for update to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('sales.write')))
  with check (organization_id = (select private.org_id()));

create policy read on public.leads for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('leads.read')));
create policy add on public.leads for insert to authenticated
  with check (organization_id = (select private.org_id()) and (select private.has_permission('sales.write'))
    and (campaign_id is null or exists (select 1 from public.campaigns c where c.id = campaign_id)));

create policy read on public.deals for select to authenticated
  using (organization_id = (select private.org_id())
    and ((select private.has_permission('sales.read_all'))
      or ((select private.has_permission('sales.read')) and (owner_id = (select auth.uid()) or owner_id is null))));
create policy add on public.deals for insert to authenticated
  with check (organization_id = (select private.org_id()) and (select private.has_permission('sales.write'))
    and ((select private.has_permission('sales.read_all')) or owner_id = (select auth.uid()) or owner_id is null)
    and (owner_id is null or exists (select 1 from public.profiles p where p.id = owner_id))
    and exists (select 1 from public.contacts c where c.id = contact_id));
create policy edit on public.deals for update to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('sales.write'))
    and ((select private.has_permission('sales.read_all')) or owner_id = (select auth.uid()) or owner_id is null))
  with check (organization_id = (select private.org_id())
    and ((select private.has_permission('sales.read_all')) or owner_id = (select auth.uid()) or owner_id is null)
    and (owner_id is null or exists (select 1 from public.profiles p where p.id = owner_id))
    and exists (select 1 from public.contacts c where c.id = contact_id));

create policy read on public.deal_stage_history for select to authenticated using (private.can_see_deal(deal_id));
create policy read on public.deal_activities for select to authenticated using (private.can_see_deal(deal_id));
create policy add on public.deal_activities for insert to authenticated
  with check (organization_id = (select private.org_id()) and author_id = (select auth.uid())
    and type <> 'stage_change' and (select private.has_permission('sales.write')) and private.can_see_deal(deal_id));
create policy complete on public.deal_activities for update to authenticated
  using ((select private.has_permission('sales.write')) and private.can_see_deal(deal_id))
  with check (organization_id = (select private.org_id()));
revoke update on public.deal_activities from authenticated;
grant update (completed_at) on public.deal_activities to authenticated;

create policy read on public.tasks for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('bi.read')));

-- Reporting functions return sums only. Ratios (CTR, CPL, ROAS...) are computed
-- in src/domain/metrics.ts, where they are unit tested.
--
-- SECURITY DEFINER on purpose: marketing may see revenue totals per campaign
-- without gaining read access to individual deals. Each checks permission itself.
create function public.marketing_performance(p_from date, p_to date, p_group text default 'campaign',
  p_platform public.ad_platform default null, p_campaign uuid default null, p_org uuid default null)
returns table (
  campaign_id uuid, day date, impressions bigint, clicks bigint, spend numeric, registrations bigint, platform_conversions bigint,
  leads_measured bigint, leads_modeled bigint, sales_measured bigint, sales_modeled bigint,
  revenue_measured numeric, revenue_modeled numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  system boolean := coalesce(auth.role(), '') = 'service_role';
  -- p_org is honoured for the nightly job only; users always get their own organization.
  org uuid := case when system then p_org else private.org_id() end;
begin
  if org is null or not (system or private.has_permission('marketing.read')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_group not in ('campaign', 'day') then raise exception 'Unknown grouping'; end if;
  return query
  with c as (
    select id from public.campaigns
    where organization_id = org and (p_platform is null or platform = p_platform) and (p_campaign is null or id = p_campaign)
  ), rows as (
    select m.campaign_id cid, m.date d, m.impressions::bigint i, m.clicks::bigint cl, m.spend s, m.registrations::bigint r, m.platform_conversions::bigint pc,
      0::bigint lm, 0::bigint lo, 0::bigint sm, 0::bigint so, 0::numeric rm, 0::numeric ro
    from public.marketing_metrics m join c on c.id = m.campaign_id where m.date between p_from and p_to
    union all
    select l.campaign_id, l.created_at::date, 0,0,0,0,0,
      (l.attribution = 'measured')::int, (l.attribution = 'modeled')::int, 0,0,0,0
    from public.leads l join c on c.id = l.campaign_id where l.created_at::date between p_from and p_to
    union all
    select l.campaign_id, x.closed_at::date, 0,0,0,0,0,0,0,
      (l.attribution = 'measured')::int, (l.attribution = 'modeled')::int,
      case when l.attribution = 'measured' then x.value else 0 end, case when l.attribution = 'modeled' then x.value else 0 end
    from public.deals x join public.leads l on l.id = x.lead_id join c on c.id = l.campaign_id
    where x.stage = 'won' and x.closed_at::date between p_from and p_to
  )
  select case when p_group = 'campaign' then cid end, case when p_group = 'day' then d end,
    sum(i)::bigint, sum(cl)::bigint, sum(s), sum(r)::bigint, sum(pc)::bigint, sum(lm)::bigint, sum(lo)::bigint, sum(sm)::bigint, sum(so)::bigint, sum(rm), sum(ro)
  from rows group by 1, 2 order by 2, 1;
end $$;

-- Organization-wide closed revenue, including deals no campaign can claim.
create function public.revenue_by_day(p_from date, p_to date, p_org uuid default null)
returns table (day date, won_deals bigint, lost_deals bigint, revenue numeric, new_leads bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  system boolean := coalesce(auth.role(), '') = 'service_role';
  org uuid := case when system then p_org else private.org_id() end;
begin
  if org is null or not (system or private.has_permission('bi.read') or private.has_permission('marketing.read')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select g::date,
    (select count(*) from public.deals d where d.organization_id = org and d.stage = 'won' and d.closed_at::date = g::date),
    (select count(*) from public.deals d where d.organization_id = org and d.stage = 'lost' and d.closed_at::date = g::date),
    (select coalesce(sum(d.value), 0) from public.deals d where d.organization_id = org and d.stage = 'won' and d.closed_at::date = g::date),
    (select count(*) from public.leads l where l.organization_id = org and l.created_at::date = g::date)
  from generate_series(p_from, least(p_to, p_from + 400), interval '1 day') g;
end $$;

-- How many deals ever reached each stage. RLS applies: closers get their own funnel.
create function public.stage_funnel(p_from date, p_to date)
returns table (stage public.deal_stage, reached bigint, open_now bigint, open_value numeric, avg_days numeric)
language sql stable security invoker set search_path = '' as $$
  with cohort as (
    select id, stage, value, stage_changed_at from public.deals where created_at::date between p_from and p_to
  ), h as (
    select h.deal_id, h.to_stage, h.changed_at,
      lead(h.changed_at) over (partition by h.deal_id order by h.changed_at, h.id) next_at
    from public.deal_stage_history h join cohort c on c.id = h.deal_id
  )
  select s, (select count(distinct h.deal_id) from h where (s = 'lost' and h.to_stage = 'lost') or (s <> 'lost' and h.to_stage >= s and h.to_stage <> 'lost')),
    (select count(*) from cohort c where c.stage = s),
    (select coalesce(sum(c.value), 0) from cohort c where c.stage = s),
    (select round(avg(extract(epoch from h.next_at - h.changed_at) / 86400)::numeric, 1) from h where h.to_stage = s and h.next_at is not null)
  from unnest(enum_range(null::public.deal_stage)) s order by s
$$;

revoke execute on function public.marketing_performance, public.revenue_by_day, public.stage_funnel from public, anon;
grant execute on function public.marketing_performance, public.revenue_by_day, public.stage_funnel to authenticated, service_role;
