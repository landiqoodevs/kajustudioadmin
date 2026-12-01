-- Run AFTER schema.sql. Creates the image bucket and restricts uploads/changes/deletes to the owner.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- "public" = anyone with a file's exact URL can view it (needed so the storefront can show images). Nobody can list or write without a policy below.
create policy "owner uploads images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_owner());
create policy "owner updates images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_owner()) with check (bucket_id = 'product-images' and public.is_owner());
create policy "owner deletes images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_owner());
create policy "owner lists images" on storage.objects for select to authenticated using (bucket_id = 'product-images' and public.is_owner());
