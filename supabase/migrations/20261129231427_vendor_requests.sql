-- Cadastro de produtos Vendedor + Aprovação de produtos
-- O vendedor cadastra um produto (entra como 'pendente').
-- Diretoria/Supervisão aprovam ou reprovam no menu "Aprovação de produtos".

create type public.vendor_request_status as enum ('pendente', 'aprovado', 'reprovado');

create table public.vendor_product_requests (
  id                              uuid primary key default gen_random_uuid(),
  -- obrigatórios
  oem                             text    not null check (btrim(oem) <> ''),
  quantity                        numeric not null check (quantity > 0),
  customer_id                     uuid    not null references public.customers (id) on delete restrict,
  contact                         text    not null check (btrim(contact) <> ''),
  -- opcionais
  description                     text,
  brand                           text,
  segment_id                      uuid references public.segments (id) on delete set null,
  similar_product_pa              text,                                   -- Produto Similar (PA)
  application                     text,
  request_date                    date not null default (now() at time zone 'America/Sao_Paulo')::date,
  seller_id                       uuid references public.profiles (id) on delete set null default auth.uid(),
  -- preços (R$)
  price_competitor_reseller       numeric(14,2) check (price_competitor_reseller >= 0),     -- Concorrente - Revenda Paga
  price_competitor_consumer       numeric(14,2) check (price_competitor_consumer >= 0),     -- Concorrente - Consumidor Paga
  price_original_reseller         numeric(14,2) check (price_original_reseller >= 0),       -- Original - Revenda Paga
  price_original_consumer_list    numeric(14,2) check (price_original_consumer_list >= 0),  -- Original - Consumidor Paga - Lista
  price_original_consumer_fleet   numeric(14,2) check (price_original_consumer_fleet >= 0), -- Original - Consumidor Paga - Frotista
  notes                           text,                                   -- Observação (texto livre)
  -- aprovação
  status                          public.vendor_request_status not null default 'pendente',
  reviewed_by                     uuid references public.profiles (id) on delete set null,
  reviewed_at                     timestamptz,
  review_notes                    text,
  created_at                      timestamptz not null default now(),
  created_by                      uuid default auth.uid(),
  updated_at                      timestamptz not null default now(),
  updated_by                      uuid
);

comment on table public.vendor_product_requests is
  'Cadastro de produtos feito pelo vendedor. Entra como pendente; Diretoria/Supervisão aprova ou reprova.';

create index vendor_product_requests_status_idx   on public.vendor_product_requests (status, request_date desc);
create index vendor_product_requests_seller_idx   on public.vendor_product_requests (seller_id);
create index vendor_product_requests_customer_idx on public.vendor_product_requests (customer_id);
create index vendor_product_requests_segment_idx  on public.vendor_product_requests (segment_id);
create index vendor_product_requests_oem_idx      on public.vendor_product_requests (public.norm_code(oem));

-- Regras: só Diretoria/Supervisão mudam o status; vendedor só edita enquanto pendente.
create or replace function public.tg_vendor_requests_guard()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  v_reviewer boolean := public.has_role('diretoria', 'supervisao');
begin
  if tg_op = 'INSERT' then
    if not v_reviewer then
      new.status       := 'pendente';
      new.seller_id    := auth.uid();
    end if;
    new.reviewed_by  := null;
    new.reviewed_at  := null;
    new.review_notes := null;
    if new.status <> 'pendente' then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if not v_reviewer then
      raise exception 'Somente Diretoria ou Supervisão podem aprovar/reprovar.' using errcode = '42501';
    end if;
    if new.status = 'pendente' then
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  elsif not v_reviewer then
    if old.status <> 'pendente' then
      raise exception 'Cadastro já analisado não pode ser alterado pelo vendedor.' using errcode = '42501';
    end if;
    new.seller_id    := old.seller_id;
    new.reviewed_by  := old.reviewed_by;
    new.reviewed_at  := old.reviewed_at;
    new.review_notes := old.review_notes;
  end if;
  return new;
end $$;

create trigger guard      before insert or update on public.vendor_product_requests
  for each row execute function public.tg_vendor_requests_guard();
create trigger set_updated before update on public.vendor_product_requests
  for each row execute function public.tg_set_updated();
create trigger audit      after insert or update or delete on public.vendor_product_requests
  for each row execute function public.tg_audit();

-- RLS: vendedor (Operação) vê e edita só os seus; Diretoria/Supervisão veem todos.
alter table public.vendor_product_requests enable row level security;

create policy vendor_requests_select on public.vendor_product_requests
  for select to authenticated
  using (public.is_member() and (seller_id = (select auth.uid()) or public.has_role('diretoria', 'supervisao')));

create policy vendor_requests_insert on public.vendor_product_requests
  for insert to authenticated
  with check (public.is_member());

create policy vendor_requests_update on public.vendor_product_requests
  for update to authenticated
  using (public.is_member() and (seller_id = (select auth.uid()) or public.has_role('diretoria', 'supervisao')))
  with check (public.is_member() and (seller_id = (select auth.uid()) or public.has_role('diretoria', 'supervisao')));

create policy vendor_requests_delete on public.vendor_product_requests
  for delete to authenticated
  using (
    public.has_role('diretoria', 'supervisao')
    or (seller_id = (select auth.uid()) and status = 'pendente')
  );

grant select, insert, update, delete on public.vendor_product_requests to authenticated;
