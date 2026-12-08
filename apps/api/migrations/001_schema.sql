create extension if not exists pgcrypto;

create table offices (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  api_key_hash text not null unique,
  created_at timestamptz not null default now()
);

create table companies (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references offices (id) on delete cascade,
  name text not null,
  cnpj char(14) not null,
  created_at timestamptz not null default now(),
  unique (office_id, cnpj),
  unique (office_id, id)
);

-- As chaves estrangeiras compostas levam o office_id: a checagem de FK ignora RLS,
-- então sem isso um escritório poderia apontar para a empresa de outro.
create table documents (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null,
  company_id uuid not null,
  access_key text not null,
  number text not null,
  issued_at date not null,
  issuer_cnpj text not null,
  issuer_name text not null,
  recipient_cnpj text not null,
  recipient_name text not null,
  amount numeric(14, 2) not null check (amount > 0),
  status text not null default 'recebido' check (status in ('recebido', 'conciliado', 'divergente', 'pendente')),
  tx_id uuid,
  score numeric(4, 2) not null default 0,
  diff numeric(14, 2) not null default 0,
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (office_id, access_key),
  foreign key (office_id, company_id) references companies (office_id, id) on delete cascade
);

create table bank_transactions (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null,
  company_id uuid not null,
  fitid text not null,
  posted_at date not null,
  amount numeric(14, 2) not null,
  memo text not null default '',
  created_at timestamptz not null default now(),
  unique (office_id, company_id, fitid),
  foreign key (office_id, company_id) references companies (office_id, id) on delete cascade
);

create table audit_events (
  id bigint generated always as identity primary key,
  office_id uuid not null references offices (id) on delete cascade,
  actor text not null,
  action text not null,
  target text not null,
  detail text,
  at timestamptz not null default now()
);

create index documents_by_company on documents (office_id, company_id, status);
create index documents_recent on documents (office_id, created_at desc);
create index transactions_by_company on bank_transactions (office_id, company_id);
create index audit_recent on audit_events (office_id, id desc);
