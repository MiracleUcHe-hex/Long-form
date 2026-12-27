-- iOS Distribution Hub: core schema.
-- `auth.users` (managed by Supabase Auth) is the users table; `public.profiles` extends it 1:1.

create schema if not exists private;

create type public.platform_role as enum ('user', 'super_admin');
create type public.org_role as enum ('owner', 'member');
create type public.org_permission as enum (
  'apps.upload', 'apps.manage', 'apps.download',
  'distribution.manage', 'integrations.manage',
  'members.manage', 'billing.manage', 'activity.view'
);
create type public.verification_status as enum ('unverified', 'pending', 'verified', 'rejected');
create type public.invitation_status as enum ('pending', 'accepted', 'revoked');
create type public.upload_status as enum ('pending', 'uploaded', 'validating', 'completed', 'failed', 'cancelled');
create type public.job_type as enum ('ipa_validation', 'apple_sync', 'apple_build_upload');
create type public.job_status as enum ('queued', 'running', 'succeeded', 'failed');
create type public.integration_status as enum ('connected', 'error', 'disconnected');
create type public.distribution_method as enum ('app_store', 'custom_app', 'testflight');
create type public.distribution_status as enum (
  'draft', 'uploaded', 'validating', 'ready_for_submission', 'submitted',
  'in_review', 'approved', 'available', 'rejected', 'failed'
);
create type public.event_source as enum ('user', 'system', 'apple');
create type public.subscription_status as enum ('active', 'non_renewing', 'past_due', 'cancelled');
create type public.payment_status as enum ('pending', 'success', 'failed');
create type public.billing_interval as enum ('monthly', 'annually');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  platform_role public.platform_role not null default 'user',
  suspended_at timestamptz,
  suspension_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  legal_name text check (char_length(legal_name) <= 200),
  website text check (char_length(website) <= 300),
  contact_email text check (char_length(contact_email) <= 254),
  country text check (country ~ '^[A-Z]{2}$'),
  registration_number text check (char_length(registration_number) <= 80),
  duns_number text check (duns_number ~ '^[0-9]{9}$'),
  description text check (char_length(description) <= 2000),
  verification_status public.verification_status not null default 'unverified',
  verification_note text,
  verified_at timestamptz,
  suspended_at timestamptz,
  suspension_reason text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index organizations_verification_idx on public.organizations (verification_status);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.org_role not null default 'member',
  permissions public.org_permission[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members (user_id);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(email)),
  role public.org_role not null default 'member',
  permissions public.org_permission[] not null default '{}',
  status public.invitation_status not null default 'pending',
  invited_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index organization_invitations_pending_key
  on public.organization_invitations (organization_id, email) where status = 'pending';
create index organization_invitations_email_idx on public.organization_invitations (email);

create table public.organization_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  file_name text not null check (char_length(file_name) <= 200),
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  storage_path text not null unique,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index organization_documents_org_idx on public.organization_documents (organization_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  bundle_identifier text not null check (char_length(bundle_identifier) <= 255),
  name text not null check (char_length(name) <= 255),
  icon_path text,
  current_version_id uuid,
  apple_app_id text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, bundle_identifier),
  unique (id, organization_id)
);

create table public.app_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  application_id uuid not null,
  version text not null check (char_length(version) <= 64),
  build_number text not null check (char_length(build_number) <= 64),
  minimum_os_version text,
  device_families text[] not null default '{}',
  required_capabilities text[] not null default '{}',
  sdk_version text,
  -- Informational facts read from embedded.mobileprovision; never signing material.
  signing jsonb not null default '{}',
  warnings text[] not null default '{}',
  file_size bigint not null check (file_size > 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  storage_path text not null unique,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_versions_application_fkey foreign key (application_id, organization_id)
    references public.applications (id, organization_id) on delete cascade,
  unique (application_id, version, build_number),
  unique (id, application_id, organization_id)
);
create index app_versions_org_idx on public.app_versions (organization_id, created_at desc);

alter table public.applications
  add constraint applications_current_version_fkey
  foreign key (current_version_id) references public.app_versions (id) on delete set null;

create table public.distribution_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  application_id uuid not null,
  app_version_id uuid,
  method public.distribution_method not null,
  status public.distribution_status not null default 'draft',
  notes text check (char_length(notes) <= 4000),
  -- Custom Apps only: the organization the app is made available to in Apple Business Manager.
  recipient_name text check (char_length(recipient_name) <= 200),
  recipient_abm_id text check (char_length(recipient_abm_id) <= 40),
  release_date timestamptz,
  apple_state text,
  apple_confirmed_at timestamptz,
  apple_build_upload_id text,
  delivered_at timestamptz,
  error_message text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint distribution_records_application_fkey foreign key (application_id, organization_id)
    references public.applications (id, organization_id) on delete restrict,
  constraint distribution_records_version_fkey foreign key (app_version_id, application_id, organization_id)
    references public.app_versions (id, application_id, organization_id) on delete restrict,
  -- Statuses that only Apple can grant require proof that Apple reported them.
  constraint apple_statuses_need_confirmation check (
    status not in ('submitted', 'in_review', 'approved', 'available', 'rejected')
    or (apple_confirmed_at is not null and apple_state is not null)
  ),
  constraint ready_needs_version check (status <> 'ready_for_submission' or app_version_id is not null)
);
create index distribution_records_org_idx on public.distribution_records (organization_id, created_at desc);
create index distribution_records_app_idx on public.distribution_records (application_id);
create index distribution_records_version_idx on public.distribution_records (app_version_id);

create table public.distribution_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  distribution_record_id uuid not null references public.distribution_records (id) on delete cascade,
  from_status public.distribution_status,
  to_status public.distribution_status not null,
  source public.event_source not null,
  message text,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index distribution_events_record_idx on public.distribution_events (distribution_record_id, created_at desc);

create table public.ipa_uploads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  application_id uuid references public.applications (id) on delete set null,
  app_version_id uuid references public.app_versions (id) on delete set null,
  distribution_record_id uuid references public.distribution_records (id) on delete set null,
  file_name text not null check (char_length(file_name) between 1 and 255),
  file_size bigint not null check (file_size > 0),
  storage_path text not null unique,
  status public.upload_status not null default 'pending',
  sha256 text,
  error_code text,
  error_message text,
  file_deleted_at timestamptz,
  uploaded_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ipa_uploads_org_idx on public.ipa_uploads (organization_id, created_at desc);
create index ipa_uploads_status_idx on public.ipa_uploads (status, created_at);

create table public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  type public.job_type not null,
  status public.job_status not null default 'queued',
  ipa_upload_id uuid references public.ipa_uploads (id) on delete cascade,
  distribution_record_id uuid references public.distribution_records (id) on delete cascade,
  attempts int not null default 0,
  max_attempts int not null default 3,
  run_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  error_code text,
  last_error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index processing_jobs_claim_idx on public.processing_jobs (run_at) where status = 'queued';
create index processing_jobs_org_idx on public.processing_jobs (organization_id, created_at desc);
create unique index processing_jobs_one_sync_key
  on public.processing_jobs (organization_id) where type = 'apple_sync' and status = 'queued';
create unique index processing_jobs_one_delivery_key
  on public.processing_jobs (distribution_record_id)
  where type = 'apple_build_upload' and status in ('queued', 'running');

create table public.apple_integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  provider text not null default 'app_store_connect' check (provider = 'app_store_connect'),
  status public.integration_status not null default 'disconnected',
  key_id text,
  issuer_id text,
  team_id text check (team_id ~ '^[A-Z0-9]{10}$'),
  capabilities jsonb not null default '{}',
  app_count int,
  last_synced_at timestamptz,
  last_error text,
  connected_by uuid references public.profiles (id) on delete set null,
  connected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Encrypted App Store Connect API keys (AES-256-GCM, key held outside the database).
-- Kept apart from apple_integrations so no client role ever has a grant on it.
create table public.apple_integration_credentials (
  integration_id uuid primary key references public.apple_integrations (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  encrypted_private_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_-]{2,40}$'),
  name text not null,
  description text not null default '',
  price_minor int not null default 0 check (price_minor >= 0),
  currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  billing_interval public.billing_interval not null default 'monthly',
  paystack_plan_code text unique,
  max_applications int not null check (max_applications > 0),
  max_members int not null check (max_members > 0),
  max_storage_bytes bigint not null check (max_storage_bytes > 0),
  max_upload_bytes bigint not null check (max_upload_bytes > 0),
  features text[] not null default '{}',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  plan_id uuid not null references public.plans (id) on delete restrict,
  status public.subscription_status not null default 'active',
  current_period_start timestamptz,
  current_period_end timestamptz,
  paystack_customer_code text,
  paystack_subscription_code text unique,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_plan_idx on public.subscriptions (plan_id);
create index subscriptions_customer_idx on public.subscriptions (paystack_customer_code);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  plan_id uuid not null references public.plans (id) on delete restrict,
  reference text not null unique,
  amount_minor int not null check (amount_minor > 0),
  currency text not null,
  status public.payment_status not null default 'pending',
  provider_transaction_id text,
  channel text,
  failure_reason text,
  paid_at timestamptz,
  initiated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_org_idx on public.payments (organization_id, created_at desc);
create index payments_status_idx on public.payments (status, created_at desc);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (provider, event_key)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  is_admin_action boolean not null default false,
  metadata jsonb not null default '{}',
  ip_address text,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs (organization_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create unlogged table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);
create index rate_limits_window_idx on public.rate_limits (window_start);

-- updated_at maintenance -------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format(
      'create trigger touch_updated_at before update on public.%I
       for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- Every Auth user gets a profile ------------------------------------------------
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- Audit logs are append-only; the only permitted update is a foreign key being nulled.
create function private.protect_audit_logs() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'actor_id' - 'organization_id') = (to_jsonb(old) - 'actor_id' - 'organization_id')
     and (new.actor_id is null or new.actor_id = old.actor_id)
     and (new.organization_id is null or new.organization_id = old.organization_id) then
    return new;
  end if;
  raise exception 'audit logs are append-only';
end $$;
create trigger protect_audit_logs before update or delete on public.audit_logs
  for each row execute function private.protect_audit_logs();

-- An organization always keeps at least one owner.
create function private.protect_last_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- Row lock serializes concurrent demotions; no row means the organization itself is being deleted.
    perform 1 from public.organizations where id = old.organization_id for update;
    if found and not exists (
      select 1 from public.organization_members
      where organization_id = old.organization_id and role = 'owner' and id <> old.id
    ) then
      raise exception 'An organization must keep at least one owner.' using hint = 'LAST_OWNER';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger protect_last_owner before update or delete on public.organization_members
  for each row execute function private.protect_last_owner();
