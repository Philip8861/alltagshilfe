"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveOrientationCourseMeetingLink } from "@/lib/actions/orientierungskurs-verwalten";
import { CourseField, courseButton } from "./ui";

export function CourseMeetingLinkForm({ id, revision, url, sendDate }: {
  id: string; revision: number; url: string | null; sendDate: string;
}) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string }>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = String(new FormData(event.currentTarget).get("meetingLink") ?? "");
    setStatus(undefined);
    startTransition(async () => {
      try {
        setStatus(await saveOrientationCourseMeetingLink({ id, revision, url: input }));
      } catch {
        setStatus({ ok: false, message: "Der Meeting-Link konnte nicht bestätigt werden. Bitte versuchen Sie es erneut." });
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-[#cfe2e7] p-3" aria-busy={pending}>
      <h4 className="font-extrabold text-[#123947]">Einladungen zum Online-Kurs</h4>
      <p className="text-sm text-slate-700">
        Geplanter Versand am {sendDate}. Ist der Versandtermin bereits erreicht, wird die Einladung beim Speichern verschickt.
      </p>
      {!url && <p className="text-sm font-semibold text-amber-900">Der Meeting-Link fehlt noch.</p>}
      <CourseField label="Meeting-Link" name="meetingLink" type="url" required maxLength={2000}
        defaultValue={url ?? ""} disabled={pending} />
      <button type="submit" className={courseButton} disabled={pending}>
        {pending ? "Wird gespeichert …" : "Meeting-Link speichern"}
      </button>
      {status && <p role={status.ok ? "status" : "alert"} className={status.ok ? "text-sm text-emerald-800" : "text-sm text-red-800"}>
        {status.message}
      </p>}
    </form>
  );
}
