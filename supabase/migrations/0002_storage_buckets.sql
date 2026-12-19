-- Content Forge — storage buckets for assets, swipe-file screenshots, thumbnails, imports.
insert into storage.buckets (id, name, public)
values
  ('content-forge-assets', 'content-forge-assets', false),
  ('content-forge-swipe-file', 'content-forge-swipe-file', false),
  ('content-forge-thumbnails', 'content-forge-thumbnails', true),
  ('content-forge-imports', 'content-forge-imports', false)
on conflict (id) do nothing;

-- Owner-scoped access: object path must be prefixed with the user's id, e.g. `<uid>/file.png`.
do $$
declare b text;
begin
  foreach b in array array['content-forge-assets','content-forge-swipe-file','content-forge-imports']
  loop
    execute format($p$drop policy if exists "cf_owner_%1$s" on storage.objects;$p$, b);
    execute format($p$create policy "cf_owner_%1$s" on storage.objects
      for all to authenticated
      using (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text)
      with check (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);$p$, b);
  end loop;
end $$;

-- Public read for thumbnails, owner write.
drop policy if exists "cf_thumb_read" on storage.objects;
create policy "cf_thumb_read" on storage.objects
  for select using (bucket_id = 'content-forge-thumbnails');
drop policy if exists "cf_thumb_write" on storage.objects;
create policy "cf_thumb_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'content-forge-thumbnails' and (storage.foldername(name))[1] = auth.uid()::text);
