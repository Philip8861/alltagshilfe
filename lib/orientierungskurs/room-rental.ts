const ROOM_RENTAL_TOTAL_CENTS = 8000;
const ROOM_RENTAL_VAT_PERCENT = 19;
const euro = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatPrice = (cents: number) => euro.format(cents / 100) + " €";
const netCents = Math.round(ROOM_RENTAL_TOTAL_CENTS * 100 / (100 + ROOM_RENTAL_VAT_PERCENT));

export const ROOM_RENTAL_PRICE = formatPrice(ROOM_RENTAL_TOTAL_CENTS);
export const ROOM_RENTAL_NET = formatPrice(netCents);
export const ROOM_RENTAL_VAT = formatPrice(ROOM_RENTAL_TOTAL_CENTS - netCents);
export const ROOM_RENTAL_SERVICE = "Bestuhlter Seminarraum halbtags";
export const ROOM_RENTAL_VAT_TREATMENTS = ["standard", "no-display", "pending"] as const;

export type RoomRentalVatTreatment = typeof ROOM_RENTAL_VAT_TREATMENTS[number];
export type CourseRoomRental = { iban: string; bank: string; vatTreatment?: RoomRentalVatTreatment };

export function normalizeGermanIban(value: string): string {
  return value.replace(/[\s\u200b]/gu, "").toUpperCase();
}

export function isGermanIban(value: string): boolean {
  if (!/^DE\d{20}$/.test(value)) return false;
  const digits = value.slice(4) + "1314" + value.slice(2, 4);
  let remainder = 0;
  for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}
