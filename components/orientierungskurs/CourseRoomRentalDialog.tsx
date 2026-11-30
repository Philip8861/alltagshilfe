"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { roomRentalAmounts, ROOM_RENTAL_NET_CENTS, type CourseRoomRental } from "@/lib/orientierungskurs/room-rental";
import { courseRoomRentalSchema } from "@/lib/validations/orientierungskurs";
import { CourseRoomRentalFields } from "./CourseRoomRentalFields";
import { courseFieldErrors, useCourseFormFeedback } from "./form-feedback";
import { courseButton, courseSecondary } from "./ui";

const standardAmounts = roomRentalAmounts(ROOM_RENTAL_NET_CENTS, "standard");

export function CourseRoomRentalDialog({ onConfirm, onDismiss }: {
  onConfirm: (rental?: CourseRoomRental) => void;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const infoId = useId();
  const [showInfo, setShowInfo] = useState(false);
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
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-[#e7b184] bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/45 sm:p-6">
      <h2 ref={title} id={titleId} tabIndex={-1} className="text-xl font-extrabold text-[#123947]">
        {renting ? "Raummiete zur Buchung hinzufügen" : "Möchten Sie den Seminarraum gebührenpflichtig vermieten?"}
      </h2>

      {!renting && (
        <>
          <button type="button" aria-expanded={showInfo} aria-controls={infoId} onClick={() => setShowInfo((open) => !open)}
            className="mt-3 flex min-h-11 items-center gap-2 rounded-lg px-1 text-left text-sm font-bold text-[#0f5891] underline underline-offset-2 focus-visible:outline focus-visible:outline-2">
            <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-[#12629d] text-lg text-white no-underline">i</span>
            Informationen zur Raummiete
          </button>
          <div id={infoId} hidden={!showInfo} className="mt-2 rounded-xl bg-[#edf6ff] p-3 text-sm leading-relaxed text-[#153b55]">
            <p>Die Pflegekasse übernimmt die Raumgebühren für einen bestuhlten Seminarraum, den Sie am Kurstag halbtags bereitstellen.</p>
            <p className="mt-2">Nach dem Kurs zahlt Alltagshilfe-Süd Ihnen {standardAmounts.net} netto. Wenn Sie 19 % Umsatzsteuer ausweisen,
              erhalten Sie insgesamt {standardAmounts.total} brutto.</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={courseButton} onClick={() => setRenting(true)}>Ja, Raum vermieten</button>
            <button type="button" className={courseSecondary} onClick={() => onConfirm()}>Nein, ohne Raummiete buchen</button>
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
            <button type="submit" className={courseButton}>Termin mit Raummiete buchen</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
