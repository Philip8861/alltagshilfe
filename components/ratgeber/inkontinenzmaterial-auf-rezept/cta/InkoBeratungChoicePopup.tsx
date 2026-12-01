"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";

import { GtmPhoneLink } from "@/components/analytics/GtmContactIntentLink";
import { InkoFloatingPromoShell } from "@/components/ratgeber/inkontinenzmaterial-auf-rezept/cta/inko-floating-promo-shell";
import { submitInkoCallback } from "@/lib/actions/inko-callback";
import {
  INKO_REZEPT_CTA_PHONE_DISPLAY,
  INKO_REZEPT_CTA_PHONE_HREF,
} from "@/lib/ratgeber/inko-rezept-cta-config";
import { markInkoCtaClickedThisSession } from "@/lib/ratgeber/inko-rezept-cta-storage";
import type { InkoRezeptCtaEventName } from "@/lib/ratgeber/inko-rezept-cta-tracking";
import { trackInkoRezeptCtaEvent } from "@/lib/ratgeber/inko-rezept-cta-tracking";
import { INKO_CALLBACK_TIME_SLOTS } from "@/lib/validations/inko-callback";

const CALLBACK_CTA_ID = "inko-ratgeber-callback-form";

type OpenChoiceOptions = {
  dataCta: string;
  clickEvent: InkoRezeptCtaEventName;
  onAfterOpen?: () => void;
  onAfterChoice?: () => void;
};

type InkoBeratungChoiceContextValue = {
  open: (options: OpenChoiceOptions) => void;
  close: () => void;
};

const InkoBeratungChoiceContext = createContext<InkoBeratungChoiceContextValue | null>(null);

export function useInkoBeratungChoice() {
  return useContext(InkoBeratungChoiceContext);
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
    </svg>
  );
}

function GiftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8H20v6z" />
    </svg>
  );
}

const FIELD_CLASS =
  "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[0.9375rem] text-neutral-900 shadow-sm transition placeholder:text-neutral-400 focus:border-[#0F4F68]/45 focus:outline-none focus:ring-2 focus:ring-[#0F4F68]/20";

const LABEL_CLASS = "mb-1 block text-[0.8125rem] font-semibold text-neutral-800";

function InkoBeratungCallbackDialog({
  visible,
  sourceCta,
  clickEvent,
  onClose,
  onAfterChoice,
}: {
  visible: boolean;
  sourceCta: string;
  clickEvent: InkoRezeptCtaEventName;
  onClose: () => void;
  onAfterChoice?: () => void;
}) {
  const viewLogged = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!visible) {
      viewLogged.current = false;
      setPending(false);
      setError(null);
      setSubmitted(false);
      return;
    }
    if (viewLogged.current) return;
    viewLogged.current = true;
    trackInkoRezeptCtaEvent("inko_cta_choice_view", CALLBACK_CTA_ID, { source_cta: sourceCta });
  }, [visible, sourceCta]);

  const handlePhoneClick = useCallback(
    () => {
      markInkoCtaClickedThisSession();
      trackInkoRezeptCtaEvent(clickEvent, sourceCta + "-direct-phone", { choice_type: "phone" });
      onAfterChoice?.();
      onClose();
    },
    [clickEvent, onAfterChoice, onClose, sourceCta],
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const formData = new FormData(e.currentTarget);
      formData.set("sourceCta", sourceCta);
      const result = await submitInkoCallback(formData);
      if (!result.success) {
        setError(result.error ?? "Die Anfrage konnte nicht gesendet werden.");
        return;
      }
      markInkoCtaClickedThisSession();
      trackInkoRezeptCtaEvent(clickEvent, `${sourceCta}-callback-submit`, { choice_type: "callback_form" });
      onAfterChoice?.();
      setSubmitted(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <InkoFloatingPromoShell
      id="inko-beratung-callback"
      dataCta={CALLBACK_CTA_ID}
      ariaLabel="Kostenlose Beratung und Testpaket anfragen"
      visible={visible}
      onClose={onClose}
      size="form"
      className="z-[50]"
    >
      {submitted ? (
        <div className="py-1 text-center sm:py-2">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF4E8] text-[#F78F2E]">
            <GiftIcon className="h-6 w-6" />
          </span>
          <p className="mt-4 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#5a959e] sm:text-xs">Vielen Dank</p>
          <h2 className="mt-2 text-lg font-bold text-[#0F4F68] sm:text-xl">Ihre Anfrage ist bei uns eingegangen</h2>
          <p className="mt-3 text-[0.875rem] leading-relaxed text-neutral-700 sm:text-[0.9375rem]">
            Wir melden uns innerhalb von <strong>24 Stunden</strong> bei Ihnen. Auf Wunsch besprechen wir auch ein
            kostenloses Testpaket.
          </p>
          <button
            type="button"
            className="mt-5 min-h-[2.75rem] rounded-xl border border-[#0F4F68]/20 px-5 text-sm font-semibold text-[#0F4F68] hover:bg-[#F2F9FA]"
            onClick={onClose}
          >
            Schließen
          </button>
        </div>
      ) : (
        <>
          <div className="pr-8 text-center sm:pr-10">
            <h2 id="inko-callback-heading" className="text-[1.0625rem] font-bold leading-snug text-[#0F4F68] sm:text-lg">
              Kostenlos beraten lassen
            </h2>
            <p className="mt-1 text-[0.8125rem] font-semibold text-[#4a6570] sm:text-sm">inkl. kostenloses Testpaket auf Wunsch</p>
          </div>

          <div className="mt-3 rounded-xl border border-[#0F4F68]/10 bg-[#F2F9FA]/80 px-3 py-2.5 text-center text-[0.8125rem] leading-snug text-[#1e3a45] sm:text-sm">
            Wir melden uns <strong>innerhalb von 24 Stunden</strong> – per E-Mail oder Telefon, wie Sie es angeben.
          </div>

          <form className="mt-4 space-y-3" onSubmit={handleSubmit} noValidate>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inko-cb-vorname" className={LABEL_CLASS}>
                  Vorname <span className="text-[#c45a20]">*</span>
                </label>
                <input id="inko-cb-vorname" name="vorname" type="text" required autoComplete="given-name" className={FIELD_CLASS} />
              </div>
              <div>
                <label htmlFor="inko-cb-nachname" className={LABEL_CLASS}>
                  Nachname <span className="text-[#c45a20]">*</span>
                </label>
                <input id="inko-cb-nachname" name="nachname" type="text" required autoComplete="family-name" className={FIELD_CLASS} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="inko-cb-email" className={LABEL_CLASS}>
                  E-Mail
                </label>
                <input id="inko-cb-email" name="email" type="email" autoComplete="email" className={FIELD_CLASS} placeholder="name@beispiel.de" />
              </div>
              <div>
                <label htmlFor="inko-cb-phone" className={LABEL_CLASS}>
                  Telefon
                </label>
                <input id="inko-cb-phone" name="phone" type="tel" autoComplete="tel" className={FIELD_CLASS} placeholder="08334 / …" />
              </div>
            </div>
            <p className="text-center text-[0.7rem] text-neutral-500 sm:text-xs">Bitte mindestens E-Mail oder Telefon angeben.</p>
            <div>
              <label htmlFor="inko-cb-time" className={LABEL_CLASS}>
                Wann erreichen wir Sie am besten? <span className="text-[#c45a20]">*</span>
              </label>
              <select id="inko-cb-time" name="preferredTime" required defaultValue="" className={FIELD_CLASS}>
                <option value="" disabled>
                  Bitte wählen …
                </option>
                {INKO_CALLBACK_TIME_SLOTS.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-start gap-2 text-[0.75rem] leading-snug text-neutral-600 sm:text-[0.8125rem]">
              <input
                type="checkbox"
                name="datenschutz"
                required
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-neutral-300 text-[#0F4F68] focus:ring-[#0F4F68]"
              />
              <span>
                Ich stimme der Verarbeitung meiner Daten gemäß{" "}
                <Link href="/datenschutz" className="font-semibold text-[#0F4F68] underline-offset-2 hover:underline" target="_blank">
                  Datenschutzerklärung
                </Link>{" "}
                zu. <span className="text-[#c45a20]">*</span>
              </span>
            </label>
            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={pending}
              className="flex w-full min-h-[3.5rem] items-center justify-center gap-2.5 rounded-xl bg-[#F78F2E] px-5 py-3.5 text-base font-extrabold text-white shadow-[0_3px_12px_-4px_rgba(180,90,10,0.32)] transition hover:bg-[#e8862a] disabled:opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4F68] focus-visible:ring-offset-2 sm:min-h-[3.75rem] sm:px-6 sm:py-4"
            >
              <PhoneIcon className="h-7 w-7 shrink-0 opacity-95 sm:h-8 sm:w-8" />
              {pending ? "Wird gesendet …" : "Kostenlos beraten lassen"}
            </button>
          </form>

          <div className="mt-4">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-neutral-200" aria-hidden />
              <p className="shrink-0 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-neutral-400">Oder direkt</p>
              <span className="h-px flex-1 bg-neutral-200" aria-hidden />
            </div>
            <GtmPhoneLink
              href={INKO_REZEPT_CTA_PHONE_HREF}
              data-cta={sourceCta + "-direct-phone"}
              sourceComponent="inko_ratgeber_callback_phone"
              service="inkontinenzversorgung"
              className="mt-2.5 flex w-full items-center gap-3 rounded-xl border border-[#0F4F68]/12 bg-[#fafcfc] px-3 py-2.5 transition hover:border-[#0F4F68]/25 hover:bg-[#F2F9FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4F68] focus-visible:ring-offset-2 sm:px-3.5"
              onClick={handlePhoneClick}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFF4E8]">
                <PhoneIcon className="h-4 w-4 text-[#F78F2E]" />
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[0.875rem] font-bold text-[#0F4F68]">Anrufen</span>
                <span className="mt-0.5 block text-[0.75rem] leading-snug text-neutral-600">{INKO_REZEPT_CTA_PHONE_DISPLAY}</span>
              </span>
            </GtmPhoneLink>
          </div>
        </>
      )}
    </InkoFloatingPromoShell>
  );
}

export function InkoBeratungChoiceProvider({ children }: { children: ReactNode }) {
  const [openState, setOpenState] = useState<OpenChoiceOptions | null>(null);

  const close = useCallback(() => setOpenState(null), []);

  const open = useCallback((options: OpenChoiceOptions) => {
    options.onAfterOpen?.();
    setOpenState(options);
  }, []);

  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <InkoBeratungChoiceContext.Provider value={value}>
      {children}
      {openState && (
        <InkoBeratungCallbackDialog
          visible
          sourceCta={openState.dataCta}
          clickEvent={openState.clickEvent}
          onClose={close}
          onAfterChoice={openState.onAfterChoice}
        />
      )}
    </InkoBeratungChoiceContext.Provider>
  );
}
