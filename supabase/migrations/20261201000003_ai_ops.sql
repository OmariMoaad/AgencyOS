-- Knowledge base, calls, rules, alerts, reports, integrations.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  title text not null check (length(title) between 1 and 200),
  kind text not null default 'document' check (kind in ('document', 'video')),
  category text not null default 'general' check (category in ('general', 'sales_playbook', 'operations', 'marketing', 'hr', 'finance')),
  mime_type text not null check (mime_type in ('application/pdf', 'text/plain', 'text/markdown')),
  storage_path text unique,
  source_url text check (source_url is null or source_url ~ '^https?://'),
  external_id text,
  -- NULL means everyone in the organization. Otherwise only these roles.
  allowed_roles text[] check (allowed_roles is null or cardinality(allowed_roles) > 0),
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error text,
  uploaded_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, external_id)
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents on delete cascade,
  organization_id uuid not null references public.organizations on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  heading text,
  content text not null,
  page integer,
  start_seconds integer,
  embedding extensions.vector(384) not null,
  fts tsvector generated always as (to_tsvector('english', coalesce(heading, '') || ' ' || content)) stored,
  unique (document_id, chunk_index)
);
create index on public.document_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index on public.document_chunks using gin (fts);
create index on public.document_chunks (organization_id);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('knowledge', 'analyst')),
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.conversations (user_id, kind, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  -- { mode: 'claude'|'demo', citations?: [], evidence?: [], grounded?: boolean }
  metadata jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp()
);
create index on public.messages (conversation_id, created_at);

create table public.sales_calls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  closer_id uuid not null references public.profiles on delete cascade,
  deal_id uuid references public.deals on delete set null,
  title text not null check (length(title) between 1 and 160),
  external_id text,
  transcript text not null check (length(transcript) between 100 and 200000),
  called_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, external_id)
);
create index on public.sales_calls (closer_id, called_at desc);
create index on public.sales_calls (organization_id, called_at desc);
create index on public.sales_calls (deal_id);

create table public.call_analyses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  call_id uuid not null references public.sales_calls on delete cascade,
  mode text not null check (mode in ('claude', 'demo', 'sample')),
  model text,
  overall_score integer not null check (overall_score between 0 and 100),
  assessment jsonb not null,
  measurements jsonb not null,
  playbook_sources jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index on public.call_analyses (call_id, created_at desc);

create table public.business_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  type text not null check (type in ('budget_overspend', 'cpl_increase', 'roas_below', 'lead_volume_drop', 'conversion_decline', 'deal_inactive', 'below_benchmark', 'overdue_tasks')),
  name text not null,
  threshold numeric not null check (threshold > 0),
  window_days integer not null default 7 check (window_days between 1 and 90),
  severity text not null check (severity in ('info', 'warning', 'critical')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (organization_id, type)
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  rule_id uuid references public.business_rules on delete set null,
  dedupe_key text not null,
  severity text not null check (severity in ('info', 'warning', 'critical')),
  title text not null,
  message text not null,
  metrics jsonb not null default '{}',
  suggested_actions text[] not null default '{}',
  explanation text,
  explanation_mode text check (explanation_mode in ('claude', 'demo')),
  link text,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  handled_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  resolved_at timestamptz
);
-- One live alert per problem; a resolved one may come back later.
create unique index alerts_one_live on public.alerts (organization_id, dedupe_key) where status <> 'resolved';
create index on public.alerts (organization_id, created_at desc);
create index on public.alerts (rule_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  period text not null check (period in ('daily', 'weekly')),
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  metrics jsonb not null,
  summary text not null,
  mode text not null check (mode in ('claude', 'demo')),
  created_at timestamptz not null default now(),
  unique (organization_id, period, period_start)
);

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  provider text not null,
  -- 'connected' is only written after a live call to the provider succeeds.
  status text not null default 'demo' check (status in ('demo', 'connected', 'disconnected')),
  -- Set by people. A failed live sync changes only the status, so the next run tries again.
  enabled boolean not null default true,
  last_synced_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (organization_id, provider)
);

create table public.synchronization_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  integration_id uuid not null references public.integrations on delete cascade,
  mode text not null check (mode in ('demo', 'live')),
  status text not null check (status in ('success', 'failed')),
  records integer not null default 0,
  detail text,
  triggered_by uuid references public.profiles on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz not null default now()
);
create index on public.synchronization_logs (integration_id, started_at desc);
create index on public.synchronization_logs (organization_id);

create trigger touch before update on public.documents for each row execute function private.touch_updated_at();
create trigger touch before update on public.business_rules for each row execute function private.touch_updated_at();
create trigger touch before update on public.integrations for each row execute function private.touch_updated_at();
create trigger audit after insert or update or delete on public.documents for each row execute function private.audit('title');
create trigger audit after update on public.business_rules for each row execute function private.audit('name');
create trigger audit after update on public.alerts for each row execute function private.audit('title');

create function private.message_touches_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin update public.conversations set updated_at = now() where id = new.conversation_id; return null; end $$;
create trigger touch_conversation after insert on public.messages for each row execute function private.message_touches_conversation();

alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.sales_calls enable row level security;
alter table public.call_analyses enable row level security;
alter table public.business_rules enable row level security;
alter table public.alerts enable row level security;
alter table public.reports enable row level security;
alter table public.integrations enable row level security;
alter table public.synchronization_logs enable row level security;

create function private.role_key() returns text
language sql stable security definer set search_path = '' as $$
  select role_key from public.profiles where id = (select auth.uid()) and is_active
$$;

create policy read on public.documents for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('knowledge.read'))
    and (allowed_roles is null or (select private.role_key()) = any (allowed_roles) or (select private.has_permission('knowledge.manage'))));
create policy manage on public.documents for all to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('knowledge.manage')))
  with check (organization_id = (select private.org_id()) and (select private.has_permission('knowledge.manage')));

-- The subquery on documents runs under the caller's own RLS, so a chunk is
-- visible exactly when its document is.
create policy read on public.document_chunks for select to authenticated
  using (exists (select 1 from public.documents d where d.id = document_id));
create policy manage on public.document_chunks for all to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('knowledge.manage')))
  with check (organization_id = (select private.org_id()) and (select private.has_permission('knowledge.manage'))
    and exists (select 1 from public.documents d where d.id = document_id));

create policy own on public.conversations for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and organization_id = (select private.org_id()));
create policy own on public.messages for all to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id))
  with check (exists (select 1 from public.conversations c where c.id = conversation_id));

create policy read on public.sales_calls for select to authenticated
  using (organization_id = (select private.org_id()) and ((select private.has_permission('coaching.read_all'))
    or ((select private.has_permission('coaching.use')) and closer_id = (select auth.uid()))));
create policy add on public.sales_calls for insert to authenticated
  with check (organization_id = (select private.org_id()) and (select private.has_permission('coaching.use'))
    and (closer_id = (select auth.uid()) or (select private.has_permission('coaching.read_all')))
    and exists (select 1 from public.profiles p where p.id = closer_id)
    and (deal_id is null or exists (select 1 from public.deals d where d.id = deal_id)));
create policy read on public.call_analyses for select to authenticated
  using (exists (select 1 from public.sales_calls c where c.id = call_id));
create policy add on public.call_analyses for insert to authenticated
  with check (organization_id = (select private.org_id()) and mode <> 'sample' and exists (select 1 from public.sales_calls c where c.id = call_id));

create policy read on public.business_rules for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('bi.read')));
create policy edit on public.business_rules for update to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('bi.manage')))
  with check (organization_id = (select private.org_id()));
create policy read on public.alerts for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('bi.read')));
create policy edit on public.alerts for update to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('bi.manage')))
  with check (organization_id = (select private.org_id()));
create policy read on public.reports for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('bi.read')));
create policy read on public.integrations for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('integrations.read')));
create policy read on public.synchronization_logs for select to authenticated
  using (organization_id = (select private.org_id()) and (select private.has_permission('integrations.read')));

-- Hybrid retrieval. SECURITY INVOKER: a restricted document cannot be found,
-- let alone cited, by someone who may not open it.
create function public.match_chunks(p_embedding extensions.vector(384), p_query text, p_count integer default 6, p_category text default null)
returns table (chunk_id uuid, document_id uuid, title text, kind text, source_url text, chunk_index integer, heading text, content text, page integer, start_seconds integer, similarity double precision, keyword_rank real)
language sql stable security invoker set search_path = '' as $$
  with q as (
    -- OR the words together: a question rarely contains every word of its answer.
    select replace(plainto_tsquery('english', p_query)::text, '&', '|')::tsquery tsq
  ), scored as (
    select c.id, c.document_id, d.title, d.kind, d.source_url, c.chunk_index, c.heading, c.content, c.page, c.start_seconds,
      1 - (c.embedding operator(extensions.<=>) p_embedding) sim, ts_rank_cd(c.fts, q.tsq, 32) kw
    from public.document_chunks c join public.documents d on d.id = c.document_id cross join q
    where d.status = 'ready' and (p_category is null or d.category = p_category)
  )
  select * from scored order by sim + 0.3 * kw desc limit least(p_count, 20)
$$;
revoke execute on function public.match_chunks from public, anon;
grant execute on function public.match_chunks to authenticated, service_role;

-- Private bucket. Path is <organization>/<document>/<file>; access follows the documents row.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf', 'text/plain', 'text/markdown'])
on conflict (id) do nothing;

create policy documents_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (select 1 from public.documents d where d.storage_path = name));
create policy documents_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select private.org_id())::text and (select private.has_permission('knowledge.manage')));
create policy documents_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select private.org_id())::text and (select private.has_permission('knowledge.manage')));
