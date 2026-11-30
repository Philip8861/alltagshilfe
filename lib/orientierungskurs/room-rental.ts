export const ROOM_RENTAL_PRICE = "80,00 €";
export const ROOM_RENTAL_SERVICE = "Bestuhlter Seminarraum halbtags";

export type CourseRoomRental = { iban: string; bank: string };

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
