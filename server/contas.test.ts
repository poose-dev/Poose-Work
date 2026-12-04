import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import postgres from 'postgres'
import { criarApi, type Email } from './api.ts'
import { segredo, segredoSenha } from './segredos.ts'

test('convite, ativação, autorização, recuperação e revogação da sessão', async () => {
  const url = process.env.TEST_DATABASE_URL
  assert.ok(url, 'Informe TEST_DATABASE_URL com um PostgreSQL de testes.')
  const isolado = 'teste_poose_' + segredo(8)
  const adminDb = postgres(url, { max: 1 })
  const db = postgres(url, { connection: { search_path: isolado }, max: 2 })
  try {
    await adminDb`create schema ${adminDb(isolado)}`
    await db.unsafe(await readFile(new URL('./migrations/001-contas.sql', import.meta.url), 'utf8'))
    const enviados: Email[] = []
    const origem = 'https://app.example.test'
    const senhaAdm = 'senha de teste administrador'
    await db`insert into usuarios (email, nome, senha_hash, tipo, status)
      values ('adm@example.test', 'Admin', ${await segredoSenha(senhaAdm)}, 'administrador', 'ativo')`
    const api = criarApi(db, {
      site: origem + '/memoria/',
      enviar: async (email) => {
        enviados.push(email)
      },
    })
    const chamar = (caminho: string, corpo?: object, cookie?: string, origin = origem) =>
      api(
        new Request('https://api.example.test/api/' + caminho, {
          method: corpo ? 'POST' : 'GET',
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
            ...(cookie && { Cookie: cookie }),
          },
          body: corpo ? JSON.stringify(corpo) : undefined,
        }),
        'ip-de-teste',
      )
    const login = (email: string, senha: string) =>
      chamar('login', { email, senha, lembrar: false })
    const credencial = () => {
      const ultima = enviados.at(-1)
      assert.ok(ultima)
      const token = ultima.texto.match(/#([0-9a-f]{64})/)?.[1]
      const temporaria = ultima.texto.match(/Senha temporária: ([0-9a-f]+)/)?.[1]
      assert.ok(token && temporaria)
      return { token, temporaria }
    }
    const sessao = (resposta: Response) => {
      assert.equal(resposta.status, 200)
      const cookie = resposta.headers.get('set-cookie')
      assert.ok(cookie)
      assert.ok(cookie.includes('HttpOnly') && cookie.includes('Secure'))
      return cookie.split(';')[0]
    }

    const adm = sessao(await login('adm@example.test', senhaAdm))
    const email = 'usuario@example.test'
    assert.equal(
      (await chamar('admin/usuarios', { nome: 'Usuário', email }, adm, 'https://externo.test'))
        .status,
      403,
    )
    assert.equal((await chamar('admin/usuarios', { nome: 'Usuário', email }, adm)).status, 201)
    const convite = credencial()
    assert.equal((await login(email, convite.temporaria)).status, 401)
    const senha = 'senha inicial para teste'
    assert.equal((await chamar('ativar', { ...convite, senha })).status, 200)
    assert.equal((await chamar('ativar', { ...convite, senha })).status, 400)
    const conta = sessao(await login(email, senha))
    assert.equal((await chamar('admin/usuarios', undefined, conta)).status, 403)

    assert.equal((await chamar('recuperar', { email: 'inexistente@example.test' })).status, 200)
    assert.equal(enviados.length, 1)
    assert.equal((await chamar('recuperar', { email })).status, 200)
    assert.equal((await chamar('sessao', undefined, conta)).status, 200)
    const troca = { ...credencial(), senha: 'nova senha para teste' }
    const respostas = await Promise.all([chamar('redefinir', troca), chamar('redefinir', troca)])
    assert.deepEqual(respostas.map((r) => r.status).sort(), [200, 400])
    assert.equal((await chamar('sessao', undefined, conta)).status, 401)
    assert.equal((await login(email, senha)).status, 401)
    const novaSessao = sessao(await login(email, troca.senha))
    assert.equal((await chamar('sair', {}, novaSessao)).status, 200)
    assert.equal((await chamar('sessao', undefined, novaSessao)).status, 401)
  } finally {
    await db.end()
    try {
      await adminDb`drop schema if exists ${adminDb(isolado)} cascade`
    } finally {
      await adminDb.end()
    }
  }
})
