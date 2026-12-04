import type { Email } from './api.ts'

export function emailResend(chave: string, remetente: string) {
  return async ({ destino, assunto, texto }: Email) => {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: remetente, to: [destino], subject: assunto, text: texto }),
      signal: AbortSignal.timeout(8000),
    })
    if (!resposta.ok) throw new Error('O provedor recusou o envio.')
  }
}
