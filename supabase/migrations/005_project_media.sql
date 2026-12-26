-- Existing projects continue to display thumbnail_url until monitor_path is set.
alter table public.projects add column if not exists monitor_path text
  check (monitor_path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(mp4|webp)$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-uploads', 'project-uploads', false, 12582912,
   array['video/mp4','image/png','image/jpeg','image/webp']),
  ('project-media', 'project-media', true, 12582912, array['video/mp4','image/webp'])
on conflict (id) do nothing;

-- Public CDN reads bypass SELECT on the public bucket. No anonymous writes or listings.
drop policy if exists "Manage project previews" on storage.objects;
create policy "Manage project previews" on storage.objects for all to authenticated
  using (bucket_id in ('project-uploads','project-media') and public.is_admin())
  with check (bucket_id in ('project-uploads','project-media') and public.is_admin());
