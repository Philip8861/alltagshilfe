const timeZone = "Europe/Berlin";
const berlinOffset = new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "longOffset" });

type CalendarEvent = {
  date: string;
  time: string;
  durationMinutes: number;
  title: string;
  location: string;
  description: string;
};

export function berlinEventTimes(date: string, time: string, durationMinutes: number) {
  const localStart = date + "T" + time.slice(0, 5) + ":00";
  const estimate = new Date(localStart + "Z");
  if (!Number.isFinite(estimate.getTime())) return null;

  // Die angebotenen Startzeiten liegen nach der Zeitumstellung am frühen Morgen.
  const offset = berlinOffset.formatToParts(estimate).find((part) => part.type === "timeZoneName")?.value.slice(3);
  if (!offset) return null;
  const start = new Date(localStart + offset);
  if (!Number.isFinite(start.getTime())) return null;
  return { start, end: new Date(start.getTime() + durationMinutes * 60_000) };
}

export function buildCalendarLinks({ date, time, durationMinutes, title, location, description }: CalendarEvent) {
  const range = berlinEventTimes(date, time, durationMinutes);
  if (!range) return [];
  const { start, end } = range;
  const googleDate = (value: Date) => value.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const google = new URLSearchParams({
    action: "TEMPLATE",
    dates: googleDate(start) + "/" + googleDate(end),
    stz: timeZone,
    etz: timeZone,
    text: title,
    details: description,
    location,
  });
  const outlook = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    allday: "false",
    subject: title,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: description,
    location,
  });

  return [
    { label: "Outlook (Firmenkonto)", href: "https://outlook.office.com/calendar/deeplink/compose?" + outlook },
    { label: "Outlook.com (privat)", href: "https://outlook.live.com/calendar/deeplink/compose?" + outlook },
    { label: "Google Kalender", href: "https://calendar.google.com/calendar/r/eventedit?" + google },
  ];
}
