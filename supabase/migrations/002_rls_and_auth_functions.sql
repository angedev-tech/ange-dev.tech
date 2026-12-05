-- ============================================================
-- ange-dev.tech — Supabase Migration 002
-- RLS policies, SECURITY DEFINER auth functions, grants
-- ============================================================

-- ------------------------------------------------------------
-- Enable Row Level Security on all tables
-- RLS is NOT enabled by default just because policies exist.
-- Must be explicitly enabled on every table.
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.certificates enable row level security;
alter table public.gallery enable row level security;
alter table public.articles enable row level security;
alter table public.skills enable row level security;
alter table public.services enable row level security;
alter table public.experiences enable row level security;
alter table public.contact_messages enable row level security;
alter table public.settings enable row level security;

-- ------------------------------------------------------------
-- Revoke all default privileges on tables from public/anon/authenticated
-- Then explicitly grant only the operations needed.
-- GRANT and RLS are complementary: GRANT controls SQL-level access,
-- RLS controls row-level visibility within those granted privileges.
-- ------------------------------------------------------------
revoke all on public.profiles from anon, authenticated, public;
revoke all on public.projects from anon, authenticated, public;
revoke all on public.certificates from anon, authenticated, public;
revoke all on public.gallery from anon, authenticated, public;
revoke all on public.articles from anon, authenticated, public;
revoke all on public.skills from anon, authenticated, public;
revoke all on public.services from anon, authenticated, public;
revoke all on public.experiences from anon, authenticated, public;
revoke all on public.contact_messages from anon, authenticated, public;
revoke all on public.settings from anon, authenticated, public;

-- ------------------------------------------------------------
-- Explicit GRANT statements per table
-- anon: SELECT only on publicly readable content tables
-- authenticated: SELECT on publicly readable content + own content
-- (RLS policies further restrict row visibility)
-- ------------------------------------------------------------

-- profiles — SELECT, INSERT, UPDATE, DELETE for authenticated (RLS restricts row visibility)
grant select, insert, update, delete on public.profiles to authenticated;

-- projects
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;

-- certificates
grant select on public.certificates to anon, authenticated;
grant insert, update, delete on public.certificates to authenticated;

-- gallery
grant select on public.gallery to anon, authenticated;
grant insert, update, delete on public.gallery to authenticated;

-- articles
grant select on public.articles to anon, authenticated;
grant insert, update, delete on public.articles to authenticated;

-- skills
grant select on public.skills to anon, authenticated;
grant insert, update, delete on public.skills to authenticated;

-- services
grant select on public.services to anon, authenticated;
grant insert, update, delete on public.services to authenticated;

-- experiences
grant select on public.experiences to anon, authenticated;
grant insert, update, delete on public.experiences to authenticated;

-- contact_messages — no SELECT/INSERT for anon via direct SQL.
-- INSERT handled by Edge Function with service_role.
-- authenticated: SELECT (editor+ via RLS), UPDATE/DELETE (editor+ via RLS)
grant select on public.contact_messages to authenticated;
grant update on public.contact_messages to authenticated;
grant delete on public.contact_messages to authenticated;

-- settings
grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;

-- ------------------------------------------------------------
-- SECURITY DEFINER role verification functions
-- These run with the function owner's privileges, bypassing RLS
-- on the profiles table so role checks cannot be spoofed.
-- SET search_path = '' prevents schema search path attacks.
-- Fully qualified table references used throughout.
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  -- Explicit handling of unauthenticated users: auth.uid() is null
  if auth.uid() is null then
    return false;
  end if;

  select role into v_role
  from public.profiles
  where id = auth.uid();

  if v_role is null then
    return false;
  end if;

  return v_role = 'admin';
end;
$$;

create or replace function public.is_editor()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  -- Explicit handling of unauthenticated users: auth.uid() is null
  if auth.uid() is null then
    return false;
  end if;

  select role into v_role
  from public.profiles
  where id = auth.uid();

  if v_role is null then
    return false;
  end if;

  return v_role in ('admin', 'editor');
end;
$$;

-- ------------------------------------------------------------
-- Helper function: returns the current user's role without
-- triggering RLS recursion on the profiles table.
-- Used by RLS policies to prevent self role-escalation.
-- Never exposes another user's role.
-- ------------------------------------------------------------
create or replace function public.current_user_role()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    return null;
  end if;

  select role into v_role
  from public.profiles
  where id = auth.uid();

  return v_role;
end;
$$;

-- ------------------------------------------------------------
-- Revoke EXECUTE from PUBLIC and anon explicitly.
-- Grant EXECUTE only to authenticated.
-- anon users cannot be admins or editors.
-- ------------------------------------------------------------
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_editor() from public, anon;
revoke execute on function public.current_user_role() from public, anon;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_editor() to authenticated;
grant execute on function public.current_user_role() to authenticated;

-- ------------------------------------------------------------
-- Profiles RLS policies
-- No public read: emails and roles must never be exposed publicly.
-- ------------------------------------------------------------

-- Authenticated users can read their own profile only
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- Admins can read all profiles
create policy "Admins can read all profiles"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

-- Only admins can insert new profiles (prevents self-registration as admin)
-- The first admin must be provisioned manually via the procedure below.
create policy "Only admins can insert profiles"
  on public.profiles for insert
  to authenticated
  with check (public.is_admin());

-- Users can update their own profile but cannot change their role.
-- Uses current_user_role() (SECURITY DEFINER) instead of OLD to avoid
-- referencing OLD in WITH CHECK and to prevent RLS recursion.
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.current_user_role());

-- Admins can update any profile including role changes
create policy "Admins can update any profile"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Only admins can delete profiles
create policy "Only admins can delete profiles"
  on public.profiles for delete
  to authenticated
  using (public.is_admin());

-- ------------------------------------------------------------
-- Content tables RLS policies
-- Pattern:
--   - Public (anon + authenticated): read only published/visible content
--   - Editors: full CRUD on content they own (owner_id = auth.uid())
--   - Admins: full CRUD on all content
--   - owner_id is protected: with check (owner_id = auth.uid())
--     prevents claiming another user's content
-- ------------------------------------------------------------

-- ---- projects ----
create policy "Published projects are publicly readable"
  on public.projects for select
  to anon, authenticated
  using (published = true);

create policy "Admins can manage all projects"
  on public.projects for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own projects"
  on public.projects for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ---- certificates ----
create policy "Published certificates are publicly readable"
  on public.certificates for select
  to anon, authenticated
  using (published = true);

create policy "Admins can manage all certificates"
  on public.certificates for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own certificates"
  on public.certificates for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ---- gallery ----
create policy "Published gallery items are publicly readable"
  on public.gallery for select
  to anon, authenticated
  using (published = true);

create policy "Admins can manage all gallery items"
  on public.gallery for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own gallery items"
  on public.gallery for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ---- articles ----
create policy "Published articles are publicly readable"
  on public.articles for select
  to anon, authenticated
  using (status = 'published');

create policy "Admins can manage all articles"
  on public.articles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own articles"
  on public.articles for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ---- skills ----
-- Explicit publication rule: only published skills are publicly readable.
-- All skills default to published=true for backward compatibility.
create policy "Published skills are publicly readable"
  on public.skills for select
  to anon, authenticated
  using (published = true);

create policy "Admins can manage all skills"
  on public.skills for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own skills"
  on public.skills for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ---- services ----
create policy "Visible services are publicly readable"
  on public.services for select
  to anon, authenticated
  using (visible = true);

create policy "Admins can manage all services"
  on public.services for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own services"
  on public.services for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ---- experiences ----
create policy "Published experiences are publicly readable"
  on public.experiences for select
  to anon, authenticated
  using (published = true);

create policy "Admins can manage all experiences"
  on public.experiences for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Editors can manage their own experiences"
  on public.experiences for all
  to authenticated
  using (public.is_editor() and owner_id = auth.uid())
  with check (public.is_editor() and owner_id = auth.uid());

-- ------------------------------------------------------------
-- contact_messages — private, never publicly readable
-- INSERT is NOT allowed directly from anon or authenticated.
-- A server-side Edge Function using service_role handles submissions.
-- ------------------------------------------------------------

-- Only admins and editors can read contact messages
create policy "Admins and editors can read contact messages"
  on public.contact_messages for select
  to authenticated
  using (public.is_editor());

-- Only admins and editors can update contact messages (mark read/archive)
create policy "Admins and editors can update contact messages"
  on public.contact_messages for update
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

-- Only admins can delete contact messages
create policy "Only admins can delete contact messages"
  on public.contact_messages for delete
  to authenticated
  using (public.is_admin());

-- ------------------------------------------------------------
-- settings — public site configuration with is_public flag
-- ------------------------------------------------------------

-- anon: read only public settings
create policy "Public can read public settings"
  on public.settings for select
  to anon
  using (is_public = true);

-- authenticated: read only public settings
create policy "Authenticated users can read public settings"
  on public.settings for select
  to authenticated
  using (is_public = true);

-- Admins can read all settings including private ones
create policy "Admins can read all settings"
  on public.settings for select
  to authenticated
  using (public.is_admin());

-- Only admins can insert settings
create policy "Only admins can insert settings"
  on public.settings for insert
  to authenticated
  with check (public.is_admin());

-- Only admins can update settings
create policy "Only admins can update settings"
  on public.settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Only admins can delete settings
create policy "Only admins can delete settings"
  on public.settings for delete
  to authenticated
  using (public.is_admin());

-- ------------------------------------------------------------
-- Administrator provisioning procedure
-- Run these steps once after migration to create the first admin:
--
-- 1. Create a user via Supabase Auth (signup or invite):
--    Via Supabase Dashboard > Authentication > Users
--
-- 2. Retrieve the user's UUID from auth.users
--
-- 3. Create the administrator profile via SQL Editor using a privileged
--    database role (e.g., postgres role or service_role key in SQL Editor context):
--    INSERT INTO public.profiles (id, email, full_name, role)
--    VALUES ('<user-id-from-auth>', '<email>', '<name>', 'admin');
--
-- 4. Verify is_admin() works from an authenticated session (e.g., via the
--    website login flow, not from an unauthenticated SQL Editor query):
--    SELECT public.is_admin();  -- should return true as admin
--
-- 5. Future editor profiles are created only by an authorized admin
--    through the admin interface or SQL Editor.
--
-- No public registration path to admin exists. The insert policy
-- requires is_admin() which is false until an admin profile exists.
-- The first admin is bootstrapped manually via step 3.
-- ------------------------------------------------------------
