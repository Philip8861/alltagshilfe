import { randomUUID } from "node:crypto";
import { createCourseTeamsMeeting, teamsCourseBookingAvailable, type TeamsMeeting } from "./teams";

export const BOOKING_PATH = "/orientierungskurs";
export const INFO_APPOINTMENT_PATH = "/orientierungskurs/infogespraech";
export const COURSE_MATERIAL_BUCKET = "orientierungskurs-material";
export const COURSE_BROCHURE_FILE = "Orientierungskurs-Was-tun-bei-Pflegebeduerftigkeit.pdf";
export const COURSE_BROCHURE_OBJECT = COURSE_BROCHURE_FILE;
export const COURSE_SIGNATURE_LOGO_OBJECT = "Alltagshilfe-Sued-Signatur.png";
export const COURSE_FLYER_FILE = "Einladung-Orientierungskurs-Was-tun-bei-Pflegebeduerftigkeit.pdf";
export const COURSE_FLYER_OBJECT = "Vorlage-" + COURSE_FLYER_FILE;
export const COURSE_CONTACT_EMAIL = process.env.ORIENTIERUNGSKURS_EMAIL?.trim() || "orientierungskurs@alltagshilfe-sued.de";

export const COURSE_TEAM = [
  { name: "Philip Sonntag", email: "philip.sonntag@alltagshilfe-sued.de" },
  { name: "Franz Dirscherl", email: "franz.dirscherl@alltagshilfe-sued.de" },
] as const;
export const INFO_APPOINTMENT_ADVISORS = COURSE_TEAM;

export function courseSiteOrigin(): string | null {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    if (url.username || url.password) return null;
    if (url.protocol === "https:") return url.origin;
    if (process.env.NODE_ENV !== "production" && url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return url.origin;
    return null;
  } catch {
    return null;
  }
}

function onlineMeetingTemplateUrl(courseId: string): string | null {
  const template = process.env.ORIENTIERUNGSKURS_ONLINE_URL_TEMPLATE?.trim();
  if (!template?.includes("{courseId}")) return null;
  try {
    const url = new URL(template.replaceAll("{courseId}", courseId));
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function onlineCourseAvailable(): boolean {
  return teamsCourseBookingAvailable() || Boolean(onlineMeetingTemplateUrl(randomUUID()));
}

export async function createCourseVideoMeeting(id: string, date: string, time: string, revision = 0) {
  if (!teamsCourseBookingAvailable()) {
    const url = onlineMeetingTemplateUrl(revision ? randomUUID() : id);
    return url ? { url, teams: null } : null;
  }
  try {
    const teams: TeamsMeeting = await createCourseTeamsMeeting("orientierungskurs:" + id + ":" + revision + ":" + date + ":" + time, date, time);
    return { url: teams.url, teams };
  } catch (error) {
    console.error("[orientierungskurs] Teams-Meeting nicht verfügbar", error instanceof Error ? error.name : "unbekannt");
    return null;
  }
}

export function participationUrl(origin: string, code: string): string {
  return new URL(BOOKING_PATH + "/teilnahme/" + code, origin).href;
}
