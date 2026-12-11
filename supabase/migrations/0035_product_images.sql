-- 0035: flera produktbilder.
-- image_url är fortfarande huvudbilden (visas i listor, varukorg, mejl).
-- images håller extra bilder i den ordning de ska visas på produktsidan.
-- Idempotent: kan köras flera gånger.

alter table public.products
  add column if not exists images text[] not null default '{}';

comment on column public.products.images is
  'Extra produktbilder (URL:er) utöver huvudbilden i image_url, i visningsordning.';
