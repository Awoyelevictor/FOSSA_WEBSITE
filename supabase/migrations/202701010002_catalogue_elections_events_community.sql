-- FOSSA Website: Academic Catalogue, Election Security/Handover, Pinned Events & Canonical Community Integration
-- Additive, backward-compatible migration. Does NOT delete existing data or overwrite existing role/lecturer RPCs.

create extension if not exists pgcrypto;

-- ===========================================================================
-- PART 12: ACADEMIC CATALOGUE (Departments, Programmes, Enhanced Courses)
-- ===========================================================================
create table if not exists public.fossa_academic_departments (
  id uuid primary key default gen_random_uuid(),
  faculty text not null default 'Faculty of Science',
  code text not null unique check (length(trim(code)) between 2 and 20),
  name text not null unique check (length(trim(name)) between 2 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fossa_academic_programmes (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.fossa_academic_departments(id) on delete restrict,
  code text not null unique check (length(trim(code)) between 2 and 20),
  name text not null check (length(trim(name)) between 2 and 120),
  levels integer[] not null default array[100,200,300,400],
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed ONLY the explicitly supplied examples for Admin verification (no fabricated full university catalogue)
insert into public.fossa_academic_departments (code, name)
values ('CSC', 'Computer Science')
on conflict (code) do nothing;

insert into public.fossa_academic_programmes (department_id, code, name, levels)
select d.id, 'CSC', 'Computer Science', array[100,200,300,400]
from public.fossa_academic_departments d where d.code = 'CSC'
on conflict (code) do nothing;

insert into public.fossa_academic_programmes (department_id, code, name, levels)
select d.id, 'SEN', 'Software Engineering', array[100,200,300,400]
from public.fossa_academic_departments d where d.code = 'CSC'
on conflict (code) do nothing;

-- Extend existing fossa_academic_courses safely (preserves all existing columns & rows)
alter table public.fossa_academic_courses
  add column if not exists programme_id uuid references public.fossa_academic_programmes(id) on delete set null,
  add column if not exists semester text check (semester is null or semester in ('First','Second','Summer')),
  add column if not exists description text not null default '',
  add column if not exists prerequisites text not null default '',
  add column if not exists academic_session text not null default '',
  add column if not exists active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.fossa_academic_catalogue_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  entity_type text not null,
  entity_id text,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ===========================================================================
-- PART 11: ELECTION SECURITY, DEFAULT HIDDEN SCORES & EXECUTIVE HANDOVER
-- ===========================================================================
-- Change default to hide live candidate vote counts unless explicitly enabled
alter table public.fossa_elections
  alter column show_live_scores set default false;

alter table public.fossa_elections
  add column if not exists election_type text not null default 'executive',
  add column if not exists academic_session text not null default '',
  add column if not exists allow_multiple_positions boolean not null default false,
  add column if not exists cancel_reason text not null default '',
  add column if not exists archived_at timestamptz,
  add column if not exists paused_at timestamptz,
  add column if not exists paused_reason text not null default '';

-- Link Executive appointments back to a verified source election when handed over
alter table public.fossa_executive_appointments
  add column if not exists source_election_id uuid references public.fossa_elections(id) on delete set null;

-- Update atomic vote-casting function to also support "All Departments" / "*" cohorts safely
create or replace function public.fossa_cast_election_vote(
  p_election_id uuid, p_post_id uuid, p_candidate_id uuid, p_voter_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  election_row public.fossa_elections%rowtype;
  student_row public.fossa_academic_students%rowtype;
begin
  select * into election_row from public.fossa_elections where id = p_election_id for share;
  if not found or election_row.status <> 'published' or election_row.paused_at is not null
     or now() < election_row.voting_starts_at or now() >= election_row.voting_ends_at then
    raise exception 'Voting is not open for this election.' using errcode = 'P0001';
  end if;
  select * into student_row from public.fossa_academic_students where user_id = p_voter_id;
  if not found then
    raise exception 'A verified student department and level record is required.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.fossa_election_cohorts c
    where c.election_id = p_election_id
      and (
        lower(trim(c.department)) in ('all department','all departments','all faculty','all faculties','*')
        or lower(trim(c.department)) = lower(trim(student_row.department))
      )
      and c.level = student_row.level
  ) then
    raise exception 'You are not eligible to vote in this election.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.fossa_election_posts p where p.id = p_post_id and p.election_id = p_election_id
  ) then
    raise exception 'Invalid election post.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.fossa_election_candidates c
    where c.id = p_candidate_id and c.post_id = p_post_id
      and c.election_id = p_election_id and c.status = 'approved'
  ) then
    raise exception 'Candidate is not approved for this post.' using errcode = 'P0001';
  end if;
  insert into public.fossa_election_participation(election_id, post_id, voter_id)
  values (p_election_id, p_post_id, p_voter_id);
  insert into public.fossa_election_ballots(election_id, post_id, candidate_id)
  values (p_election_id, p_post_id, p_candidate_id);
end;
$$;

revoke all on function public.fossa_cast_election_vote(uuid,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.fossa_cast_election_vote(uuid,uuid,uuid,uuid) to service_role;

-- ===========================================================================
-- PART 13: CANONICAL COMMUNITY POSTS & EVENT SHARING / PINNING
-- ===========================================================================
create table if not exists public.fossa_community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null default '',
  author_role text not null default 'student',
  category text not null default 'Discussion' check (category in ('Innovation','News','Media','Discussion','Event')),
  title text not null check (length(trim(title)) between 2 and 180),
  body text not null default '',
  image_url text,
  event_id uuid references public.fossa_content_items(id) on delete set null,
  pinned boolean not null default false,
  pinned_at timestamptz,
  pinned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate community shares of the same canonical event
create unique index if not exists fossa_unique_shared_event_post
  on public.fossa_community_posts (event_id) where event_id is not null;
create index if not exists fossa_community_posts_feed_idx
  on public.fossa_community_posts (pinned desc, created_at desc);

-- ===========================================================================
-- RLS & GRANTS (server-mediated via service_role)
-- ===========================================================================
alter table public.fossa_academic_departments enable row level security;
alter table public.fossa_academic_programmes enable row level security;
alter table public.fossa_academic_catalogue_logs enable row level security;
alter table public.fossa_community_posts enable row level security;

revoke all on public.fossa_academic_departments, public.fossa_academic_programmes,
  public.fossa_academic_catalogue_logs, public.fossa_community_posts
  from public, anon, authenticated;

grant all on public.fossa_academic_departments, public.fossa_academic_programmes,
  public.fossa_academic_catalogue_logs, public.fossa_community_posts
  to service_role;

drop trigger if exists fossa_academic_departments_updated_at on public.fossa_academic_departments;
create trigger fossa_academic_departments_updated_at before update on public.fossa_academic_departments for each row execute function public.fossa_set_updated_at();

drop trigger if exists fossa_academic_programmes_updated_at on public.fossa_academic_programmes;
create trigger fossa_academic_programmes_updated_at before update on public.fossa_academic_programmes for each row execute function public.fossa_set_updated_at();

drop trigger if exists fossa_community_posts_updated_at on public.fossa_community_posts;
create trigger fossa_community_posts_updated_at before update on public.fossa_community_posts for each row execute function public.fossa_set_updated_at();
