alter table public.profiles
  add column if not exists previous_donation_count integer not null default 0
    check (previous_donation_count >= 0),
  add column if not exists medical_condition_status text not null default 'prefer_not_to_say'
    check (medical_condition_status in ('yes', 'no', 'prefer_not_to_say')),
  add column if not exists medical_condition_details text;

notify pgrst, 'reload schema';
