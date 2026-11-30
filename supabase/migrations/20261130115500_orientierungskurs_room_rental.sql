alter table public.orientierungskurs_bookings
  add column rent_iban text,
  add column rent_bank text,
  add constraint orientierungskurs_room_rental_check check (
    (rent_iban is null and rent_bank is null) or
    (rent_iban is not null and rent_iban ~ '^DE[0-9]{20}$' and
      rent_bank is not null and char_length(btrim(rent_bank)) between 1 and 120)
  );
