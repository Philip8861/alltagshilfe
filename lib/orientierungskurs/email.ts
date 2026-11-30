import QRCode from "qrcode";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDateLongDe } from "@/lib/betrieblich-info-termin/slots";
import type { EmailDetailRow } from "@/lib/email/branded-html";
import { sendTransactionalMail, type SendInternalMailAttachment } from "@/lib/email/internal-smtp";
import { buildCalendarLinks } from "./calendar-links";
import { createCourseFlyer } from "./flyer";
import {
  BOOKING_PATH, COURSE_BROCHURE_FILE, COURSE_BROCHURE_OBJECT, COURSE_CONTACT_EMAIL, COURSE_FLYER_OBJECT,
  COURSE_MATERIAL_BUCKET, COURSE_SIGNATURE_LOGO_OBJECT, COURSE_TEAM, INFO_APPOINTMENT_ADVISORS, courseSiteOrigin,
} from "./config";
import { buildEmployerInvitation } from "./employer-invitation";
import { INFO_APPOINTMENT_DURATION_MINUTES, infoAppointmentTimeLabel } from "./info-slots";
import { ROOM_RENTAL_PRICE } from "./room-rental";
import type { InfoAppointment } from "./info-store";
import { COURSE_SIGNATURE_LOGO_CID, COURSE_SIGNATURE_TEXT, renderCourseNotification, type MailLink } from "./mail-layout";
import { COURSE_DURATION_MINUTES, COURSE_FORMAT_LABEL, COURSE_PARTICIPANT_LIMIT, courseTimeLabel } from "./slots";
import type { OutreachGreeting } from "./outreach";
import { findParticipantCancellationCode, sendCourseMailOnce, type Booking } from "./store";

const COURSE_MAIL_FROM = "Alltagshilfe-Süd <" + COURSE_CONTACT_EMAIL + ">";
const signatureLogos = new WeakMap<SupabaseClient, Promise<SendInternalMailAttachment | undefined>>();

function loadCourseSignatureLogo(client: SupabaseClient) {
  const pending = signatureLogos.get(client);
  if (pending) return pending;

  const download = (async () => {
    try {
      const { data, error } = await client.storage.from(COURSE_MATERIAL_BUCKET).download(COURSE_SIGNATURE_LOGO_OBJECT);
      if (data && !error) {
        return {
          filename: COURSE_SIGNATURE_LOGO_OBJECT, content: Buffer.from(await data.arrayBuffer()),
          contentType: "image/png", cid: COURSE_SIGNATURE_LOGO_CID,
        };
      }
    } catch {
      // Der Versand von Bestätigungen kann mit der Textsignatur fortgesetzt werden.
    }
    console.warn("[orientierungskurs] Signaturlogo konnte nicht geladen werden");
  })();
  signatureLogos.set(client, download);
  return download;
}

type CourseMail = {
  to: string;
  subject: string;
  headline: string;
  message: string;
  afterRows?: string;
  rows?: EmailDetailRow[];
  link?: MailLink;
  cancellationLink?: MailLink;
  calendarLinks?: MailLink[];
  qrCodeCid?: string;
  attachments?: SendInternalMailAttachment[];
};

async function sendCourseMail(client: SupabaseClient, {
  to, subject, headline, message, afterRows, rows = [], link, cancellationLink, calendarLinks = [], qrCodeCid, attachments,
}: CourseMail) {
  const logo = await loadCourseSignatureLogo(client);
  const text = [
    message, ...rows.map(({ label, value }) => label + ": " + value), afterRows,
    link ? link.label + ": " + link.href : "",
    cancellationLink ? cancellationLink.label + ": " + cancellationLink.href : "",
    calendarLinks.length ? ["Zum Kalender hinzufügen", ...calendarLinks.map(({ label, href }) => label + ": " + href)].join("\n") : "",
    COURSE_SIGNATURE_TEXT,
  ].filter(Boolean).join("\n\n");
  const result = await sendTransactionalMail({
    to, from: COURSE_MAIL_FROM, subject, text, attachments: logo ? [...(attachments ?? []), logo] : attachments,
    html: renderCourseNotification({
      subject, headline, message, rows, afterRows, link, cancellationLink, calendarLinks, qrCodeCid,
      signatureHasLogo: Boolean(logo),
    }),
  });
  return result.ok;
}

function courseRows(course: Booking): EmailDetailRow[] {
  return [
    { label: "Termin", value: formatDateLongDe(course.slot_date) + ", " + courseTimeLabel(course.slot_time) },
    { label: "Kursformat", value: COURSE_FORMAT_LABEL[course.format] },
  ];
}

function courseCalendarLinks(course: Booking) {
  const onsite = course.format === "onsite";
  return buildCalendarLinks({
    date: course.slot_date,
    time: course.slot_time,
    durationMinutes: COURSE_DURATION_MINUTES,
    title: "Orientierungskurs Pflege und Beruf · Alltagshilfe-Süd",
    location: onsite ? [course.address, course.room].filter(Boolean).join(" · ") : COURSE_FORMAT_LABEL.online,
    description: onsite
      ? "Orientierungskurs zur Vereinbarkeit von Pflege und Beruf. Weitere Informationen finden Sie in der Bestätigungsmail."
      : "Orientierungskurs zur Vereinbarkeit von Pflege und Beruf. Der Online-Zugang steht in der Teilnahmebestätigung.",
  });
}

function venueRows(course: Booking): EmailDetailRow[] {
  if (course.format === "online") return [];
  return [
    { label: "Adresse des Kursorts", value: course.address ?? "" },
    ...(course.room ? [{ label: "Raum", value: course.room }] : []),
    ...(course.parking ? [{ label: "Parken", value: course.parking }] : []),
  ];
}

function companyRows(course: Booking): EmailDetailRow[] {
  return [
    { label: "Firma", value: course.company },
    ...(course.company_address && course.company_address !== course.address
      ? [{ label: "Firmenadresse", value: course.company_address }] : []),
    { label: "Ansprechperson", value: course.contact_name },
    { label: "E-Mail", value: course.contact_email },
    { label: "Telefon", value: course.contact_phone },
  ];
}

export async function notifyCourseTeamOfBooking(client: SupabaseClient, course: Booking, origin: string, estimate?: SendInternalMailAttachment) {
  const results = await Promise.all(COURSE_TEAM.map(({ email }) =>
    sendCourseMailOnce(client, "book-team:" + course.id + ":" + email, () => sendCourseMail(client, {
      to: email,
      subject: (course.split_from ? "Folgetermin zum Orientierungskurs gebucht" : "Neuer Orientierungskurs gebucht") + " · " + course.company,
      headline: course.split_from ? "Folgetermin gebucht" : "Orientierungskurs gebucht",
      message: "Die Buchung ist in der Pflegekursverwaltung erfasst.",
      rows: [...courseRows(course), ...venueRows(course), ...companyRows(course),
        ...(estimate ? [{ label: "Raummiete laut Kostenvoranschlag", value: ROOM_RENTAL_PRICE }] : [])],
      calendarLinks: courseCalendarLinks(course),
      attachments: estimate ? [estimate] : undefined,
      link: {
        href: new URL("/partner/pflegekurse?bereich=kurse&month=" + course.slot_date.slice(0, 7) +
          "&day=" + course.slot_date + "#kurs-" + course.registration_code, origin).href,
        label: "Buchung öffnen",
      },
    })),
  ));
  return results.every(Boolean);
}

export async function sendCourseInfoAppointmentConfirmations(client: SupabaseClient, appointment: InfoAppointment) {
  const key = "info-appointment:" + appointment.id;
  const calendarLinks = buildCalendarLinks({
    date: appointment.slot_date,
    time: appointment.slot_time,
    durationMinutes: INFO_APPOINTMENT_DURATION_MINUTES,
    title: "Infogespräch zum Orientierungskurs · Alltagshilfe-Süd",
    location: "Telefonisch",
    description: "Die Rückrufnummer steht in der Bestätigungsmail.",
  });
  const rows = [
    { label: "Termin", value: formatDateLongDe(appointment.slot_date) + ", " + infoAppointmentTimeLabel(appointment.slot_time) },
    { label: "Dauer", value: INFO_APPOINTMENT_DURATION_MINUTES + " Minuten" },
    { label: "Ansprechpersonen", value: INFO_APPOINTMENT_ADVISORS.map(({ name }) => name).join(" und ") },
    { label: "Rückrufnummer", value: appointment.contact_phone },
  ];
  const confirmations = await Promise.all([
    sendCourseMailOnce(client, key + ":guest", () => sendCourseMail(client, {
      to: appointment.contact_email,
      subject: "Bestätigung für Ihr kostenloses Infogespräch zum Orientierungskurs",
      headline: "Ihr Infogespräch ist gebucht",
      message: "Vielen Dank für Ihr Interesse am Orientierungskurs zur Vereinbarkeit von Beruf und Pflege. Wir rufen Sie zum vereinbarten Zeitpunkt unter der angegebenen Telefonnummer an.",
      rows,
      calendarLinks,
    })),
    ...INFO_APPOINTMENT_ADVISORS.map(({ email }) => sendCourseMailOnce(client, key + ":" + email, () => sendCourseMail(client, {
      to: email,
      subject: "Neues Infogespräch zum Orientierungskurs",
      headline: "Infogespräch gebucht",
      message: "Ein kostenloser telefonischer Infotermin zur Vereinbarkeit von Beruf und Pflege wurde gebucht.",
      calendarLinks,
      rows: [
        ...rows,
        { label: "Kontakt", value: appointment.contact_name },
        { label: "E-Mail", value: appointment.contact_email },
        ...(appointment.company ? [{ label: "Firma", value: appointment.company }] : []),
      ],
    }))),
  ]);
  return confirmations.every(Boolean);
}

function formalGreeting(salutation?: "frau" | "herr" | null, lastName?: string | null): string {
  if (!salutation || !lastName) return "Sehr geehrte Damen und Herren,";
  return (salutation === "frau" ? "Sehr geehrte Frau " : "Sehr geehrter Herr ") + lastName + ",";
}

export function sendBookingConfirmation(client: SupabaseClient, course: Booking, estimate?: SendInternalMailAttachment) {
  const greeting = formalGreeting(course.contact_salutation, course.contact_last_name);
  return sendCourseMail(client, {
    to: course.contact_email,
    subject: "Bestätigung Ihrer Buchung zum Orientierungskurs",
    headline: "Ihr Orientierungskurs ist gebucht",
    message: greeting + "\n\nhiermit bestätigen wir Ihnen die Buchung Ihres kostenlosen Orientierungskurses zur Vereinbarkeit von Pflege und Beruf.",
    rows: [...courseRows(course), ...venueRows(course), ...companyRows(course)],
    calendarLinks: courseCalendarLinks(course),
    attachments: estimate ? [estimate] : undefined,
    afterRows: [
      ...(estimate ? ["Den Kostenvoranschlag über " + ROOM_RENTAL_PRICE + " für die Raummiete finden Sie im Anhang."] : []),
      "Wie geht es weiter?",
      "In einer zweiten E-Mail erhalten Sie eine Einladung, die Sie direkt an Ihre Mitarbeitenden weiterleiten können. Die PDF im Anhang können Sie auch ausdrucken und aushängen. Interessierte melden sich über den Link oder QR-Code direkt und kostenlos an.",
      "Pro Termin stehen " + COURSE_PARTICIPANT_LIMIT + " Plätze zur Verfügung. Sobald alle Plätze vergeben sind, benachrichtigen wir Sie per E-Mail. Weitere Interessierte können sich auf die Warteliste setzen lassen.",
      ...(course.format === "online" ? ["Den Zugang zum Online-Kurs erhalten angemeldete Teilnehmende per E-Mail."] : []),
      "Etwa eine Woche vor dem Kurs melden wir uns bei Ihnen, um die letzten Details abzustimmen.",
    ].join("\n\n"),
  });
}

export async function sendShareableInvitation(client: SupabaseClient, course: Booking, link: string) {
  const [template, qr] = await Promise.all([
    client.storage.from(COURSE_MATERIAL_BUCKET).download(COURSE_FLYER_OBJECT),
    QRCode.toBuffer(link, { width: 600, margin: 4, errorCorrectionLevel: "M" }),
  ]);
  if (!template.data || template.error) {
    console.error("[orientierungskurs] Vorlage für die Mitarbeitereinladung konnte nicht geladen werden");
    return false;
  }
  const flyer = await createCourseFlyer(await template.data.arrayBuffer(), course, link, qr);
  const cid = "kursanmeldung@alltagshilfe-sued";
  return sendCourseMail(client, {
    to: course.contact_email,
    subject: "Einladung zum kostenlosen Orientierungskurs: Pflege und Beruf",
    headline: "Einladung zum kostenlosen Orientierungskurs",
    message: "Wie lassen sich Beruf und die Pflege eines Angehörigen vereinbaren? In unserem kostenlosen Orientierungskurs erfahren Sie, welche ersten Schritte im Pflegefall helfen und wo Sie Beratung und Entlastung finden.",
    rows: courseRows(course),
    afterRows: "Weitere Informationen finden Sie in der Einladung im PDF-Anhang.",
    link: { href: link, label: "Kostenlos zur Teilnahme anmelden" },
    qrCodeCid: cid,
    attachments: [
      { filename: "Kursanmeldung-QR.png", content: qr, contentType: "image/png", cid },
      { filename: "Einladung-Orientierungskurs-Pflege-und-Beruf.pdf", content: flyer, contentType: "application/pdf" },
    ],
  });
}

export function sendCourseFullNotice(client: SupabaseClient, course: Booking) {
  return sendCourseMail(client, {
    to: course.contact_email,
    subject: "Ihr Orientierungskurs ist ausgebucht",
    headline: "Alle Kursplätze sind vergeben",
    message: formalGreeting(course.contact_salutation, course.contact_last_name) +
      "\n\nfür Ihren Orientierungskurs sind alle " + COURSE_PARTICIPANT_LIMIT + " Plätze vergeben. Weitere Interessierte können sich über denselben Link auf die Warteliste setzen lassen.",
    rows: courseRows(course),
  });
}

export function sendCourseTeamFullNotice(client: SupabaseClient, course: Booking, to: string, origin: string) {
  return sendCourseMail(client, {
    to,
    subject: "Orientierungskurs ausgebucht · " + course.company,
    headline: "Zehn Kursplätze sind vergeben",
    message: "Weitere Anmeldungen landen auf der Warteliste. Im Bereich Pflegekurse könnt ihr einen Folgetermin anlegen und Personen von der Warteliste dorthin umbuchen.",
    rows: [...courseRows(course), { label: "Unternehmen", value: course.company }],
    link: {
      href: new URL("/partner/pflegekurse?month=" + course.slot_date.slice(0, 7) + "&day=" + course.slot_date, origin).href,
      label: "Kurs im Dashboard öffnen",
    },
  });
}

export function sendCourseWaitlistConfirmation(client: SupabaseClient, course: Booking, to: string, firstName: string) {
  return sendCourseMail(client, {
    to,
    subject: "Ihre Anmeldung auf der Warteliste zum Orientierungskurs",
    headline: "Sie stehen auf der Warteliste",
    message: "Hallo " + firstName + ",\n\nvielen Dank für Ihr Interesse. Für diesen Termin sind alle Plätze vergeben. Wir haben Sie auf die Warteliste gesetzt.",
    rows: courseRows(course),
    afterRows: "Wenn wir Ihnen bei einem weiteren Termin einen Platz anbieten können, erhalten Sie eine E-Mail. Falls Sie kein Interesse mehr haben, können Sie auf diese Nachricht antworten.",
  });
}

export async function sendParticipantConfirmation(client: SupabaseClient, course: Booking, to: string, firstName: string, participantId: string) {
  const origin = courseSiteOrigin();
  const cancellationCode = origin && await findParticipantCancellationCode(client, course.id, participantId);
  if (!origin || !cancellationCode) return false;
  const cancellationUrl = new URL(BOOKING_PATH + "/abmelden", origin);
  // Das persönliche Kennzeichen bleibt bei der Seitennavigation im Browser.
  cancellationUrl.hash = cancellationCode;
  const online = course.format === "online";
  const courseAccess = online
    ? (course.meeting_url ? "Über den Button unten gelangen Sie zum Online-Kurs. Öffnen Sie den Link bitte zur angegebenen Uhrzeit."
      : "Die Informationen zum Online-Zugang erhalten Sie vor dem Termin per E-Mail.")
    : "";
  return sendCourseMail(client, {
    to,
    subject: online ? "Ihre Anmeldung zum Online-Orientierungskurs" : "Ihre Anmeldung zum Orientierungskurs vor Ort im Betrieb",
    headline: "Ihre Teilnahme ist bestätigt",
    message: "Hallo " + firstName + ",\n\nwir freuen uns, dass Sie an unserem kostenlosen Orientierungskurs zur Vereinbarkeit von Pflege und Beruf teilnehmen.",
    rows: [...courseRows(course), ...venueRows(course)],
    calendarLinks: courseCalendarLinks(course),
    afterRows: [
      courseAccess,
      "Falls Sie verhindert sind, sagen Sie bitte möglichst frühzeitig über den Button ab. So können wir Ihren Platz wieder freigeben.",
    ].filter(Boolean).join("\n\n"),
    link: online && course.meeting_url ? { href: course.meeting_url, label: "Zum Online-Kurs" } : undefined,
    cancellationLink: { href: cancellationUrl.href, label: "Teilnahme absagen" },
  });
}

export async function sendEmployerInvitation(
  client: SupabaseClient,
  to: string,
  origin: string,
  code: string,
  recipient?: OutreachGreeting,
  reminder = false,
): Promise<"sent" | "failed" | "unconfirmed"> {
  const storage = client.storage.from(COURSE_MATERIAL_BUCKET);
  const [brochure, logo] = await Promise.all([
    storage.download(COURSE_BROCHURE_OBJECT),
    loadCourseSignatureLogo(client),
  ]);
  if (!brochure.data || brochure.error || !logo) {
    console.error("[orientierungskurs] Kursflyer oder Signaturlogo konnte nicht geladen werden");
    return "failed";
  }
  const salutation = formalGreeting(recipient?.salutation, recipient?.lastName);
  const result = await sendTransactionalMail({
    to, from: COURSE_MAIL_FROM, ...buildEmployerInvitation(salutation, origin, code, reminder),
    attachments: [
      { filename: COURSE_BROCHURE_FILE, content: Buffer.from(await brochure.data.arrayBuffer()), contentType: "application/pdf" },
      logo,
    ],
  });
  return result.ok ? "sent" : result.deliveryUncertain ? "unconfirmed" : "failed";
}

export function sendCourseReminderDueNotice(client: SupabaseClient, to: string, contact: string, sentAt: string, origin: string) {
  const date = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" }).format(new Date(sentAt));
  return sendCourseMail(client, {
    to,
    subject: "Pflegekurse · Erinnerung zur Prüfung fällig",
    headline: "Seit 14 Tagen ist keine passende Buchung erfasst",
    message: "Ihr könnt im Versandprotokoll die Zuordnung prüfen und bei Bedarf eine Erinnerung auslösen.",
    rows: [{ label: "Eingeladene Adresse", value: contact }, { label: "Erste Einladung", value: date }],
    link: { href: new URL("/partner/pflegekurse?bereich=versand#versandprotokoll", origin).href, label: "Zum Versandprotokoll" },
  });
}
