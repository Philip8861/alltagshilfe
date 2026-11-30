import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { escapeHtml } from "@/lib/email/branded-html";
import { COURSE_TITLE } from "@/lib/orientierungskurs/title";
import { rateLimitWithConfig } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/security";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/service";

const invalidLink = "Dieser Abmeldelink ist ungültig. Bitte öffnen Sie den Link aus Ihrer Teilnahmebestätigung.";
const prepareForm = `
  const code = window.location.hash.slice(1);
  if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code)) {
    document.getElementById("code").value = code;
    document.getElementById("confirm").disabled = false;
  } else {
    document.getElementById("invalid-link").hidden = false;
  }
`;
const scriptHash = createHash("sha256").update(prepareForm).digest("base64");

function page({ status = 200, message, confirmed = false, showForm = false, code }: {
  status?: number; message?: string; confirmed?: boolean; showForm?: boolean; code?: string;
}) {
  const title = confirmed ? "Teilnahme abgesagt" : "Teilnahme absagen";
  const form = showForm ? `
    <form action="/orientierungskurs/abmelden" method="post">
      <input type="hidden" name="code" id="code" value="${escapeHtml(code ?? "")}">
      <p>Mit der Bestätigung geben Sie Ihren Platz im Kurs „${escapeHtml(COURSE_TITLE)}“ frei.</p>
      <button id="confirm" type="submit"${code ? "" : " disabled"}>Absage bestätigen</button>
    </form>
    <p hidden id="invalid-link" role="alert">${escapeHtml(invalidLink)}</p>
    ${code ? "" : `<script>${prepareForm}</script>`}` : "";
  return new Response(`<!doctype html>
    <html lang="de">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="robots" content="noindex, nofollow">
        <meta name="referrer" content="no-referrer">
        <title>${title} | Alltagshilfe-Süd</title>
        <style>
          body { margin: 0; padding: 32px 16px; background: #eff7f8; color: #123947; font: 16px/1.6 system-ui, sans-serif; }
          main { box-sizing: border-box; max-width: 560px; margin: 0 auto; padding: clamp(20px, 5vw, 36px);
            border: 1px solid #cfe2e7; border-radius: 16px; background: #fff; }
          h1 { margin: 8px 0 12px; font-size: clamp(25px, 6vw, 34px); line-height: 1.2; }
          p { margin: 0 0 16px; } .brand { font-weight: 700; color: #0f4f68; }
          button { min-height: 44px; padding: 10px 18px; border: 1px solid #df9e66; border-radius: 10px;
            background: #ffdfc0; color: #50270e; font: inherit; font-weight: 700; cursor: pointer; }
          button:disabled { opacity: 0.55; cursor: default; }
          :focus-visible { outline: 2px solid #0f4f68; outline-offset: 3px; }
          [role=alert] { color: #912c2c; } #invalid-link { margin: 16px 0 0; }
        </style>
      </head>
      <body><main>
        <div class="brand">Alltagshilfe-Süd</div>
        <h1>${title}</h1>
        ${message ? `<p role="${confirmed ? "status" : "alert"}">${escapeHtml(message)}</p>` : ""}
        ${form}
      </main></body>
    </html>`, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": `default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
    },
  });
}

// Die eigenständige Seite lädt keine Analyseskripte, damit der private Link im Browser bleibt.
export function GET() {
  return page({ showForm: true });
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return page({ status: 400, message: invalidLink });
  }
  const body = await request.text();
  const link = z.string().uuid().safeParse(body.length <= 100 && new URLSearchParams(body).get("code"));
  if (!link.success) return page({ status: 400, message: invalidLink });
  if (!rateLimitWithConfig("course-cancel:" + await getClientIp(), 60, 60_000).success) {
    return page({ status: 429, message: "Zu viele Versuche. Bitte versuchen Sie es in einer Minute erneut.", showForm: true, code: link.data });
  }
  const client = createSupabaseServiceRoleClient();
  const result = client && await client.rpc("orientierungskurs_cancel_participation", { code: link.data });
  if (!result || result.error) {
    return page({ status: 503, message: "Die Abmeldung konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut.",
      showForm: true, code: link.data });
  }
  if (result.data === "missing") return page({ status: 404, message: invalidLink });
  if (result.data !== "cancelled") return page({ status: 409, message: "Die Abmeldung ist für diesen Kurs nicht mehr möglich." });

  revalidatePath("/partner/pflegekurse");
  revalidatePath("/partner/admin/pflegekurse");
  return page({ confirmed: true, message: "Sie sind vom Orientierungskurs abgemeldet. Vielen Dank für Ihre Rückmeldung." });
}
