import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { formatDateLongDe } from "@/lib/betrieblich-info-termin/slots";
import { COURSE_CONTACT_EMAIL } from "./config";
import { ROOM_RENTAL_NET, ROOM_RENTAL_PRICE, ROOM_RENTAL_SERVICE, ROOM_RENTAL_VAT, type CourseRoomRental } from "./room-rental";
import { courseTimeLabel } from "./slots";
import type { Booking } from "./store";

const ink = rgb(0.09, 0.22, 0.28);
const teal = rgb(0.06, 0.31, 0.41);
const rule = rgb(0.82, 0.88, 0.90);
const pale = rgb(0.93, 0.97, 0.98);

function singleLine(text: string): string {
  return text.replace(/[\s\p{Cc}]+/gu, " ").trim();
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let remaining = singleLine(text);
  while (remaining && font.widthOfTextAtSize(remaining, size) > width) {
    const characters = Array.from(remaining);
    let end = 1;
    while (end < characters.length && font.widthOfTextAtSize(characters.slice(0, end + 1).join(""), size) <= width) end++;
    const fitting = characters.slice(0, end).join("");
    const space = fitting.lastIndexOf(" ");
    const split = space > 0 ? space : fitting.length;
    lines.push(remaining.slice(0, split));
    remaining = remaining.slice(split).trimStart();
  }
  if (remaining) lines.push(remaining);
  return lines;
}

export async function createRoomRentalEstimate(booking: Booking, rental: CourseRoomRental) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fontPath = join(process.cwd(), "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf");
  const regular = await pdf.embedFont(await readFile(fontPath), { subset: true });
  const bold = await pdf.embedFont(await readFile(join(process.cwd(), "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf")), { subset: true });
  let page = pdf.addPage([595.28, 841.89]);
  const standardVat = rental.vatTreatment === "standard";
  const pendingVat = !rental.vatTreatment || rental.vatTreatment === "pending";
  const write = (text: string, x: number, y: number, size = 11, font = regular) =>
    page.drawText(text, { x, y, size, font, color: ink });
  const writeAmount = (text: string, y: number, size = 11, font = regular) =>
    write(text, 536 - font.widthOfTextAtSize(text, size), y, size, font);
  const block = (entries: string[], x: number, y: number, width: number) => {
    for (const entry of entries) {
      for (const line of wrap(entry, regular, 11, width)) {
        write(line, x, y);
        y -= 15;
      }
    }
    return y;
  };

  write("Kostenvoranschlag", 47, 756, 29, bold);
  write(pendingVat ? "Raummiete zur Abstimmung" : "Raummiete für den Orientierungskurs Pflege und Beruf", 47, 728, 13);
  page.drawLine({ start: { x: 47, y: 710 }, end: { x: 548, y: 710 }, thickness: 1.4, color: teal });
  const issued = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" })
    .format(new Date(booking.created_at));
  const reference = "KVA-" + booking.id.replaceAll("-", "").slice(0, 16).toUpperCase();
  write("Referenz " + reference, 47, 687, 11, bold);
  write("Erstellt am " + issued, 389, 687);
  write("Raumvermieter", 47, 654, 11, bold);
  write("Auftraggeber und Kursorganisation", 310, 654, 11, bold);
  const issuerBottom = block([booking.company, booking.company_address ?? "", booking.contact_name, booking.contact_email], 47, 635, 235);
  const recipientBottom = block(["Alltagshilfe-Süd", "Valentin Maucher und Philip Sonntag GbR", "Hinter den Gärten 10",
    "87730 Bad Grönenbach", COURSE_CONTACT_EMAIL], 310, 635, 238);
  let y = Math.min(issuerBottom, recipientBottom) - 18;
  write("Zur Kostenfreigabe", 47, y, 11, bold);
  y = block(["Vorlage bei der BARMER Pflegekasse durch Alltagshilfe-Süd"], 47, y - 18, 501) - 13;
  write("Raumnutzung und Kurs", 47, y, 11, bold);
  y = block([
    formatDateLongDe(booking.slot_date) + " · Raumnutzung halbtags, Zeiten nach Absprache",
    "Kurszeit " + courseTimeLabel(booking.slot_time).replace("–", "-"),
    booking.address ?? "", booking.room ?? "",
  ], 47, y - 18, 501) - 15;

  if (y < 265) {
    page = pdf.addPage([595.28, 841.89]);
    write("Kostenvoranschlag", 47, 756, 29, bold);
    write(reference, 47, 725, 11, bold);
    y = 680;
  }

  page.drawRectangle({ x: 47, y: y - 10, width: 501, height: 27, color: pale });
  write("Leistung", 58, y, 11, bold);
  write("Menge", 373, y, 11, bold);
  writeAmount(standardVat ? "Betrag netto" : "Betrag", y, 11, bold);
  write(ROOM_RENTAL_SERVICE, 58, y - 37);
  write("1", 373, y - 37);
  writeAmount(standardVat ? ROOM_RENTAL_NET : ROOM_RENTAL_PRICE, y - 37);
  if (standardVat) {
    write("Umsatzsteuer (19 %)", 350, y - 57);
    writeAmount(ROOM_RENTAL_VAT, y - 57);
  } else {
    write(pendingVat ? "Umsatzsteuer wird vom Raumvermieter noch bestätigt."
      : "Laut Angabe des Raumvermieters wird keine Umsatzsteuer ausgewiesen.", 58, y - 57);
  }
  page.drawLine({ start: { x: 47, y: y - 70 }, end: { x: 548, y: y - 70 }, thickness: 0.8, color: rule });
  write(standardVat ? "Gesamtbetrag brutto" : "Gesamtbetrag", 350, y - 93, 12, bold);
  writeAmount(ROOM_RENTAL_PRICE, y - 93, 12, bold);

  write("Bankverbindung des Raumvermieters", 47, y - 127, 11, bold);
  y = block(["Für die Zahlung durch Alltagshilfe-Süd", "Kreditinstitut  " + rental.bank, "IBAN  " + rental.iban], 47, y - 145, 501);
  block([pendingVat ? "Vorläufiger Kostenvoranschlag. Die steuerlichen Angaben sind vor der Einreichung zu klären."
    : "Kostenvoranschlag zur Prüfung der Kostenübernahme. Die Abrechnung erfolgt separat."], 47, y - 15, 501);
  pdf.setTitle("Kostenvoranschlag - Raummiete " + reference);
  pdf.setAuthor(singleLine(booking.company));
  return { filename: reference + ".pdf", content: Buffer.from(await pdf.save()), contentType: "application/pdf" };
}
