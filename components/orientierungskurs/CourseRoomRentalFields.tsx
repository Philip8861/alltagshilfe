"use client";

import { useEffect, useId, useState } from "react";
import { normalizeIban, roomRentalIbanError } from "@/lib/orientierungskurs/iban";
import {
  roomRentalAmounts, ROOM_RENTAL_NET_CENTS, ROOM_RENTAL_VAT_TREATMENTS, type CourseRoomRental,
} from "@/lib/orientierungskurs/room-rental";
import type { CourseFieldFeedback } from "./form-feedback";
import { CourseField, CourseFieldError, courseField } from "./ui";

type Bank = [code: string, name: string, city: string];

export function CourseRoomRentalFields({ value, onChange, field, clear }: {
  value: CourseRoomRental;
  onChange: (value: CourseRoomRental) => void;
  field: (name: string) => CourseFieldFeedback;
  clear: (name: string) => void;
}) {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [ibanTouched, setIbanTouched] = useState(false);
  const banksId = useId();
  const feedbackId = useId();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/data/orientierungskurs-bankleitzahlen.json", { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<Bank[]> : [])
      .then((data) => { if (!controller.signal.aborted) setBanks(data); })
      .catch(() => { /* Freie Eingabe bleibt verfügbar. */ });
    return () => controller.abort();
  }, []);
  const search = value.bank.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const bankCode = /^DE\d{10}/.test(value.iban) ? value.iban.slice(4, 12) : "";
  const namedBank = banks.find(([code]) => code === bankCode);
  const suggestions = new Set<string>();
  if (namedBank) suggestions.add(namedBank[1] + " · " + namedBank[2]);
  if (search.join("").length >= 2 && (value.iban.length < 2 || value.iban.startsWith("DE"))) {
    for (const [, name, city] of banks) {
      const option = name + " · " + city;
      if (search.every((term) => option.toLowerCase().includes(term))) suggestions.add(option);
      if (suggestions.size >= 12) break;
    }
  }
  const vat = field("rentalVatTreatment");
  const iban = field("rentalIban");
  const ibanError = iban.error ?? (ibanTouched && value.iban ? roomRentalIbanError(value.iban) : undefined);
  const amounts = roomRentalAmounts(ROOM_RENTAL_NET_CENTS, value.vatTreatment);

  return (
    <fieldset className="grid gap-3 rounded-lg border border-[#cfe2e7] p-3">
      <legend className="px-1 font-semibold">Angaben zur Raummiete</legend>
      <p className="text-sm text-slate-700">
        Für die halbtägige Raumvermietung erhalten Sie {amounts.net} vor Umsatzsteuer.
      </p>
      <label className="grid gap-1.5 text-sm font-bold text-slate-800">
        Umsatzsteuer für die Raummiete
        <select className={courseField + " font-normal"} name="rentalVatTreatment" required value={value.vatTreatment ?? ""}
          aria-invalid={Boolean(vat.error) || undefined} aria-describedby={vat.errorId}
          onChange={(event) => onChange({
            ...value, vatTreatment: ROOM_RENTAL_VAT_TREATMENTS.find((option) => option === event.target.value),
          })}>
          <option value="" disabled>Bitte wählen</option>
          <option value="standard">19 % Umsatzsteuer kommen hinzu</option>
          <option value="no-display">Wir weisen keine Umsatzsteuer aus</option>
          <option value="pending">Wir klären das noch</option>
        </select>
        <CourseFieldError {...vat} />
      </label>
      {value.vatTreatment === "standard" && <p className="text-sm font-semibold text-slate-800">
        {amounts.net} netto + {amounts.vat} Umsatzsteuer = {amounts.total} brutto.
      </p>}
      <CourseField label="IBAN" name="rentalIban" required autoComplete="off" spellCheck={false} value={value.iban}
        error={ibanError} errorId={ibanError ? iban.errorId ?? feedbackId : undefined}
        onBlur={() => setIbanTouched(true)}
        onChange={(event) => onChange({ ...value, iban: normalizeIban(event.target.value) })} />
      <CourseField label="Kreditinstitut" name="rentalBank" required maxLength={120} list={banksId}
        autoComplete="off" value={value.bank} onChange={(event) => onChange({ ...value, bank: event.target.value })}
        {...field("rentalBank")} />
      <datalist id={banksId}>{[...suggestions].map((name) => <option key={name} value={name} />)}</datalist>
      {!value.bank && namedBank && (
        <button type="button" className="w-fit text-sm font-semibold text-[#0F4F68] underline"
          onClick={() => { onChange({ ...value, bank: namedBank[1] + " · " + namedBank[2] }); clear("rentalBank"); }}>
          {namedBank[1]} · {namedBank[2]} übernehmen
        </button>
      )}
      <p className="text-sm text-slate-700">
        Die Bestätigung mit Kostenvoranschlag geht an die bei der Buchung angegebene E-Mail-Adresse und das Kursteam von Alltagshilfe-Süd.
      </p>
    </fieldset>
  );
}
