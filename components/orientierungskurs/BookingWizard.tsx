"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { siteConfig } from "@/config/site";
import { bookOrientationCourse, getCourseAvailability } from "@/lib/actions/orientierungskurs";
import { formatDateLongDe } from "@/lib/betrieblich-info-termin/slots";
import { COURSE_FORMAT_LABEL, courseHoliday, courseTimeLabel, courseTimesConflict, type CourseFormat } from "@/lib/orientierungskurs/slots";
import type { CourseRoomRental } from "@/lib/orientierungskurs/room-rental";
import { COURSE_TITLE } from "@/lib/orientierungskurs/title";
import { COURSE_WORK_TIME_FIELD, COURSE_WORK_TIME_LABEL, type CourseWorkTime } from "@/lib/orientierungskurs/work-time";
import { publicCourseBookingDetailsSchema, type CoursePostalAddress, type PublicCourseBookingInput } from "@/lib/validations/orientierungskurs";
import { courseFieldErrors, useCourseFormFeedback, type CourseFieldFeedback } from "./form-feedback";
import {
  adjacentMonth, CourseCalendar, CourseField, CourseFieldError, CourseFormPrivacy, CourseHoneypot, CoursePage,
  courseButton, courseCard, courseSecondary,
} from "./ui";
import { CourseDialog } from "./CourseDialog";
import { CourseRoomRentalDialog } from "./CourseRoomRentalDialog";
import { CourseWorkTimeDialog } from "./CourseWorkTimeDialog";

const steps = ["Kursformat", "Tag und Zeit", "Übersicht und Buchung"];
const defaultContact = { company: "", firstName: "", lastName: "", email: "", phone: "", room: "" };
const emptyAddress = { city: "", postalCode: "", street: "" };
type BookingSuccess = Extract<Awaited<ReturnType<typeof bookOrientationCourse>>, { ok: true }>;
const bookingFieldNames = {
  contactName: "firstName", "contactGreeting.salutation": "salutation", "contactGreeting.lastName": "lastName",
  "companyAddress.city": "firmaCity", "companyAddress.postalCode": "firmaPostalCode", "companyAddress.street": "firmaStreet",
  "trainingAddress.city": "schulungCity", "trainingAddress.postalCode": "schulungPostalCode", "trainingAddress.street": "schulungStreet",
};

function AddressFields({ legend, prefix, address, onChange, field }: {
  legend: string; prefix: string; address: CoursePostalAddress; onChange: (address: CoursePostalAddress) => void;
  field: (name: string) => CourseFieldFeedback;
}) {
  return (
    <fieldset className="rounded-xl border border-[#cfe2e7] p-3">
      <legend className="px-1 text-sm font-extrabold text-[#123947]">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <CourseField label="Ort" name={prefix + "City"} required autoComplete={"section-" + prefix + " address-level2"} maxLength={85}
          value={address.city} onChange={(event) => onChange({ ...address, city: event.target.value })} {...field(prefix + "City")} />
        <CourseField label="PLZ" name={prefix + "PostalCode"} required autoComplete={"section-" + prefix + " postal-code"} maxLength={12}
          value={address.postalCode} onChange={(event) => onChange({ ...address, postalCode: event.target.value })} {...field(prefix + "PostalCode")} />
        <div className="sm:col-span-2">
          <CourseField label="Straße und Hausnummer" name={prefix + "Street"} required autoComplete={"section-" + prefix + " address-line1"} maxLength={120}
            value={address.street} onChange={(event) => onChange({ ...address, street: event.target.value })} {...field(prefix + "Street")} />
        </div>
      </div>
    </fieldset>
  );
}

export function BookingWizard({ earliestDate, outreachCode, children }: {
  earliestDate: string; outreachCode?: string; children?: ReactNode;
}) {
  const [step, setStep] = useState(0);
  const [format, setFormat] = useState<CourseFormat | null>(null);
  const [month, setMonth] = useState(earliestDate.slice(0, 7));
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [firstSlot, setFirstSlot] = useState<{ date: string; time: string }>();
  const [offerSecondSlot, setOfferSecondSlot] = useState(false);
  const [calendar, setCalendar] = useState<Awaited<ReturnType<typeof getCourseAvailability>>>();
  const [revision, setRevision] = useState(0);
  const [contact, setContact] = useState(defaultContact);
  const [salutation, setSalutation] = useState<"herr" | "frau" | "">("");
  const [companyAddress, setCompanyAddress] = useState<CoursePostalAddress>(emptyAddress);
  const [trainingAddress, setTrainingAddress] = useState<CoursePostalAddress>(emptyAddress);
  const [separateTrainingAddress, setSeparateTrainingAddress] = useState(false);
  const [roomHelpOpen, setRoomHelpOpen] = useState(false);
  const [bookingDialog, setBookingDialog] = useState<"rental" | "workTime">();
  const [roomRental, setRoomRental] = useState<CourseRoomRental>();
  const [workTime, setWorkTime] = useState<CourseWorkTime>();
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState<BookingSuccess>();
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const workTimeSummary = useRef<HTMLDivElement>(null);
  const request = useRef<PublicCourseBookingInput | null>(null);
  const focusNext = useRef(false);
  const feedback = useCourseFormFeedback();
  const salutationFeedback = feedback.field("salutation");
  const selectedSlots = firstSlot ? [firstSlot, { date, time }] : [{ date, time }];

  function timesForDay(day: string) {
    if (!calendar?.ok) return [];
    const times = calendar.times[day] ?? [];
    return firstSlot?.date === day ? times.filter((slot) => !courseTimesConflict(firstSlot.time, slot)) : times;
  }

  useEffect(() => {
    if (focusNext.current) {
      heading.current?.focus();
      focusNext.current = false;
    }
  }, [step, firstSlot, success]);

  useEffect(() => {
    if (workTime && !bookingDialog) workTimeSummary.current?.focus();
  }, [workTime, bookingDialog]);

  useEffect(() => {
    if (step !== 1) return;
    let active = true;
    getCourseAvailability(month).then(
      (result) => { if (active) setCalendar(result); },
      () => { if (active) setCalendar({ ok: false, message: "Der Kurskalender ist gerade nicht verfügbar." }); },
    );
    return () => { active = false; };
  }, [step, month, revision]);

  function goTo(target: number) {
    setMessage("");
    if (step === 2 && target < 2) {
      setRoomRental(undefined);
      setWorkTime(undefined);
    }
    focusNext.current = true;
    setStep(target);
  }

  function changeMonth(change: number) {
    setCalendar(undefined);
    setDate("");
    setTime("");
    setMonth(adjacentMonth(month, change));
  }

  function addSecondSlot() {
    setOfferSecondSlot(false);
    focusNext.current = true;
    setFirstSlot({ date, time });
    setDate("");
    setTime("");
  }

  function removeSecondSlot() {
    if (!firstSlot) return;
    const firstMonth = firstSlot.date.slice(0, 7);
    if (month !== firstMonth) {
      setCalendar(undefined);
      setMonth(firstMonth);
    }
    setDate(firstSlot.date);
    setTime(firstSlot.time);
    focusNext.current = true;
    setFirstSlot(undefined);
  }

  function submit(input: PublicCourseBookingInput) {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await bookOrientationCourse(input);
        if (!result.ok) {
          if (result.reloadCalendar) {
            setDate("");
            setTime("");
            setFirstSlot(undefined);
            setCalendar(undefined);
            setRevision((previous) => previous + 1);
            goTo(1);
          }
          setMessage(result.message);
          return;
        }
        focusNext.current = !success;
        setSuccess(result);
      } catch {
        setMessage("Die Buchung konnte gerade nicht bestätigt werden. Bitte versuchen Sie es erneut.");
      }
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!format) return;
    const fields = new FormData(event.currentTarget);
    const { firstName, lastName, room, ...details } = contact;
    const input = {
      ...details, contactName: firstName.trim() + " " + lastName.trim(), contactGreeting: { salutation, lastName },
      ...selectedSlots[0], format, website: String(fields.get("website") ?? ""), id: crypto.randomUUID(), outreachCode, companyAddress,
      secondSlot: firstSlot ? { date, time, id: crypto.randomUUID() } : undefined,
      ...(format === "onsite" && {
        room, roomRental, trainingAddress: separateTrainingAddress ? trainingAddress : undefined,
      }),
    };
    const parsed = publicCourseBookingDetailsSchema.safeParse(input);
    const errors = parsed.success ? {} : courseFieldErrors(parsed.error.issues, bookingFieldNames);
    if (!firstName.trim()) errors.firstName = "Bitte geben Sie den Vornamen an.";
    if (!feedback.check(event.currentTarget, errors) || !parsed.success) return;
    if (!workTime) {
      setBookingDialog(parsed.data.format === "onsite" ? "rental" : "workTime");
      return;
    }
    confirmBooking({ ...parsed.data, workTime });
  }

  function confirmBooking(input: PublicCourseBookingInput) {
    const previous = request.current;
    if (previous) {
      const withPreviousIds = { ...input, id: previous.id,
        secondSlot: input.secondSlot && previous.secondSlot ? { ...input.secondSlot, id: previous.secondSlot.id } : input.secondSlot };
      if (JSON.stringify(previous) === JSON.stringify(withPreviousIds)) {
        submit(previous);
        return;
      }
    }
    request.current = input;
    submit(input);
  }

  function confirmRoomChoice(rental?: CourseRoomRental) {
    setRoomRental(rental);
    setBookingDialog("workTime");
  }

  if (success) {
    const employerEmailsSent = success.invitationSent && success.confirmationSent;
    const complete = employerEmailsSent && success.teamNotificationSent;
    return (
      <CoursePage>
        <div className={courseCard + " space-y-4"}>
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold text-[#123947]">
            {success.multipleDates ? "Vielen Dank, Ihre Kurstermine sind erfolgreich gebucht." : "Vielen Dank, der Kurs ist erfolgreich gebucht."}
          </h1>
          <p>{employerEmailsSent ? "Wir haben Ihnen weitere Informationen per E-Mail versendet."
            : "Der Versand Ihrer Buchungs-E-Mails ist noch offen. Sie können ihn hier erneut versuchen."}</p>
          <p>
            Bei weiteren Fragen stehen wir Ihnen gerne zur Verfügung.<br />
            <a className="font-bold text-[#0F4F68] underline underline-offset-2" href={siteConfig.phoneHref}>{siteConfig.phone}</a>
          </p>
          <p>Ihr Team der Alltagshilfe-Süd</p>
          {message && <p role="alert" className="text-sm text-red-800">{message}</p>}
          {!complete && (
            <button className={courseButton} type="button" disabled={pending} onClick={() => request.current && submit(request.current)}>
              {pending ? "Wird versendet …" : "Offene E-Mails erneut versenden"}
            </button>
          )}
        </div>
      </CoursePage>
    );
  }

  const bookingForm = (
    <div className={courseCard}>
      <ol className="mb-5 grid grid-cols-3 gap-2 border-b border-[#cfe2e7] pb-4" aria-label="Buchungsschritte">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined}
            className={"flex flex-col items-start gap-1 text-xs font-bold sm:flex-row sm:items-center sm:gap-2 sm:text-sm " + (index === step ? "text-[#0F4F68]" : "text-slate-600")}>
            <span className={"grid h-7 w-7 place-items-center rounded-full " + (index === step ? "bg-[#0F4F68] text-white" : "bg-[#e8f2f4]")}>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <h2 ref={heading} tabIndex={-1} className="mb-4 text-2xl font-extrabold text-[#123947]">
        {["Wie soll der Kurs stattfinden?", firstSlot ? "Wählen Sie den zweiten Termin" : "Wann soll der Kurs stattfinden?",
          firstSlot ? "Prüfen Sie Ihre beiden Termine" : "Prüfen Sie Ihren Termin"][step]}
      </h2>
      {message && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{message}</p>}

      {step === 0 && (
        <fieldset>
          <legend className="sr-only">Kursformat wählen</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["onsite", "online"] as const).map((option) => (
              <label key={option} className="flex min-h-24 items-start gap-3 rounded-xl border border-[#bdd4db] p-4 has-[:checked]:border-[#0F4F68] has-[:checked]:bg-[#eaf5f7] has-[:disabled]:opacity-60">
                <input type="radio" name="format" value={option} checked={format === option}
                    onChange={() => setFormat(option)} className="mt-1 h-4 w-4 accent-[#0F4F68]" />
                <span>
                  <strong className="block text-[#123947]">{COURSE_FORMAT_LABEL[option]}</strong>
                  <span className="text-sm text-slate-700">{option === "onsite" ? "Empfohlen · in Ihrem Unternehmen"
                    : "Teilnahme per Videokonferenz"}</span>
                </span>
              </label>
            ))}
          </div>
          <button type="button" className={courseButton + " mt-5"} disabled={!format} onClick={() => goTo(1)}>Weiter zur Terminwahl</button>
        </fieldset>
      )}

      {step === 1 && (
        <>
          <p className="mb-4 text-sm text-slate-700">Die Kurse finden montags bis freitags statt. Feiertage sind gesperrt. Alle Termine dauern zwei Stunden.</p>
          {firstSlot && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#edf6f8] p-3">
              <p className="text-sm"><strong>Termin 1</strong> · {formatDateLongDe(firstSlot.date)} · {courseTimeLabel(firstSlot.time)}</p>
              <button type="button" className={courseSecondary} onClick={removeSecondSlot}>Zweiten Termin entfernen</button>
            </div>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <CourseCalendar month={month}
              previous={<button type="button" className={courseSecondary + " px-3"} aria-label="Vorheriger Monat"
                disabled={month <= (calendar?.ok ? calendar.earliestDate : earliestDate).slice(0, 7)} onClick={() => changeMonth(-1)}>‹</button>}
              next={<button type="button" className={courseSecondary + " px-3"} aria-label="Nächster Monat"
                disabled={month === "9999-12"} onClick={() => changeMonth(1)}>›</button>}
              renderDay={(day) => {
                const holiday = courseHoliday(day);
                return (
                  <button type="button" className={"min-h-11 w-full rounded-lg text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 disabled:text-slate-500 " +
                    (holiday ? "bg-amber-50" : day === date ? "bg-[#0F4F68] text-white" : "enabled:bg-[#edf6f8] enabled:text-[#0F4F68] enabled:hover:bg-[#dbedf1]")}
                    disabled={Boolean(holiday) || !timesForDay(day).length} title={holiday}
                    aria-pressed={day === date} aria-label={formatDateLongDe(day) + (holiday ? ", " + holiday : "")}
                    onClick={() => { setDate(day); setTime(""); }}>
                    {Number(day.slice(-2))}
                  </button>
                );
              }} />
            <div className="rounded-xl bg-[#f2f8f9] p-4">
              {!calendar && <p role="status">Freie Termine werden geladen …</p>}
              {calendar && !calendar.ok && (
                <>
                  <p role="status">{calendar.message}</p>
                  <button type="button" className={courseSecondary + " mt-3"} onClick={() => {
                    setCalendar(undefined);
                    setRevision((previous) => previous + 1);
                  }}>Erneut laden</button>
                </>
              )}
              {calendar?.ok && !date && <p>Wählen Sie einen verfügbaren Tag im Kalender.</p>}
              {calendar?.ok && date && (
                <fieldset>
                  <legend className="mb-3 font-bold text-[#123947]">{formatDateLongDe(date)}</legend>
                  <div className="flex flex-wrap gap-2">
                    {timesForDay(date).map((slot) => (
                      <label key={slot} className="flex min-h-11 items-center gap-2 rounded-lg border border-[#a8c6d1] bg-white px-2 text-sm font-bold text-[#0F4F68] has-[:checked]:border-[#0F4F68] has-[:checked]:bg-[#dbeef2]">
                        <input type="radio" name="slot" value={slot} checked={time === slot}
                          onChange={() => setTime(slot)} className="accent-[#0F4F68]" />{courseTimeLabel(slot)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={courseSecondary} onClick={() => goTo(0)}>Zurück</button>
            <button type="button" className={courseButton} disabled={!timesForDay(date).includes(time)}
              onClick={() => firstSlot ? goTo(2) : setOfferSecondSlot(true)}>
              {firstSlot ? "Weiter zur Übersicht" : "Weiter"}
            </button>
          </div>
        </>
      )}

      {step === 2 && format && (
        <form noValidate onSubmit={onSubmit} onChange={feedback.onChange} className="space-y-4" aria-busy={pending}>
          <section aria-label="Ihre Kursauswahl" className="space-y-3 rounded-xl border border-[#b8d7e1] bg-[#edf6f8] p-4 sm:p-5">
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-[#123947]">
              Kursformat <strong>{COURSE_FORMAT_LABEL[format]}</strong>
            </p>
            <dl className={firstSlot ? "grid gap-3 sm:grid-cols-2" : ""}>
              {selectedSlots.map((slot, index) => (
                <div key={slot.date + slot.time} className="rounded-lg border border-[#cfe2e7] border-l-4 border-l-[#0F4F68] bg-white p-3 sm:p-4">
                  <dt className="text-sm font-bold text-[#0F4F68]">{firstSlot ? "Termin " + (index + 1) : "Termin"}</dt>
                  <dd className="mt-1 text-base font-extrabold text-[#123947]">{formatDateLongDe(slot.date)}</dd>
                  <dd className="mt-0.5 text-lg font-extrabold text-[#123947]">{courseTimeLabel(slot.time)}</dd>
                </div>
              ))}
            </dl>
            {workTime && (
              <div ref={workTimeSummary} tabIndex={-1}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
                <p>{COURSE_WORK_TIME_FIELD} <strong className="ml-1">{COURSE_WORK_TIME_LABEL[workTime]}</strong></p>
                <button type="button" className={courseSecondary} disabled={pending}
                  onClick={() => setBookingDialog("workTime")}>Arbeitszeit-Angabe ändern</button>
              </div>
            )}
            {format === "online" && <p className="text-sm text-slate-700">
              Die Meeting-Einladung mit dem Zugangslink wird drei Tage vor dem jeweiligen Kurs per E-Mail verschickt.
            </p>}
          </section>
          <fieldset disabled={pending} className="space-y-4">
            <legend className="font-extrabold text-[#123947]">Ihre Angaben</legend>
            <fieldset>
              <legend className="mb-1.5 text-sm font-bold text-slate-800">Anrede</legend>
              <div className="flex flex-wrap gap-2">
                {([["herr", "Herr"], ["frau", "Frau"]] as const).map(([value, label]) => (
                  <label key={value} className={"flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-bold text-[#123947] " +
                    (salutationFeedback.error ? "border-red-700" : "border-[#bdd4db]")}>
                    <input type="radio" name="salutation" value={value} required checked={salutation === value}
                      aria-describedby={salutationFeedback.errorId}
                      className="accent-[#0F4F68]" onChange={() => setSalutation(value)} />
                    {label}
                  </label>
                ))}
              </div>
              <CourseFieldError {...salutationFeedback} />
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <CourseField label="Vorname der Ansprechperson" name="firstName" required pattern=".*\S.*"
                autoComplete="given-name" maxLength={39} value={contact.firstName}
                onChange={(event) => setContact({ ...contact, firstName: event.target.value })} {...feedback.field("firstName")} />
              <CourseField label="Nachname der Ansprechperson" name="lastName" required pattern=".*\S.*"
                autoComplete="family-name" maxLength={80} value={contact.lastName}
                onChange={(event) => setContact({ ...contact, lastName: event.target.value })} {...feedback.field("lastName")} />
            </div>
            <CourseField label="Firmenname" name="company" required autoComplete="organization" maxLength={160}
              value={contact.company} onChange={(event) => setContact({ ...contact, company: event.target.value })} {...feedback.field("company")} />
            <AddressFields legend="Firmenadresse" prefix="firma" address={companyAddress} onChange={setCompanyAddress} field={feedback.field} />
            {format === "onsite" && (
              <>
                <button type="button" className={courseSecondary} aria-expanded={separateTrainingAddress} aria-controls="schulungsadresse"
                  onClick={() => setSeparateTrainingAddress((value) => !value)}>Abweichende Adresse für den Kurs</button>
                <div id="schulungsadresse" hidden={!separateTrainingAddress}>
                  {separateTrainingAddress && <AddressFields legend="Wo findet die Schulung statt?" prefix="schulung"
                    address={trainingAddress} onChange={setTrainingAddress} field={feedback.field} />}
                </div>
                <div className="space-y-2">
                  <CourseField id="buchung-seminarraum" label="Seminarraum (optional)" name="room" maxLength={100}
                    labelAction={
                      <button type="button" aria-label="Informationen zum Seminarraum" aria-expanded={roomHelpOpen}
                        aria-controls="buchung-seminarraum-hinweis" onClick={() => setRoomHelpOpen((open) => !open)}
                        className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#84bce5] bg-[#eaf5ff] text-sm font-extrabold text-[#075787] hover:bg-[#d9eeff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#075787]">
                        <span aria-hidden="true">i</span>
                      </button>
                    }
                    aria-describedby={roomHelpOpen ? "buchung-seminarraum-hinweis" : undefined}
                    value={contact.room} onChange={(event) => setContact({ ...contact, room: event.target.value })} {...feedback.field("room")} />
                  <p id="buchung-seminarraum-hinweis" hidden={!roomHelpOpen} className="rounded-lg bg-[#edf6ff] p-3 text-sm text-[#153b55]">
                    Falls bekannt, geben Sie hier an, in welchem Seminarraum der Kurs stattfindet. Der Raumname erscheint in der Einladung für Ihre Mitarbeitenden.
                  </p>
                </div>
              </>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <CourseField label="E-Mail der Ansprechperson" type="email" name="email" required autoComplete="email" maxLength={254}
                value={contact.email} onChange={(event) => setContact({ ...contact, email: event.target.value })} {...feedback.field("email")} />
              <CourseField label="Telefonnummer" name="phone" type="tel" required autoComplete="tel" maxLength={40}
                value={contact.phone} onChange={(event) => setContact({ ...contact, phone: event.target.value })} {...feedback.field("phone")} />
            </div>
            <CourseHoneypot />
          </fieldset>
          <CourseFormPrivacy />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={courseSecondary} disabled={pending} onClick={() => goTo(1)}>Zurück</button>
            <button type="submit" className={courseButton} disabled={pending}>
              {pending ? "Wird gebucht …" : workTime ? firstSlot ? "Beide Termine buchen" : "Termin buchen" : "Weiter zur letzten Angabe"}
            </button>
          </div>
        </form>
      )}
      {offerSecondSlot && (
        <CourseDialog title="Möchten Sie einen zweiten Kurstermin buchen?"
          description="Sie können für Ihre Belegschaft bis zu zwei Termine in einer Buchung auswählen."
          onDismiss={() => setOfferSecondSlot(false)}>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={courseSecondary}
              onClick={() => { setOfferSecondSlot(false); goTo(2); }}>Nein, nächster Schritt</button>
            <button type="button" className={courseButton} onClick={addSecondSlot}>Ja, Termine anzeigen</button>
          </div>
        </CourseDialog>
      )}
      {bookingDialog === "rental" && (
        <CourseRoomRentalDialog bothDates={Boolean(firstSlot)} onConfirm={confirmRoomChoice} onDismiss={() => setBookingDialog(undefined)} />
      )}
      {bookingDialog === "workTime" && (
        <CourseWorkTimeDialog bothDates={Boolean(firstSlot)} initialValue={workTime}
          onConfirm={(value) => { setWorkTime(value); setBookingDialog(undefined); }}
          onDismiss={() => setBookingDialog(undefined)} />
      )}
    </div>
  );

  return (
    <CoursePage title={COURSE_TITLE}
      description="Wählen Sie einen Termin für Ihre Belegschaft. Nach der Buchung erhalten Sie einen Anmeldelink, einen QR-Code und einen Aushang zum Weitergeben.">
      {bookingForm}
      {children}
    </CoursePage>
  );
}
