"use client";

import { useState, useTransition, type FormEvent } from "react";
import { archiveOrientationCourse, editOrientationCourse } from "@/lib/actions/orientierungskurs-verwalten";
import { COURSE_FORMAT_LABEL, type CourseFormat } from "@/lib/orientierungskurs/slots";
import type { Booking } from "@/lib/orientierungskurs/store";
import { courseBookingSchema, type CourseContactSalutation } from "@/lib/validations/orientierungskurs";
import { courseFieldErrors, useCourseFormFeedback } from "./form-feedback";
import { CourseField, CourseFieldError, CourseSalutationField, courseButton, courseDangerButton, courseField, courseSecondary } from "./ui";

type EditableBooking = Pick<Booking, "id" | "revision" | "slot_date" | "slot_time" | "format" |
  "company" | "company_address" | "contact_name" | "contact_salutation" | "contact_last_name" | "contact_email" | "contact_phone" |
  "address" | "room" | "parking">;

export function CourseManageForm({ course, onlineAvailable }: { course: EditableBooking; onlineAvailable: boolean }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [format, setFormat] = useState<CourseFormat>(course.format);
  const [salutation, setSalutation] = useState<CourseContactSalutation | "">(course.contact_salutation ?? "unknown");
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string }>();
  const feedback = useCourseFormFeedback();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "");
    setStatus(undefined);
    const details = {
      id: course.id, date: course.slot_date, time: course.slot_time.slice(0, 5),
      company: field("company"), companyAddress: field("companyAddress"),
      contactName: field("contactName"), email: field("email"), phone: field("phone"),
      contactGreeting: { salutation, lastName: field("contactLastName") },
    };
    const parsed = courseBookingSchema.safeParse(format === "onsite"
      ? { ...details, format, address: field("address"), room: field("room"), parking: field("parking") }
      : { ...details, format });
    const errors = parsed.success ? {} : courseFieldErrors(parsed.error.issues, {
      "contactGreeting.salutation": "salutation", "contactGreeting.lastName": "contactLastName",
    });
    if (!feedback.check(event.currentTarget, errors) || !parsed.success) return;
    startTransition(async () => {
      try {
        const result = await editOrientationCourse(parsed.data, course.revision);
        setStatus(result);
        if (result.ok) setEditing(false);
      } catch {
        setStatus({ ok: false, message: "Änderungen konnten gerade nicht bestätigt werden." });
      }
    });
  }

  function remove() {
    setStatus(undefined);
    startTransition(async () => {
      try {
        const result = await archiveOrientationCourse({ id: course.id, revision: course.revision });
        setStatus(result);
        if (result.ok) setConfirmDelete(false);
      } catch {
        setStatus({ ok: false, message: "Die Löschung konnte gerade nicht bestätigt werden." });
      }
    });
  }

  return (
    <div className="space-y-3">
      {status && <p role={status.ok ? "status" : "alert"} className={"text-sm font-bold " + (status.ok ? "text-emerald-800" : "text-red-800")}>{status.message}</p>}
      {!editing && !confirmDelete && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={courseSecondary} onClick={() => {
            setStatus(undefined);
            setFormat(course.format);
            setSalutation(course.contact_salutation ?? "unknown");
            setEditing(true);
          }}>Kurs bearbeiten</button>
          <button type="button" className={courseSecondary + " text-red-800"} onClick={() => {
            setStatus(undefined);
            setConfirmDelete(true);
          }}>Kurs löschen</button>
        </div>
      )}

      {editing && (
        <form noValidate onSubmit={save} onChange={feedback.onChange} aria-busy={pending} className="space-y-3 rounded-xl border border-[#cfe2e7] p-3">
          <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 font-extrabold text-[#123947]">Kurs bearbeiten</legend>
            <label className="grid gap-1.5 text-sm font-bold text-slate-800">
              Kursformat
              <select className={courseField + " font-normal"} value={format}
                onChange={(event) => setFormat(event.target.value === "online" ? "online" : "onsite")}>
                <option value="onsite">{COURSE_FORMAT_LABEL.onsite}</option>
                <option value="online" disabled={!onlineAvailable && course.format !== "online"}>{COURSE_FORMAT_LABEL.online}</option>
              </select>
            </label>
            <CourseField label="Firma" name="company" required maxLength={160} defaultValue={course.company} {...feedback.field("company")} />
            <CourseField label="Firmenadresse" name="companyAddress" maxLength={240} defaultValue={course.company_address ?? ""} {...feedback.field("companyAddress")} />
            <CourseField label="Ansprechperson" name="contactName" required maxLength={120} defaultValue={course.contact_name} {...feedback.field("contactName")} />
            <CourseSalutationField value={salutation} onChange={setSalutation} {...feedback.field("salutation")} />
            {salutation && salutation !== "unknown" && (
              <CourseField label="Nachname für die Anrede" name="contactLastName" required maxLength={80}
                defaultValue={course.contact_last_name ?? ""} {...feedback.field("contactLastName")} />
            )}
            <CourseField label="E-Mail der Ansprechperson" name="email" type="email" required maxLength={254} defaultValue={course.contact_email} {...feedback.field("email")} />
            <CourseField label="Telefonnummer" name="phone" type="tel" required maxLength={40} defaultValue={course.contact_phone} {...feedback.field("phone")} />
            {format === "onsite" && (
              <>
                <CourseField label="Adresse des Kursorts" name="address" required maxLength={240} defaultValue={course.address ?? ""} {...feedback.field("address")} />
                <CourseField label="Schulungsraum (optional)" name="room" maxLength={100} defaultValue={course.room ?? ""} {...feedback.field("room")} />
                <label className="grid gap-1.5 text-sm font-bold text-slate-800 sm:col-span-2">
                  Parkhinweis (optional)
                  <textarea className={courseField + " font-normal"} name="parking" rows={2} maxLength={300} defaultValue={course.parking ?? ""}
                    aria-invalid={Boolean(feedback.field("parking").error) || undefined} aria-describedby={feedback.field("parking").errorId} />
                  <CourseFieldError {...feedback.field("parking")} />
                </label>
              </>
            )}
          </fieldset>
          <p className="text-sm text-slate-600">Teilnahmelink und QR-Code bleiben gültig. Bereits verschickte E-Mails und Aushänge behalten ihre bisherigen Angaben.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={courseSecondary} onClick={() => setEditing(false)} disabled={pending}>Abbrechen</button>
            <button type="submit" className={courseButton} disabled={pending}>{pending ? "Wird gespeichert …" : "Änderungen speichern"}</button>
          </div>
        </form>
      )}

      {confirmDelete && (
        <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-950">Der Termin wird freigegeben und der Anmeldelink geschlossen. Die Kursdaten und Anmeldungen bleiben im Archiv verfügbar.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={courseSecondary} onClick={() => setConfirmDelete(false)} disabled={pending}>Abbrechen</button>
            <button type="button" className={courseDangerButton} onClick={remove} disabled={pending}>
              {pending ? "Wird gelöscht …" : "Kurs löschen und archivieren"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
