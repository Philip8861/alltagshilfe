"use client";

import { useEffect, useId, useState } from "react";
import { normalizeIban, roomRentalIbanError } from "@/lib/orientierungskurs/iban";
import type { CourseRoomRental } from "@/lib/orientierungskurs/room-rental";
import type { CourseFieldFeedback } from "./form-feedback";
import { CourseField } from "./ui";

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
  const payeeHintId = useId();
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
  const iban = field("rentalIban");
  const ibanError = iban.error ?? (ibanTouched && value.iban ? roomRentalIbanError(value.iban) : undefined);

  return (
    <fieldset className="grid gap-3 rounded-lg border border-[#cfe2e7] p-3">
      <legend className="px-1 font-semibold">Bankverbindung für die Auszahlung</legend>
      <CourseField label="Zahlungsempfänger" name="rentalPayee" required maxLength={160}
        aria-describedby={payeeHintId}
        value={value.payee} onChange={(event) => onChange({ ...value, payee: event.target.value })}
        {...field("rentalPayee")} />
      <p id={payeeHintId} className="-mt-2 text-sm text-slate-700">Geben Sie den Namen an, auf den das Konto lautet.</p>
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
