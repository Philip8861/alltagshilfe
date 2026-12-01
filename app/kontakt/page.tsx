import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/layout/Container";
import { ContactForm } from "@/components/forms/ContactForm";
import { StandortFinderPopup } from "@/components/contact/StandortFinderPopup";
import {
  buildStandortPageHref,
  findStandortByPlz,
  getOrtByPlz,
} from "@/config/standorte";
import { siteConfig } from "@/config/site";
import { GtmPhoneLink } from "@/components/analytics/GtmContactIntentLink";

export const metadata: Metadata = {
  title: "Kontakt",
  description: `Kontaktieren Sie uns – ${siteConfig.name}.`,
};

/** Welliger Übergang am Seitenende nach oben in den Inhalt, unten bündig mit Footer (neutral-50). */
const KONTAKT_FOOTER_WELLEN_D =
  "M0,100 L0,52 Q600,4 1200,52 L1200,100 L0,100 Z";

export default async function KontaktPage({
  searchParams,
}: {
  searchParams?: Promise<{ plz?: string; thema?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const selectedPlz = (resolvedSearchParams?.plz ?? "").replace(/\D/g, "").slice(0, 5);
  const thema = (resolvedSearchParams?.thema ?? "").trim().toLowerCase();
  const isInkoThema = thema === "inkontinenzversorgung";
  const kontaktInitialMessage = isInkoThema
    ? "Ich interessiere mich für eine kostenlose Beratung zur Inkontinenzversorgung auf Rezept."
    : undefined;
  const kontaktDefaultTopic = isInkoThema ? ("Kostenfreie Pflegehilfsmittel" as const) : undefined;
  const selectedOrt = selectedPlz ? getOrtByPlz(selectedPlz) : undefined;
  const selectedStandort = selectedPlz ? findStandortByPlz(selectedPlz) : undefined;

  return (
    <article className="relative w-full min-w-0 bg-white pb-0 pt-16 sm:pt-24">
      <Container className="w-full">
        <div className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-2 lg:items-start lg:gap-12">
          <div className="order-2 flex min-w-0 flex-col lg:order-1">
            <div className="mx-auto w-full max-w-xl rounded-2xl bg-[#F2F9FA] p-6 sm:p-8 lg:mx-0 lg:max-w-none lg:p-10">
              <h1 className="text-3xl font-bold tracking-tight text-[#0F4F68] sm:text-4xl">
                Kontakt
              </h1>
              <p
                className="mt-4 opacity-0 text-neutral-600 animate-fade-in-up"
                style={{ animationDelay: "0.1s" }}
              >
                Schreiben Sie uns – wir melden uns zeitnah bei Ihnen.
              </p>
              {selectedStandort && (
                <div
                  className="mt-5 rounded-xl border border-[#0F4F68]/20 bg-[#F2F9FA]/80 p-5 text-center opacity-0 animate-fade-in-up sm:p-6"
                  style={{ animationDelay: "0.15s" }}
                >
                  {selectedPlz && (
                    <p className="text-base font-semibold text-neutral-700 sm:text-lg">
                      {selectedPlz}
                      {selectedOrt ? ` ${selectedOrt}` : ""}
                    </p>
                  )}
                  <p className="mt-2 truncate text-base font-bold text-[#0F4F68] sm:text-lg">
                    {selectedStandort.name.startsWith("Standort")
                      ? selectedStandort.name
                      : `Standort ${selectedStandort.name}`}
                  </p>
                  <p className="mt-2 text-sm text-neutral-700 sm:text-base">{selectedStandort.address}</p>
                  <GtmPhoneLink
                    href={selectedStandort.phoneHref}
                    sourceComponent="kontakt_page_context_standort_tel"
                    plz={selectedPlz}
                    service={selectedStandort.pageSlug}
                    className="mt-3 inline-flex items-center justify-center gap-2 text-2xl font-extrabold text-[#0F4F68] hover:underline focus:outline-none focus:ring-2 focus:ring-[#0F4F68] focus:ring-offset-2 rounded"
                  >
                    <svg
                      className="h-6 w-6 shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      style={{ color: "#F78F2E" }}
                      aria-hidden
                    >
                      <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
                    </svg>
                    {selectedStandort.phone}
                  </GtmPhoneLink>
                  <p className="mt-2 text-sm text-neutral-700 sm:text-base">{selectedStandort.hours}</p>
                  <div className="mt-4 flex justify-center">
                    <Link
                      href={
                        selectedStandort && selectedOrt
                          ? buildStandortPageHref(selectedStandort, {
                              plz: selectedPlz,
                              ort: selectedOrt,
                            })
                          : "/standorte"
                      }
                      className="flex w-full max-w-sm items-center justify-center rounded-xl bg-[#0F4F68] px-6 py-3.5 font-semibold text-white transition-colors hover:bg-[#0c3d52] focus:outline-none focus:ring-2 focus:ring-[#0F4F68] focus:ring-offset-2"
                    >
                      Zum Standort
                    </Link>
                  </div>
                </div>
              )}
              <div
                className="mt-10 opacity-0 animate-fade-in-up"
                style={{ animationDelay: "0.2s" }}
              >
                <ContactForm defaultTopic={kontaktDefaultTopic} initialMessage={kontaktInitialMessage} />
              </div>
              <p
                className="mt-8 text-sm text-neutral-500 opacity-0 animate-fade-in-up"
                style={{ animationDelay: "0.35s" }}
              >
                Weitere Informationen zur Datenverarbeitung finden Sie in unserer{" "}
                <Link href="/datenschutz" className="underline hover:text-neutral-700">
                  Datenschutzerklärung
                </Link>
                .
              </p>
            </div>
          </div>
          <div className="order-1 flex min-w-0 flex-col items-center gap-6 text-center lg:order-2">
            <div className="flex w-full flex-col items-center">
              <div
                className="relative aspect-[4/3] w-full max-w-md overflow-visible opacity-0 animate-fade-in-up sm:max-w-lg"
                style={{ animationDelay: "0.15s" }}
              >
                <div className="relative h-full w-full isolate [transform:translateZ(0)] [backface-visibility:hidden]">
                  <Image
                    src="/images/Kontakt_Bild.webp"
                    alt="Kontakt – Alltagshilfe-Süd"
                    fill
                    className="object-contain drop-shadow-[0_4px_20px_rgba(15,79,104,0.18)]"
                    sizes="(max-width: 1024px) 90vw, 50vw"
                    priority
                  />
                </div>
              </div>
              <div
                className="relative z-10 -mt-10 w-full max-w-sm rounded-xl bg-[#F2F9FA] px-6 py-3 text-center text-lg font-semibold text-[#0F4F68] sm:-mt-12 sm:max-w-md sm:py-4 sm:text-xl"
                style={{ boxShadow: "0 -2px 12px rgba(15, 79, 104, 0.15)" }}
              >
                Wir freuen uns über Ihren Anruf!
              </div>
            </div>
            <div
              className="mx-auto w-full max-w-md opacity-0 animate-fade-in-up"
              style={{ animationDelay: "0.25s" }}
            >
              <p className="text-base font-semibold text-[#0F4F68] sm:text-lg">Kostenlose Telefonnummer</p>
              <GtmPhoneLink
                href="tel:+4983349893330"
                sourceComponent="kontakt_page_zentraltel"
                className="mt-2 flex items-center justify-center gap-2 text-3xl font-bold tabular-nums text-[#0F4F68] hover:underline focus:outline-none focus:ring-2 focus:ring-[#0F4F68] focus:ring-offset-2 rounded sm:text-4xl"
                aria-label="Anrufen: 08334 9893330"
              >
                <svg className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" fill="currentColor" viewBox="0 0 24 24" aria-hidden style={{ color: "#F78F2E" }}>
                  <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
                </svg>
                <span>08334 / 9893330</span>
              </GtmPhoneLink>
              <ul className="mt-5 space-y-2 text-base text-neutral-700 sm:text-lg">
                <li><span className="font-semibold text-[#0F4F68]">Mo–Do:</span> 08:30 – 12:00 und 13:00 – 16:00</li>
                <li><span className="font-semibold text-[#0F4F68]">Freitag:</span> 08:30 – 12:00</li>
              </ul>
            </div>
          </div>
        </div>
      </Container>
      <div
        className="pointer-events-none relative left-1/2 mt-10 w-screen max-w-[100vw] -translate-x-1/2 sm:mt-14"
        aria-hidden
      >
        <svg
          className="h-[2.75rem] w-full max-sm:h-10 sm:h-[clamp(3.25rem,2rem+3.5vw,4.5rem)]"
          viewBox="0 0 1200 100"
          preserveAspectRatio="none"
        >
          <path d={KONTAKT_FOOTER_WELLEN_D} className="fill-neutral-50" />
        </svg>
      </div>
      <StandortFinderPopup />
    </article>
  );
}
