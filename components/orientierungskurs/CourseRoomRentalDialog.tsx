"use client";

import { useState, type FormEvent } from "react";
import type { CourseRoomRental } from "@/lib/orientierungskurs/room-rental";
import { courseRoomRentalSchema } from "@/lib/validations/orientierungskurs";
import { CourseDialog } from "./CourseDialog";
import { CourseRoomRentalFields } from "./CourseRoomRentalFields";
import { courseFieldErrors, useCourseFormFeedback } from "./form-feedback";
import { courseButton, courseSecondary } from "./ui";

export function CourseRoomRentalDialog({ bothDates, onConfirm, onDismiss }: {
  bothDates?: boolean;
  onConfirm: (rental?: CourseRoomRental) => void;
  onDismiss: () => void;
}) {
  const [renting, setRenting] = useState(false);
  const [rental, setRental] = useState<CourseRoomRental>({ iban: "", bank: "" });
  const feedback = useCourseFormFeedback();

  function confirmRental(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = courseRoomRentalSchema.safeParse(rental);
    const errors = parsed.success ? {} : courseFieldErrors(parsed.error.issues, {
      iban: "rentalIban", bank: "rentalBank", vatTreatment: "rentalVatTreatment",
    });
    if (feedback.check(event.currentTarget, errors) && parsed.success) onConfirm(parsed.data);
  }

  return (
    <CourseDialog title={renting ? "Angaben zur Raumvermietung" : "Möchten Sie Ihren Seminarraum vermieten?"}
      onDismiss={onDismiss} description={!renting && <>
        {bothDates ? <>Für die halbtägige Nutzung Ihres Seminarraums erhalten Sie <strong>80 € Raummiete pro Termin</strong>. Die Auswahl gilt für beide Termine.</>
          : <>Für die halbtägige Nutzung Ihres Seminarraums am Kurstag erhalten Sie <strong>80 € Raummiete</strong>.</>} Die Kosten dafür übernimmt die Pflegekasse.
      </>}>

      {!renting && (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={courseButton} onClick={() => setRenting(true)}>Ja, Raum vermieten</button>
            <button type="button" className={courseSecondary} onClick={() => onConfirm()}>Raum kostenlos zur Verfügung stellen</button>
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
    </CourseDialog>
  );
}
