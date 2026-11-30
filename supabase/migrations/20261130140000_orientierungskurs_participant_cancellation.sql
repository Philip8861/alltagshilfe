alter table public.orientierungskurs_participants
  add column cancellation_code uuid not null default gen_random_uuid() unique,
  add column cancelled_at timestamptz;

-- Eine frühere Absage bleibt im Kurs dokumentiert. Eine neue Anmeldung erhält einen neuen Abmeldelink.
alter table public.orientierungskurs_participants
  drop constraint orientierungskurs_participants_course_id_email_key;
create unique index orientierungskurs_participants_course_id_email_key
  on public.orientierungskurs_participants (course_id, email) where cancelled_at is null;

drop index public.orientierungskurs_original_registration;
create unique index orientierungskurs_original_registration
  on public.orientierungskurs_participants (original_course_id, email)
  where original_course_id is not null and cancelled_at is null;

create or replace function public.orientierungskurs_check_registration()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1
  from public.orientierungskurs_bookings as course
  where course.id = new.course_id
    and course.cancelled_at is null
    and course.slot_date + course.slot_time > (clock_timestamp() at time zone 'Europe/Berlin')
  for no key update;

  if not found then
    raise exception 'Course registration is closed' using errcode = '23514',
      constraint = 'orientierungskurs_registration_open';
  end if;

  if exists (
    select 1 from public.orientierungskurs_participants
    where course_id = new.course_id and email = new.email and cancelled_at is null
  ) then
    return new;
  end if;

  if exists (
    select 1 from public.orientierungskurs_participants
    where original_course_id = new.course_id and email = new.email and cancelled_at is null
  ) then
    raise exception 'Participant already assigned to a follow-up' using errcode = '23505';
  end if;

  new.waitlisted := (
    select count(*) from public.orientierungskurs_participants
    where course_id = new.course_id and not waitlisted and cancelled_at is null
  ) >= 10;
  return new;
end;
$$;

create function public.orientierungskurs_cancel_participation(code uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_course uuid;
  previous_cancellation timestamptz;
begin
  select course_id, cancelled_at into target_course, previous_cancellation
  from public.orientierungskurs_participants
  where cancellation_code = code and not waitlisted;
  if not found then return 'missing'; end if;
  if previous_cancellation is not null then return 'cancelled'; end if;

  -- Dieselbe Sperre wie bei einer Anmeldung, damit die Zahl freier Plätze konsistent bleibt.
  perform 1 from public.orientierungskurs_bookings
  where id = target_course and cancelled_at is null
    and slot_date + slot_time > (clock_timestamp() at time zone 'Europe/Berlin')
  for no key update;
  if not found then return 'closed'; end if;

  update public.orientierungskurs_participants set cancelled_at = clock_timestamp()
  where cancellation_code = code and course_id = target_course and cancelled_at is null and not waitlisted;
  return 'cancelled';
end;
$$;

revoke all on function public.orientierungskurs_cancel_participation(uuid) from public, anon, authenticated;
grant execute on function public.orientierungskurs_cancel_participation(uuid) to service_role;
