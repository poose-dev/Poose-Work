import type postgres from 'postgres'
import { z } from 'zod'
import { conferirSenha, hashToken, segredo, segredoSenha } from './segredos.ts'

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254))
const senhaSchema = z.string().min(1).max(256)
const novaSenhaSchema = senhaSchema.min(12)
const loginSchema = z.object({ email: emailSchema, senha: senhaSchema, lembrar: z.boolean() })
const cadastroSchema = z.object({ email: emailSchema, nome: z.string().trim().min(1).max(120) })
const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/)
const trocaSchema = z.object({
  token: tokenSchema,
  temporaria: senhaSchema,
  senha: novaSenhaSchema,
})
const COOKIE = 'poose_sessao'
const DIA = 86400

type Usuario = {
  id: string
  nome: string
  email: string
  tipo: 'administrador' | 'suporte' | 'padrao'
  status: 'convidado' | 'ativo' | 'desativado'
}
type UsuarioComSenha = Usuario & { senha_hash: string | null }
export type Email = { destino: string; assunto: string; texto: string }
type Opcoes = {
  site: string
  enviar: (email: Email) => Promise<void>
  agendar?: (tarefa: Promise<void>) => void
}

class ErroHttp extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

function falha(status: number, mensagem: string): never {
  throw new ErroHttp(status, mensagem)
}

function publico(usuario: Usuario): Usuario {
  const { id, nome, email, tipo, status } = usuario
  return { id, nome, email, tipo, status }
}

export function criarApi(db: postgres.Sql, { site, enviar, agendar }: Opcoes) {
  const origem = new URL(site).origin
  const seguro = origem.startsWith('https:')
  const cookie = (token: string, duracao?: number) =>
    COOKIE +
    '=' +
    token +
    '; Path=/api; HttpOnly; SameSite=Strict' +
    (seguro ? '; Secure' : '') +
    (duracao === undefined ? '' : '; Max-Age=' + duracao)

  async function limitar(chave: string, maximo: number, segundos: number) {
    const hash = await hashToken(chave)
    const [limite] = await db<{ tentativas: number }[]>`
      insert into limites_autenticacao values (${hash}, now() + ${segundos} * interval '1 second', 1)
      on conflict (chave) do update set
        tentativas = case when limites_autenticacao.expira_em <= now() then 1
          else least(limites_autenticacao.tentativas + 1, ${maximo + 1}) end,
        expira_em = case when limites_autenticacao.expira_em <= now() then excluded.expira_em
          else limites_autenticacao.expira_em end
      returning tentativas
    `
    if (limite.tentativas > maximo) falha(429, 'Muitas tentativas. Aguarde e tente novamente.')
  }

  async function emitir(usuario: Usuario, tipo: 'convite' | 'recuperacao', autor?: string) {
    const token = segredo()
    const temporaria = segredo(10)
    const [tokenHash, senhaHash] = await Promise.all([hashToken(token), segredoSenha(temporaria)])
    const minutos = tipo === 'convite' ? 1440 : 30
    const emitido = await db.begin(async (tx) => {
      const [atual] = await tx<
        Usuario[]
      >`select * from usuarios where id = ${usuario.id} for update`
      if (!atual || atual.status !== (tipo === 'convite' ? 'convidado' : 'ativo')) return false
      await tx`update credenciais_temporarias set consumido_em = now()
        where usuario_id = ${usuario.id} and tipo = ${tipo} and consumido_em is null`
      await tx`insert into credenciais_temporarias (token_hash, usuario_id, tipo, senha_hash, expira_em)
        values (${tokenHash}, ${usuario.id}, ${tipo}, ${senhaHash}, now() + ${minutos} * interval '1 minute')`
      if (autor)
        await tx`insert into auditoria_adm (autor_id, usuario_alvo_id, acao)
        values (${autor}, ${usuario.id}, 'enviar_convite')`
      return true
    })
    if (!emitido) return false
    const link = new URL(tipo === 'convite' ? 'ativar-conta' : 'redefinir-senha', site)
    link.hash = token
    try {
      await enviar({
        destino: usuario.email,
        assunto:
          tipo === 'convite'
            ? 'Seu convite para o Poose Work'
            : 'Recuperação de senha do Poose Work',
        texto:
          'Abra ' +
          link.href +
          '\n\nSenha temporária: ' +
          temporaria +
          '\n\nVálida por ' +
          minutos +
          ' minutos. Se não reconhece este e-mail, ignore-o.',
      })
      await db`update credenciais_temporarias set enviado = true where token_hash = ${tokenHash}`
      return true
    } catch {
      return false
    }
  }

  return async (request: Request, cliente: string): Promise<Response> => {
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
    })
    const origemPedido = request.headers.get('origin')
    if (origemPedido === origem) {
      headers.set('Access-Control-Allow-Origin', origem)
      headers.set('Access-Control-Allow-Credentials', 'true')
      headers.set('Access-Control-Allow-Headers', 'Content-Type')
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    }
    const json = (dados: unknown, status = 200) => Response.json(dados, { status, headers })
    try {
      if (request.method === 'OPTIONS' && origemPedido === origem)
        return new Response(null, { status: 204, headers })
      if (request.method !== 'GET' && origemPedido !== origem) falha(403, 'Origem não autorizada.')
      if (request.method !== 'POST' && request.method !== 'GET') falha(405, 'Método indisponível.')
      const caminho = new URL(request.url).pathname
      const rota = request.method + ' ' + caminho
      const ler = async <T>(schema: z.ZodType<T>) => {
        if (!request.headers.get('content-type')?.startsWith('application/json'))
          falha(415, 'Envie JSON.')
        const leitor = request.body?.getReader()
        if (!leitor) falha(400, 'Dados ausentes.')
        const partes: Uint8Array[] = []
        let tamanho = 0
        while (true) {
          const { done, value } = await leitor.read()
          if (done) break
          tamanho += value.byteLength
          if (tamanho > 8192) {
            await leitor.cancel()
            falha(413, 'Dados acima do limite.')
          }
          partes.push(value)
        }
        let dados: unknown
        try {
          dados = JSON.parse(await new Blob(partes.map((parte) => new Uint8Array(parte))).text())
        } catch {
          falha(400, 'Dados inválidos.')
        }
        const resultado = schema.safeParse(dados)
        if (!resultado.success) falha(400, 'Confira os dados do formulário.')
        return resultado.data
      }

      if (rota === 'POST /api/login') {
        const { email, senha, lembrar } = await ler(loginSchema)
        await limitar('login:ip:' + cliente, 40, 900)
        await limitar('login:email:' + email, 10, 900)
        const [usuario] = await db<
          UsuarioComSenha[]
        >`select * from usuarios where email = ${email} and status = 'ativo'`
        if (!(await conferirSenha(senha, usuario?.senha_hash ?? null)) || !usuario)
          falha(401, 'E-mail ou senha inválidos.')
        const token = segredo()
        const hash = await hashToken(token)
        const segundos = lembrar ? 30 * DIA : DIA
        const sessao = await db.begin(async (tx) => {
          const [ativa] = await tx`select id from usuarios where id = ${usuario.id}
            and status = 'ativo' and senha_hash = ${usuario.senha_hash} for update`
          if (!ativa) return false
          await tx`insert into sessoes_login values (${hash}, ${usuario.id}, now() + ${segundos} * interval '1 second')`
          return true
        })
        if (!sessao) falha(401, 'E-mail ou senha inválidos.')
        headers.set('Set-Cookie', cookie(token, lembrar ? segundos : undefined))
        return json(publico(usuario))
      }
      if (rota === 'POST /api/recuperar') {
        const { email } = await ler(z.object({ email: emailSchema }))
        await limitar('recuperar:ip:' + cliente, 15, 900)
        await limitar('recuperar:email:' + email, 3, 900)
        const tarefa = (async () => {
          const [usuario] = await db<
            Usuario[]
          >`select * from usuarios where email = ${email} and status = 'ativo'`
          if (usuario) await emitir(usuario, 'recuperacao')
        })()
        if (agendar) {
          agendar(tarefa.catch(() => console.error('Falha interna na recuperação de acesso.')))
        } else {
          await tarefa
        }
        return json({ ok: true })
      }
      if (rota === 'POST /api/ativar' || rota === 'POST /api/redefinir') {
        const { token, temporaria, senha } = await ler(trocaSchema)
        await limitar('troca:ip:' + cliente, 30, 900)
        const hash = await hashToken(token)
        const tipo = rota.endsWith('/ativar') ? 'convite' : 'recuperacao'
        const status = tipo === 'convite' ? 'convidado' : 'ativo'
        const [alvo] = await db<
          { usuario_id: string }[]
        >`select usuario_id from credenciais_temporarias where token_hash = ${hash}`
        const concluido =
          alvo &&
          (await db.begin(async (tx) => {
            const [usuario] = await tx<
              Usuario[]
            >`select * from usuarios where id = ${alvo.usuario_id} and status = ${status} for update`
            if (!usuario) return false
            const [credencial] = await tx<{ senha_hash: string }[]>`update credenciais_temporarias
            set tentativas = tentativas + 1 where token_hash = ${hash} and tipo = ${tipo}
              and consumido_em is null and expira_em > now() and tentativas < 5
            returning senha_hash`
            if (!credencial || !(await conferirSenha(temporaria, credencial.senha_hash)))
              return false
            if (senha === temporaria) falha(400, 'Escolha uma senha diferente da temporária.')
            const senhaHash = await segredoSenha(senha)
            await tx`update usuarios set senha_hash = ${senhaHash}, status = 'ativo' where id = ${usuario.id}`
            await tx`update credenciais_temporarias set consumido_em = now() where usuario_id = ${usuario.id} and consumido_em is null`
            await tx`delete from sessoes_login where usuario_id = ${usuario.id}`
            return true
          }))
        if (!concluido) falha(400, 'Link ou senha temporária inválidos ou expirados.')
        return json({ ok: true })
      }

      const token = request.headers
        .get('cookie')
        ?.match(/(?:^|;\s*)poose_sessao=([0-9a-f]{64})(?:;|$)/)?.[1]
      const tokenHash = token ? await hashToken(token) : ''
      if (rota === 'POST /api/sair') {
        if (tokenHash) await db`delete from sessoes_login where token_hash = ${tokenHash}`
        headers.set('Set-Cookie', cookie('', 0))
        return json({ ok: true })
      }
      const [usuario] = await db<Usuario[]>`select u.id, u.nome, u.email, u.tipo, u.status
        from sessoes_login s join usuarios u on u.id = s.usuario_id
        where s.token_hash = ${tokenHash} and s.expira_em > now() and u.status = 'ativo'`
      if (!usuario) falha(401, 'Entre para continuar.')
      if (rota === 'GET /api/sessao') return json(publico(usuario))
      if (!caminho.startsWith('/api/admin/')) falha(404, 'Recurso indisponível.')
      if (usuario.tipo === 'padrao') falha(403, 'Área restrita à administração.')

      if (rota === 'GET /api/admin/usuarios') {
        return json(
          await db`select u.id, u.nome, u.email, u.tipo, u.status,
          coalesce(c.enviado and c.expira_em > now(), false) as convite_enviado
          from usuarios u left join credenciais_temporarias c on c.usuario_id = u.id
            and c.tipo = 'convite' and c.consumido_em is null
          where u.tipo = 'padrao' order by u.nome, u.id`,
        )
      }
      if (rota === 'POST /api/admin/usuarios') {
        const { nome, email } = await ler(cadastroSchema)
        await limitar('convidar:' + usuario.id, 20, 3600)
        const criado = await db.begin(async (tx) => {
          const [conta] = await tx<Usuario[]>`insert into usuarios (nome, email, tipo, status)
            values (${nome}, ${email}, 'padrao', 'convidado') on conflict (email) do nothing returning *`
          if (conta)
            await tx`insert into auditoria_adm (autor_id, usuario_alvo_id, acao)
            values (${usuario.id}, ${conta.id}, 'cadastrar')`
          return conta
        })
        if (!criado) falha(409, 'Já existe uma conta com este e-mail.')
        return json({ enviado: await emitir(criado, 'convite', usuario.id) }, 201)
      }
      if (rota === 'POST /api/admin/reenviar') {
        const { id } = await ler(z.object({ id: z.uuid() }))
        await limitar('convidar:' + usuario.id, 20, 3600)
        const [alvo] = await db<
          Usuario[]
        >`select * from usuarios where id = ${id} and tipo = 'padrao' and status = 'convidado'`
        if (!alvo) falha(404, 'Convite indisponível para esta conta.')
        return json({ enviado: await emitir(alvo, 'convite', usuario.id) })
      }
      falha(404, 'Recurso indisponível.')
    } catch (erro) {
      if (erro instanceof ErroHttp) return json({ mensagem: erro.message }, erro.status)
      console.error('Falha interna na API de contas.')
      return json({ mensagem: 'Serviço indisponível. Tente novamente.' }, 500)
    }
  }
}
