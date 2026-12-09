import { z } from "zod";
import { COURSE_TIMES, courseTimesConflict, validCourseDate } from "@/lib/orientierungskurs/slots";
import { INFO_APPOINTMENT_TIMES, validInfoAppointmentDate } from "@/lib/orientierungskurs/info-slots";
import { normalizeIban, roomRentalIbanError } from "@/lib/orientierungskurs/iban";
import { ROOM_RENTAL_VAT_TREATMENTS } from "@/lib/orientierungskurs/room-rental";
import { COURSE_WORK_TIME_OPTIONS } from "@/lib/orientierungskurs/work-time";

export const courseEmail = z.string().trim().max(254)
  .email("Bitte geben Sie eine gültige E-Mail-Adresse an.")
  .transform((value) => value.toLowerCase());
const requiredText = (max: number, message: string) => z.string().trim().min(1, message).max(max);
const personalSalutation = z.enum(["frau", "herr"], { message: "Bitte wählen Sie eine Anrede." });
const salutationLastName = requiredText(80, "Bitte geben Sie den Nachnamen für die Anrede an.");
const courseContactGreeting = z.object({
  salutation: z.union([personalSalutation, z.literal("unknown")]),
  lastName: z.string().trim().max(80),
}).refine(({ salutation, lastName }) => salutation === "unknown" || lastName.length > 0, {
  path: ["lastName"], message: "Bitte geben Sie den Nachnamen für die Anrede an.",
});
const phone = z.string().trim().max(40).refine(
  (value) => /^[+0-9\s()./\-]+$/.test(value) && value.replace(/\D/g, "").length >= 5,
  "Bitte geben Sie eine gültige Telefonnummer an.",
);
const bookingFields = z.object({
  id: z.string().uuid(),
  date: z.string().refine(validCourseDate, "Bitte wählen Sie einen gültigen Kurstag."),
  time: z.string().refine((value) => COURSE_TIMES.includes(value), "Bitte wählen Sie eine freie Uhrzeit."),
  company: requiredText(160, "Bitte geben Sie den Firmennamen an."),
  companyAddress: z.string().trim().max(240).optional(),
  outreachCode: z.string().uuid().optional(),
  contactName: requiredText(120, "Bitte geben Sie den Namen der Ansprechperson an."),
  contactGreeting: courseContactGreeting.optional(),
  email: courseEmail,
  phone,
  website: z.string().max(0).optional(),
});

const coursePostalAddress = z.object({
  city: requiredText(85, "Bitte geben Sie den Ort an."),
  postalCode: z.string().trim().regex(/^[\p{L}\d][\p{L}\d -]{1,10}[\p{L}\d]$/u, "Bitte geben Sie eine gültige PLZ an."),
  street: requiredText(120, "Bitte geben Sie Straße und Hausnummer an."),
});

const publicBookingFields = bookingFields.extend({
  companyAddress: coursePostalAddress,
  contactGreeting: z.object({ salutation: personalSalutation, lastName: salutationLastName }),
  secondSlot: bookingFields.pick({ id: true, date: true, time: true }).optional(),
});
const optionalRoom = z.string().trim().max(100).optional();
export const courseRoomRentalSchema = z.object({
  payee: z.string().trim().min(1, "Bitte geben Sie den Zahlungsempfänger an.")
    .max(160, "Bitte geben Sie den Zahlungsempfänger mit höchstens 160 Zeichen an."),
  iban: z.string().max(160, "Bitte prüfen Sie die Anzahl der Zeichen in Ihrer IBAN.").transform(normalizeIban)
    .superRefine((value, context) => {
      const message = roomRentalIbanError(value);
      if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
    }),
  bank: requiredText(120, "Bitte geben Sie das Kreditinstitut an."),
  vatTreatment: z.enum(ROOM_RENTAL_VAT_TREATMENTS).optional(),
});

export const publicCourseBookingDetailsSchema = z.discriminatedUnion("format", [
  publicBookingFields.extend({
    format: z.literal("onsite"), trainingAddress: coursePostalAddress.optional(), room: optionalRoom,
    roomRental: courseRoomRentalSchema.optional(),
  }),
  publicBookingFields.extend({ format: z.literal("online") }),
]).refine(({ id, date, time, secondSlot }) => !secondSlot ||
  (id.toLowerCase() !== secondSlot.id.toLowerCase() && (date !== secondSlot.date || !courseTimesConflict(time, secondSlot.time))), {
  path: ["secondSlot"],
  message: "Bitte wählen Sie zwei unterschiedliche Termine mit mindestens einer Stunde Pause zwischen den Kursen.",
});

export const publicCourseBookingSchema = publicCourseBookingDetailsSchema.and(z.object({
  workTime: z.enum(COURSE_WORK_TIME_OPTIONS, { message: "Bitte wählen Sie aus, ob die Teilnahme als Arbeitszeit zählt." }),
}));

export type CoursePostalAddress = z.input<typeof coursePostalAddress>;
export type PublicCourseBookingInput = z.input<typeof publicCourseBookingSchema>;

export function formatCoursePostalAddress({ street, postalCode, city }: CoursePostalAddress) {
  return street + ", " + postalCode + " " + city;
}

export const courseBookingSchema = z.discriminatedUnion("format", [
  bookingFields.extend({
    format: z.literal("onsite"),
    address: requiredText(240, "Bitte geben Sie die Adresse des Kursorts mit Straße, Hausnummer, PLZ und Ort an."),
    room: optionalRoom,
    parking: z.string().trim().max(300).optional(),
  }),
  bookingFields.extend({ format: z.literal("online") }),
]);

export const courseParticipantSchema = z.object({
  id: z.string().uuid(),
  code: z.string().uuid(),
  firstName: requiredText(80, "Bitte geben Sie Ihren Vornamen an."),
  lastName: requiredText(80, "Bitte geben Sie Ihren Nachnamen an."),
  email: courseEmail,
  website: z.string().max(0).optional(),
});

export type CourseBookingInput = z.input<typeof courseBookingSchema>;
export type CourseContactSalutation = z.input<typeof courseContactGreeting>["salutation"];
export type CourseParticipantInput = z.input<typeof courseParticipantSchema>;

export const courseInfoAppointmentSchema = z.object({
  id: z.string().uuid(),
  date: z.string().refine(validInfoAppointmentDate, "Bitte wählen Sie einen gültigen Tag."),
  time: z.string().refine((value) => INFO_APPOINTMENT_TIMES.includes(value), "Bitte wählen Sie eine freie Uhrzeit."),
  contactName: requiredText(120, "Bitte geben Sie Ihren Namen an."),
  email: courseEmail,
  phone,
  company: z.string().trim().max(160).optional(),
  website: z.string().max(0).optional(),
});

export type CourseInfoAppointmentInput = z.input<typeof courseInfoAppointmentSchema>;

export const courseInvitationSchema = z.object({
  email: courseEmail,
  id: z.string().uuid(),
  resend: z.boolean().optional(),
  recipient: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("named"),
      salutation: personalSalutation,
      lastName: salutationLastName,
    }),
    z.object({ kind: z.literal("unknown") }),
  ], { errorMap: () => ({ message: "Bitte geben Sie Anrede und Nachname an oder wählen Sie „Nicht bekannt“." }) }),
});

export type CourseInvitationInput = z.input<typeof courseInvitationSchema>;

export const manualCourseOutreachSchema = z.object({
  email: courseEmail,
  note: z.string().trim().max(400),
  sentDate: z.string().date("Bitte geben Sie ein gültiges Versanddatum an.").optional(),
});

export type ManualCourseOutreachInput = z.input<typeof manualCourseOutreachSchema>;
