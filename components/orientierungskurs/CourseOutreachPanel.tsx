"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { saveCourseOutreachNote, sendCourseOutreachReminder } from "@/lib/actions/orientierungskurs";
import { berlinTodayYmd, formatDateLongDe } from "@/lib/betrieblich-info-termin/slots";
import type { CourseOutreach } from "@/lib/orientierungskurs/outreach";
import { courseCard, courseField, courseSecondary } from "./ui";

const labels = {
  sent: "Versendet", failed: "Fehlgeschlagen", sending: "Wird versendet", unconfirmed: "Versand unklar",
};
const dateFormat = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short",
});
const dayFormat = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" });
const matchLabels = { link: "Einladungslink", email: "E-Mail-Adresse", domain: "Firmendomain" };

function invitationAge(timestamp: string, today: string) {
  const sentDay = berlinTodayYmd(new Date(timestamp));
  const days = Math.max(0, (Date.parse(today + "T00:00:00Z") - Date.parse(sentDay + "T00:00:00Z")) / 86_400_000);
  return days === 0 ? "Heute" : days === 1 ? "Vor 1 Tag" : "Vor " + days + " Tagen";
}

function unknownAfterTimeout(status: CourseOutreach["reminder_status"], timestamp: string | null) {
  return status === "unconfirmed" || (status === "sending" && timestamp !== null &&
    Date.now() - new Date(timestamp).getTime() > 5 * 60_000);
}

function reminderDue(entry: CourseOutreach) {
  return entry.due && (!entry.reminder_status || entry.reminder_status === "failed");
}

export function CourseOutreachPanel({ entries, dashboardPath, today }: {
  entries: CourseOutreach[] | null; dashboardPath: string; today: string;
}) {
  const [search, setSearch] = useState("");
  const [pending, startTransition] = useTransition();
  const [reminderResult, setReminderResult] = useState<{ email: string; ok: boolean; message: string }>();
  const [noteEditor, setNoteEditor] = useState<string>();
  const [noteResult, setNoteResult] = useState<{ email: string; ok: boolean; message: string }>();
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(20);
  const matching = entries?.filter((entry) => {
    const term = search.trim().toLowerCase();
    if (!entry.email.includes(term) && !entry.booked_email?.toLowerCase().includes(term)) return false;
    if (filter === "booked") return Boolean(entry.booked_registration_code);
    if (filter === "due") return reminderDue(entry);
    if (filter === "problem") return entry.status === "failed" || unknownAfterTimeout(entry.status, entry.updated_at) ||
      entry.reminder_status === "failed" || unknownAfterTimeout(entry.reminder_status, entry.reminder_at);
    return true;
  });
  const overview = entries && [
    ["Einladungen versendet", entries.filter((entry) => entry.status === "sent").length],
    ["Einträge mit Buchung", entries.filter((entry) => entry.booked_registration_code).length],
    ["Erinnerungen fällig", entries.filter(reminderDue).length],
  ] as const;

  function remind(email: string) {
    startTransition(async () => {
      try {
        setReminderResult({ email, ...await sendCourseOutreachReminder(email) });
      } catch {
        setReminderResult({ email, ok: false, message: "Der Versandstatus der Erinnerung ist unklar." });
      }
    });
  }

  function saveNote(event: FormEvent<HTMLFormElement>, email: string) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note") ?? "");
    setNoteResult(undefined);
    startTransition(async () => {
      try {
        const result = await saveCourseOutreachNote({ email, note });
        setNoteResult({ email, ...result });
        if (result.ok) setNoteEditor(undefined);
      } catch {
        setNoteResult({ email, ok: false, message: "Die Notiz konnte nicht gespeichert werden." });
      }
    });
  }

  return (
    <section id="versandprotokoll" className={courseCard + " scroll-mt-8"}>
      <h2 className="text-xl font-extrabold text-[#123947]">Kurs Status</h2>
      {matching ? (
        <div className="mt-4 space-y-4">
          {overview && <dl className="grid gap-2 sm:grid-cols-3">
            {overview.map(([label, value]) => (
              <div key={label} className="rounded-xl border border-[#cfe2e7] bg-[#f2f8f9] p-3">
                <dt className="text-sm font-semibold text-slate-700">{label}</dt>
                <dd className="text-xl font-extrabold text-[#123947]">{value}</dd>
              </div>
            ))}
          </dl>}
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold">
              E-Mail-Adresse suchen
              <input type="search" value={search} className={courseField} onChange={(event) => {
                setSearch(event.target.value);
                setVisibleCount(20);
              }} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Status filtern
              <select className={courseField} value={filter} onChange={(event) => {
                setFilter(event.target.value);
                setVisibleCount(20);
              }}>
                <option value="all">Alle Einträge</option>
                <option value="booked">Kurs gebucht</option>
                <option value="due">Erinnerung fällig</option>
                <option value="problem">Versandprobleme</option>
              </select>
            </label>
          </div>
          {matching.length === 0 ? <p className="text-sm">Keine passenden Einträge.</p> : (
            <ul className="grid gap-3">
              {matching.slice(0, visibleCount).map((entry) => {
                const uncertain = unknownAfterTimeout(entry.status, entry.updated_at);
                return (
                  <li key={entry.email} className="grid gap-3 break-words rounded-xl border border-[#cfe2e7] p-4 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1fr)]">
                    <div className="min-w-0 space-y-2">
                      <strong className="block break-words text-[#123947]">{entry.email}</strong>
                      {entry.note && <p className="whitespace-pre-line rounded-lg bg-[#f5f8f9] p-2 text-slate-700">{entry.note}</p>}
                      {noteEditor === entry.email ? (
                        <form onSubmit={(event) => saveNote(event, entry.email)} className="space-y-2">
                          <label className="grid gap-1 font-semibold">
                            Notiz
                            <textarea name="note" rows={3} maxLength={400} defaultValue={entry.note ?? ""} className={courseField} />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button type="submit" className={courseSecondary} disabled={pending}>Notiz speichern</button>
                            <button type="button" className={courseSecondary} disabled={pending} onClick={() => setNoteEditor(undefined)}>Abbrechen</button>
                          </div>
                        </form>
                      ) : (
                        <button className={courseSecondary} type="button" disabled={pending}
                          onClick={() => { setNoteResult(undefined); setNoteEditor(entry.email); }}>
                          {entry.note ? "Notiz bearbeiten" : "Notiz hinzufügen"}
                        </button>
                      )}
                      {noteResult?.email === entry.email && (
                        <p role={noteResult.ok ? "status" : "alert"} className={noteResult.ok ? "text-emerald-800" : "text-red-800"}>{noteResult.message}</p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className={"w-fit rounded-full px-2.5 py-1 font-semibold " + (entry.status === "failed" || uncertain
                        ? "bg-red-50 text-red-800" : entry.status === "sent" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700")}>
                        {uncertain ? labels.unconfirmed : labels[entry.status]}{entry.source === "manual" && " · nachgetragen"}
                      </p>
                      {entry.sent_at && <p className="font-semibold text-slate-800">{invitationAge(entry.sent_at, today)} · erste Einladung</p>}
                      <time className="block text-slate-600" dateTime={entry.sent_at ?? entry.updated_at}>
                        {(entry.source === "manual" ? dayFormat : dateFormat).format(new Date(entry.sent_at ?? entry.updated_at))}
                      </time>
                    </div>
                    <div className="min-w-0 space-y-1">
                      {entry.booked_date && entry.booked_registration_code && entry.match_method ? (
                        <>
                          <Link className="inline-block rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 underline underline-offset-2" href={dashboardPath +
                            (entry.booked_date < today ? "?bereich=archiv&month=" : "?bereich=kurse&month=") + entry.booked_date.slice(0, 7) +
                            "&day=" + entry.booked_date + "#kurs-" + entry.booked_registration_code}>Kurs gebucht</Link>
                          <p>{entry.booked_company} · {entry.booked_contact}</p>
                          <p>{formatDateLongDe(entry.booked_date)}</p>
                          <p className="text-slate-600">{entry.booked_email} · Zuordnung über {matchLabels[entry.match_method]}</p>
                        </>
                      ) : entry.status === "sent" && (
                        <p className={"w-fit rounded-full px-2.5 py-1 font-semibold " + (reminderDue(entry)
                          ? "bg-[#fff1df] text-[#7b3b12]" : "bg-slate-100 text-slate-700")}>
                          {reminderDue(entry) ? "Erinnerung fällig" : "Buchung offen"}
                        </p>
                      )}
                      {entry.reminder_status && (
                        <p>{unknownAfterTimeout(entry.reminder_status, entry.reminder_at) ? "Versand der Erinnerung unklar" :
                          "Erinnerung " + labels[entry.reminder_status].toLowerCase()}
                          {entry.reminder_at && " · " + dateFormat.format(new Date(entry.reminder_at))}</p>
                      )}
                      {reminderDue(entry) && (
                        <button className={courseSecondary} type="button" disabled={pending}
                          onClick={() => remind(entry.email)}>Erinnerung versenden</button>
                      )}
                      {reminderResult?.email === entry.email && <p role={reminderResult.ok ? "status" : "alert"}>{reminderResult.message}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {visibleCount < matching.length && <button type="button" className={courseSecondary}
            onClick={() => setVisibleCount((count) => count + 20)}>Weitere Einträge anzeigen</button>}
        </div>
      ) : <p className="mt-4 text-sm" role="status">Das Versandprotokoll konnte nicht geladen werden.</p>}
    </section>
  );
}
