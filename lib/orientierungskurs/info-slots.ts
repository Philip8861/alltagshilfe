import { berlinTodayYmd, hhmmToMinutes, isWeekendYmd, minutesToHhmm } from "@/lib/betrieblich-info-termin/slots";
import { courseHoliday, startsInFuture } from "./slots";

const firstStart = 8 * 60;
const lastStart = 16 * 60;
const interval = 30;
export const INFO_APPOINTMENT_DURATION_MINUTES = 10;
export const INFO_APPOINTMENT_TIMES = Array.from(
  { length: (lastStart - firstStart) / interval + 1 },
  (_, index) => minutesToHhmm(firstStart + index * interval),
);

export function infoAppointmentTimeLabel(time: string): string {
  return time.slice(0, 5) + "–" + minutesToHhmm(hhmmToMinutes(time) + INFO_APPOINTMENT_DURATION_MINUTES) + " Uhr";
}

export function earliestInfoAppointmentDate(now = new Date()): string {
  return berlinTodayYmd(now);
}

export function validInfoAppointmentDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function isInfoAppointmentBookable(date: string, time: string, now = new Date()): boolean {
  return INFO_APPOINTMENT_TIMES.includes(time) && validInfoAppointmentDate(date)
    && !isWeekendYmd(date) && !courseHoliday(date) && startsInFuture(date, time, now);
}
