-- Users could set their own profiles.role, including to admin, in two ways:
-- by editing their profile row, and by sending a role when they signed up.

-- 1. Signed-in users keep every column they could write before, except role.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, email, first_name, last_name, avatar_url, phone, created_at, updated_at),
      update (id, email, first_name, last_name, avatar_url, phone, created_at, updated_at)
  on public.profiles to authenticated;

-- 2. Sign-up can only choose customer or vendor. Anything else becomes customer.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  is_vendor boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'vendor';
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    case when is_vendor then 'vendor' else 'customer' end::user_role
  );

  -- If user is registering as vendor, create vendor record
  if is_vendor then
    insert into public.vendors (user_id, business_name, business_email)
    values (
      new.id,
      coalesce(new.raw_user_meta_data ->> 'first_name', '') || ' ' || coalesce(new.raw_user_meta_data ->> 'last_name', ''),
      new.email
    );
  end if;

  return new;
end;
$function$;
