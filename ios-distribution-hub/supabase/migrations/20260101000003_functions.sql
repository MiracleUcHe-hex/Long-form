-- Transactional operations. All are callable by the service role only (see the revoke at the end);
-- the API authorizes the caller first. Business errors carry a stable code in HINT.

-- Rate limiting: fixed window, atomic -------------------------------------------
create function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql set search_path = '' as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_limit;
end $$;

-- Notifications ------------------------------------------------------------------
create function public.notify_organization(
  p_org uuid, p_type text, p_title text, p_body text, p_link text, p_permission public.org_permission default null
) returns void language sql set search_path = '' as $$
  insert into public.notifications (user_id, organization_id, type, title, body, link)
  select m.user_id, p_org, p_type, p_title, coalesce(p_body, ''), p_link
  from public.organization_members m
  where m.organization_id = p_org
    and (p_permission is null or m.role = 'owner' or p_permission = any (m.permissions))
$$;

create function public.write_audit(
  p_org uuid, p_actor uuid, p_action text, p_target_type text, p_target_id text,
  p_metadata jsonb default '{}', p_ip text default null, p_admin boolean default false
) returns void language sql set search_path = '' as $$
  insert into public.audit_logs (organization_id, actor_id, action, target_type, target_id, metadata, ip_address, is_admin_action)
  values (p_org, p_actor, p_action, p_target_type, p_target_id, coalesce(p_metadata, '{}'), p_ip, p_admin)
$$;

-- Plans --------------------------------------------------------------------------
-- The plan whose limits apply right now. Lapsed paid subscriptions fall back to Free after a
-- three-day grace period even if a webhook was missed.
create function public.effective_plan(p_org uuid) returns setof public.plans
language sql stable set search_path = '' as $$
  select * from (
    select p.* from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.organization_id = p_org and (
      (s.status in ('active', 'non_renewing', 'past_due')
        and (p.price_minor = 0 or s.current_period_end + interval '3 days' > now()))
      or (s.status = 'cancelled' and s.current_period_end > now()))
    union all
    select p.* from public.plans p where p.code = 'free'
  ) x order by price_minor desc limit 1
$$;

create function public.organization_storage_bytes(p_org uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(file_size), 0)::bigint from public.ipa_uploads
  where organization_id = p_org and file_deleted_at is null and status not in ('failed', 'cancelled')
$$;

-- Organizations ------------------------------------------------------------------
create function public.create_organization(p_user uuid, p_name text, p_details jsonb default '{}') returns uuid
language plpgsql set search_path = '' as $$
declare v_org uuid;
begin
  if (select count(*) from public.organizations where created_by = p_user) >= 10 then
    raise exception 'You have reached the limit of 10 organizations.' using hint = 'ORG_LIMIT';
  end if;
  insert into public.organizations (name, legal_name, website, contact_email, country, created_by)
  values (p_name, p_details ->> 'legal_name', p_details ->> 'website', p_details ->> 'contact_email',
          p_details ->> 'country', p_user)
  returning id into v_org;
  insert into public.organization_members (organization_id, user_id, role) values (v_org, p_user, 'owner');
  insert into public.subscriptions (organization_id, plan_id)
  select v_org, id from public.plans where code = 'free';
  perform public.write_audit(v_org, p_user, 'organization.created', 'organization', v_org::text);
  return v_org;
end $$;

-- The service role cannot read auth.users, so this one fact is exposed to it.
create function private.is_email_confirmed(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = p_user and email_confirmed_at is not null)
$$;
revoke all on function private.is_email_confirmed(uuid) from public;
grant execute on function private.is_email_confirmed(uuid) to service_role;

create function public.accept_invitation(p_invitation uuid, p_user uuid) returns uuid
language plpgsql set search_path = '' as $$
declare v_inv public.organization_invitations; v_profile public.profiles; v_max int;
begin
  select * into v_inv from public.organization_invitations where id = p_invitation for update;
  select * into v_profile from public.profiles where id = p_user and private.is_email_confirmed(p_user);
  -- The same answer for "missing" and "someone else's", so invitation IDs reveal nothing.
  if v_inv.id is null or v_profile.id is null or v_inv.email <> lower(v_profile.email) then
    raise exception 'This invitation was not found for your account.' using hint = 'NOT_FOUND';
  end if;
  if v_inv.status <> 'pending' or v_inv.expires_at < now() then
    raise exception 'This invitation is no longer valid.' using hint = 'INVITATION_INVALID';
  end if;
  perform 1 from public.organizations where id = v_inv.organization_id for update;
  select max_members into v_max from public.effective_plan(v_inv.organization_id);
  if (select count(*) from public.organization_members where organization_id = v_inv.organization_id) >= v_max then
    raise exception 'This organization has reached the member limit of its plan.' using hint = 'PLAN_LIMIT';
  end if;
  insert into public.organization_members (organization_id, user_id, role, permissions)
  values (v_inv.organization_id, p_user, v_inv.role, v_inv.permissions)
  on conflict (organization_id, user_id) do nothing;
  update public.organization_invitations set status = 'accepted' where id = p_invitation;
  perform public.notify_organization(v_inv.organization_id, 'member.joined', 'New team member',
    coalesce(nullif(v_profile.full_name, ''), v_profile.email) || ' joined the organization.',
    '/org/' || v_inv.organization_id || '/team');
  perform public.write_audit(v_inv.organization_id, p_user, 'member.joined', 'profile', p_user::text);
  return v_inv.organization_id;
end $$;

-- Distribution -------------------------------------------------------------------
create function public.set_distribution_status(
  p_record uuid, p_status public.distribution_status, p_source public.event_source,
  p_message text default null, p_actor uuid default null, p_apple_state text default null,
  p_error text default null, p_release_date timestamptz default null
) returns boolean language plpgsql set search_path = '' as $$
declare v_rec public.distribution_records; v_app text;
begin
  select * into v_rec from public.distribution_records where id = p_record for update;
  if v_rec.id is null then return false; end if;
  if p_status in ('submitted', 'in_review', 'approved', 'available', 'rejected') and p_source <> 'apple' then
    raise exception 'Only a status reported by Apple can move a release to %.', p_status using hint = 'APPLE_ONLY';
  end if;
  update public.distribution_records set
    status = p_status,
    error_message = p_error,
    apple_state = coalesce(p_apple_state, apple_state),
    apple_confirmed_at = case when p_source = 'apple' then now() else apple_confirmed_at end,
    release_date = coalesce(release_date, p_release_date)
  where id = p_record;
  if v_rec.status = p_status and v_rec.error_message is not distinct from p_error then return false; end if;

  insert into public.distribution_events (organization_id, distribution_record_id, from_status, to_status, source, message, actor_id)
  values (v_rec.organization_id, p_record, v_rec.status, p_status, p_source, coalesce(p_message, p_error), p_actor);

  select name into v_app from public.applications where id = v_rec.application_id;
  if p_source <> 'user' and p_status not in ('uploaded', 'validating') then
    perform public.notify_organization(v_rec.organization_id,
      case p_status when 'approved' then 'distribution.approved' when 'rejected' then 'distribution.rejected'
        else 'distribution.status_changed' end,
      v_app || ': ' || replace(initcap(replace(p_status::text, '_', ' ')), ' For ', ' for '),
      coalesce(p_error, p_message, ''),
      '/org/' || v_rec.organization_id || '/distribution/' || p_record);
  end if;
  return true;
end $$;

create function public.create_distribution_record(
  p_org uuid, p_actor uuid, p_application uuid, p_version uuid, p_method public.distribution_method,
  p_notes text, p_recipient_name text, p_recipient_abm_id text
) returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid; v_status public.distribution_status := case when p_version is null then 'draft' else 'ready_for_submission' end;
begin
  perform 1 from public.applications where id = p_application and organization_id = p_org;
  if not found then raise exception 'Application not found.' using hint = 'NOT_FOUND'; end if;
  if p_version is not null then
    perform 1 from public.app_versions where id = p_version and application_id = p_application and organization_id = p_org;
    if not found then raise exception 'Version not found.' using hint = 'NOT_FOUND'; end if;
  end if;
  insert into public.distribution_records
    (organization_id, application_id, app_version_id, method, status, notes, recipient_name, recipient_abm_id, created_by)
  values (p_org, p_application, p_version, p_method, v_status, p_notes, p_recipient_name, p_recipient_abm_id, p_actor)
  returning id into v_id;
  insert into public.distribution_events (organization_id, distribution_record_id, to_status, source, message, actor_id)
  values (p_org, v_id, v_status, 'user', 'Release created', p_actor);
  perform public.write_audit(p_org, p_actor, 'distribution.created', 'distribution_record', v_id::text,
    jsonb_build_object('method', p_method));
  return v_id;
end $$;

-- Attaching a validated build is allowed until the release has been handed to Apple.
create function public.attach_version(p_org uuid, p_record uuid, p_version uuid, p_actor uuid, p_source public.event_source)
returns void language plpgsql set search_path = '' as $$
declare v_rec public.distribution_records; v_ver public.app_versions;
begin
  select * into v_rec from public.distribution_records where id = p_record and organization_id = p_org for update;
  select * into v_ver from public.app_versions where id = p_version and organization_id = p_org;
  if v_rec.id is null or v_ver.id is null or v_ver.application_id <> v_rec.application_id then
    raise exception 'Release or version not found.' using hint = 'NOT_FOUND';
  end if;
  if v_rec.status not in ('draft', 'uploaded', 'validating', 'ready_for_submission', 'failed')
     or v_rec.apple_build_upload_id is not null
     or exists (select 1 from public.processing_jobs where distribution_record_id = p_record
                and type = 'apple_build_upload' and status in ('queued', 'running')) then
    raise exception 'This release has already been handed to Apple. Create a new release for another build.'
      using hint = 'RELEASE_LOCKED';
  end if;
  update public.distribution_records set app_version_id = p_version where id = p_record;
  perform public.set_distribution_status(p_record, 'ready_for_submission', p_source,
    'Build ' || v_ver.version || ' (' || v_ver.build_number || ') attached', p_actor);
end $$;

create function public.queue_build_delivery(p_org uuid, p_record uuid, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare v_rec public.distribution_records; v_job uuid;
begin
  select * into v_rec from public.distribution_records where id = p_record and organization_id = p_org for update;
  if v_rec.id is null then raise exception 'Release not found.' using hint = 'NOT_FOUND'; end if;
  if v_rec.app_version_id is null or v_rec.status not in ('ready_for_submission', 'failed') then
    raise exception 'This release has no validated build ready to deliver.' using hint = 'NOT_READY';
  end if;
  if v_rec.delivered_at is not null then
    raise exception 'This build has already been delivered to App Store Connect.' using hint = 'ALREADY_DELIVERED';
  end if;
  if not exists (select 1 from public.apple_integrations where organization_id = p_org and status = 'connected') then
    raise exception 'Connect App Store Connect before delivering a build.' using hint = 'NOT_CONNECTED';
  end if;
  insert into public.processing_jobs (organization_id, type, distribution_record_id, created_by)
  values (p_org, 'apple_build_upload', p_record, p_actor)
  on conflict do nothing returning id into v_job;
  if v_job is null then
    raise exception 'A delivery is already in progress.' using hint = 'ALREADY_QUEUED';
  end if;
  if v_rec.status = 'failed' then
    perform public.set_distribution_status(p_record, 'ready_for_submission', 'user', 'Delivery retried', p_actor);
  end if;
  perform public.write_audit(p_org, p_actor, 'distribution.delivery_requested', 'distribution_record', p_record::text);
  return v_job;
end $$;

-- Uploads ------------------------------------------------------------------------
create function public.create_ipa_upload(
  p_org uuid, p_actor uuid, p_file_name text, p_file_size bigint, p_server_max bigint,
  p_application uuid default null, p_record uuid default null
) returns public.ipa_uploads language plpgsql set search_path = '' as $$
declare v_plan public.plans; v_id uuid := gen_random_uuid(); v_upload public.ipa_uploads; v_rec public.distribution_records;
begin
  -- Serializes concurrent uploads so the storage quota cannot be raced.
  perform 1 from public.organizations where id = p_org for update;
  select * into v_plan from public.effective_plan(p_org);
  if p_file_size > least(v_plan.max_upload_bytes, p_server_max) then
    raise exception 'This file is larger than the % MB upload limit.',
      least(v_plan.max_upload_bytes, p_server_max) / 1048576 using hint = 'FILE_TOO_LARGE';
  end if;
  if public.organization_storage_bytes(p_org) + p_file_size > v_plan.max_storage_bytes then
    raise exception 'This upload would exceed the storage included in your plan.' using hint = 'PLAN_LIMIT';
  end if;
  if p_record is not null then
    select * into v_rec from public.distribution_records where id = p_record and organization_id = p_org;
    if v_rec.id is null then raise exception 'Release not found.' using hint = 'NOT_FOUND'; end if;
    if v_rec.status not in ('draft', 'ready_for_submission', 'failed') or v_rec.apple_build_upload_id is not null then
      raise exception 'This release can no longer accept a new build.' using hint = 'RELEASE_LOCKED';
    end if;
    p_application := v_rec.application_id;
  elsif p_application is not null then
    perform 1 from public.applications where id = p_application and organization_id = p_org;
    if not found then raise exception 'Application not found.' using hint = 'NOT_FOUND'; end if;
  end if;
  insert into public.ipa_uploads (id, organization_id, application_id, distribution_record_id, file_name, file_size, storage_path, uploaded_by)
  values (v_id, p_org, p_application, p_record, p_file_name, p_file_size, p_org || '/' || v_id || '.ipa', p_actor)
  returning * into v_upload;
  return v_upload;
end $$;

create function public.finish_ipa_upload(p_upload uuid, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare v_up public.ipa_uploads; v_job uuid;
begin
  update public.ipa_uploads set status = 'uploaded' where id = p_upload and status = 'pending' returning * into v_up;
  if v_up.id is null then
    raise exception 'This upload is not waiting to be completed.' using hint = 'UPLOAD_STATE';
  end if;
  insert into public.processing_jobs (organization_id, type, ipa_upload_id, distribution_record_id, created_by)
  values (v_up.organization_id, 'ipa_validation', p_upload, v_up.distribution_record_id, p_actor) returning id into v_job;
  if v_up.distribution_record_id is not null then
    perform public.set_distribution_status(v_up.distribution_record_id, 'uploaded', 'system', v_up.file_name || ' uploaded', p_actor);
  end if;
  insert into public.notifications (user_id, organization_id, type, title, body, link)
  select p_actor, v_up.organization_id, 'upload.finished', 'Upload finished',
    v_up.file_name || ' is queued for validation.', '/org/' || v_up.organization_id || '/uploads'
  where p_actor is not null;
  perform public.write_audit(v_up.organization_id, p_actor, 'upload.completed', 'ipa_upload', p_upload::text,
    jsonb_build_object('file_name', v_up.file_name, 'file_size', v_up.file_size));
  return v_job;
end $$;

-- Jobs ---------------------------------------------------------------------------
create function public.claim_job(p_worker text) returns setof public.processing_jobs
language plpgsql set search_path = '' as $$
declare v_job public.processing_jobs;
begin
  -- A worker that died mid-job leaves a stale lock; give the job back.
  update public.processing_jobs set status = 'queued', locked_at = null, locked_by = null
  where status = 'running' and locked_at < now() - interval '20 minutes';

  select * into v_job from public.processing_jobs
  where status = 'queued' and run_at <= now()
  order by run_at limit 1 for update skip locked;
  if v_job.id is null then return; end if;

  update public.processing_jobs set status = 'running', attempts = attempts + 1, locked_at = now(),
    locked_by = p_worker, started_at = coalesce(started_at, now())
  where id = v_job.id returning * into v_job;

  if v_job.type = 'ipa_validation' then
    update public.ipa_uploads set status = 'validating' where id = v_job.ipa_upload_id;
    if v_job.distribution_record_id is not null then
      perform public.set_distribution_status(v_job.distribution_record_id, 'validating', 'system', 'Validation started');
    end if;
  end if;
  return next v_job;
end $$;

create function public.finish_job(p_job uuid) returns void
language sql set search_path = '' as $$
  update public.processing_jobs set status = 'succeeded', finished_at = now(), locked_at = null, error_code = null, last_error = null
  where id = p_job
$$;

-- Returns true when the job is finally failed, false when it will be retried.
create function public.fail_job(p_job uuid, p_code text, p_error text, p_retryable boolean) returns boolean
language plpgsql set search_path = '' as $$
declare v_job public.processing_jobs; v_up public.ipa_uploads;
begin
  select * into v_job from public.processing_jobs where id = p_job for update;
  if p_retryable and v_job.attempts < v_job.max_attempts then
    update public.processing_jobs set status = 'queued', locked_at = null, locked_by = null, error_code = p_code,
      last_error = p_error, run_at = now() + make_interval(secs => 15 * (4 ^ (v_job.attempts - 1))::int)
    where id = p_job;
    return false;
  end if;
  update public.processing_jobs set status = 'failed', finished_at = now(), locked_at = null,
    error_code = p_code, last_error = p_error where id = p_job;

  if v_job.type = 'ipa_validation' then
    update public.ipa_uploads set status = 'failed', error_code = p_code, error_message = p_error, completed_at = now()
    where id = v_job.ipa_upload_id returning * into v_up;
    perform public.notify_organization(v_job.organization_id, 'upload.failed', 'IPA validation failed',
      v_up.file_name || ': ' || p_error, '/org/' || v_job.organization_id || '/uploads', 'apps.upload');
    perform public.write_audit(v_job.organization_id, v_up.uploaded_by, 'upload.failed', 'ipa_upload', v_up.id::text,
      jsonb_build_object('code', p_code));
  end if;
  if v_job.distribution_record_id is not null then
    perform public.set_distribution_status(v_job.distribution_record_id, 'failed', 'system', null, null, null, p_error);
  end if;
  return true;
end $$;

create function public.complete_ipa_processing(p_job uuid, p_meta jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_job public.processing_jobs; v_up public.ipa_uploads; v_app public.applications;
  v_plan public.plans; v_version uuid; v_label text;
begin
  select * into v_job from public.processing_jobs where id = p_job and status = 'running' for update;
  if v_job.id is null then raise exception 'Job is not running.' using hint = 'JOB_STATE'; end if;
  select * into v_up from public.ipa_uploads where id = v_job.ipa_upload_id for update;
  perform 1 from public.organizations where id = v_up.organization_id for update;

  if v_up.application_id is not null and not exists (
    select 1 from public.applications where id = v_up.application_id and bundle_identifier = p_meta ->> 'bundle_identifier'
  ) then
    raise exception 'The bundle identifier % does not match the selected application.', p_meta ->> 'bundle_identifier'
      using hint = 'BUNDLE_MISMATCH';
  end if;

  select * into v_app from public.applications
  where organization_id = v_up.organization_id and bundle_identifier = p_meta ->> 'bundle_identifier';
  if v_app.id is null then
    select * into v_plan from public.effective_plan(v_up.organization_id);
    if (select count(*) from public.applications where organization_id = v_up.organization_id) >= v_plan.max_applications then
      raise exception 'Your plan includes % application(s). Upgrade to add another.', v_plan.max_applications using hint = 'PLAN_LIMIT';
    end if;
    insert into public.applications (organization_id, bundle_identifier, name, icon_path, created_by)
    values (v_up.organization_id, p_meta ->> 'bundle_identifier', p_meta ->> 'name', p_meta ->> 'icon_path', v_up.uploaded_by)
    returning * into v_app;
  else
    update public.applications set name = p_meta ->> 'name', icon_path = coalesce(p_meta ->> 'icon_path', icon_path)
    where id = v_app.id;
  end if;

  v_label := (p_meta ->> 'version') || ' (' || (p_meta ->> 'build_number') || ')';
  if exists (select 1 from public.app_versions where application_id = v_app.id
             and version = p_meta ->> 'version' and build_number = p_meta ->> 'build_number') then
    raise exception 'Version % has already been uploaded. Increase the build number and try again.', v_label using hint = 'DUPLICATE_BUILD';
  end if;

  insert into public.app_versions (organization_id, application_id, version, build_number, minimum_os_version,
    device_families, required_capabilities, sdk_version, signing, warnings, file_size, sha256, storage_path, uploaded_by)
  values (v_up.organization_id, v_app.id, p_meta ->> 'version', p_meta ->> 'build_number', p_meta ->> 'minimum_os_version',
    array(select jsonb_array_elements_text(p_meta -> 'device_families')),
    array(select jsonb_array_elements_text(p_meta -> 'required_capabilities')),
    p_meta ->> 'sdk_version', coalesce(p_meta -> 'signing', '{}'),
    array(select jsonb_array_elements_text(p_meta -> 'warnings')),
    (p_meta ->> 'file_size')::bigint, p_meta ->> 'sha256', v_up.storage_path, v_up.uploaded_by)
  returning id into v_version;

  update public.applications set current_version_id = v_version where id = v_app.id;
  update public.ipa_uploads set status = 'completed', application_id = v_app.id, app_version_id = v_version,
    sha256 = p_meta ->> 'sha256', completed_at = now(), error_code = null, error_message = null where id = v_up.id;
  if v_up.distribution_record_id is not null then
    perform public.attach_version(v_up.organization_id, v_up.distribution_record_id, v_version, v_up.uploaded_by, 'system');
  end if;
  perform public.notify_organization(v_up.organization_id, 'upload.processed', 'Metadata extracted',
    (p_meta ->> 'name') || ' ' || v_label || ' passed validation.',
    '/org/' || v_up.organization_id || '/apps/' || v_app.id);
  perform public.write_audit(v_up.organization_id, v_up.uploaded_by, 'version.created', 'app_version', v_version::text,
    jsonb_build_object('bundle_identifier', p_meta ->> 'bundle_identifier', 'version', v_label));
  perform public.finish_job(p_job);
  return v_version;
end $$;

-- Deletes a build that no release references; returns the storage path to remove.
create function public.delete_app_version(p_org uuid, p_version uuid, p_actor uuid) returns text
language plpgsql set search_path = '' as $$
declare v_ver public.app_versions;
begin
  select * into v_ver from public.app_versions where id = p_version and organization_id = p_org for update;
  if v_ver.id is null then raise exception 'Version not found.' using hint = 'NOT_FOUND'; end if;
  if exists (select 1 from public.distribution_records where app_version_id = p_version) then
    raise exception 'This version belongs to a release and is kept as part of its history.' using hint = 'IN_USE';
  end if;
  update public.ipa_uploads set file_deleted_at = now() where app_version_id = p_version;
  delete from public.app_versions where id = p_version;
  update public.applications set current_version_id =
    (select id from public.app_versions where application_id = v_ver.application_id order by created_at desc limit 1)
  where id = v_ver.application_id and current_version_id is null;
  perform public.write_audit(p_org, p_actor, 'version.deleted', 'app_version', p_version::text,
    jsonb_build_object('version', v_ver.version, 'build_number', v_ver.build_number));
  return v_ver.storage_path;
end $$;

create function public.delete_application(p_org uuid, p_application uuid, p_actor uuid) returns text[]
language plpgsql set search_path = '' as $$
declare v_app public.applications; v_paths text[];
begin
  select * into v_app from public.applications where id = p_application and organization_id = p_org for update;
  if v_app.id is null then raise exception 'Application not found.' using hint = 'NOT_FOUND'; end if;
  if exists (select 1 from public.distribution_records where application_id = p_application) then
    raise exception 'This application has releases and cannot be deleted.' using hint = 'IN_USE';
  end if;
  select coalesce(array_agg(storage_path), '{}') into v_paths from public.app_versions where application_id = p_application;
  update public.ipa_uploads set file_deleted_at = now() where storage_path = any (v_paths);
  delete from public.applications where id = p_application;
  perform public.write_audit(p_org, p_actor, 'application.deleted', 'application', p_application::text,
    jsonb_build_object('bundle_identifier', v_app.bundle_identifier));
  return v_paths;
end $$;

-- Billing ------------------------------------------------------------------------
create function private.period_end(p_from timestamptz, p_interval public.billing_interval) returns timestamptz
language sql immutable set search_path = '' as $$
  select p_from + case p_interval when 'monthly' then interval '1 month' else interval '1 year' end
$$;
grant usage on schema private to service_role;
grant execute on function private.period_end(timestamptz, public.billing_interval) to service_role;

-- Idempotent: both the webhook and the return-page verification call this. Amount and currency
-- must match what we recorded when checkout began.
create function public.apply_successful_payment(
  p_reference text, p_amount bigint, p_currency text, p_transaction_id text,
  p_channel text, p_paid_at timestamptz, p_customer_code text
) returns jsonb language plpgsql set search_path = '' as $$
declare v_pay public.payments; v_plan public.plans; v_sub public.subscriptions;
begin
  select * into v_pay from public.payments where reference = p_reference for update;
  if v_pay.id is null then return jsonb_build_object('applied', false, 'reason', 'unknown_reference'); end if;
  if v_pay.status = 'success' then
    return jsonb_build_object('applied', false, 'reason', 'already_applied', 'organization_id', v_pay.organization_id);
  end if;
  if p_amount <> v_pay.amount_minor or upper(p_currency) <> v_pay.currency then
    update public.payments set status = 'failed', failure_reason = 'Amount or currency mismatch',
      provider_transaction_id = p_transaction_id where id = v_pay.id;
    perform public.write_audit(v_pay.organization_id, null, 'payment.mismatch', 'payment', v_pay.id::text,
      jsonb_build_object('expected', v_pay.amount_minor, 'received', p_amount, 'currency', p_currency));
    return jsonb_build_object('applied', false, 'reason', 'amount_mismatch', 'organization_id', v_pay.organization_id);
  end if;
  select * into v_plan from public.plans where id = v_pay.plan_id;
  select * into v_sub from public.subscriptions where organization_id = v_pay.organization_id for update;
  update public.payments set status = 'success', provider_transaction_id = p_transaction_id, channel = p_channel,
    paid_at = p_paid_at, failure_reason = null where id = v_pay.id;
  update public.subscriptions set plan_id = v_plan.id, status = 'active', current_period_start = p_paid_at,
    current_period_end = private.period_end(p_paid_at, v_plan.billing_interval),
    paystack_customer_code = p_customer_code, paystack_subscription_code = null, cancelled_at = null
  where id = v_sub.id;
  perform public.notify_organization(v_pay.organization_id, 'subscription.changed', 'Subscription active',
    'Your organization is now on the ' || v_plan.name || ' plan.', '/org/' || v_pay.organization_id || '/billing', 'billing.manage');
  perform public.write_audit(v_pay.organization_id, v_pay.initiated_by, 'subscription.activated', 'subscription', v_sub.id::text,
    jsonb_build_object('plan', v_plan.code, 'reference', p_reference));
  return jsonb_build_object('applied', true, 'organization_id', v_pay.organization_id,
    'previous_subscription_code', v_sub.paystack_subscription_code);
end $$;

-- Two organizations can share one Paystack customer (same email) and plan. Their subscriptions are
-- then interchangeable, so linking the oldest unlinked one is correct. Idempotent per code.
create function public.link_paystack_subscription(p_customer text, p_plan_code text, p_subscription text, p_next timestamptz)
returns boolean language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if exists (select 1 from public.subscriptions where paystack_subscription_code = p_subscription) then return true; end if;
  select s.id into v_id from public.subscriptions s join public.plans p on p.id = s.plan_id
  where s.paystack_customer_code = p_customer and p.paystack_plan_code = p_plan_code
    and s.paystack_subscription_code is null and s.status = 'active'
  order by s.current_period_start limit 1 for update of s;
  if v_id is null then return false; end if;
  update public.subscriptions set paystack_subscription_code = p_subscription,
    current_period_end = coalesce(p_next, current_period_end) where id = v_id;
  return true;
end $$;

create function public.record_renewal(
  p_subscription text, p_reference text, p_amount bigint, p_currency text, p_paid_at timestamptz, p_next timestamptz
) returns boolean language plpgsql set search_path = '' as $$
declare v_sub public.subscriptions; v_plan public.plans;
begin
  select * into v_sub from public.subscriptions where paystack_subscription_code = p_subscription for update;
  if v_sub.id is null or exists (select 1 from public.payments where reference = p_reference) then return false; end if;
  select * into v_plan from public.plans where id = v_sub.plan_id;
  insert into public.payments (organization_id, plan_id, reference, amount_minor, currency, status, paid_at)
  values (v_sub.organization_id, v_sub.plan_id, p_reference, p_amount, upper(p_currency), 'success', p_paid_at);
  update public.subscriptions set
    status = case when status = 'non_renewing' then status else 'active' end,
    current_period_start = p_paid_at,
    current_period_end = coalesce(p_next, private.period_end(p_paid_at, v_plan.billing_interval)) where id = v_sub.id;
  perform public.write_audit(v_sub.organization_id, null, 'subscription.renewed', 'subscription', v_sub.id::text,
    jsonb_build_object('reference', p_reference));
  return true;
end $$;

create function public.set_subscription_status(
  p_org uuid, p_status public.subscription_status, p_actor uuid default null, p_message text default null
) returns void language plpgsql set search_path = '' as $$
declare v_sub public.subscriptions;
begin
  select * into v_sub from public.subscriptions where organization_id = p_org for update;
  if v_sub.id is null or v_sub.status = p_status then return; end if;
  update public.subscriptions set status = p_status,
    cancelled_at = case when p_status in ('non_renewing', 'cancelled') then coalesce(cancelled_at, now()) else null end
  where id = v_sub.id;
  perform public.notify_organization(p_org, 'subscription.changed', 'Subscription updated',
    coalesce(p_message, 'Your subscription is now ' || replace(p_status::text, '_', '-') || '.'), '/org/' || p_org || '/billing', 'billing.manage');
  perform public.write_audit(p_org, p_actor, 'subscription.' || p_status, 'subscription', v_sub.id::text);
end $$;

-- Administration: the change and its audit entry commit together or not at all ------
create function private.assert_admin(p_admin uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_admin and platform_role = 'super_admin' and suspended_at is null;
  if not found then raise exception 'Administrator access required.' using hint = 'FORBIDDEN'; end if;
end $$;
grant execute on function private.assert_admin(uuid) to service_role;

create function public.admin_set_user_suspension(p_admin uuid, p_user uuid, p_suspend boolean, p_reason text, p_ip text)
returns void language plpgsql set search_path = '' as $$
declare v_user public.profiles;
begin
  perform private.assert_admin(p_admin);
  select * into v_user from public.profiles where id = p_user for update;
  if v_user.id is null then raise exception 'User not found.' using hint = 'NOT_FOUND'; end if;
  if p_suspend and v_user.platform_role = 'super_admin' then
    raise exception 'Administrators cannot be suspended here.' using hint = 'FORBIDDEN';
  end if;
  update public.profiles set suspended_at = case when p_suspend then now() end,
    suspension_reason = case when p_suspend then p_reason end where id = p_user;
  perform public.write_audit(null, p_admin, case when p_suspend then 'admin.user_suspended' else 'admin.user_reinstated' end,
    'profile', p_user::text, jsonb_build_object('reason', p_reason, 'email', v_user.email), p_ip, true);
end $$;

create function public.admin_set_org_suspension(p_admin uuid, p_org uuid, p_suspend boolean, p_reason text, p_ip text)
returns void language plpgsql set search_path = '' as $$
begin
  perform private.assert_admin(p_admin);
  update public.organizations set suspended_at = case when p_suspend then now() end,
    suspension_reason = case when p_suspend then p_reason end where id = p_org;
  if not found then raise exception 'Organization not found.' using hint = 'NOT_FOUND'; end if;
  perform public.notify_organization(p_org, 'organization.status',
    case when p_suspend then 'Organization suspended' else 'Organization reinstated' end, p_reason, '/org/' || p_org);
  perform public.write_audit(p_org, p_admin, case when p_suspend then 'admin.organization_suspended' else 'admin.organization_reinstated' end,
    'organization', p_org::text, jsonb_build_object('reason', p_reason), p_ip, true);
end $$;

create function public.admin_review_verification(p_admin uuid, p_org uuid, p_approve boolean, p_note text, p_ip text)
returns void language plpgsql set search_path = '' as $$
begin
  perform private.assert_admin(p_admin);
  update public.organizations set
    verification_status = case when p_approve then 'verified' else 'rejected' end::public.verification_status,
    verified_at = case when p_approve then now() end, verification_note = p_note
  where id = p_org and verification_status = 'pending';
  if not found then raise exception 'This organization has no pending verification.' using hint = 'INVALID_STATE'; end if;
  perform public.notify_organization(p_org, 'organization.verification',
    case when p_approve then 'Organization verified' else 'Verification declined' end, p_note, '/org/' || p_org || '/settings');
  perform public.write_audit(p_org, p_admin, case when p_approve then 'admin.verification_approved' else 'admin.verification_rejected' end,
    'organization', p_org::text, jsonb_build_object('note', p_note), p_ip, true);
end $$;

create function public.admin_retry_job(p_admin uuid, p_job uuid, p_ip text) returns void
language plpgsql set search_path = '' as $$
declare v_job public.processing_jobs;
begin
  perform private.assert_admin(p_admin);
  select * into v_job from public.processing_jobs where id = p_job for update;
  if v_job.id is null then raise exception 'Job not found.' using hint = 'NOT_FOUND'; end if;
  if v_job.status <> 'failed' then raise exception 'Only failed jobs can be retried.' using hint = 'INVALID_STATE'; end if;
  if v_job.type = 'ipa_validation' and exists (
    select 1 from public.ipa_uploads where id = v_job.ipa_upload_id and file_deleted_at is not null) then
    raise exception 'The rejected file was already removed from storage. The organization must upload it again.' using hint = 'FILE_GONE';
  end if;
  update public.processing_jobs set status = 'queued', attempts = 0, run_at = now(), finished_at = null,
    error_code = null, last_error = null where id = p_job;
  perform public.write_audit(v_job.organization_id, p_admin, 'admin.job_retried', 'processing_job', p_job::text, '{}', p_ip, true);
end $$;

create function public.admin_save_plan(p_admin uuid, p_plan uuid, p_data jsonb, p_ip text) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid := p_plan; v_old public.plans; v public.plans;
begin
  perform private.assert_admin(p_admin);
  v := jsonb_populate_record(null::public.plans, p_data);
  if p_plan is null then
    insert into public.plans (code, name, description, price_minor, currency, billing_interval, paystack_plan_code,
      max_applications, max_members, max_storage_bytes, max_upload_bytes, features, is_active, sort_order)
    values (v.code, v.name, v.description, v.price_minor, v.currency, v.billing_interval, v.paystack_plan_code,
      v.max_applications, v.max_members, v.max_storage_bytes, v.max_upload_bytes, v.features, v.is_active, v.sort_order)
    returning id into v_id;
  else
    select * into v_old from public.plans where id = p_plan for update;
    if v_old.id is null then raise exception 'Plan not found.' using hint = 'NOT_FOUND'; end if;
    if v_old.code = 'free' and (v.price_minor <> 0 or not v.is_active) then
      raise exception 'The Free plan must stay active and free of charge.' using hint = 'INVALID_STATE';
    end if;
    update public.plans set name = v.name, description = v.description, price_minor = v.price_minor, currency = v.currency,
      billing_interval = v.billing_interval, paystack_plan_code = v.paystack_plan_code, max_applications = v.max_applications,
      max_members = v.max_members, max_storage_bytes = v.max_storage_bytes, max_upload_bytes = v.max_upload_bytes,
      features = v.features, is_active = v.is_active, sort_order = v.sort_order where id = p_plan;
  end if;
  perform public.write_audit(null, p_admin, case when p_plan is null then 'admin.plan_created' else 'admin.plan_updated' end,
    'plan', v_id::text, jsonb_build_object('before', to_jsonb(v_old), 'after', p_data), p_ip, true);
  return v_id;
end $$;

-- Complimentary access or correction. Paystack-billed subscriptions must be cancelled first so
-- nobody is charged for a plan they no longer have.
create function public.admin_set_subscription(p_admin uuid, p_org uuid, p_plan uuid, p_until timestamptz, p_ip text)
returns void language plpgsql set search_path = '' as $$
declare v_sub public.subscriptions; v_plan public.plans;
begin
  perform private.assert_admin(p_admin);
  select * into v_sub from public.subscriptions where organization_id = p_org for update;
  select * into v_plan from public.plans where id = p_plan;
  if v_sub.id is null or v_plan.id is null then raise exception 'Subscription or plan not found.' using hint = 'NOT_FOUND'; end if;
  if v_sub.paystack_subscription_code is not null and v_sub.status in ('active', 'past_due') then
    raise exception 'This subscription is billed through Paystack. Cancel it first.' using hint = 'INVALID_STATE';
  end if;
  if v_plan.price_minor > 0 and (p_until is null or p_until <= now()) then
    raise exception 'Choose a future end date for a paid plan.' using hint = 'INVALID_STATE';
  end if;
  update public.subscriptions set plan_id = p_plan, status = case when v_plan.price_minor = 0 then 'active' else 'non_renewing' end::public.subscription_status,
    current_period_start = now(), current_period_end = case when v_plan.price_minor = 0 then null else p_until end,
    paystack_subscription_code = null, cancelled_at = null where id = v_sub.id;
  perform public.notify_organization(p_org, 'subscription.changed', 'Subscription updated',
    'Your organization is now on the ' || v_plan.name || ' plan.', '/org/' || p_org || '/billing', 'billing.manage');
  perform public.write_audit(p_org, p_admin, 'admin.subscription_changed', 'subscription', v_sub.id::text,
    jsonb_build_object('plan', v_plan.code, 'until', p_until), p_ip, true);
end $$;

create function public.admin_overview() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'organizations', (select count(*) from public.organizations),
    'applications', (select count(*) from public.applications),
    'uploads', (select count(*) from public.ipa_uploads),
    'storage_bytes', (select coalesce(sum(file_size), 0) from public.ipa_uploads
                      where file_deleted_at is null and status not in ('failed', 'cancelled')),
    'active_subscriptions', (select count(*) from public.subscriptions s join public.plans p on p.id = s.plan_id
                             where p.price_minor > 0 and s.status in ('active', 'non_renewing') and s.current_period_end > now()),
    'jobs_pending', (select count(*) from public.processing_jobs where status in ('queued', 'running')),
    'jobs_failed', (select count(*) from public.processing_jobs where status = 'failed'),
    'verifications_pending', (select count(*) from public.organizations where verification_status = 'pending'))
$$;

-- Service role only ----------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- Configurable from the admin dashboard; paid plans need a Paystack plan code before checkout works.
insert into public.plans (code, name, description, price_minor, currency, max_applications, max_members,
  max_storage_bytes, max_upload_bytes, features, sort_order) values
  ('free', 'Free', 'For evaluating the workflow with a single app.', 0, 'NGN', 1, 3, 524288000, 52428800,
   array['Build validation and metadata', 'Release tracking', 'App Store Connect connection'], 0),
  ('team', 'Team', 'For teams shipping several internal or client apps.', 2500000, 'NGN', 10, 15, 10737418240, 524288000,
   array['Everything in Free', 'Larger builds', 'Granular member permissions'], 1),
  ('business', 'Business', 'For organizations managing a portfolio of apps.', 7500000, 'NGN', 50, 75, 107374182400, 2147483648,
   array['Everything in Team', 'Builds up to 2 GB', 'Highest storage allowance'], 2);
