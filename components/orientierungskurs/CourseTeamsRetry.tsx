"use client";

import { useState, useTransition } from "react";
import { retryOrientationCourseTeamsSync } from "@/lib/actions/orientierungskurs-verwalten";
import { courseSecondary } from "./ui";

export function CourseTeamsRetry({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className="rounded-lg bg-amber-50 p-3 text-sm text-slate-800">
      <p>Der Abgleich mit Microsoft Teams steht noch aus.</p>
      <button type="button" className={courseSecondary + " mt-2"} disabled={pending} onClick={() => {
        startTransition(async () => {
          try {
            setMessage((await retryOrientationCourseTeamsSync(id)).message);
          } catch {
            setMessage("Der Abgleich konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.");
          }
        });
      }}>{pending ? "Teams wird abgeglichen …" : "Teams-Abgleich erneut versuchen"}</button>
      {message && <p className="mt-2" role="status">{message}</p>}
    </div>
  );
}
