-- Khotti profile photo storage: private bucket, owner-scoped paths and profile field.
alter table public.profiles add column if not exists photo text;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('photos','photos',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public=false,
  file_size_limit=5242880,
  allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "users read own khotti photos" on storage.objects;
create policy "users read own khotti photos"
on storage.objects for select to authenticated
using (bucket_id='photos' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "users upload own khotti photos" on storage.objects;
create policy "users upload own khotti photos"
on storage.objects for insert to authenticated
with check (bucket_id='photos' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "users update own khotti photos" on storage.objects;
create policy "users update own khotti photos"
on storage.objects for update to authenticated
using (bucket_id='photos' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='photos' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "users delete own khotti photos" on storage.objects;
create policy "users delete own khotti photos"
on storage.objects for delete to authenticated
using (bucket_id='photos' and (storage.foldername(name))[1]=auth.uid()::text);

revoke update on table public.profiles from authenticated;
grant update(name,bio,photo,weekly_report_opt_in,weekly_report_last_sent_at) on table public.profiles to authenticated;
