alter table public.orientierungskurs_bookings
  add column if not exists teams_meeting_id text,
  add column if not exists teams_organizer_id uuid,
  add column if not exists teams_sync_pending boolean not null default false,
  add column if not exists teams_sync_lease_until timestamptz;

-- Auch bei einem Folgekurs gehören Meeting und Teilnehmendenwechsel zur selben Buchung.
create or replace function public.orientierungskurs_split_with_teams(
  source_id uuid, followup_id uuid, new_day date, new_time time, new_meeting_url text, selected_ids uuid[],
  new_teams_meeting_id text, new_teams_organizer_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new_teams_meeting_id is null or new_teams_organizer_id is null then
    raise exception 'Missing Teams meeting' using errcode = '22023';
  end if;

  perform public.orientierungskurs_split(source_id, followup_id, new_day, new_time, new_meeting_url, selected_ids);

  update public.orientierungskurs_bookings
  set teams_meeting_id = new_teams_meeting_id, teams_organizer_id = new_teams_organizer_id
  where id = followup_id and format = 'online' and meeting_url = new_meeting_url
    and (teams_meeting_id is null or teams_meeting_id = new_teams_meeting_id)
    and (teams_organizer_id is null or teams_organizer_id = new_teams_organizer_id);
  if not found then
    raise exception 'Follow-up meeting has changed' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.orientierungskurs_split_with_teams(uuid, uuid, date, time, text, uuid[], text, uuid)
  from public, anon, authenticated;
grant execute on function public.orientierungskurs_split_with_teams(uuid, uuid, date, time, text, uuid[], text, uuid)
  to service_role;
