-- Explicit grants: anonymous visitors get nothing, signed-in users go through RLS.
revoke all on all tables in schema public from anon;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.departments, public.documents, public.document_chunks, public.conversations, public.messages to authenticated;
grant insert on public.advertising_accounts, public.contacts, public.leads, public.deals, public.deal_activities, public.sales_calls, public.call_analyses to authenticated;
grant update on public.organizations, public.profiles, public.campaigns, public.contacts, public.deals, public.business_rules, public.alerts to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema private to authenticated, service_role;
