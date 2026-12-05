-- ============================================================
-- ange-dev.tech — Supabase Migration 003
-- Storage bucket policies for admin uploads
-- ============================================================

-- ------------------------------------------------------------
-- Storage buckets
-- Public buckets (readable by everyone):
--   project-images      — images for published projects
--   certificate-images  — badge/certificate images
--   gallery-images      — gallery photos
--   profile-avatars     — user avatar images
-- Private bucket (authenticated read only, owner-scoped):
--   private-documents   — CVs and private files (signed URLs required)
--
-- Size limits and MIME types are set at bucket creation.
-- If a bucket already exists, its configuration is updated to match
-- the expected security constraints (file_size_limit, allowed_mime_types, public).
-- ------------------------------------------------------------

-- Public buckets with size limits and allowed MIME types
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-images',
  'project-images',
  true,
  5242880, -- 5 Mo
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'certificate-images',
  'certificate-images',
  true,
  5242880, -- 5 Mo
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gallery-images',
  'gallery-images',
  true,
  10485760, -- 10 Mo
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-avatars',
  'profile-avatars',
  true,
  3145728, -- 3 Mo
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Private bucket — no public read, signed URLs required for access
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-documents',
  'private-documents',
  false,
  20971520, -- 20 Mo
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ------------------------------------------------------------
-- Helper: enforce object ownership via path prefix
-- Object path format: {userId}/{fileName}
-- (storage.foldername(name))[1] returns the first path segment
-- All write operations verify:
--   1. auth.uid() is not null
--   2. the user has admin or editor role
--   3. the bucket matches
--   4. the folder prefix matches the authenticated user's id
--   5. WITH CHECK on UPDATE prevents moving objects to unauthorized paths
-- ------------------------------------------------------------

-- ============================================================
-- PROJECT IMAGES (public bucket)
-- ============================================================

-- Public can read project images
create policy "Public can read project-images objects"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'project-images');

-- Authenticated admin/editor users can upload to their own folder
create policy "Authenticated users can upload to their own project-images folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'project-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update only their own objects
create policy "Users can update their own project-images objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'project-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'project-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own objects
create policy "Users can delete their own project-images objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'project-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins can manage all project-images objects
create policy "Admins can manage all project-images objects"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'project-images'
    and public.is_admin()
  )
  with check (
    bucket_id = 'project-images'
    and public.is_admin()
  );

-- ============================================================
-- CERTIFICATE IMAGES (public bucket)
-- ============================================================

-- Public can read certificate images
create policy "Public can read certificate-images objects"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'certificate-images');

-- Authenticated admin/editor users can upload to their own folder
create policy "Authenticated users can upload to their own certificate-images folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'certificate-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update only their own objects
create policy "Users can update their own certificate-images objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'certificate-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'certificate-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own objects
create policy "Users can delete their own certificate-images objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'certificate-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins can manage all certificate-images objects
create policy "Admins can manage all certificate-images objects"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'certificate-images'
    and public.is_admin()
  )
  with check (
    bucket_id = 'certificate-images'
    and public.is_admin()
  );

-- ============================================================
-- GALLERY IMAGES (public bucket)
-- ============================================================

-- Public can read gallery images
create policy "Public can read gallery-images objects"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'gallery-images');

-- Authenticated admin/editor users can upload to their own folder
create policy "Authenticated users can upload to their own gallery-images folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'gallery-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update only their own objects
create policy "Users can update their own gallery-images objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'gallery-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'gallery-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own objects
create policy "Users can delete their own gallery-images objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'gallery-images'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins can manage all gallery-images objects
create policy "Admins can manage all gallery-images objects"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'gallery-images'
    and public.is_admin()
  )
  with check (
    bucket_id = 'gallery-images'
    and public.is_admin()
  );

-- ============================================================
-- PROFILE AVATARS (public bucket)
-- ============================================================

-- Public can read profile avatars
create policy "Public can read profile-avatars objects"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'profile-avatars');

-- Authenticated admin/editor users can upload to their own folder
create policy "Authenticated users can upload to their own profile-avatars folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'profile-avatars'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update only their own objects
create policy "Users can update their own profile-avatars objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'profile-avatars'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'profile-avatars'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own objects
create policy "Users can delete their own profile-avatars objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'profile-avatars'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins can manage all profile-avatars objects
create policy "Admins can manage all profile-avatars objects"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'profile-avatars'
    and public.is_admin()
  )
  with check (
    bucket_id = 'profile-avatars'
    and public.is_admin()
  );

-- ============================================================
-- PRIVATE DOCUMENTS (private bucket)
-- ============================================================

-- No public read: private-documents bucket is not public.
-- Only the owner can read their own documents (or via signed URLs).
create policy "Users can read their own private-documents objects"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'private-documents'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Authenticated admin/editor users can upload to their own folder
create policy "Authenticated users can upload to their own private-documents folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'private-documents'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update only their own objects
create policy "Users can update their own private-documents objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'private-documents'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'private-documents'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own objects
create policy "Users can delete their own private-documents objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'private-documents'
    and (public.is_admin() or public.is_editor())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins can manage all private-documents objects
create policy "Admins can manage all private-documents objects"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'private-documents'
    and public.is_admin()
  )
  with check (
    bucket_id = 'private-documents'
    and public.is_admin()
  );

-- ------------------------------------------------------------
-- Notes sur les liens signés (signed URLs) pour private-documents :
-- Les documents privés ne doivent jamais être lus directement via URL publique.
-- Utiliser supabase.storage.from('private-documents').createSignedUrl()
-- côté serveur avec la clé service_role pour générer des URLs temporaires.
-- Aucune clé service_role ne doit jamais apparaître dans le frontend.
-- ------------------------------------------------------------
