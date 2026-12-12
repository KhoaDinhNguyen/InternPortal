-- 17_storage.sql

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', false, 1048576,               -- 1 MB; the app uploads a 256 px JPEG
   array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('dm-attachments', 'dm-attachments', false, 10485760, -- 10 MB (photos); files are capped at 5 MB in the app
   null);

-- avatars/<user id>/<file>: everyone signed in can see photos; you manage only your own folder
create policy "avatars: activated users read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select public.is_active()));
create policy "avatars: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- dm-attachments/<conversation id>/<message id>/<file>: only people in that chat
create policy "dm files: chat members read" on storage.objects for select to authenticated
  using (bucket_id = 'dm-attachments' and public.can_access_conversation_folder((storage.foldername(name))[1]));
create policy "dm files: chat members upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'dm-attachments' and public.can_access_conversation_folder((storage.foldername(name))[1]));
create policy "dm files: uploader deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'dm-attachments' and owner_id = (select auth.uid())::text);
