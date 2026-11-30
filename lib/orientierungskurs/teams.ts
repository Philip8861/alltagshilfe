import { berlinEventTimes } from "./calendar-links";
import { COURSE_DURATION_MINUTES } from "./slots";
import { COURSE_TITLE } from "./title";

const objectId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const timeoutMs = 8_000;

function teamsConfig() {
  const tenantId = process.env.ORIENTIERUNGSKURS_TEAMS_TENANT_ID?.trim();
  const clientId = process.env.ORIENTIERUNGSKURS_TEAMS_CLIENT_ID?.trim();
  const clientSecret = process.env.ORIENTIERUNGSKURS_TEAMS_CLIENT_SECRET?.trim();
  const organizerId = process.env.ORIENTIERUNGSKURS_TEAMS_ORGANIZER_ID?.trim();
  if (!tenantId || !objectId.test(tenantId) || !clientId || !objectId.test(clientId) ||
    !clientSecret || !organizerId || !objectId.test(organizerId)) return null;
  return { tenantId, clientId, clientSecret, organizerId };
}

export function teamsCourseBookingAvailable(): boolean {
  return teamsConfig() !== null;
}

type TeamsMeetingRef = { meetingId: string; organizerId: string };
export type TeamsMeeting = TeamsMeetingRef & { url: string };

async function graphRequest(organizerId: string, path: string, method: "POST" | "PATCH" | "DELETE", data?: object) {
  const config = teamsConfig();
  if (!config || !objectId.test(organizerId)) throw new Error("Teams-Konfiguration fehlt");
  const token = await fetch("https://login.microsoftonline.com/" + config.tenantId + "/oauth2/v2.0/token", {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
    body: new URLSearchParams({
      client_id: config.clientId, client_secret: config.clientSecret,
      grant_type: "client_credentials", scope: "https://graph.microsoft.com/.default",
    }),
  });
  if (!token.ok) throw new Error("Microsoft-Anmeldung " + token.status);
  const { access_token } = await token.json();
  if (typeof access_token !== "string" || !access_token) throw new Error("Microsoft-Antwort ohne Zugriffstoken");
  return fetch("https://graph.microsoft.com/v1.0/users/" + organizerId + "/onlineMeetings/" + path, {
    method, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: "Bearer " + access_token, "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
}

function meetingTimes(date: string, time: string) {
  const range = berlinEventTimes(date, time, COURSE_DURATION_MINUTES);
  if (!range) throw new Error("Ungültige Teams-Terminzeit");
  return { startDateTime: range.start.toISOString(), endDateTime: range.end.toISOString() };
}

export async function createCourseTeamsMeeting(externalId: string, date: string, time: string): Promise<TeamsMeeting> {
  const organizerId = teamsConfig()?.organizerId;
  if (!organizerId) throw new Error("Teams-Veranstalter fehlt");
  const response = await graphRequest(organizerId, "createOrGet", "POST", {
    ...meetingTimes(date, time), subject: COURSE_TITLE, externalId,
  });
  if (!response.ok) throw new Error("Teams-Erstellung " + response.status);
  const { id, joinWebUrl } = await response.json();
  if (typeof id !== "string" || !id || typeof joinWebUrl !== "string") throw new Error("Teams-Antwort ohne Meeting-Link");
  const url = new URL(joinWebUrl);
  if (url.protocol !== "https:" || url.username || url.password ||
    !["teams.microsoft.com", "teams.cloud.microsoft"].includes(url.hostname)) throw new Error("Unerwarteter Teams-Link");
  return { meetingId: id, organizerId, url: url.href };
}

export async function moveCourseTeamsMeeting(meeting: TeamsMeetingRef, date: string, time: string) {
  const response = await graphRequest(meeting.organizerId, encodeURIComponent(meeting.meetingId), "PATCH", meetingTimes(date, time));
  if (!response.ok) throw new Error("Teams-Verschiebung " + response.status);
}

export async function deleteCourseTeamsMeeting(meeting: TeamsMeetingRef) {
  const response = await graphRequest(meeting.organizerId, encodeURIComponent(meeting.meetingId), "DELETE");
  if (!response.ok && response.status !== 404) throw new Error("Teams-Absage " + response.status);
}
