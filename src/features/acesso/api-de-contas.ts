import { z } from 'zod'

export const contaSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  nome: z.string(),
  tipo: z.enum(['administrador', 'suporte', 'padrao']),
  status: z.enum(['convidado', 'ativo', 'desativado']),
})
export const listaDeContasSchema = z.array(contaSchema.extend({ convite_enviado: z.boolean() }))
export const envioSchema = z.object({ enviado: z.boolean() })
export const okSchema = z.object({ ok: z.literal(true) })
export type Conta = z.infer<typeof contaSchema>

export class ErroDeConta extends Error {
  readonly status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

export async function chamarContas<T>(caminho: string, schema: z.ZodType<T>, corpo?: object) {
  const base = (import.meta.env.VITE_POOSE_API_URL ?? '').replace(/\/$/, '')
  let resposta: Response
  try {
    resposta = await fetch(base + '/api/' + caminho, {
      credentials: 'include',
      ...(corpo && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
      }),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new ErroDeConta(503, 'Não foi possível conectar ao Poose Work. Tente novamente.')
  }
  const dados: unknown = await resposta.json().catch(() => null)
  if (!resposta.ok) {
    const erro = z.object({ mensagem: z.string() }).safeParse(dados)
    throw new ErroDeConta(
      resposta.status,
      erro.success ? erro.data.mensagem : 'Serviço de contas indisponível.',
    )
  }
  const resultado = schema.safeParse(dados)
  if (!resultado.success) throw new ErroDeConta(502, 'Resposta inesperada do serviço de contas.')
  return resultado.data
}
