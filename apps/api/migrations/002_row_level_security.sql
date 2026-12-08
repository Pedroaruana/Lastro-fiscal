-- A API conecta como lastro_app: sem superusuário e sem BYPASSRLS.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'lastro_app') then
    -- Sem login aqui: a senha vem do ambiente e é definida pelo script de migração.
    create role lastro_app nologin;
  end if;
end $$;

-- Escritório da requisição, definido com set_config(..., true) dentro da transação.
create function current_office() returns uuid
  language sql stable
  as $$ select nullif(current_setting('app.office_id', true), '')::uuid $$;

alter table offices enable row level security;
alter table companies enable row level security;
alter table documents enable row level security;
alter table bank_transactions enable row level security;
alter table audit_events enable row level security;

create policy tenant on offices using (id = current_office());
create policy tenant on companies using (office_id = current_office()) with check (office_id = current_office());
create policy tenant on documents using (office_id = current_office()) with check (office_id = current_office());
create policy tenant on bank_transactions using (office_id = current_office()) with check (office_id = current_office());
create policy tenant on audit_events using (office_id = current_office()) with check (office_id = current_office());

-- Única porta para descobrir o escritório antes de haver contexto: recebe o hash da chave.
create function office_by_api_key(key_hash text) returns uuid
  language sql stable security definer set search_path = public
  as $$ select id from offices where api_key_hash = key_hash $$;

revoke all on function office_by_api_key(text) from public;

grant usage on schema public to lastro_app;
grant select on offices to lastro_app;
grant select, insert, update, delete on companies, documents, bank_transactions to lastro_app;
-- Auditoria é só de inclusão: nem a API consegue alterar ou apagar o histórico.
grant select, insert on audit_events to lastro_app;
grant execute on function office_by_api_key(text), current_office() to lastro_app;
