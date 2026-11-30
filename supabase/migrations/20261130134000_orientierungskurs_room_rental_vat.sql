alter table public.orientierungskurs_bookings
  add column rent_vat_treatment text,
  add constraint orientierungskurs_room_rental_vat_check check (
    rent_vat_treatment is null or (rent_iban is not null and rent_vat_treatment in ('standard', 'no-display'))
  );
