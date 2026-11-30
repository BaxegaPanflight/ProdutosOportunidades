-- Pesquisa na internet pelo OEM de cada cadastro de produtos do vendedor.
-- Uma linha por pesquisa (status, resumo, custo) e uma linha por página encontrada (até 10).
-- Gravadas pelo sistema logo após o cadastro; na tela ninguém edita.

create type public.web_search_status as enum ('buscando', 'concluida', 'sem_resultado', 'erro');
create type public.web_result_relevance as enum ('exato', 'provavel', 'incerto');

create table public.vendor_request_web_searches (
  id             uuid primary key default gen_random_uuid(),
  request_id     uuid not null references public.vendor_product_requests (id) on delete cascade,
  oem            text not null,
  status         public.web_search_status not null default 'buscando',
  summary        text,
  error_message  text,
  cost_usd       numeric(10,4),
  created_by     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  finished_at    timestamptz
);
create index vendor_request_web_searches_request_idx on public.vendor_request_web_searches (request_id, created_at desc);
comment on table public.vendor_request_web_searches is 'Pesquisas na internet pelo OEM de um cadastro do vendedor.';

create table public.vendor_request_web_results (
  id          uuid primary key default gen_random_uuid(),
  search_id   uuid not null references public.vendor_request_web_searches (id) on delete cascade,
  position    smallint not null default 0,
  url         text not null,
  site        text,
  title       text,
  snippet     text,
  data        jsonb not null default '{}'::jsonb,  -- descricao, marca, aplicacao, equivalentes, preco, moeda, foto
  relevance   public.web_result_relevance not null default 'incerto',
  found_at    timestamptz not null default now()
);
create index vendor_request_web_results_search_idx on public.vendor_request_web_results (search_id, position);
comment on table public.vendor_request_web_results is 'Páginas encontradas na pesquisa (URL + dados extraídos).';

-- RLS: quem vê o cadastro vê (e o sistema grava, em nome do usuário) as pesquisas dele.
alter table public.vendor_request_web_searches enable row level security;
alter table public.vendor_request_web_results  enable row level security;

create policy web_searches_select on public.vendor_request_web_searches
  for select to authenticated
  using (exists (select 1 from public.vendor_product_requests r where r.id = request_id));
create policy web_searches_insert on public.vendor_request_web_searches
  for insert to authenticated
  with check (exists (select 1 from public.vendor_product_requests r where r.id = request_id));
create policy web_searches_update on public.vendor_request_web_searches
  for update to authenticated
  using (exists (select 1 from public.vendor_product_requests r where r.id = request_id))
  with check (exists (select 1 from public.vendor_product_requests r where r.id = request_id));

create policy web_results_select on public.vendor_request_web_results
  for select to authenticated
  using (exists (select 1 from public.vendor_request_web_searches s where s.id = search_id));
create policy web_results_insert on public.vendor_request_web_results
  for insert to authenticated
  with check (exists (select 1 from public.vendor_request_web_searches s where s.id = search_id));

grant select, insert, update on public.vendor_request_web_searches to authenticated;
grant select, insert on public.vendor_request_web_results to authenticated;
