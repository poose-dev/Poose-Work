import postgres from 'postgres'
import { z } from 'zod'
import { segredoSenha } from './segredos.ts'

const { DATABASE_URL, POOSE_ADMIN_EMAIL, POOSE_ADMIN_NOME } = process.env
if (!DATABASE_URL) throw new Error('Configure DATABASE_URL.')
const email = z.email().parse(POOSE_ADMIN_EMAIL?.trim().toLowerCase())
const nome = z.string().trim().min(1).max(120).parse(POOSE_ADMIN_NOME)
const senha = z.string().min(12).max(256).parse(process.env.POOSE_ADMIN_SENHA)
const db = postgres(DATABASE_URL)
try {
  await db.begin(async (tx) => {
    await tx`lock table usuarios in share row exclusive mode`
    const [existente] = await tx`select 1 from usuarios where tipo = 'administrador'`
    if (existente) throw new Error('O primeiro administrador já foi criado.')
    await tx`insert into usuarios (nome, email, senha_hash, tipo, status)
      values (${nome}, ${email}, ${await segredoSenha(senha)}, 'administrador', 'ativo')`
  })
  console.log('Administrador inicial criado.')
} finally {
  await db.end()
}
