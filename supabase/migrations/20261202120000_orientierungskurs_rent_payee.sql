alter table public.orientierungskurs_bookings
  add column rent_payee text,
  add constraint orientierungskurs_rent_payee_check check (
    rent_payee is null or (
      rent_iban is not null and char_length(btrim(rent_payee)) between 1 and 160
    )
  );
