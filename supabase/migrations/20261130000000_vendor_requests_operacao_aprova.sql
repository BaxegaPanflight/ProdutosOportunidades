-- Operação também passa a aprovar/reprovar os cadastros de produtos dos vendedores
-- e a ver todos os cadastros na tela de Aprovação.

create or replace function public.tg_vendor_requests_guard()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  v_reviewer boolean := public.has_role('diretoria', 'supervisao', 'operacao');
begin
  if tg_op = 'INSERT' then
    -- todo cadastro novo entra pendente, em nome de quem está logado
    new.seller_id    := coalesce(auth.uid(), new.seller_id);
    new.status       := 'pendente';
    new.reviewed_by  := null;
    new.reviewed_at  := null;
    new.review_notes := null;
    return new;
  end if;

  if new.status is distinct from old.status then
    if not v_reviewer then
      raise exception 'Você não tem permissão para aprovar/reprovar.' using errcode = '42501';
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

drop policy if exists vendor_requests_select on public.vendor_product_requests;
create policy vendor_requests_select on public.vendor_product_requests
  for select to authenticated
  using (public.is_member() and (seller_id = (select auth.uid()) or public.has_role('diretoria', 'supervisao', 'operacao')));

drop policy if exists vendor_requests_update on public.vendor_product_requests;
create policy vendor_requests_update on public.vendor_product_requests
  for update to authenticated
  using (public.is_member() and (seller_id = (select auth.uid()) or public.has_role('diretoria', 'supervisao', 'operacao')))
  with check (public.is_member() and (seller_id = (select auth.uid()) or public.has_role('diretoria', 'supervisao', 'operacao')));

comment on table public.vendor_product_requests is
  'Cadastro de produtos feito pelo vendedor. Entra como pendente; Diretoria, Supervisão ou Operação aprova ou reprova.';
