-- Fila de processamento no próprio PostgreSQL: sem serviço extra e na mesma transação dos dados.
create table jobs (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references offices (id) on delete cascade,
  company_id uuid,
  kind text not null check (kind in ('nfe', 'ofx')),
  payload text not null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'done', 'failed')),
  attempts int not null default 0,
  max_attempts int not null default 3,
  result text,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index jobs_ready on jobs (run_after) where status in ('queued', 'processing');
create index jobs_by_office on jobs (office_id, created_at desc);

alter table jobs enable row level security;
create policy tenant on jobs using (office_id = current_office()) with check (office_id = current_office());
grant select, insert, update on jobs to lastro_app;

-- O worker atende todos os escritórios: esta é a única porta sem contexto. Ela só reserva o próximo
-- trabalho; o processamento acontece já com o escritório fixado. SKIP LOCKED permite vários workers.
create function claim_job()
  returns table (id uuid, office_id uuid, company_id uuid, kind text, payload text, attempts int, max_attempts int)
  language sql security definer set search_path = public
  as $$
    update jobs j set status = 'processing', attempts = j.attempts + 1, locked_at = now()
    where j.id = (
      select q.id from jobs q
      where (q.status = 'queued' and q.run_after <= now())
         or (q.status = 'processing' and q.locked_at < now() - interval '5 minutes')
      order by q.run_after
      for update skip locked
      limit 1
    )
    returning j.id, j.office_id, j.company_id, j.kind, j.payload, j.attempts, j.max_attempts
  $$;

revoke all on function claim_job() from public;
grant execute on function claim_job() to lastro_app;

-- Chave de API gerada pelo próprio escritório (integrações, n8n e MCP).
grant update (api_key_hash) on offices to lastro_app;
