"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function CourseDialog({ title, description, onDismiss, children }: {
  title: string;
  description?: ReactNode;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => { heading.current?.focus(); }, [title]);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-[#e7b184] bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/45 sm:p-6">
      <h2 ref={heading} id={titleId} tabIndex={-1} className="text-xl font-extrabold text-[#123947]">{title}</h2>
      {description && <p id={descriptionId} className="mt-3 rounded-xl bg-[#edf6ff] p-3 text-sm leading-relaxed text-[#153b55]">{description}</p>}
      {children}
    </dialog>
  );
}
