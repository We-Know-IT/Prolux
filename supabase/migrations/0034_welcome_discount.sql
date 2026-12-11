-- Welcome discount: 10 % on a customer's first order.
--   * welcome_discount_percent() holds the percentage in one place. The webshop
--     reads it to know whether to show the offer; change the number here (0
--     turns the offer off everywhere).
--   * place_order gives the discount when the customer has no earlier order
--     (cancelled orders, drafts and quotes do not count) and is on the Standard
--     price list. Customers with price list A, B or C already have their
--     negotiated discount and do not get it on top. It does not stack with a
--     campaign code: the larger of the two applies.
--   * Everything else in place_order is as in 0032. Nobody's role is changed.
-- Run once in the Supabase SQL Editor, after 0032. Safe to run again.

create or replace function welcome_discount_percent() returns numeric
language sql stable as $$ select 10::numeric $$;

grant execute on function welcome_discount_percent() to anon, authenticated;

create or replace function place_order(
  p_items jsonb, p_delivery jsonb default '{}'::jsonb,
  p_campaign_code text default null, p_dry_run boolean default false,
  p_customer_id text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_customer_id text;
  v_pl          text := 'Standard';
  v_disc        numeric;
  v_item        jsonb;
  v_qty         int;
  v_list        numeric;
  v_active      boolean;
  v_subtotal    numeric := 0;
  v_discount    numeric := 0;
  v_after       numeric;
  v_code        text := upper(nullif(trim(coalesce(p_campaign_code, '')), ''));
  v_camp        campaigns%rowtype;
  v_order_id    text;
  v_order_nr    bigint;
  d             jsonb := coalesce(p_delivery, '{}'::jsonb);
  v_guest       boolean := auth.uid() is null;
  v_headers     jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_ip          text;
  v_email       text := lower(nullif(trim(coalesce(p_delivery ->> 'email', '')), ''));
  -- Only staff may order for someone else; from anyone else the id is ignored.
  v_welcome_pct numeric := welcome_discount_percent();
  v_welcome     numeric := 0;
  v_for_customer boolean := nullif(trim(coalesce(p_customer_id, '')), '') is not null and is_staff();
begin
  if v_for_customer then
    -- Staff ordering for a customer: that customer's card and price list.
    select c.id::text, coalesce(c.price_list_id, 'Standard') into v_customer_id, v_pl
      from customers c where c.id::text = p_customer_id;
    if v_customer_id is null then raise exception 'Kunden finns inte'; end if;
  else
    select c.id::text, coalesce(c.price_list_id, 'Standard') into v_customer_id, v_pl
      from customers c where auth.uid() is not null and c.auth_user_id = auth.uid() limit 1;
  end if;
  v_pl   := coalesce(v_pl, 'Standard');
  v_disc := case v_pl when 'A' then 0.40 when 'B' then 0.30 when 'C' then 0.20 else 0 end;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Varukorgen är tom';
  end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'För många rader i varukorgen'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := case when (v_item ->> 'qty') ~ '^\d{1,4}$' then (v_item ->> 'qty')::int end;
    if v_qty is null or v_qty < 1 then raise exception 'Ogiltigt antal'; end if;
    select p.list_price, coalesce(p.active, true) into v_list, v_active
      from products p where p.id::text = v_item ->> 'product_id';
    if v_list is null or not v_active then raise exception 'En produkt i varukorgen finns inte längre'; end if;
    v_subtotal := v_subtotal + round(v_list * (1 - v_disc)) * v_qty;
  end loop;

  if v_code is not null then
    select * into v_camp from campaigns
     where upper(code) = v_code and coalesce(active, true)
       and (valid_from is null or valid_from::date <= current_date)
       and (valid_to is null or valid_to::date >= current_date)
       and (max_uses is null or coalesce(used_count, 0) < max_uses);
    if not found then raise exception 'Kampanjkoden är ogiltig eller har gått ut'; end if;
    if v_subtotal < coalesce(v_camp.min_order_amount, 0) then
      raise exception 'Minsta ordervärde för kampanjkoden är % kr', v_camp.min_order_amount;
    end if;
    v_discount := least(v_subtotal, case when v_camp.discount_type = 'percent'
                                         then round(v_subtotal * v_camp.discount_value / 100.0)
                                         else v_camp.discount_value end);
  end if;
  -- Welcome discount on the customer's first order (standard price list only).
  -- It does not stack with a campaign code: the larger of the two applies.
  if v_customer_id is not null and v_pl = 'Standard' and v_welcome_pct > 0
     and not exists (select 1 from orders o
                      where o.customer_id::text = v_customer_id
                        and coalesce(o.status, '') not in ('cancelled', 'draft', 'quote')) then
    v_welcome := round(v_subtotal * v_welcome_pct / 100.0);
    if v_welcome > v_discount then
      v_discount := v_welcome; v_code := null;
    else
      v_welcome := 0;
    end if;
  end if;
  v_after := v_subtotal - v_discount;

  if p_dry_run then
    return jsonb_build_object('price_list', v_pl, 'subtotal', v_subtotal, 'discount', v_discount,
      'welcome', v_welcome > 0,
      'vat', round(v_after * 0.25), 'total', v_after + round(v_after * 0.25));
  end if;

  if nullif(trim(d ->> 'company'), '') is null or nullif(trim(d ->> 'contact_name'), '') is null
     or nullif(trim(d ->> 'email'), '') is null or nullif(trim(d ->> 'address'), '') is null
     or nullif(trim(d ->> 'city'), '') is null then
    raise exception 'Fyll i företag, kontaktperson, e-post, adress och ort';
  end if;

  -- Spam protection (see header).
  if nullif(trim(coalesce(d ->> 'website', '')), '') is not null then
    raise exception 'Beställningen kunde inte skickas';     -- honeypot filled in: a bot
  end if;
  v_ip := nullif(trim(split_part(coalesce(v_headers ->> 'cf-connecting-ip', v_headers ->> 'x-real-ip',
                                          v_headers ->> 'x-forwarded-for', ''), ',', 1)), '');
  if v_guest then
    if v_after + round(v_after * 0.25) > 100000 then
      raise exception 'Större beställningar kräver ett företagskonto. Skapa konto eller kontakta oss.';
    end if;
    if v_ip is not null and (select count(*) from order_guard_log
          where ip = v_ip and created_at > now() - interval '1 hour') >= 3
       or (select count(*) from order_guard_log
          where email = v_email and guest and created_at > now() - interval '24 hours') >= 3
       or (select count(*) from order_guard_log
          where guest and created_at > now() - interval '1 hour') >= 20 then
      raise exception 'För många beställningar på kort tid. Försök igen senare eller kontakta oss.';
    end if;
  elsif (select count(*) from order_guard_log
          where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'För många beställningar på kort tid. Försök igen senare eller kontakta oss.';
  end if;
  insert into order_guard_log (ip, email, user_id, guest) values (v_ip, v_email, auth.uid(), v_guest);

  if v_code is not null then
    update campaigns set used_count = coalesce(used_count, 0) + 1 where id = v_camp.id;
  end if;

  insert into orders (customer_id, price_list_id, status, delivery_name, delivery_address, delivery_city,
                      notes, subtotal, vat_amount, total)
  values (
    (select c.id from customers c where c.id::text = v_customer_id),
    v_pl, 'pending',
    left(trim(d ->> 'company'), 200),
    left(trim(d ->> 'address'), 300),
    left(trim(d ->> 'city'), 100),
    left(concat_ws(E'\n',
      case when v_guest then 'GÄSTORDER – verifiera kunden innan leverans' end,
      case when v_for_customer then 'Lagd av personal i webbshoppen: ' || coalesce(auth.jwt() ->> 'email', '') end,
      'Betalning: Faktura',
      'Kontakt: ' || nullif(trim(d ->> 'contact_name'), ''),
      'E-post: '  || nullif(trim(d ->> 'email'), ''),
      'Telefon: ' || nullif(trim(d ->> 'phone'), ''),
      'Org.nr: '  || nullif(trim(d ->> 'org_nr'), ''),
      'Postnummer: ' || nullif(trim(d ->> 'zip'), ''),
      'Er referens: ' || nullif(trim(d ->> 'reference'), ''),
      'Faktura-e-post: ' || nullif(trim(d ->> 'invoice_email'), ''),
      case when v_code is not null then 'Kampanjkod: ' || v_code || ' (−' || v_discount || ' kr)' end,
      case when v_welcome > 0 then 'Välkomstrabatt ' || v_welcome_pct || ' % (−' || v_welcome || ' kr)' end,
      'Meddelande: ' || nullif(trim(d ->> 'message'), '')), 2000),
    v_after, round(v_after * 0.25), v_after + round(v_after * 0.25))
  returning id::text, order_nr into v_order_id, v_order_nr;

  insert into order_items (order_id, product_id, product_name, product_sku, qty, unit_price, list_price, total_price)
  select o.id, p.id, p.name, p.sku, (i ->> 'qty')::int,
         round(p.list_price * (1 - v_disc)), p.list_price, round(p.list_price * (1 - v_disc)) * (i ->> 'qty')::int
    from jsonb_array_elements(p_items) i
    join products p on p.id::text = i ->> 'product_id'
    join orders o on o.id::text = v_order_id;

  return jsonb_build_object('order_nr', v_order_nr, 'subtotal', v_after, 'discount', v_discount,
    'welcome', v_welcome > 0,
    'vat', round(v_after * 0.25), 'total', v_after + round(v_after * 0.25));
end; $$;

revoke all on function place_order(jsonb, jsonb, text, boolean, text) from public;
revoke all on function place_order(jsonb, jsonb, text, boolean, text) from anon;
grant execute on function place_order(jsonb, jsonb, text, boolean, text) to authenticated;

notify pgrst, 'reload schema';
