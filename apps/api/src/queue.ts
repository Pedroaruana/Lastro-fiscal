import { ParseError } from '@lastro/engine'
import type pg from 'pg'
import { asOffice, audit } from './db.ts'
import { countJob } from './observe.ts'
import { companyForNfe, findCompany, importStatement, IngestError, insertDocument, readNfe, reconcileCompany } from './ingest.ts'

export type Job = {
  id: string
  office_id: string
  company_id: string | null
  kind: 'nfe' | 'ofx'
  payload: string
  attempts: number
  max_attempts: number
}

export const enqueue = async (db: pg.PoolClient, officeId: string, kind: Job['kind'], payload: string, companyId: string | null) =>
  (
    await db.query<{ id: string }>('insert into jobs (office_id, company_id, kind, payload) values ($1, $2, $3, $4) returning id', [
      officeId,
      companyId,
      kind,
      payload
    ])
  ).rows[0]!.id

const run = async (db: pg.PoolClient, job: Job) => {
  if (job.kind === 'ofx') {
    if (!job.company_id || !(await findCompany(db, job.company_id))) throw new IngestError(404, 'empresa não encontrada')
    const r = await importStatement(db, job.office_id, job.company_id, job.payload)
    await reconcileCompany(db, job.office_id, job.company_id)
    return `${r.imported} lançamentos novos`
  }
  const nfe = readNfe(job.payload)
  const company = job.company_id ? await findCompany(db, job.company_id) : await companyForNfe(db, nfe)
  if (!company) throw new IngestError(422, 'nenhuma empresa cliente com o CNPJ da nota')
  await insertDocument(db, job.office_id, company, nfe, 'e-mail')
  await reconcileCompany(db, job.office_id, company.id)
  return `NF-e ${nfe.number} conciliada`
}

const finish = (pool: pg.Pool, job: Job, status: 'done' | 'failed', result: string) =>
  asOffice(pool, job.office_id, async db => {
    countJob(job.kind, status)
    // O conteúdo do arquivo não fica guardado depois de processado.
    await db.query("update jobs set status = $2, result = $3, payload = '', finished_at = now() where id = $1", [job.id, status, result])
    if (status === 'failed') await audit(db, job.office_id, 'motor', 'falhou ao processar arquivo', job.id, result)
  })

const isDuplicate = (error: unknown) => (error as { code?: string }).code === '23505'
const isPermanent = (error: unknown) => error instanceof ParseError || error instanceof IngestError

/** Processa um trabalho. Devolve falso quando não há nada na fila. */
export const processNext = async (pool: pg.Pool, handler: typeof run = run) => {
  const job = (await pool.query<Job>('select * from claim_job()')).rows[0]
  if (!job) return false
  try {
    const result = await asOffice(pool, job.office_id, db => handler(db, job))
    await finish(pool, job, 'done', result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'erro desconhecido'
    if (isDuplicate(error)) await finish(pool, job, 'done', 'arquivo já recebido antes')
    else if (isPermanent(error) || job.attempts >= job.max_attempts) await finish(pool, job, 'failed', message)
    else
      // Falha passageira: volta para a fila com espera crescente (2, 4, 8 s).
      await asOffice(pool, job.office_id, db =>
        db.query("update jobs set status = 'queued', result = $2, run_after = now() + make_interval(secs => $3) where id = $1", [
          job.id,
          message,
          2 ** job.attempts
        ])
      )
  }
  return true
}

export const drain = async (pool: pg.Pool, limit = 10) => {
  let done = 0
  while (done < limit && (await processNext(pool))) done++
  return done
}
