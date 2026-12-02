alter table public.orientierungskurs_bookings
  add column work_time text,
  add constraint orientierungskurs_work_time_check
    check (work_time in ('yes', 'no', 'unknown'));
