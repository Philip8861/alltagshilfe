"use client";

import { useEffect, useId, useState } from "react";
import {
  isGermanIban, normalizeGermanIban, ROOM_RENTAL_PRICE, ROOM_RENTAL_VAT_TREATMENTS, type CourseRoomRental,
} from "@/lib/orientierungskurs/room-rental";
import { CourseField, courseField } from "./ui";

type Bank = [code: string, name: string, city: string];

export function CourseRoomRentalFields({ value, onChange }: {
  value: CourseRoomRental;
  onChange: (value: CourseRoomRental) => void;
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
  if (search.join("").length >= 2) {
    for (const [, name, city] of banks) {
      const option = name + " · " + city;
      if (search.every((term) => option.toLowerCase().includes(term))) suggestions.add(option);
      if (suggestions.size >= 12) break;
    }
  }
  const invalid = Boolean(value.iban) && (value.iban.length > 22 || (ibanTouched && !isGermanIban(value.iban)));

  return (
    <fieldset className="grid gap-3 rounded-lg border border-[#cfe2e7] p-3">
      <legend className="px-1 font-semibold">Angaben zur Raummiete</legend>
      <p className="text-sm text-slate-700">
        Für den bestuhlten Seminarraum halbtags erstellen wir einen Kostenvoranschlag über insgesamt {ROOM_RENTAL_PRICE}.
      </p>
      <label className="grid gap-1.5 text-sm font-bold text-slate-800">
        Umsatzsteuer für die Raummiete
        <select className={courseField + " font-normal"} name="rentalVatTreatment" required value={value.vatTreatment ?? ""}
          onChange={(event) => onChange({
            ...value, vatTreatment: ROOM_RENTAL_VAT_TREATMENTS.find((option) => option === event.target.value),
          })}>
          <option value="" disabled>Bitte wählen</option>
          <option value="standard">19 % Umsatzsteuer sind enthalten</option>
          <option value="no-display">Wir weisen keine Umsatzsteuer aus</option>
          <option value="pending">Wir klären das noch</option>
        </select>
      </label>
      <CourseField label="Deutsche IBAN" name="rentalIban" required autoComplete="off" spellCheck={false}
        aria-invalid={invalid || undefined} aria-describedby={feedbackId} value={value.iban}
        onBlur={() => setIbanTouched(true)}
        onChange={(event) => onChange({ ...value, iban: normalizeGermanIban(event.target.value) })} />
      <p id={feedbackId} className={invalid ? "text-sm text-red-800" : "text-sm text-slate-700"}>
        {invalid ? "Die deutsche IBAN muss mit DE beginnen, 22 Zeichen haben und eine gültige Prüfziffer enthalten."
          : "DE und 20 Ziffern. Leerzeichen werden entfernt."}
      </p>
      <CourseField label="Kreditinstitut" name="rentalBank" required maxLength={120} list={banksId}
        autoComplete="off" value={value.bank} onChange={(event) => onChange({ ...value, bank: event.target.value })} />
      <datalist id={banksId}>{[...suggestions].map((name) => <option key={name} value={name} />)}</datalist>
      {!value.bank && namedBank && (
        <button type="button" className="w-fit text-sm font-semibold text-[#0F4F68] underline"
          onClick={() => onChange({ ...value, bank: namedBank[1] + " · " + namedBank[2] })}>
          {namedBank[1]} · {namedBank[2]} übernehmen
        </button>
      )}
      <p className="text-sm text-slate-700">
        Die Bestätigung mit Kostenvoranschlag geht an die bei der Buchung angegebene E-Mail-Adresse und das Kursteam von Alltagshilfe-Süd.
      </p>
    </fieldset>
  );
}
