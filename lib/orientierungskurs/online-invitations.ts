import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDaysYmd, berlinTodayYmd } from "@/lib/betrieblich-info-termin/slots";
import { COURSE_TEAM, courseSiteOrigin } from "./config";
import { sendOnlineCourseInvite, sendOnlineCourseLinkMissing } from "./email";
import { startsInFuture } from "./slots";
import { loadOnlineCoursesBetween, sendCourseMailOnce, type Booking, type DashboardBooking } from "./store";

export const ONLINE_INVITATION_LEAD_DAYS = 3;

function isDue(course: Booking, now: Date) {
  return course.format === "online" && !course.cancelled_at && !course.teams_sync_pending &&
    course.slot_date <= addDaysYmd(berlinTodayYmd(now), ONLINE_INVITATION_LEAD_DAYS) &&
    startsInFuture(course.slot_date, course.slot_time, now);
}

function inviteKey(course: Booking, email: string) {
  const identity = JSON.stringify([course.slot_date, course.slot_time, course.meeting_url, email.trim().toLowerCase()]);
  return "online-invitation:" + course.id + ":" + createHash("sha256").update(identity).digest("hex");
}

export async function deliverOnlineInvitationIfDue(client: SupabaseClient, course: Booking, email: string, now = new Date()) {
  if (!isDue(course, now) || !course.meeting_url) return true;
  const url = course.meeting_url;
  return sendCourseMailOnce(client, inviteKey(course, email), () => sendOnlineCourseInvite(client, course, email, url));
}

export async function deliverOnlineCourseInvitations(client: SupabaseClient, course: DashboardBooking, now = new Date()) {
  if (!isDue(course, now)) return "scheduled";
  if (!course.meeting_url) return "missing";
  const recipients = new Set([
    course.contact_email,
    ...course.orientierungskurs_participants.filter((person) => !person.waitlisted && !person.cancelled_at).map(({ email }) => email),
  ].map((email) => email.trim().toLowerCase()));
  const sent = await Promise.all([...recipients].map((email) => deliverOnlineInvitationIfDue(client, course, email, now)));
  return sent.every(Boolean) ? "sent" : "failed";
}

export async function deliverDueOnlineInvitations(client: SupabaseClient, now = new Date()) {
  const today = berlinTodayYmd(now);
  const origin = courseSiteOrigin();
  const courses = await loadOnlineCoursesBetween(client, today, addDaysYmd(today, ONLINE_INVITATION_LEAD_DAYS));
  if (!courses || !origin) return { failed: 1, sent: 0, missing: 0 };
  let failed = 0;
  let sent = 0;
  let missing = 0;
  for (let offset = 0; offset < courses.length; offset += 2) {
    const batch = await Promise.allSettled(courses.slice(offset, offset + 2).map(async (course) => {
      const result = await deliverOnlineCourseInvitations(client, course, now);
      if (result !== "missing") return result;
      const warnings = await Promise.all(COURSE_TEAM.map(({ email }) =>
        sendCourseMailOnce(client, "online-link-missing:" + course.id + ":" + course.slot_date + ":" + email,
          () => sendOnlineCourseLinkMissing(client, course, email, origin))));
      return warnings.every(Boolean) ? "missing" : "failed";
    }));
    for (const item of batch) {
      if (item.status === "rejected" || item.value === "failed") failed++;
      else if (item.value === "sent") sent++;
      else if (item.value === "missing") missing++;
    }
  }
  return { failed, sent, missing };
}
