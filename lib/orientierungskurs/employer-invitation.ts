import { escapeEmailHrefAttr, escapeHtml } from "@/lib/email/branded-html";
import { BOOKING_PATH, INFO_APPOINTMENT_PATH } from "./config";
import { COURSE_SIGNATURE_TEXT, renderCourseButton, renderCourseLetter, renderCourseParagraphs, renderCourseSignature } from "./mail-layout";
import { COURSE_SUBTITLE, COURSE_TITLE } from "./title";

const courseLabel = "Kostenlosen Orientierungskurs buchen";
const infoLabel = "Kostenloses Infogespräch buchen";
const bookingIntro = "Über den folgenden Link buchen Sie die Schulung in drei kurzen Schritten.";
const infoIntro = "Sie möchten erst mehr erfahren? Gerne beantworten wir Ihre Fragen in einem kostenlosen 10-minütigen Infogespräch.";
const followUp = "Bei weiteren Fragen stehen wir gerne zur Verfügung.";
const message = [
  "wir freuen uns über Ihr Interesse an unserem kostenlosen Kurs „" + COURSE_TITLE + "“. Die Pflegereform und der demografische Wandel verändern das Gesundheitswesen. Gleichzeitig wirkt sich die Pflege von Angehörigen für viele Beschäftigte direkt auf den Arbeitsalltag aus.",
  "Unser Kurs hilft Ihren Mitarbeitenden, sich auf eine Pflegesituation vorzubereiten und im konkreten Fall schnell die ersten Schritte und passenden Hilfen zu finden. Weitere Informationen finden Sie im Anhang.",
];

export function buildEmployerInvitation(salutation: string, origin: string, code: string, reminder: boolean) {
  const booking = new URL(BOOKING_PATH, origin);
  booking.searchParams.set("einladung", code);
  const bookingUrl = booking.href;
  const infoUrl = new URL(INFO_APPOINTMENT_PATH, origin).href;
  const headline = reminder ? "Erinnerung · " + COURSE_TITLE : COURSE_TITLE;
  const paragraphs = reminder ? [
    "wir hatten Ihnen unseren kostenlosen Kurs „" + COURSE_TITLE + "“ vorgestellt. Wenn Sie Ihren Mitarbeitenden die Teilnahme ermöglichen möchten, können Sie hier einen Termin buchen.",
  ] : [...message, bookingIntro];
  const text = [
    COURSE_TITLE, COURSE_SUBTITLE, salutation, ...paragraphs, courseLabel + ": " + bookingUrl,
    infoIntro, infoLabel + ": " + infoUrl, followUp,
    COURSE_SIGNATURE_TEXT,
  ].join("\n\n");
  const html = renderCourseLetter(headline, `
    <h1 style="margin:0 0 12px; color:#143844; font-size:24px; line-height:1.25;">${escapeHtml(COURSE_TITLE)}</h1>
    <h2 style="margin:0 0 20px; color:#0f4f68; font-size:16px; line-height:1.5; font-weight:normal;">${escapeHtml(COURSE_SUBTITLE)}</h2>
    ${renderCourseParagraphs([salutation, ...paragraphs].join("\n\n"))}
    <p style="margin:0 0 24px;">${renderCourseButton({ href: bookingUrl, label: courseLabel })}</p>
    ${renderCourseParagraphs(infoIntro)}
    <p style="margin:0 0 24px;">
      <a href="${escapeEmailHrefAttr(infoUrl)}" style="color:#0f4f68; font-weight:bold; text-decoration:underline;">${escapeHtml(infoLabel)}</a>
    </p>
    ${renderCourseParagraphs(followUp)}
    ${renderCourseSignature()}`);
  return { subject: headline, text, html };
}
