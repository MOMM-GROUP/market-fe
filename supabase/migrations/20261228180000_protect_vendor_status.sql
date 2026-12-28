-- Vendors could mark themselves verified and set their own commission rate.
-- Only the server and the database owner can do that now.

-- 1. Signed-in users keep every other column they could write before.
revoke insert, update on public.vendors from anon, authenticated;
grant insert (user_id, business_name, business_description, business_address, business_phone, business_email, logo_url,
              business_url, business_city, business_state, business_zip_code, business_country, instagram_url,
              twitter_url, tiktok_url, facebook_url, social_media, certifications, sustainability_focus),
      update (business_name, business_description, business_address, business_phone, business_email, logo_url,
              business_url, business_city, business_state, business_zip_code, business_country, instagram_url,
              twitter_url, tiktok_url, facebook_url, social_media, certifications, sustainability_focus, updated_at)
  on public.vendors to authenticated;

-- 2. Keep the business details that vendors type into the sign-up form.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  details jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  is_vendor boolean := coalesce(details ->> 'role', '') = 'vendor';
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id,
    new.email,
    coalesce(details ->> 'first_name', ''),
    coalesce(details ->> 'last_name', ''),
    case when is_vendor then 'vendor' else 'customer' end::user_role
  );

  -- If user is registering as vendor, create vendor record
  if is_vendor then
    insert into public.vendors
      (user_id, business_name, business_email, business_description, business_phone, business_address)
    values (
      new.id,
      left(coalesce(
        nullif(trim(details ->> 'business_name'), ''),
        trim(coalesce(details ->> 'first_name', '') || ' ' || coalesce(details ->> 'last_name', ''))
      ), 200),
      new.email,
      nullif(left(trim(details ->> 'business_description'), 5000), ''),
      nullif(left(trim(details ->> 'business_phone'), 50), ''),
      nullif(left(trim(details ->> 'business_address'), 500), '')
    );
  end if;

  return new;
end;
$function$;
