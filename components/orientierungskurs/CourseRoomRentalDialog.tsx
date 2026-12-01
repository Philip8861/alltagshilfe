"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { CourseRoomRental } from "@/lib/orientierungskurs/room-rental";
import { courseRoomRentalSchema } from "@/lib/validations/orientierungskurs";
import { CourseRoomRentalFields } from "./CourseRoomRentalFields";
import { courseFieldErrors, useCourseFormFeedback } from "./form-feedback";
import { courseButton, courseSecondary } from "./ui";

export function CourseRoomRentalDialog({ bothDates, onConfirm, onDismiss }: {
  bothDates?: boolean;
  onConfirm: (rental?: CourseRoomRental) => void;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [renting, setRenting] = useState(false);
  const [rental, setRental] = useState<CourseRoomRental>({ iban: "", bank: "" });
  const feedback = useCourseFormFeedback();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => { title.current?.focus(); }, [renting]);

  function confirmRental(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = courseRoomRentalSchema.safeParse(rental);
    const errors = parsed.success ? {} : courseFieldErrors(parsed.error.issues, {
      iban: "rentalIban", bank: "rentalBank", vatTreatment: "rentalVatTreatment",
    });
    if (feedback.check(event.currentTarget, errors) && parsed.success) onConfirm(parsed.data);
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={renting ? undefined : descriptionId}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-[#e7b184] bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/45 sm:p-6">
      <h2 ref={title} id={titleId} tabIndex={-1} className="text-xl font-extrabold text-[#123947]">
        {renting ? "Angaben zur Raumvermietung" : "Möchten Sie Ihren Seminarraum vermieten?"}
      </h2>

      {!renting && (
        <>
          <p id={descriptionId} className="mt-3 rounded-xl bg-[#edf6ff] p-3 text-sm leading-relaxed text-[#153b55]">
            {bothDates ? <>Für die halbtägige Nutzung Ihres Seminarraums erhalten Sie <strong>80 € Raummiete pro Termin</strong>. Die Auswahl gilt für beide Termine.</>
              : <>Für die halbtägige Nutzung Ihres Seminarraums am Kurstag erhalten Sie <strong>80 € Raummiete</strong>.</>} Die Kosten dafür übernimmt die Pflegekasse.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={courseButton} onClick={() => setRenting(true)}>Ja, Raum vermieten</button>
            <button type="button" className={courseSecondary} onClick={() => onConfirm()}>{bothDates ? "Nein, nur Kurse buchen" : "Nein, nur Kurs buchen"}</button>
          </div>
          <button type="button" onClick={onDismiss} className="mt-3 min-h-11 rounded px-1 text-sm font-semibold text-[#0F4F68] underline">
            Zur Buchung zurück
          </button>
        </>
      )}

      {renting && (
        <form noValidate onSubmit={confirmRental} onChange={feedback.onChange} className="mt-4 space-y-4">
          <CourseRoomRentalFields value={rental} onChange={setRental} field={feedback.field} clear={feedback.clear} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={courseSecondary} onClick={() => setRenting(false)}>Zurück zur Frage</button>
            <button type="submit" className={courseButton}>{bothDates ? "Termine buchen und Raum vermieten" : "Termin buchen und Raum vermieten"}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
