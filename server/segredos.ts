const encoder = new TextEncoder()
const iteracoes = 600_000

const hex = (dados: Uint8Array) =>
  Array.from(dados, (byte) => byte.toString(16).padStart(2, '0')).join('')

export function segredo(tamanho = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(tamanho)))
}

export async function hashToken(token: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token))))
}

async function derivar(senha: string, sal: string) {
  const chave = await crypto.subtle.importKey('raw', encoder.encode(senha), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(sal), iterations: iteracoes },
    chave,
    256,
  )
  return hex(new Uint8Array(bits))
}

export async function segredoSenha(senha: string) {
  const sal = segredo(16)
  return sal + ':' + (await derivar(senha, sal))
}

export async function hashSenha(senha: string) {
  const sal = segredo(16)
  return `${sal}:${await derivar(senha, sal)}`
}

export async function conferirSenha(senha: string, hash?: string | null) {
  const [sal, esperado] = hash?.split(':') ?? ['0'.repeat(32), '0'.repeat(64)]
  const obtido = await derivar(senha, sal)
  let diferenca = 0
  for (let i = 0; i < obtido.length; i++) diferenca |= obtido.charCodeAt(i) ^ esperado.charCodeAt(i)
  return Boolean(hash) && diferenca === 0
}
