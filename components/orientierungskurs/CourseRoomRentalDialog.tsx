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
  const [rental, setRental] = useState<CourseRoomRental>({ payee: "", iban: "", bank: "" });
  const feedback = useCourseFormFeedback();

  function confirmRental(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = courseRoomRentalSchema.safeParse(rental);
    const errors = parsed.success ? {} : courseFieldErrors(parsed.error.issues, {
      payee: "rentalPayee", iban: "rentalIban", bank: "rentalBank",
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
          <details open className="mt-4 rounded-xl bg-[#edf6ff] text-sm text-[#153b55]">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#075787] [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[#84bce5] bg-white font-extrabold text-[#075787]">i</span>
              So geht es weiter
            </summary>
            <dl className="space-y-3 px-3 pb-3 leading-relaxed">
              <div>
                <dt className="font-bold">Raum kostenlos zur Verfügung stellen</dt>
                <dd>Ihre Kursbuchung läuft wie geplant weiter. Sie stellen den Seminarraum kostenlos bereit.</dd>
              </div>
              <div>
                <dt className="font-bold">Ja, Raum vermieten</dt>
                <dd>Geben Sie im nächsten Schritt den Zahlungsempfänger, die IBAN und das Kreditinstitut an. Wir erstellen den Kostenvoranschlag automatisch und kümmern uns um alles Weitere mit der Pflegekasse. Sobald die Zahlung der Pflegekasse bei uns eingegangen ist, überweisen wir die vereinbarte Raummiete auf das angegebene Konto.</dd>
              </div>
            </dl>
          </details>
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
