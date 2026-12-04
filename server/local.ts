import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import postgres from 'postgres'
import { criarApi } from './api.ts'
import { emailResend } from './email.ts'

const { DATABASE_URL, POOSE_SITE_URL, RESEND_API_KEY, POOSE_EMAIL_FROM } = process.env
if (!DATABASE_URL || !POOSE_SITE_URL || !RESEND_API_KEY || !POOSE_EMAIL_FROM) {
  throw new Error('Configure DATABASE_URL, POOSE_SITE_URL, RESEND_API_KEY e POOSE_EMAIL_FROM.')
}
const db = postgres(DATABASE_URL)
const api = criarApi(db, {
  site: POOSE_SITE_URL,
  enviar: emailResend(RESEND_API_KEY, POOSE_EMAIL_FROM),
  agendar: (tarefa) => {
    void tarefa
  },
})
createServer(async (entrada, saida) => {
  try {
    const method = entrada.method ?? 'GET'
    const headers = new Headers()
    for (let i = 0; i < entrada.rawHeaders.length; i += 2) {
      headers.append(entrada.rawHeaders[i], entrada.rawHeaders[i + 1])
    }
    const opcoes: RequestInit & { duplex?: 'half' } = {
      method,
      headers,
    }
    if (!['GET', 'HEAD'].includes(method)) {
      // O Node e a lib DOM tipam os leitores BYOB de forma diferente.
      opcoes.body = Readable.toWeb(entrada) as unknown as ReadableStream
      opcoes.duplex = 'half'
    }
    const request = new Request('http://localhost:8787' + entrada.url, opcoes)
    const resposta = await api(request, entrada.socket.remoteAddress ?? 'desconhecido')
    saida.writeHead(resposta.status, Object.fromEntries(resposta.headers))
    saida.end(Buffer.from(await resposta.arrayBuffer()))
  } catch {
    saida.writeHead(500, { 'Cache-Control': 'no-store' }).end()
  }
}).listen(8787, '127.0.0.1', () => console.log('API Poose Work em http://localhost:8787'))
