create table users (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references offices (id) on delete cascade,
  email text not null,
  name text not null,
  password_hash text not null,
  totp_secret text,
  totp_enabled boolean not null default false,
  recovery_hashes text[] not null default '{}',
  created_at timestamptz not null default now()
);
create unique index users_email on users (lower(email));

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  office_id uuid not null references offices (id) on delete cascade,
  mfa_pending boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table users enable row level security;
alter table sessions enable row level security;
create policy tenant on users using (office_id = current_office()) with check (office_id = current_office());
create policy tenant on sessions using (office_id = current_office()) with check (office_id = current_office());
grant select, insert, update on users to lastro_app;
grant select, insert, update, delete on sessions to lastro_app;

-- Antes de autenticar não há escritório no contexto. Estas funções são as únicas portas,
-- e cada uma devolve só o necessário.
create function auth_user_by_email(p_email text)
  returns table (id uuid, office_id uuid, name text, password_hash text, totp_enabled boolean)
  language sql stable security definer set search_path = public
  as $$ select id, office_id, name, password_hash, totp_enabled from users where lower(email) = lower(p_email) $$;

create function auth_session(p_token_hash text)
  returns table (user_id uuid, office_id uuid, mfa_pending boolean)
  language sql stable security definer set search_path = public
  as $$ select user_id, office_id, mfa_pending from sessions where token_hash = p_token_hash and expires_at > now() $$;

create function auth_create_account(p_office text, p_email text, p_name text, p_password_hash text)
  returns table (user_id uuid, office_id uuid)
  language plpgsql security definer set search_path = public
  as $$
  declare new_office uuid; new_user uuid;
  begin
    insert into offices (name, api_key_hash) values (p_office, encode(gen_random_bytes(32), 'hex')) returning id into new_office;
    insert into users (office_id, email, name, password_hash) values (new_office, lower(p_email), p_name, p_password_hash) returning id into new_user;
    return query select new_user, new_office;
  end $$;

revoke all on function auth_user_by_email(text), auth_session(text), auth_create_account(text, text, text, text) from public;
grant execute on function auth_user_by_email(text), auth_session(text), auth_create_account(text, text, text, text) to lastro_app;

-- Dados que as telas mostram.
alter table companies
  add column bank text not null default 'Não informado',
  add column regime text not null default 'Simples Nacional',
  add column contact text not null default '',
  add column contact_email text not null default '';

alter table documents drop constraint documents_status_check;
alter table documents
  add constraint documents_status_check check (status in ('recebido', 'conciliado', 'divergente', 'pendente', 'aprovado', 'rejeitado')),
  add column kind text not null default 'NF-e',
  add column source text not null default 'api';
