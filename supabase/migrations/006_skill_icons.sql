-- Add optional images for technologies and tools managed from the dashboard.
alter table public.skills
  add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'skill-icons',
  'skill-icons',
  true,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read skill-icons objects" on storage.objects;
create policy "Public can read skill-icons objects"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'skill-icons');

drop policy if exists "Editors can upload skill-icons to their own folder" on storage.objects;
create policy "Editors can upload skill-icons to their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'skill-icons'
    and public.is_editor()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Editors can update their own skill-icons" on storage.objects;
create policy "Editors can update their own skill-icons"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'skill-icons'
    and public.is_editor()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'skill-icons'
    and public.is_editor()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Editors can delete their own skill-icons" on storage.objects;
create policy "Editors can delete their own skill-icons"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'skill-icons'
    and public.is_editor()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Admins can manage all skill-icons objects" on storage.objects;
create policy "Admins can manage all skill-icons objects"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'skill-icons' and public.is_admin())
  with check (bucket_id = 'skill-icons' and public.is_admin());
