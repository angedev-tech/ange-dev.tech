-- ============================================================
-- ange-dev.tech — Supabase Migration 001
-- Initial schema for admin dashboard
-- ============================================================

-- ------------------------------------------------------------
-- Enable extensions
-- ------------------------------------------------------------
create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- profiles — extends auth.users with role metadata
-- ------------------------------------------------------------
create table public.profiles (
  id uuid references auth.users not null primary key,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'editor' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- projects
-- ------------------------------------------------------------
create table public.projects (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  slug text unique,
  published boolean not null default false,
  featured boolean not null default false,
  display_order integer not null default 0,
  image_url text,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- certificates
-- ------------------------------------------------------------
create table public.certificates (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  issuing_organization text,
  issue_date date,
  credential_id text,
  credential_url text,
  published boolean not null default false,
  display_order integer not null default 0,
  image_url text,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- gallery
-- ------------------------------------------------------------
create table public.gallery (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  category text,
  image_url text,
  published boolean not null default false,
  display_order integer not null default 0,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- articles
-- ------------------------------------------------------------
create table public.articles (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  slug text unique not null,
  content text,
  excerpt text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  featured_image text,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- skills — published column for explicit publication rule
-- ------------------------------------------------------------
create table public.skills (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  category text,
  proficiency integer check (proficiency >= 0 and proficiency <= 100),
  proficiency_label text,
  published boolean not null default false,
  display_order integer not null default 0,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- services
-- ------------------------------------------------------------
create table public.services (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  visible boolean not null default false,
  display_order integer not null default 0,
  icon text,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- experiences
-- ------------------------------------------------------------
create table public.experiences (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  organization text,
  entry_type text,
  start_date date,
  end_date date,
  current boolean not null default false,
  description text,
  published boolean not null default false,
  display_order integer not null default 0,
  owner_id uuid references public.profiles(id) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- contact_messages — private, not publicly readable
-- No owner_id: messages are submitted anonymously via contact form.
-- INSERT is handled by a server-side Edge Function using service_role,
-- not by direct anonymous database access.
-- ------------------------------------------------------------
create table public.contact_messages (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  subject text,
  message text not null,
  status text not null default 'unread' check (status in ('unread', 'read', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- settings — public site configuration
-- is_public controls visibility to anonymous/public readers
-- ------------------------------------------------------------
create table public.settings (
  id uuid default gen_random_uuid() primary key,
  key text unique not null,
  value text,
  is_public boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

-- ------------------------------------------------------------
-- Indexes for foreign keys and common query patterns
-- ------------------------------------------------------------
create index idx_projects_owner_id on public.projects (owner_id);
create index idx_projects_published on public.projects (published);

create index idx_certificates_owner_id on public.certificates (owner_id);
create index idx_certificates_published on public.certificates (published);

create index idx_gallery_owner_id on public.gallery (owner_id);
create index idx_gallery_published on public.gallery (published);

create index idx_articles_owner_id on public.articles (owner_id);
create index idx_articles_status on public.articles (status);

create index idx_skills_owner_id on public.skills (owner_id);
create index idx_skills_published on public.skills (published);

create index idx_services_owner_id on public.services (owner_id);
create index idx_services_visible on public.services (visible);

create index idx_experiences_owner_id on public.experiences (owner_id);
create index idx_experiences_published on public.experiences (published);

create index idx_contact_messages_status on public.contact_messages (status);
create index idx_contact_messages_created_at on public.contact_messages (created_at);

create index idx_settings_is_public on public.settings (is_public);

-- ------------------------------------------------------------
-- updated_at trigger function
-- SECURITY INVOKER: executes with the privileges of the user
-- who triggered the UPDATE. No direct EXECUTE access is granted
-- to PUBLIC, anon, or authenticated users.
-- ------------------------------------------------------------
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Revoke direct EXECUTE access from all roles.
-- Triggers are executed internally by PostgreSQL, not by direct
-- user calls. This revocation prevents unauthorized direct invocation.
revoke execute on function public.update_updated_at_column() from public;
revoke execute on function public.update_updated_at_column() from anon;
revoke execute on function public.update_updated_at_column() from authenticated;

-- ------------------------------------------------------------
-- updated_at triggers
-- ------------------------------------------------------------
create trigger projects_updated_at
  before update on public.projects
  for each row
  execute procedure public.update_updated_at_column();

create trigger certificates_updated_at
  before update on public.certificates
  for each row
  execute procedure public.update_updated_at_column();

create trigger gallery_updated_at
  before update on public.gallery
  for each row
  execute procedure public.update_updated_at_column();

create trigger articles_updated_at
  before update on public.articles
  for each row
  execute procedure public.update_updated_at_column();

create trigger skills_updated_at
  before update on public.skills
  for each row
  execute procedure public.update_updated_at_column();

create trigger services_updated_at
  before update on public.services
  for each row
  execute procedure public.update_updated_at_column();

create trigger experiences_updated_at
  before update on public.experiences
  for each row
  execute procedure public.update_updated_at_column();

create trigger profiles_updated_at
  before update on public.profiles
  for each row
  execute procedure public.update_updated_at_column();

create trigger contact_messages_updated_at
  before update on public.contact_messages
  for each row
  execute procedure public.update_updated_at_column();

create trigger settings_updated_at
  before update on public.settings
  for each row
  execute procedure public.update_updated_at_column();
