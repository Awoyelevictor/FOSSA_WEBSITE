-- FOSSA Website: Additive Role Management, Editor Appointments, Executive Tenure & Revision History
-- Safe, backward-compatible migration. Does NOT overwrite fossa_user_roles, existing academic tables,
-- or existing lecturer approval RPC functions.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Preserve metadata when Level Advisor assignments are deactivated
-- ---------------------------------------------------------------------------
alter table public.fossa_level_advisors
  add column if not exists deactivated_at timestamptz,
  add column if not exists deactivated_by uuid references auth.users(id) on delete set null,
  add column if not exists deactivated_reason text;

-- ---------------------------------------------------------------------------
-- 2. Editor Appointments (maximum of TWO active editors enforced server-side)
-- ---------------------------------------------------------------------------
create table if not exists public.fossa_editor_appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  appointed_by uuid references auth.users(id) on delete set null,
  approved_by_title text not null default 'HOD / Administrator',
  appointment_date date not null default current_date,
  active boolean not null default true,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revoke_reason text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists fossa_one_active_editor_appointment_per_user
  on public.fossa_editor_appointments (user_id) where active = true;
create index if not exists fossa_editor_appointments_active_idx
  on public.fossa_editor_appointments (active, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. Content Revision History (for Editor drafts, submissions & Admin edits)
-- ---------------------------------------------------------------------------
create table if not exists public.fossa_content_revisions (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.fossa_content_items(id) on delete cascade,
  content_type text not null,
  payload jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  revision_action text not null default 'update',
  edited_by uuid references auth.users(id) on delete set null,
  edited_by_email text,
  created_at timestamptz not null default now()
);

create index if not exists fossa_content_revisions_content_idx
  on public.fossa_content_revisions (content_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 4. Configurable Executive Positions
-- ---------------------------------------------------------------------------
create table if not exists public.fossa_executive_positions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  permissions text[] not null default '{}',
  allow_multiple_holders boolean not null default false,
  display_order integer not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed recognized FOSSA positions (idempotent)
insert into public.fossa_executive_positions (slug, name, description, permissions, allow_multiple_holders, display_order)
values
  ('president', 'President', 'Coordinates executive council, reviews proposals and reports, accesses approved leadership records.', array['overview','directory','announcements','events','proposals','reports','minutes','correspondence','leadership_records'], false, 10),
  ('vice_president', 'Vice President', 'Assists the President and coordinates assigned activities and committees.', array['overview','directory','announcements','events','proposals','reports','minutes','leadership_records'], false, 20),
  ('general_secretary', 'General Secretary', 'Manages meeting minutes, official correspondence and council records.', array['overview','directory','announcements','minutes','correspondence','reports','leadership_records'], false, 30),
  ('assistant_general_secretary', 'Assistant General Secretary', 'Assists the General Secretary with meeting minutes and correspondence.', array['overview','directory','minutes','correspondence','reports'], false, 40),
  ('pro', 'Public Relations Officer', 'Prepares publicity, submits announcements/news for review, and coordinates approved media content.', array['overview','directory','announcements','publicity','events','proposals'], false, 50),
  ('financial_secretary', 'Financial Secretary', 'Maintains authorized financial records and reports.', array['overview','directory','finance','reports','proposals'], false, 60),
  ('treasurer', 'Treasurer', 'Accesses and maintains authorized treasury records.', array['overview','directory','treasury','reports'], false, 70),
  ('social_director', 'Social Director', 'Coordinates social events and student programmes.', array['overview','directory','events','event_plan','proposals','reports'], false, 80),
  ('welfare_director', 'Welfare Director', 'Submits and tracks student welfare initiatives.', array['overview','directory','welfare','proposals','reports'], false, 90),
  ('sports_director', 'Sports Director', 'Coordinates faculty sports activities and competitions.', array['overview','directory','sports','events','event_plan','proposals','reports'], false, 100)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 5. Executive Administrations (default 1-year tenure, configurable)
-- ---------------------------------------------------------------------------
create table if not exists public.fossa_executive_administrations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  academic_session text not null,
  start_date date not null,
  end_date date not null,
  status text not null default 'draft' check (status in ('draft','active','ended','archived')),
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  activated_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists fossa_exec_admin_status_idx
  on public.fossa_executive_administrations (status, start_date desc);

-- ---------------------------------------------------------------------------
-- 6. Executive Appointments (students retain base role='student')
-- ---------------------------------------------------------------------------
create table if not exists public.fossa_executive_appointments (
  id uuid primary key default gen_random_uuid(),
  administration_id uuid not null references public.fossa_executive_administrations(id) on delete restrict,
  position_id uuid not null references public.fossa_executive_positions(id) on delete restrict,
  student_id uuid not null references auth.users(id) on delete cascade,
  appointment_type text not null default 'elected' check (appointment_type in ('elected','appointed')),
  reference_note text not null default '',
  start_date date not null,
  end_date date not null,
  active boolean not null default true,
  appointed_by uuid references auth.users(id) on delete set null,
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create unique index if not exists fossa_one_active_exec_per_student_admin
  on public.fossa_executive_appointments (administration_id, student_id) where active = true;
create index if not exists fossa_exec_appt_student_active_idx
  on public.fossa_executive_appointments (student_id, active, end_date);
create index if not exists fossa_exec_appt_admin_idx
  on public.fossa_executive_appointments (administration_id, active);

-- ---------------------------------------------------------------------------
-- 7. Executive Records (proposals, reports, minutes, welfare, finance, etc.)
-- ---------------------------------------------------------------------------
create table if not exists public.fossa_executive_records (
  id uuid primary key default gen_random_uuid(),
  administration_id uuid not null references public.fossa_executive_administrations(id) on delete restrict,
  position_id uuid references public.fossa_executive_positions(id) on delete set null,
  record_type text not null check (record_type in ('proposal','report','minutes','correspondence','welfare','finance','treasury','event_plan','publicity','sports')),
  title text not null,
  body text not null default '',
  status text not null default 'submitted' check (status in ('draft','submitted','approved','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists fossa_exec_records_admin_type_idx
  on public.fossa_executive_records (administration_id, record_type, created_at desc);

-- ---------------------------------------------------------------------------
-- 8. Row Level Security (strict server-side access via service_role)
-- ---------------------------------------------------------------------------
alter table public.fossa_editor_appointments enable row level security;
alter table public.fossa_content_revisions enable row level security;
alter table public.fossa_executive_positions enable row level security;
alter table public.fossa_executive_administrations enable row level security;
alter table public.fossa_executive_appointments enable row level security;
alter table public.fossa_executive_records enable row level security;

revoke all on public.fossa_editor_appointments, public.fossa_content_revisions,
  public.fossa_executive_positions, public.fossa_executive_administrations,
  public.fossa_executive_appointments, public.fossa_executive_records
  from public, anon, authenticated;

grant all on public.fossa_editor_appointments, public.fossa_content_revisions,
  public.fossa_executive_positions, public.fossa_executive_administrations,
  public.fossa_executive_appointments, public.fossa_executive_records
  to service_role;

-- updated_at triggers reusing existing public.fossa_set_updated_at()
drop trigger if exists fossa_editor_appointments_updated_at on public.fossa_editor_appointments;
create trigger fossa_editor_appointments_updated_at before update on public.fossa_editor_appointments for each row execute function public.fossa_set_updated_at();

drop trigger if exists fossa_executive_positions_updated_at on public.fossa_executive_positions;
create trigger fossa_executive_positions_updated_at before update on public.fossa_executive_positions for each row execute function public.fossa_set_updated_at();

drop trigger if exists fossa_executive_administrations_updated_at on public.fossa_executive_administrations;
create trigger fossa_executive_administrations_updated_at before update on public.fossa_executive_administrations for each row execute function public.fossa_set_updated_at();

drop trigger if exists fossa_executive_appointments_updated_at on public.fossa_executive_appointments;
create trigger fossa_executive_appointments_updated_at before update on public.fossa_executive_appointments for each row execute function public.fossa_set_updated_at();

drop trigger if exists fossa_executive_records_updated_at on public.fossa_executive_records;
create trigger fossa_executive_records_updated_at before update on public.fossa_executive_records for each row execute function public.fossa_set_updated_at();
