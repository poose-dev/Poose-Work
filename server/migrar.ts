import { readFile } from 'node:fs/promises'
import postgres from 'postgres'

const url = process.env.DATABASE_URL
if (!url) throw new Error('Configure DATABASE_URL.')
const db = postgres(url, { max: 1 })
try {
  const sql = await readFile(new URL('./migrations/001-contas.sql', import.meta.url), 'utf8')
  const conn = await db.reserve()
  try {
    await conn`select pg_advisory_lock(21878)`
    const [estado] = await conn<
      { aplicada: boolean }[]
    >`select to_regclass('public.usuarios') is not null as aplicada`
    if (!estado.aplicada) await conn.unsafe(sql)
    console.log(estado.aplicada ? 'Migração 001 já aplicada.' : 'Migração 001 aplicada.')
  } finally {
    conn.release()
  }
} finally {
  await db.end()
}
