\set ON_ERROR_STOP 1
-- Cadastro de produtos Vendedor + Aprovação (roda depois de 10_behavior.sql:
-- ...001 diretoria, ...002 operação, ...003 supervisão, todos ativos)
create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false); $$;

set role authenticated;
-- vendedor (operação) cadastra; tentar já mandar aprovado ou em nome de outro não funciona
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
insert into public.vendor_product_requests (oem, quantity, customer_id, contact, status, seller_id, price_original_consumer_list)
values ('RE-12345', 50, public.ensure_customer('Agro Vendedor'), 'Maria', 'aprovado',
        '00000000-0000-0000-0000-000000000003', 1234.5);
do $$ begin
  if (select status from public.vendor_product_requests where oem='RE-12345') <> 'pendente' then raise exception 'FALHOU: entrou aprovado'; end if;
  if (select seller_id from public.vendor_product_requests where oem='RE-12345') <> auth.uid() then raise exception 'FALHOU: vendedor'; end if;
end $$;
-- obrigatórios
do $$ begin
  begin insert into public.vendor_product_requests (oem, quantity, customer_id, contact)
        values (' ', 1, public.ensure_customer('Agro Vendedor'), 'x'); raise exception 'FALHOU';
  exception when check_violation then raise notice 'ok OEM obrigatório'; end;
  begin insert into public.vendor_product_requests (oem, quantity, customer_id, contact)
        values ('X', 0, public.ensure_customer('Agro Vendedor'), 'x'); raise exception 'FALHOU';
  exception when check_violation then raise notice 'ok quantidade > 0'; end;
end $$;
-- vendedor edita enquanto pendente
update public.vendor_product_requests set contact='Maria Souza' where oem='RE-12345';

-- supervisão cadastra; operação vê o cadastro dela e aprova
select pg_temp.as_user('00000000-0000-0000-0000-000000000003');
insert into public.vendor_product_requests (oem, quantity, customer_id, contact)
values ('SUP-1', 5, public.ensure_customer('Agro Vendedor'), 'João');
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
do $$ begin
  if (select count(*) from public.vendor_product_requests) <> 2 then raise exception 'FALHOU: operação não vê todos'; end if;
end $$;
update public.vendor_product_requests set status='aprovado', review_notes='ok' where oem='SUP-1';
do $$ begin
  if (select reviewed_by from public.vendor_product_requests where oem='SUP-1') <> auth.uid() then raise exception 'FALHOU: aprovador operação'; end if;
end $$;

-- supervisão aprova
select pg_temp.as_user('00000000-0000-0000-0000-000000000003');
update public.vendor_product_requests set status='aprovado', review_notes='ok' where oem='RE-12345';
do $$ begin
  if (select reviewed_by from public.vendor_product_requests where oem='RE-12345') <> auth.uid() then raise exception 'FALHOU: aprovador'; end if;
end $$;

-- operação não exclui cadastro já aprovado
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
delete from public.vendor_product_requests;
do $$ begin
  if (select count(*) from public.vendor_product_requests) <> 2 then raise exception 'FALHOU: excluiu aprovado'; end if;
end $$;
reset role;
select oem, status, contact, review_notes from public.vendor_product_requests order by oem;
select action, changed_fields from public.audit_log where table_name='vendor_product_requests' order by id;
