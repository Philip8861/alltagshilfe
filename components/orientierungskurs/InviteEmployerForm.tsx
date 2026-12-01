"use client";

import { useId, useRef, useState, useTransition } from "react";
import { inviteCourseEmployer } from "@/lib/actions/orientierungskurs";
import { courseInvitationSchema } from "@/lib/validations/orientierungskurs";
import { CourseDialog } from "./CourseDialog";
import { courseFieldErrors, useCourseFormFeedback } from "./form-feedback";
import { CourseField, CourseFieldError, courseButton, courseCard, courseField, courseSecondary } from "./ui";

type Invitation = Parameters<typeof inviteCourseEmployer>[0];

export function InviteEmployerForm({ sentAddresses }: { sentAddresses: string[] }) {
  const [email, setEmail] = useState("");
  const [salutation, setSalutation] = useState<"" | "frau" | "herr">("");
  const [lastName, setLastName] = useState("");
  const [nameUnknown, setNameUnknown] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof inviteCourseEmployer>>>();
  const [resendDraft, setResendDraft] = useState<Invitation>();
  const [pending, startTransition] = useTransition();
  const request = useRef<Invitation | null>(null);
  const [recentlySent, setRecentlySent] = useState<string[]>([]);
  const resendNoticeId = useId();
  const feedback = useCourseFormFeedback();
  const address = email.trim().toLowerCase();
  const resend = Boolean(address && (sentAddresses.includes(address) || recentlySent.includes(address)));
  const salutationFeedback = feedback.field("salutation");

  function prepareInvitation(form: HTMLFormElement, resendRequested: boolean) {
    if (pending) return;
    setResult(undefined);
    const recipient = nameUnknown
      ? { kind: "unknown" as const }
      : { kind: "named" as const, salutation, lastName: lastName.trim() };
    const parsed = courseInvitationSchema.safeParse({ email: address, recipient, id: crypto.randomUUID(), resend: resendRequested });
    const errors = parsed.success ? {} : courseFieldErrors(parsed.error.issues, {
      "recipient.salutation": "salutation", "recipient.lastName": "lastName",
    });
    if (!feedback.check(form, errors) || !parsed.success) return;
    const previous = request.current;
    const input = previous && Boolean(previous.resend) === resendRequested && previous.email === address &&
      JSON.stringify(previous.recipient) === JSON.stringify(parsed.data.recipient) ? previous : parsed.data;
    if (resendRequested) setResendDraft(input);
    else send(input);
  }

  function send(input: Invitation) {
    request.current = input;
    setResult(undefined);
    startTransition(async () => {
      try {
        const response = await inviteCourseEmployer(input);
        setResult(response);
        if (response.ok || response.canResend) {
          setRecentlySent((previous) => previous.includes(input.email) ? previous : [...previous, input.email]);
        }
        if (response.ok) {
          setEmail("");
          setSalutation("");
          setLastName("");
          setNameUnknown(false);
          request.current = null;
        }
      } catch {
        setResult({ ok: false, message: "Der Versand konnte nicht bestätigt werden. Bitte erneut versuchen." });
      }
    });
  }

  return (
    <section id="buchungseinladung" className={courseCard + " scroll-mt-8"}>
      <h2 className="text-xl font-extrabold text-[#123947]">Buchungseinladung versenden</h2>
      <p className="mt-1 text-sm text-slate-600">Die E-Mail enthält den Kursflyer und Links zur Kursbuchung und zum Infogespräch.</p>
      <form noValidate onSubmit={(event) => {
        event.preventDefault();
        if (!resend) prepareInvitation(event.currentTarget, false);
      }} onChange={(event) => { feedback.onChange(event); setResult(undefined); }}
        className="mt-4 space-y-3" aria-busy={pending}>
        <CourseField label="E-Mail-Adresse des Unternehmens" name="email" type="email" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} disabled={pending} {...feedback.field("email")} />
        <fieldset className="space-y-2 text-sm" disabled={pending}>
          <legend className="font-bold text-[#0F4F68]">Persönliche Anrede</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 font-bold text-slate-800">
              Anrede
              <select className={courseField + " font-normal disabled:bg-slate-100"} name="salutation" value={salutation}
                aria-invalid={!nameUnknown && Boolean(salutationFeedback.error) || undefined}
                aria-describedby={nameUnknown ? undefined : salutationFeedback.errorId}
                required={!nameUnknown} disabled={nameUnknown} onChange={(event) => {
                const value = event.target.value;
                setSalutation(value === "frau" || value === "herr" ? value : "");
              }}>
                <option value="" disabled>Bitte wählen</option>
                <option value="frau">Frau</option>
                <option value="herr">Herr</option>
              </select>
              {!nameUnknown && <CourseFieldError {...salutationFeedback} />}
            </label>
            <CourseField label="Nachname" name="lastName" maxLength={80} required={!nameUnknown}
              disabled={nameUnknown} value={lastName} onChange={(event) => setLastName(event.target.value)}
              {...(!nameUnknown && feedback.field("lastName"))} />
          </div>
          <label className="inline-flex min-h-11 items-center gap-2 font-semibold text-slate-800">
            <input type="checkbox" checked={nameUnknown} onChange={(event) => setNameUnknown(event.target.checked)}
              className="h-4 w-4 accent-[#0F4F68]" />
            Nicht bekannt
          </label>
          {nameUnknown && <p className="text-slate-700">Die Einladung beginnt mit „Sehr geehrte Damen und Herren,“.</p>}
        </fieldset>
        {resend ? (
          <div className="space-y-2">
            <p id={resendNoticeId} role="status" className="text-sm font-semibold text-slate-800">
              Einladung wurde bereits an diese E-Mail versendet. Erneut senden?
            </p>
            <button type="button" className={courseButton} disabled={pending} aria-describedby={resendNoticeId}
              onClick={(event) => {
                const form = event.currentTarget.form;
                if (form) prepareInvitation(form, true);
              }}>
              {pending ? "Wird versendet …" : "Erneut senden"}
            </button>
          </div>
        ) : (
          <button type="submit" className={courseButton} disabled={pending}>
            {pending ? "Wird versendet …" : "Einladung versenden"}
          </button>
        )}
      </form>
      {result && !result.canResend && <p role={result.ok ? "status" : "alert"} className={"mt-3 break-words text-sm font-bold " + (result.ok ? "text-emerald-800" : "text-red-800")}>{result.message}</p>}
      {resendDraft && (
        <CourseDialog title="Einladung erneut senden?"
          description={<>An <strong className="break-all">{resendDraft.email}</strong> wurde bereits eine Einladung versendet.</>}
          onDismiss={() => setResendDraft(undefined)}>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={courseSecondary} onClick={() => setResendDraft(undefined)}>Abbrechen</button>
            <button type="button" className={courseButton} onClick={() => {
              setResendDraft(undefined);
              send(resendDraft);
            }}>Ja, erneut senden</button>
          </div>
        </CourseDialog>
      )}
    </section>
  );
}
