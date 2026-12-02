"use client";

import { useState } from "react";
import { COURSE_WORK_TIME_LABEL, COURSE_WORK_TIME_OPTIONS, type CourseWorkTime } from "@/lib/orientierungskurs/work-time";
import { CourseDialog } from "./CourseDialog";
import { courseButton, courseSecondary } from "./ui";

export function CourseWorkTimeDialog({ bothDates, initialValue, onConfirm, onDismiss }: {
  bothDates: boolean;
  initialValue?: CourseWorkTime;
  onConfirm: (value: CourseWorkTime) => void;
  onDismiss: () => void;
}) {
  const [value, setValue] = useState(initialValue);

  return (
    <CourseDialog title="Wird die Teilnahme am Orientierungskurs als Arbeitszeit angerechnet?"
      description={bothDates ? "Ihre Auswahl gilt für beide Kurstermine." : undefined} onDismiss={onDismiss}>
      <form className="mt-4 space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (value) onConfirm(value);
      }}>
        <fieldset className="grid gap-2">
          <legend className="sr-only">Anrechnung als Arbeitszeit</legend>
          {COURSE_WORK_TIME_OPTIONS.map((option) => (
            <label key={option} className="flex min-h-11 items-center gap-3 rounded-lg border border-[#bdd4db] px-3 text-sm font-bold text-[#123947] has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50">
              <input type="radio" name="workTime" value={option} required checked={value === option}
                onChange={() => setValue(option)} className="h-4 w-4 accent-[#0F4F68]" />
              {COURSE_WORK_TIME_LABEL[option]}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={courseSecondary} onClick={onDismiss}>Zurück zur Buchung</button>
          <button type="submit" className={courseButton} disabled={!value}>Auswahl übernehmen</button>
        </div>
      </form>
    </CourseDialog>
  );
}
