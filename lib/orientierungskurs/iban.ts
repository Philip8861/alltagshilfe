// National IBAN formats in the SWIFT ISO 13616 registry (release 103).
const ibanFormats: Partial<Record<string, readonly [length: number, bban: RegExp]>> = {
  AD: [24, /^\d{8}[A-Z0-9]{12}$/],
  AL: [28, /^\d{8}[A-Z0-9]{16}$/],
  AT: [20, /^\d{16}$/],
  AZ: [28, /^[A-Z]{4}[A-Z0-9]{20}$/],
  BA: [20, /^\d{16}$/],
  BE: [16, /^\d{12}$/],
  BG: [22, /^[A-Z]{4}\d{6}[A-Z0-9]{8}$/],
  BY: [28, /^[A-Z0-9]{4}\d{4}[A-Z0-9]{16}$/],
  CH: [21, /^\d{5}[A-Z0-9]{12}$/],
  CY: [28, /^\d{8}[A-Z0-9]{16}$/],
  CZ: [24, /^\d{20}$/],
  DE: [22, /^\d{18}$/],
  DK: [18, /^\d{14}$/],
  EE: [20, /^\d{16}$/],
  ES: [24, /^\d{20}$/],
  FI: [18, /^\d{14}$/],
  FO: [18, /^\d{14}$/],
  FR: [27, /^\d{10}[A-Z0-9]{11}\d{2}$/],
  GB: [22, /^[A-Z]{4}\d{14}$/],
  GE: [22, /^[A-Z]{2}\d{16}$/],
  GI: [23, /^[A-Z]{4}[A-Z0-9]{15}$/],
  GR: [27, /^\d{7}[A-Z0-9]{16}$/],
  HR: [21, /^\d{17}$/],
  HU: [28, /^\d{24}$/],
  IE: [22, /^[A-Z]{4}\d{14}$/],
  IS: [26, /^\d{22}$/],
  IT: [27, /^[A-Z]\d{10}[A-Z0-9]{12}$/],
  LI: [21, /^\d{5}[A-Z0-9]{12}$/],
  LT: [20, /^\d{16}$/],
  LU: [20, /^\d{3}[A-Z0-9]{13}$/],
  LV: [21, /^[A-Z]{4}[A-Z0-9]{13}$/],
  MC: [27, /^\d{10}[A-Z0-9]{11}\d{2}$/],
  MD: [24, /^[A-Z0-9]{20}$/],
  ME: [22, /^\d{18}$/],
  MK: [19, /^\d{3}[A-Z0-9]{10}\d{2}$/],
  MT: [31, /^[A-Z]{4}\d{5}[A-Z0-9]{18}$/],
  NL: [18, /^[A-Z]{4}\d{10}$/],
  NO: [15, /^\d{11}$/],
  PL: [28, /^\d{24}$/],
  PT: [25, /^\d{21}$/],
  RO: [24, /^[A-Z]{4}[A-Z0-9]{16}$/],
  RS: [22, /^\d{18}$/],
  RU: [33, /^\d{14}[A-Z0-9]{15}$/],
  SE: [24, /^\d{20}$/],
  SI: [19, /^\d{15}$/],
  SK: [24, /^\d{20}$/],
  SM: [27, /^[A-Z]\d{10}[A-Z0-9]{12}$/],
  TR: [26, /^\d{6}[A-Z0-9]{16}$/],
  UA: [29, /^\d{6}[A-Z0-9]{19}$/],
  VA: [22, /^\d{18}$/],
  XK: [20, /^\d{16}$/],
};

export function normalizeIban(value: string): string {
  return value.replace(/[\s\u200b]/gu, "").replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

export function roomRentalIbanError(value: string): string | undefined {
  if (!value) return "Bitte geben Sie Ihre IBAN ein.";
  if (!/^[A-Z]{2}\d{2}/.test(value)) {
    return "Bitte geben Sie die IBAN mit zwei Buchstaben und zwei Prüfziffern am Anfang ein.";
  }

  const format = ibanFormats[value.slice(0, 2)];
  if (!format) return "Bitte prüfen Sie die beiden Buchstaben am Anfang Ihrer IBAN.";

  const [length, bban] = format;
  if (value.length !== length) return `Bitte geben Sie Ihre IBAN vollständig mit ${length} Zeichen ein.`;
  if (!bban.test(value.slice(4))) return "Bitte prüfen Sie die Buchstaben und Ziffern Ihrer IBAN.";

  let remainder = 0;
  for (const character of value.slice(4) + value.slice(0, 4)) {
    const code = character.charCodeAt(0);
    const number = code >= 65 ? code - 55 : code - 48;
    remainder = (remainder * (number >= 10 ? 100 : 10) + number) % 97;
  }
  const checkDigits = Number(value.slice(2, 4));
  if (remainder !== 1 || checkDigits < 2 || checkDigits > 98) {
    return "Bitte vergleichen Sie die IBAN mit Ihren Bankunterlagen. Die Prüfziffer stimmt nicht.";
  }
}
