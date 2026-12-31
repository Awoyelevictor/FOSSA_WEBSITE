-- Secure Lecturer Registration & Approval Workflow
-- Reuses existing public.fossa_user_roles and public.fossa_admin_audit_logs (no duplicate tables).
-- Never grants lecturer role from raw_user_meta_data; never auto-promotes existing requests.

-- 1. Extend existing fossa_user_roles table for application workflow
alter table public.fossa_user_roles
  add column if not exists approval_status text not null default 'approved',
  add column if not exists staff_id text,
  add column if not exists department text not null default '',
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text not null default '';

alter table public.fossa_user_roles
  drop constraint if exists fossa_user_roles_approval_status_check;
alter table public.fossa_user_roles
  add constraint fossa_user_roles_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected'));

create unique index if not exists fossa_user_roles_staff_id_unique
  on public.fossa_user_roles (upper(btrim(staff_id)))
  where staff_id is not null and btrim(staff_id) <> '';

-- Backfill existing pending lecturer requests WITHOUT promoting them
update public.fossa_user_roles
set approval_status = 'pending'
where requested_role = 'lecturer'
  and role = 'student'
  and approval_status <> 'rejected';

-- Ensure existing approved lecturers, editors, admins, and super_admins remain approved
update public.fossa_user_roles
set approval_status = 'approved'
where role in ('lecturer', 'editor', 'admin', 'super_admin')
  and approval_status <> 'approved';

-- 2. Harden auth.users bootstrap trigger: ALWAYS assign role = 'student' on signup
create or replace function public.fossa_bootstrap_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text;
  initial_status text;
  display_name text;
  matric text;
  staff text;
  dept text;
begin
  requested := case
    when new.raw_user_meta_data ->> 'requested_role' = 'lecturer' then 'lecturer'
    else 'student'
  end;
  initial_status := case when requested = 'lecturer' then 'pending' else 'approved' end;
  display_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), '');
  matric := nullif(regexp_replace(upper(trim(coalesce(new.raw_user_meta_data ->> 'matric_number', ''))), '\s+', '', 'g'), '');
  staff := nullif(regexp_replace(upper(trim(coalesce(new.raw_user_meta_data ->> 'staff_id', ''))), '\s+', '', 'g'), '');
  dept := coalesce(nullif(trim(new.raw_user_meta_data ->> 'department'), ''), '');

  -- Never grant lecturer (or any elevated role) directly from signup metadata.
  insert into public.fossa_user_roles (
    user_id, role, requested_role, approval_status, display_name, matric_number, staff_id, department
  )
  values (
    new.id, 'student', requested, initial_status, display_name, matric, staff, dept
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.fossa_bootstrap_auth_user() from public, anon, authenticated;

-- 3. Secure role-checking helper functions for RLS and policies
create or replace function public.fossa_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.fossa_user_roles
    where user_id = auth.uid()
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.fossa_is_approved_lecturer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.fossa_user_roles
    where user_id = auth.uid()
      and role = 'lecturer'
      and approval_status = 'approved'
  );
$$;

revoke execute on function public.fossa_is_admin() from public, anon;
revoke execute on function public.fossa_is_approved_lecturer() from public, anon;
grant execute on function public.fossa_is_admin() to authenticated, service_role;
grant execute on function public.fossa_is_approved_lecturer() to authenticated, service_role;

-- 4. Secure RPC functions to approve or reject lecturer applications
create or replace function public.fossa_approve_lecturer_application(
  p_target_user_id uuid,
  p_review_note text default '',
  p_actor_id uuid default null
)
returns public.fossa_user_roles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_is_service boolean;
  v_actor_email text;
  v_target public.fossa_user_roles;
begin
  v_is_service := coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role';
  v_actor := case when v_is_service then coalesce(p_actor_id, auth.uid()) else auth.uid() end;

  if not v_is_service and not public.fossa_is_admin() then
    raise exception 'Only authorized administrators can approve lecturer applications.' using errcode = '42501';
  end if;

  select * into v_target
  from public.fossa_user_roles
  where user_id = p_target_user_id
  for update;

  if not found then
    raise exception 'Application record not found.' using errcode = 'P0002';
  end if;

  if v_target.role in ('super_admin', 'admin', 'editor') then
    raise exception 'Cannot modify an administrative or editor account through lecturer review.' using errcode = '42501';
  end if;

  if v_target.requested_role <> 'lecturer' or v_target.approval_status <> 'pending' then
    raise exception 'This account does not have a pending lecturer application.' using errcode = '22023';
  end if;

  update public.fossa_user_roles
  set role = 'lecturer',
      approval_status = 'approved',
      reviewed_by = v_actor,
      reviewed_at = now(),
      review_note = left(trim(coalesce(p_review_note, '')), 500),
      updated_at = now()
  where user_id = p_target_user_id
  returning * into v_target;

  select email into v_actor_email from auth.users where id = v_actor;
  insert into public.fossa_admin_audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (
    v_actor,
    v_actor_email,
    'lecturer_application_approved',
    'user',
    p_target_user_id::text,
    jsonb_build_object('review_note', left(trim(coalesce(p_review_note, '')), 500))
  );

  return v_target;
end;
$$;

create or replace function public.fossa_reject_lecturer_application(
  p_target_user_id uuid,
  p_review_note text default '',
  p_actor_id uuid default null
)
returns public.fossa_user_roles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_is_service boolean;
  v_actor_email text;
  v_target public.fossa_user_roles;
begin
  v_is_service := coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role';
  v_actor := case when v_is_service then coalesce(p_actor_id, auth.uid()) else auth.uid() end;

  if not v_is_service and not public.fossa_is_admin() then
    raise exception 'Only authorized administrators can reject lecturer applications.' using errcode = '42501';
  end if;

  select * into v_target
  from public.fossa_user_roles
  where user_id = p_target_user_id
  for update;

  if not found then
    raise exception 'Application record not found.' using errcode = 'P0002';
  end if;

  if v_target.role in ('super_admin', 'admin', 'editor') then
    raise exception 'Cannot modify an administrative or editor account through lecturer review.' using errcode = '42501';
  end if;

  if v_target.requested_role <> 'lecturer' or v_target.approval_status <> 'pending' then
    raise exception 'This account does not have a pending lecturer application.' using errcode = '22023';
  end if;

  update public.fossa_user_roles
  set role = 'student',
      approval_status = 'rejected',
      reviewed_by = v_actor,
      reviewed_at = now(),
      review_note = left(trim(coalesce(p_review_note, '')), 500),
      updated_at = now()
  where user_id = p_target_user_id
  returning * into v_target;

  select email into v_actor_email from auth.users where id = v_actor;
  insert into public.fossa_admin_audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  values (
    v_actor,
    v_actor_email,
    'lecturer_application_rejected',
    'user',
    p_target_user_id::text,
    jsonb_build_object('review_note', left(trim(coalesce(p_review_note, '')), 500))
  );

  return v_target;
end;
$$;

revoke execute on function public.fossa_approve_lecturer_application(uuid, text, uuid) from public, anon;
revoke execute on function public.fossa_reject_lecturer_application(uuid, text, uuid) from public, anon;
grant execute on function public.fossa_approve_lecturer_application(uuid, text, uuid) to authenticated, service_role;
grant execute on function public.fossa_reject_lecturer_application(uuid, text, uuid) to authenticated, service_role;

-- 5. Row Level Security on public.fossa_user_roles (idempotent, read-only for clients)
alter table public.fossa_user_roles enable row level security;
revoke all on public.fossa_user_roles from anon, authenticated;
grant select on public.fossa_user_roles to authenticated;
grant all on public.fossa_user_roles to service_role;

drop policy if exists fossa_user_roles_select_self_or_admin on public.fossa_user_roles;
create policy fossa_user_roles_select_self_or_admin
  on public.fossa_user_roles
  for select
  to authenticated
  using (auth.uid() = user_id or public.fossa_is_admin());
