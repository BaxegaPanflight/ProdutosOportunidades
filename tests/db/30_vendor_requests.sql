\set ON_ERROR_STOP 1
-- Cadastro de produtos Vendedor + Aprovação (roda depois de 10_behavior.sql:
-- ...001 diretoria, ...002 operação, ...003 supervisão, todos ativos)
create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false); $$;

set role authenticated;
-- vendedor (operação) cadastra; tentar já mandar aprovado não funciona
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
insert into public.vendor_product_requests (oem, quantity, customer_id, contact, status, price_original_consumer_list)
values ('RE-12345', 50, public.ensure_customer('Agro Vendedor'), 'Maria', 'aprovado', 1234.5);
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
-- vendedor não aprova
do $$ begin
  begin update public.vendor_product_requests set status='aprovado'; raise exception 'FALHOU';
  exception when insufficient_privilege then raise notice 'ok vendedor não aprova'; end;
end $$;
-- vendedor edita enquanto pendente
update public.vendor_product_requests set contact='Maria Souza' where oem='RE-12345';

-- supervisão vê e aprova
select pg_temp.as_user('00000000-0000-0000-0000-000000000003');
update public.vendor_product_requests set status='aprovado', review_notes='ok' where oem='RE-12345';
do $$ begin
  if (select reviewed_by from public.vendor_product_requests where oem='RE-12345') <> auth.uid() then raise exception 'FALHOU: aprovador'; end if;
end $$;

-- vendedor não altera nem exclui depois de aprovado
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
do $$ begin
  begin update public.vendor_product_requests set contact='x'; raise exception 'FALHOU';
  exception when insufficient_privilege then raise notice 'ok bloqueado após aprovação'; end;
end $$;
delete from public.vendor_product_requests;
do $$ begin
  if (select count(*) from public.vendor_product_requests) <> 1 then raise exception 'FALHOU: excluiu aprovado'; end if;
end $$;
reset role;
select oem, status, contact, review_notes from public.vendor_product_requests;
select action, changed_fields from public.audit_log where table_name='vendor_product_requests' order by id;
