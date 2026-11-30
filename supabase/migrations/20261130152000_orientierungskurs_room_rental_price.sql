alter table public.orientierungskurs_bookings
  add column rent_net_cents integer,
  add constraint orientierungskurs_room_rental_price_check check (
    rent_net_cents is null or (rent_iban is not null and rent_net_cents > 0)
  );
