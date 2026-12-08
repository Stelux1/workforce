alter table public.employee_private
  add column if not exists foreign_id_card_number text,
  add column if not exists foreign_id_card_expiry date;

grant select (foreign_id_card_number, foreign_id_card_expiry)
  on public.employee_private to authenticated;
