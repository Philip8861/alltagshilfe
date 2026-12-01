alter table public.orientierungskurs_bookings
  add column if not exists booking_group_id uuid;
