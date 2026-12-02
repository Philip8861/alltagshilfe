import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { courseBookingSchema, courseParticipantSchema } from "@/lib/validations/orientierungskurs";
import { createCourseVideoMeeting } from "./config";
import {
  LEGACY_ROOM_RENTAL_NET_CENTS_WITH_VAT, ROOM_RENTAL_NET_CENTS,
  type BookedRoomRental, type CourseRoomRental, type RoomRentalVatTreatment,
} from "./room-rental";
import { availableCourseTimes, courseTimesConflict, isCourseWorkday, startsInFuture, type CourseSlot } from "./slots";
import { deleteCourseTeamsMeeting, moveCourseTeamsMeeting, teamsCourseBookingAvailable } from "./teams";
import type { CourseWorkTime } from "./work-time";

export const COURSE_BOOKINGS = "orientierungskurs_bookings";
export const COURSE_PARTICIPANTS = "orientierungskurs_participants";
export const COURSE_STAFF = "orientierungskurs_staff";
const MAIL_DELIVERIES = "orientierungskurs_mail_deliveries";
const PARTICIPANT_EMBED = "orientierungskurs_participants!orientierungskurs_participants_course_id_fkey(id,first_name,last_name,email,waitlisted,cancelled_at)";
const BOOKING_FIELDS = "id,registration_code,slot_date,slot_time,format,company,company_address,contact_name,contact_salutation,contact_last_name,contact_email,contact_phone,address,room,parking,meeting_url,cancelled_at,split_from,outreach_code,revision,created_at,teams_meeting_id,teams_organizer_id,teams_sync_pending";
const STAFF_BOOKING_FIELDS = BOOKING_FIELDS + ",work_time";
const RENTAL_PAYOUT_FIELDS = "rent_payee,rent_iban,rent_bank";
const BOOKING_RENTAL_FIELDS = `${STAFF_BOOKING_FIELDS},${RENTAL_PAYOUT_FIELDS},rent_vat_treatment,rent_net_cents,booking_group_id`;
const DASHBOARD_BOOKING_FIELDS = `${STAFF_BOOKING_FIELDS},${PARTICIPANT_EMBED}` as const;

export type Booking = CourseSlot & {
  id: string;
  registration_code: string;
  company: string;
  company_address: string | null;
  contact_name: string;
  contact_salutation: "frau" | "herr" | null;
  contact_last_name: string | null;
  contact_email: string;
  contact_phone: string;
  address: string | null;
  room: string | null;
  parking: string | null;
  meeting_url: string | null;
  teams_meeting_id: string | null;
  teams_organizer_id: string | null;
  teams_sync_pending: boolean;
  cancelled_at: string | null;
  split_from: string | null;
  outreach_code: string | null;
  revision: number;
  created_at: string;
};

export type Participant = { id: string; first_name: string; last_name: string; email: string; waitlisted: boolean; cancelled_at: string | null };
export type BookingWithWorkTime = Booking & { work_time: CourseWorkTime | null };
export type DashboardBooking = BookingWithWorkTime & { orientierungskurs_participants: Participant[] };
type RentalPayoutFields = { rent_payee: string | null; rent_iban: string | null; rent_bank: string | null };
export type DashboardBookingWithRental = DashboardBooking & RentalPayoutFields;
type BookingInput = z.output<typeof courseBookingSchema>;
type PrivateBooking = BookingWithWorkTime & RentalPayoutFields & {
  booking_group_id: string | null;
  rent_vat_treatment: Exclude<RoomRentalVatTreatment, "pending"> | null;
  rent_net_cents: number | null;
};
type CourseUpdateError = "taken" | "closed" | "online" | "storage" | "stale";
type SavedCourse = { booking: BookingWithWorkTime; roomRental?: BookedRoomRental };
type NewCourseResult = SavedCourse & { second?: SavedCourse } | { error: "taken" | "past" | "closed" | "storage" };

export async function loadCourseMonth(client: SupabaseClient, month: string, exceptCourse?: string): Promise<CourseSlot[] | null> {
  const query = client.from(COURSE_BOOKINGS).select("slot_date,slot_time,format")
    .is("cancelled_at", null).gte("slot_date", month + "-01").lte("slot_date", monthEnd(month));
  const { data, error } = await (exceptCourse ? query.neq("id", exceptCourse) : query);
  return error ? null : data as CourseSlot[];
}

function monthEnd(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
}

export async function loadCourseDashboard(client: SupabaseClient, archiveMonth?: string): Promise<DashboardBookingWithRental[] | null> {
  const pageSize = 500;
  const bookings: DashboardBookingWithRental[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const query = client.from(COURSE_BOOKINGS).select(`${DASHBOARD_BOOKING_FIELDS},${RENTAL_PAYOUT_FIELDS}`)
      .order("slot_date").order("slot_time").order("id")
      .order("last_name", { referencedTable: COURSE_PARTICIPANTS })
      .order("first_name", { referencedTable: COURSE_PARTICIPANTS });
    const filtered = archiveMonth
      ? query.gte("slot_date", archiveMonth + "-01").lte("slot_date", monthEnd(archiveMonth))
      : query.is("cancelled_at", null);
    const { data, error } = await filtered.range(offset, offset + pageSize - 1).returns<DashboardBookingWithRental[]>();
    if (error) return null;
    bookings.push(...data);
    if (data.length < pageSize) return bookings;
  }
}

export async function findCourse(client: SupabaseClient, code: string): Promise<Booking | null | undefined> {
  const { data, error } = await client.from(COURSE_BOOKINGS).select(BOOKING_FIELDS).eq("registration_code", code).maybeSingle();
  return error ? undefined : data as Booking | null;
}

export async function courseParticipantCount(client: SupabaseClient, courseId: string): Promise<number | null> {
  const { count, error } = await client.from(COURSE_PARTICIPANTS).select("id", { count: "exact", head: true })
    .eq("course_id", courseId).eq("waitlisted", false).is("cancelled_at", null);
  if (error) console.error("[orientierungskurs] participant count", error.code);
  return error ? null : count;
}

export async function findParticipantCancellationCode(client: SupabaseClient, courseId: string, participantId: string) {
  const { data, error } = await client.from(COURSE_PARTICIPANTS).select("cancellation_code")
    .eq("course_id", courseId).eq("id", participantId).eq("waitlisted", false).is("cancelled_at", null)
    .maybeSingle<{ cancellation_code: string }>();
  return error ? undefined : data?.cancellation_code;
}

function bookingFields(input: BookingInput) {
  const greeting = input.contactGreeting;
  return {
    slot_date: input.date,
    slot_time: input.time + ":00",
    format: input.format,
    company: input.company,
    ...(input.companyAddress !== undefined && { company_address: input.companyAddress || null }),
    contact_name: input.contactName,
    ...(greeting && {
      contact_salutation: greeting.salutation === "unknown" ? null : greeting.salutation,
      contact_last_name: greeting.salutation === "unknown" ? null : greeting.lastName,
    }),
    contact_email: input.email,
    contact_phone: input.phone,
    address: input.format === "onsite" ? input.address : null,
    room: input.format === "onsite" ? input.room || null : null,
    parking: input.format === "onsite" ? input.parking || null : null,
  };
}

async function findBookingById(client: SupabaseClient, id: string) {
  return client.from(COURSE_BOOKINGS).select(BOOKING_FIELDS).eq("id", id).maybeSingle<Booking>();
}

function teamsLeaseAvailable(now: Date) {
  return "teams_sync_lease_until.is.null,teams_sync_lease_until.lt." + now.toISOString();
}

// Only one request may change the remote meeting at a time. The lease can
// expire after an interrupted request, while the pending flag remains durable.
export async function syncManagedCourseMeeting(client: SupabaseClient, id: string): Promise<boolean> {
  const now = new Date();
  const lease = new Date(now.getTime() + 90_000).toISOString();
  const { data: course, error } = await client.from(COURSE_BOOKINGS)
    .update({ teams_sync_lease_until: lease }).eq("id", id).eq("teams_sync_pending", true)
    .or(teamsLeaseAvailable(now)).select(BOOKING_FIELDS).maybeSingle<Booking>();
  if (error) return false;
  if (!course) {
    const current = await findBookingById(client, id);
    return !current.error && current.data?.teams_sync_pending === false;
  }
  const removed = course.cancelled_at !== null || course.format !== "online";
  let synced = false;
  try {
    if (!course.teams_meeting_id || !course.teams_organizer_id) throw new Error("Teams-Zuordnung fehlt");
    const meeting = { meetingId: course.teams_meeting_id, organizerId: course.teams_organizer_id };
    if (removed) await deleteCourseTeamsMeeting(meeting);
    else await moveCourseTeamsMeeting(meeting, course.slot_date, course.slot_time);
    synced = true;
  } catch (error) {
    console.error("[orientierungskurs] Teams-Abgleich fehlgeschlagen", error instanceof Error ? error.name : "unbekannt");
  }
  const result = await client.from(COURSE_BOOKINGS).update({
    teams_sync_lease_until: null, teams_sync_pending: !synced,
    ...(synced && removed ? { teams_meeting_id: null, teams_organizer_id: null } : {}),
  }).eq("id", id).eq("revision", course.revision).eq("teams_sync_lease_until", lease)
    .select("id").maybeSingle();
  return synced && !result.error && Boolean(result.data);
}

export async function findDashboardBooking(client: SupabaseClient, id: string): Promise<DashboardBooking | null | undefined> {
  const { data, error } = await client.from(COURSE_BOOKINGS)
    .select(DASHBOARD_BOOKING_FIELDS).eq("id", id)
    .order("last_name", { referencedTable: COURSE_PARTICIPANTS })
    .order("first_name", { referencedTable: COURSE_PARTICIPANTS }).maybeSingle<DashboardBooking>();
  return error ? undefined : data;
}

export async function saveCourse(
  client: SupabaseClient,
  input: BookingInput & { workTime: CourseWorkTime },
  outreachCode: string | null,
  roomRental?: CourseRoomRental,
  secondSlot?: Pick<BookingInput, "id" | "date" | "time">,
): Promise<NewCourseResult> {
  const first = { ...input, id: input.id.toLowerCase() };
  const second = secondSlot ? { ...input, ...secondSlot, id: secondSlot.id.toLowerCase() } : undefined;
  if (second && (first.id === second.id || (first.date === second.date && courseTimesConflict(first.time, second.time)))) {
    return { error: "taken" };
  }
  const inputs = second ? [first, second] : [first];
  const ids = inputs.map(({ id }) => id);
  const vatTreatment = roomRental?.vatTreatment;
  const fields = inputs.map((entry) => ({
    id: entry.id,
    ...bookingFields(entry),
    work_time: input.workTime,
    booking_group_id: second ? first.id : null,
    rent_payee: roomRental?.payee ?? null,
    rent_iban: roomRental?.iban ?? null,
    rent_bank: roomRental?.bank ?? null,
    rent_vat_treatment: vatTreatment === "pending" ? null : vatTreatment ?? null,
  }));

  function savedBooking({ rent_payee, rent_iban, rent_bank, rent_vat_treatment, rent_net_cents, ...booking }: PrivateBooking): SavedCourse {
    const netCents = rent_net_cents ?? (rent_vat_treatment === "standard" ? LEGACY_ROOM_RENTAL_NET_CENTS_WITH_VAT : ROOM_RENTAL_NET_CENTS);
    return {
      booking,
      roomRental: rent_iban && rent_bank
        ? { payee: rent_payee, iban: rent_iban, bank: rent_bank, vatTreatment: rent_vat_treatment ?? undefined, netCents } : undefined,
    };
  }

  function savedResult(rows: PrivateBooking[]): NewCourseResult {
    const ordered = ids.map((id) => rows.find((row) => row.id === id));
    const [main, additional] = ordered;
    if (!main || (second && !additional)) return { error: "storage" };
    if (main.cancelled_at || additional?.cancelled_at) return { error: "closed" };
    return { ...savedBooking(main), second: additional ? savedBooking(additional) : undefined };
  }

  async function existing(): Promise<NewCourseResult | null> {
    const { data, error } = await client.from(COURSE_BOOKINGS).select(BOOKING_RENTAL_FIELDS)
      .in("id", ids).returns<PrivateBooking[]>();
    if (error || !data) return { error: "storage" };
    if (!data.length) return null;
    if (data.length !== fields.length || !fields.every((requested) => {
      const saved = data.find((row) => row.id === requested.id);
      return saved && Object.entries(requested).every(([key, value]) => saved[key as keyof PrivateBooking] === value);
    })) return { error: "taken" };
    return savedResult(data);
  }

  const saved = await existing();
  if (saved) return saved;
  if (inputs.some(({ date, time }) => !startsInFuture(date, time))) return { error: "past" };
  if (inputs.some(({ date }) => !isCourseWorkday(date))) return { error: "closed" };
  if (input.format === "online" && teamsCourseBookingAvailable()) {
    for (const { date, time } of inputs) {
      const month = await loadCourseMonth(client, date.slice(0, 7));
      if (!month) return { error: "storage" };
      const occupied = month.filter((slot) => slot.slot_date === date).map((slot) => slot.slot_time);
      if (!availableCourseTimes(date, occupied).includes(time)) return await existing() ?? { error: "taken" };
    }
  }

  const rows = await Promise.all(inputs.map(async (entry, index) => {
    const meeting = entry.format === "online" ? await createCourseVideoMeeting(entry.id, entry.date, entry.time) : null;
    return { ...fields[index], meeting_url: meeting?.url ?? null, outreach_code: outreachCode,
      teams_meeting_id: meeting?.teams?.meetingId ?? null, teams_organizer_id: meeting?.teams?.organizerId ?? null,
      rent_net_cents: roomRental ? ROOM_RENTAL_NET_CENTS : null };
  }));
  rows.sort((a, b) => a.slot_date.localeCompare(b.slot_date) || a.slot_time.localeCompare(b.slot_time));
  const { data, error } = await client.from(COURSE_BOOKINGS)
    .insert(rows).select(BOOKING_RENTAL_FIELDS).returns<PrivateBooking[]>();
  if (!error && data) return savedResult(data);
  if (error?.code === "23505" || error?.code === "23P01" || error?.code === "40P01") {
    return await existing() ?? { error: "taken" };
  }
  console.error("[orientierungskurs] booking", error?.code);
  return { error: "storage" };
}

export async function updateCourse(
  client: SupabaseClient,
  input: BookingInput,
  revision: number,
): Promise<CourseUpdateError | null> {
  const { data: current, error: readError } = await findBookingById(client, input.id);
  if (readError) return "storage";
  if (!current || current.cancelled_at || current.revision !== revision) return "stale";
  const moved = current.slot_date !== input.date || current.slot_time.slice(0, 5) !== input.time;
  if (moved && (!isCourseWorkday(input.date) || !startsInFuture(input.date, input.time))) return "closed";
  // Finish deletion of the old meeting before creating a different online meeting.
  if (input.format === "online" && current.format !== "online" && current.teams_sync_pending) return "online";
  const meeting = input.format === "online" && !current.meeting_url
    ? await createCourseVideoMeeting(input.id, input.date, input.time, revision + 1)
    : null;
  const meetingUrl = input.format === "online" ? current.meeting_url ?? meeting?.url ?? null : null;

  const { data, error } = await client.from(COURSE_BOOKINGS)
    .update({ ...bookingFields(input), meeting_url: meetingUrl, revision: revision + 1,
      ...(meeting?.teams && { teams_meeting_id: meeting.teams.meetingId, teams_organizer_id: meeting.teams.organizerId }),
      ...(current.teams_meeting_id && (moved || input.format !== "online") && { teams_sync_pending: true }),
    })
    .eq("id", input.id).eq("revision", revision).is("cancelled_at", null)
    .or(teamsLeaseAvailable(new Date())).select("id").maybeSingle();
  if (error?.code === "23P01") return "taken";
  return error ? "storage" : data ? null : "stale";
}

export async function cancelCourse(
  client: SupabaseClient, id: string, revision: number,
): Promise<"storage" | "stale" | null> {
  const { data: current, error: readError } = await findBookingById(client, id);
  if (readError) return "storage";
  if (!current || current.cancelled_at || current.revision !== revision) return "stale";
  const { data, error } = await client.from(COURSE_BOOKINGS)
    .update({ cancelled_at: new Date().toISOString(), revision: revision + 1,
      ...(current.teams_meeting_id && { teams_sync_pending: true }),
    })
    .eq("id", id).eq("revision", revision).is("cancelled_at", null)
    .or(teamsLeaseAvailable(new Date())).select("id").maybeSingle();
  return error ? "storage" : data ? null : "stale";
}

export async function moveCourse(
  client: SupabaseClient, id: string, revision: number, date: string, time: string,
): Promise<"storage" | "stale" | "taken" | "same" | null> {
  const { data: course, error: readError } = await findBookingById(client, id);
  if (readError) return "storage";
  if (!course || course.cancelled_at || course.revision !== revision) return "stale";
  if (course.slot_date === date && course.slot_time.slice(0, 5) === time) return "same";

  const { data, error } = await client.from(COURSE_BOOKINGS)
    .update({ slot_date: date, slot_time: time + ":00", revision: revision + 1,
      ...(course.teams_meeting_id && { teams_sync_pending: true }),
    })
    .eq("id", id).eq("revision", revision).is("cancelled_at", null)
    .or(teamsLeaseAvailable(new Date())).select("id").maybeSingle();
  if (error?.code === "23P01") return "taken";
  return error ? "storage" : data ? null : "stale";
}

export async function saveParticipant(
  client: SupabaseClient,
  booking: Booking,
  input: z.output<typeof courseParticipantSchema>,
): Promise<"saved" | "waitlisted" | "already" | "past" | "storage"> {
  if (booking.cancelled_at) return "past";
  const participant = { first_name: input.firstName, last_name: input.lastName, email: input.email };
  const query = await client.from(COURSE_PARTICIPANTS).select("id,email,first_name,last_name,waitlisted")
    .eq("course_id", booking.id).eq("email", input.email).is("cancelled_at", null)
    .maybeSingle<Omit<Participant, "cancelled_at">>();
  if (query.error) return "storage";
  if (query.data) {
    return query.data.id === input.id && query.data.first_name === participant.first_name &&
      query.data.last_name === participant.last_name ? (query.data.waitlisted ? "waitlisted" : "saved") : "already";
  }
  if (!startsInFuture(booking.slot_date, booking.slot_time)) return "past";
  const { data, error } = await client.from(COURSE_PARTICIPANTS)
    .insert({ id: input.id, course_id: booking.id, ...participant }).select("waitlisted").single<Pick<Participant, "waitlisted">>();
  if (!error) return data.waitlisted ? "waitlisted" : "saved";
  if (error.code === "23514" && error.message === "Course registration is closed") return "past";
  if (error.code === "23505") {
    const { data } = await client.from(COURSE_PARTICIPANTS).select("waitlisted")
      .eq("id", input.id).eq("course_id", booking.id).eq("email", input.email)
      .eq("first_name", participant.first_name).eq("last_name", participant.last_name).is("cancelled_at", null).maybeSingle();
    return data ? (data.waitlisted ? "waitlisted" : "saved") : "already";
  }
  console.error("[orientierungskurs] participant", error.code);
  return "storage";
}

export async function sendCourseMailOnce(
  client: SupabaseClient,
  key: string,
  send: () => Promise<boolean>,
): Promise<boolean> {
  const { error: setupError } = await client.from(MAIL_DELIVERIES)
    .upsert({ delivery_key: key }, { onConflict: "delivery_key", ignoreDuplicates: true });
  if (setupError) return false;

  const now = new Date();
  const lease = crypto.randomUUID();
  const { data, error } = await client.from(MAIL_DELIVERIES)
    .update({ lease_id: lease, lease_until: new Date(now.getTime() + 180_000).toISOString() })
    .eq("delivery_key", key).is("sent_at", null).or("lease_until.is.null,lease_until.lt." + now.toISOString())
    .select("delivery_key").maybeSingle();
  if (error) return false;
  if (!data) {
    const { data: delivery } = await client.from(MAIL_DELIVERIES)
      .select("sent_at").eq("delivery_key", key).maybeSingle();
    return Boolean(delivery?.sent_at);
  }

  let sent = false;
  try {
    sent = await send();
  } catch {
    console.error("[orientierungskurs] E-Mail-Vorbereitung fehlgeschlagen");
  }
  const { error: saveError } = await client.from(MAIL_DELIVERIES)
    .update({ lease_id: null, lease_until: null, sent_at: sent ? new Date().toISOString() : null })
    .eq("delivery_key", key).eq("lease_id", lease);
  if (saveError) console.error("[orientierungskurs] E-Mail-Status", saveError.code);
  return sent;
}
