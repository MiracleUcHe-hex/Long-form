-- Row Level Security.
-- Model: signed-in clients may only READ rows of organizations they belong to. Nothing is
-- writable from a client role; every write goes through the API, which authorizes the caller and
-- then uses the service role. A leaked publishable key + valid JWT therefore cannot mutate data.

create function private.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and suspended_at is null)
$$;

create function private.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and platform_role = 'super_admin' and suspended_at is null)
$$;

-- Organizations the caller belongs to. Set-returning so policies evaluate it once per query.
create function private.my_org_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.organization_id from public.organization_members m
  join public.profiles p on p.id = m.user_id
  where m.user_id = (select auth.uid()) and p.suspended_at is null
$$;

create function private.my_org_ids_with(perm public.org_permission) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.organization_id from public.organization_members m
  join public.profiles p on p.id = m.user_id
  where m.user_id = (select auth.uid()) and p.suspended_at is null
    and (m.role = 'owner' or perm = any (m.permissions))
$$;

grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon;
grant execute on function private.is_active_user(), private.is_super_admin(),
  private.my_org_ids(), private.my_org_ids_with(public.org_permission) to authenticated;

-- Start from zero: Supabase grants client roles everything by default.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant all on all tables in schema public to service_role;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- No grants and no policies (service role only):
--   apple_integration_credentials, webhook_events, rate_limits
grant select on
  public.profiles, public.organizations, public.organization_members, public.organization_invitations,
  public.organization_documents, public.applications, public.app_versions, public.distribution_records,
  public.distribution_events, public.ipa_uploads, public.processing_jobs, public.apple_integrations,
  public.plans, public.subscriptions, public.payments, public.audit_logs, public.notifications
to authenticated;
grant select on public.plans to anon;

create policy "read own, teammate or any (admin) profile" on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or (select private.is_super_admin())
  or id in (
    select m.user_id from public.organization_members m
    where m.organization_id in (select private.my_org_ids())
  )
);

create policy "members read their organization" on public.organizations for select to authenticated
using (id in (select private.my_org_ids()) or (select private.is_super_admin()));

-- Identical tenant policy for every table whose rows all members may read.
do $$
declare t text;
begin
  foreach t in array array[
    'organization_members', 'applications', 'app_versions', 'distribution_records',
    'distribution_events', 'ipa_uploads', 'processing_jobs', 'apple_integrations', 'subscriptions'
  ] loop
    execute format(
      'create policy "members read organization rows" on public.%I for select to authenticated
       using (organization_id in (select private.my_org_ids()) or (select private.is_super_admin()))', t);
  end loop;
end $$;

create policy "member managers read invitations" on public.organization_invitations for select to authenticated
using (organization_id in (select private.my_org_ids_with('members.manage')) or (select private.is_super_admin()));

create policy "owners read verification documents" on public.organization_documents for select to authenticated
using (
  organization_id in (
    select m.organization_id from public.organization_members m
    where m.user_id = (select auth.uid()) and m.role = 'owner'
      and m.organization_id in (select private.my_org_ids()))
  or (select private.is_super_admin())
);

create policy "billing managers read payments" on public.payments for select to authenticated
using (organization_id in (select private.my_org_ids_with('billing.manage')) or (select private.is_super_admin()));

create policy "activity viewers read audit logs" on public.audit_logs for select to authenticated
using (organization_id in (select private.my_org_ids_with('activity.view')) or (select private.is_super_admin()));

create policy "read own notifications" on public.notifications for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_active_user()));

create policy "active plans are public" on public.plans for select to anon, authenticated
using (is_active);
create policy "admins read all plans" on public.plans for select to authenticated
using ((select private.is_super_admin()));

-- Private buckets. No storage.objects policies exist, so client roles are denied everything;
-- access happens only through short-lived signed URLs minted by the API after authorization.
insert into storage.buckets (id, name, public, allowed_mime_types) values
  ('ipa-files', 'ipa-files', false, array['application/octet-stream']),
  ('app-icons', 'app-icons', false, array['image/png']),
  ('org-documents', 'org-documents', false, array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;
