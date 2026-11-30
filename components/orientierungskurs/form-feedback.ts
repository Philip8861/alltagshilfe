"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

export type CourseFieldFeedback = { error?: string; errorId?: string };
type FieldErrors = Record<string, string>;
type CourseControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isControl(element: EventTarget | null): element is CourseControl {
  return element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;
}

export function courseFieldErrors(
  issues: readonly { path: (string | number)[]; message: string }[],
  names: Record<string, string> = {},
) {
  const errors: FieldErrors = {};
  for (const { path, message } of issues) {
    const name = path.join(".");
    errors[names[name] ?? name] ??= message;
  }
  return errors;
}

export function useCourseFormFeedback() {
  const id = useId();
  const [errors, setErrors] = useState<FieldErrors>({});
  const focus = useRef<CourseControl | null>(null);

  useEffect(() => {
    const target = focus.current;
    focus.current = null;
    if (!target?.isConnected) return;
    target.focus({ preventScroll: true });
    (target.closest("label") ?? target).scrollIntoView({ block: "center" });
  }, [errors]);

  function check(form: HTMLFormElement, messages: FieldErrors = {}) {
    const fields = Array.from(form.elements).filter(isControl)
      .filter((field) => field.willValidate && field.name && field.getClientRects().length > 0);
    const next = { ...messages };
    for (const field of fields) {
      if (field.validity.valid || next[field.name]) continue;
      const validity = field.validity;
      next[field.name] = validity.badInput ? "Bitte geben Sie einen gültigen Wert ein."
        : validity.valueMissing ? (field instanceof HTMLSelectElement || field.type === "radio"
          ? "Bitte wählen Sie eine Option." : "Bitte füllen Sie dieses Feld aus.")
        : validity.typeMismatch ? "Bitte geben Sie eine gültige E-Mail-Adresse an."
        : validity.rangeOverflow ? "Bitte prüfen Sie das späteste zulässige Datum."
        : validity.rangeUnderflow ? "Bitte prüfen Sie das früheste zulässige Datum."
        : "Bitte prüfen Sie Ihre Eingabe.";
    }
    focus.current = fields.find((field) => Boolean(next[field.name])) ?? null;
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function onChange(event: FormEvent<HTMLFormElement>) {
    const target = event.target;
    if (!isControl(target)) return;
    clear(target.name);
  }

  function clear(name: string) {
    setErrors((previous) => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }

  return {
    field: (name: string): CourseFieldFeedback => ({ error: errors[name], errorId: errors[name] ? id + "-" + name : undefined }),
    check, clear, onChange,
  };
}
