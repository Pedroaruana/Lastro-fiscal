-- Dados do escritório informados no cadastro.
alter table offices add column cnpj text not null default '';
grant update (name, cnpj) on offices to lastro_app;
