import { escapeEmailHrefAttr, escapeHtml, type EmailDetailRow } from "@/lib/email/branded-html";
import { siteConfig } from "@/config/site";
import { COURSE_CONTACT_EMAIL } from "./config";
import { COURSE_SUBTITLE } from "./title";

export type MailLink = { href: string; label: string };

const closingGreeting = "Herzliche Grüße aus Bad Grönenbach";
const signatureName = "Franz Dirscherl";
const signatureCompany = "Alltagshilfe-Süd";
const signatureAddress = ["Hinter den Gärten 10", "87730 Bad Grönenbach"];
const signatureContacts = [
  { text: siteConfig.phone, href: siteConfig.phoneHref },
  { text: COURSE_CONTACT_EMAIL, href: "mailto:" + COURSE_CONTACT_EMAIL },
  { text: "www.alltagshilfe-sued.de", href: "https://www.alltagshilfe-sued.de" },
];
export const COURSE_SIGNATURE_TEXT = [
  closingGreeting, signatureName, signatureCompany, "",
  ...signatureAddress, ...signatureContacts.map(({ text }) => text),
].join("\n");
const courseMailLogo = "https://www.alltagshilfe-sued.de/images/orientierungskurs-logo.png";

export function renderCourseSignature(): string {
  return `<p style="margin:0 0 10px;">${escapeHtml(closingGreeting)}</p>
    <p style="margin:0 0 12px;"><strong>${escapeHtml(signatureName)}</strong><br>${escapeHtml(signatureCompany)}</p>
    <p style="margin:12px 0 0; color:#465c63; font-size:14px; line-height:1.6; overflow-wrap:anywhere;">
      ${signatureAddress.map(escapeHtml).join("<br>")}<br>
      ${signatureContacts.map(({ text, href }) =>
        `<a href="${escapeEmailHrefAttr(href)}" style="color:#0f4f68; word-break:break-word;">${escapeHtml(text)}</a>`,
      ).join("<br>")}
    </p>`;
}

export function renderCourseLetter(subject: string, content: string): string {
  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0; background-color:#ffffff;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff">
    <tr><td align="center" style="padding:16px 10px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f8fbfc" style="max-width:630px; border:1px solid #d3e2e8; background-color:#f8fbfc;">
        <tr><td align="left" style="padding:27px 24px; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.6; color:#25343c;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td style="padding:0 0 15px; border-bottom:1px solid #0f4f68;">
              <img src="${courseMailLogo}" alt="${escapeHtml(signatureCompany)}" width="106" height="35" style="display:block; width:106px; height:auto; max-width:100%; border:0;">
            </td></tr>
            <tr><td style="padding-top:21px; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.6; color:#25343c;">
              ${content}
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function renderCourseParagraphs(text: string): string {
  return text.split(/\r?\n\r?\n/).filter(Boolean)
    .map((paragraph) => `<p style="margin:0 0 16px;">${escapeHtml(paragraph).replace(/\r?\n/g, "<br>")}</p>`).join("");
}

export function renderCourseButton({ href, label }: MailLink): string {
  return `<a href="${escapeEmailHrefAttr(href)}" style="display:inline-block; padding:10px 15px; border:1px solid #0F4F68; border-radius:6px; background-color:#0F4F68; color:#ffffff; font-weight:bold; text-decoration:none;">${escapeHtml(label)}</a>`;
}

export function renderCourseNotification(options: {
  subject: string;
  headline: string;
  message: string;
  rows: EmailDetailRow[];
  afterRows?: string;
  closingMessage?: string;
  links?: MailLink[];
  cancellationLink?: MailLink;
  calendarLinks?: MailLink[];
  qrCodeCid?: string;
}): string {
  const { subject, headline, message, rows, afterRows, closingMessage, links = [], cancellationLink, calendarLinks, qrCodeCid } = options;
  const details = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed; margin:0 0 20px;">
        ${rows.map(({ label, value }) => `<tr>
          <td valign="top" width="35%" style="padding:7px 12px 7px 0; border-bottom:1px solid #e3ecee; color:#193c4a; font-weight:bold;">
            ${escapeHtml(label)}
          </td>
          <td valign="top" style="padding:7px 0; border-bottom:1px solid #e3ecee; overflow-wrap:anywhere; word-wrap:break-word;">
            ${escapeHtml(value).replace(/\r?\n/g, "<br>")}
          </td>
        </tr>`).join("")}
      </table>`
    : "";
  const renderedLinks = links.map((link) =>
    `<p style="margin:0 0 8px;">${renderCourseButton(link)}</p>
       <p style="margin:0 0 18px; font-size:13px; color:#546871;">
         Direktlink<br><a href="${escapeEmailHrefAttr(link.href)}" style="color:#0f4f68; word-break:break-all;">${escapeHtml(link.href)}</a>
       </p>`,
  ).join("");
  const qrCode = qrCodeCid
    ? `<img src="cid:${escapeHtml(qrCodeCid)}" width="140" height="140" alt="QR-Code zur Kursanmeldung" style="display:block; margin:0 0 16px; border:0;">`
    : "";
  const calendar = calendarLinks?.length
    ? `<div style="margin:0 0 20px;">
        <p style="margin:0 0 4px;"><strong>Zum Kalender hinzufügen</strong></p>
        ${calendarLinks.map(({ href, label }) =>
          `<a href="${escapeEmailHrefAttr(href)}" style="display:inline-block; padding:5px 0; margin-right:14px; color:#0f4f68;">${escapeHtml(label)}</a>`,
        ).join("\n")}
      </div>`
    : "";

  return renderCourseLetter(subject, `
    <h1 style="margin:0 0 20px; color:#143844; font-size:24px; line-height:1.25;">${escapeHtml(headline)}</h1>
    <h2 style="margin:0 0 20px; color:#0f4f68; font-size:16px; line-height:1.5; font-weight:normal;">${escapeHtml(COURSE_SUBTITLE)}</h2>
    ${renderCourseParagraphs(message)}
    ${details}
    ${afterRows ? renderCourseParagraphs(afterRows) : ""}
    ${renderedLinks}
    ${cancellationLink ? `<p style="margin:0 0 18px;">${renderCourseButton(cancellationLink)}</p>` : ""}
    ${qrCode}
    ${calendar}
    ${closingMessage ? renderCourseParagraphs(closingMessage) : ""}
    ${renderCourseSignature()}`);
}
