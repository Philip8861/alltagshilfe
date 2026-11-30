alter table public.orientierungskurs_bookings
  drop constraint orientierungskurs_room_rental_check,
  add constraint orientierungskurs_room_rental_check check (
    (rent_iban is null and rent_bank is null)
    or (
      rent_iban is not null and rent_iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'
      and rent_bank is not null and char_length(btrim(rent_bank)) between 1 and 120
    )
  );
