import postgres from 'postgres'
import { criarApi } from './api.ts'
import { emailResend } from './email.ts'

type Ambiente = {
  HYPERDRIVE: { connectionString: string }
  POOSE_SITE_URL: string
  RESEND_API_KEY: string
  POOSE_EMAIL_FROM: string
}

export default {
  async fetch(
    request: Request,
    env: Ambiente,
    ctx: { waitUntil: (promessa: Promise<unknown>) => void },
  ) {
    const db = postgres(env.HYPERDRIVE.connectionString, {
      max: 1,
      fetch_types: false,
      connect_timeout: 5,
    })
    const tarefas: Promise<void>[] = []
    const api = criarApi(db, {
      site: env.POOSE_SITE_URL,
      enviar: emailResend(env.RESEND_API_KEY, env.POOSE_EMAIL_FROM),
      agendar: (tarefa) => {
        tarefas.push(tarefa)
      },
    })
    try {
      return await api(request, request.headers.get('CF-Connecting-IP') ?? 'desconhecido')
    } finally {
      ctx.waitUntil(Promise.allSettled(tarefas).then(() => db.end({ timeout: 3 })))
    }
  },
}
