-- Category for car-wash hall equipment (svängarmar, pistoler, skumlansar ...).
-- Products in it are shown on /tvatthallsutrustning and are sold on quote:
-- the shop shows "Offert" instead of a price and a buy button.
-- Run once in the Supabase SQL Editor. Safe to run again.

insert into categories (id, name, sort_order)
values ('tvatthall', 'Tvätthallsutrustning', 90)
on conflict (id) do nothing;
