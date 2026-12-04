import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  chamarContas,
  contaSchema,
  envioSchema,
  ErroDeConta,
  listaDeContasSchema,
  okSchema,
  type Conta,
} from './api-de-contas'
import { MolduraDeAcesso } from './moldura-de-acesso'

type UsuarioListado = Conta & { convite_enviado: boolean }

function UsuariosConvidados() {
  const [usuarios, setUsuarios] = useState<UsuarioListado[] | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [isEnviando, setEnviando] = useState(false)
  const [revisao, setRevisao] = useState(0)
  useEffect(() => {
    let isAtual = true
    void chamarContas('admin/usuarios', listaDeContasSchema)
      .then((lista) => {
        if (isAtual) setUsuarios(lista)
      })
      .catch((causa: unknown) => {
        if (isAtual) setErro(causa instanceof Error ? causa.message : 'Falha ao carregar usuários.')
      })
    return () => {
      isAtual = false
    }
  }, [revisao])

  async function enviar(
    caminho: 'usuarios' | 'reenviar',
    dados: object,
    formulario?: HTMLFormElement,
  ) {
    if (isEnviando) return
    setErro('')
    setAviso('')
    setEnviando(true)
    try {
      const { enviado } = await chamarContas('admin/' + caminho, envioSchema, dados)
      formulario?.reset()
      setAviso(
        enviado ? 'Convite enviado.' : 'O e-mail não foi enviado. Reenvie o convite na lista.',
      )
      setRevisao((atual) => atual + 1)
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : 'Falha ao enviar convite.')
    } finally {
      setEnviando(false)
    }
  }

  function handleConvidar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const dados = new FormData(formulario)
    void enviar('usuarios', { nome: dados.get('nome'), email: dados.get('email') }, formulario)
  }

  return (
    <section className="mt-6 border-t border-border pt-6">
      <h2 className="mb-4 text-lg font-bold">Convidar usuário</h2>
      <form onSubmit={handleConvidar} className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="convite-nome">Nome</Label>
          <Input id="convite-nome" name="nome" required maxLength={120} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="convite-email">E-mail</Label>
          <Input id="convite-email" name="email" type="email" required maxLength={254} />
        </div>
        <Button type="submit" disabled={isEnviando} className="justify-self-start">
          {isEnviando ? 'Aguarde…' : 'Enviar convite'}
        </Button>
      </form>
      {aviso && (
        <p role="status" className="mt-3 text-sm">
          {aviso}
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {erro}
        </p>
      )}
      <h2 className="mb-2 mt-6 text-lg font-bold">Usuários</h2>
      {usuarios === null && !erro && (
        <p role="status" className="text-sm">
          Carregando usuários…
        </p>
      )}
      {usuarios?.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhum usuário cadastrado.</p>
      )}
      {usuarios && usuarios.length > 0 && (
        <ul className="divide-y divide-border">
          {usuarios.map((usuario) => (
            <li key={usuario.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0 break-words text-sm">
                <p className="font-semibold">{usuario.nome}</p>
                <p className="text-muted-foreground">{usuario.email}</p>
                <p className="text-muted-foreground">
                  {usuario.status === 'ativo'
                    ? 'Ativo'
                    : usuario.status === 'desativado'
                      ? 'Desativado'
                      : usuario.convite_enviado
                        ? 'Convite enviado'
                        : 'Convite pendente'}
                </p>
              </div>
              {usuario.status === 'convidado' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isEnviando}
                  aria-label={'Reenviar convite para ' + usuario.email}
                  onClick={() => void enviar('reenviar', { id: usuario.id })}
                >
                  Reenviar convite
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function ContaPage() {
  const navigate = useNavigate()
  const [conta, setConta] = useState<Conta | null>(null)
  const [erro, setErro] = useState('')
  const [isSaindo, setSaindo] = useState(false)

  useEffect(() => {
    let isAtual = true
    void chamarContas('sessao', contaSchema)
      .then((dados) => {
        if (isAtual) setConta(dados)
      })
      .catch((causa: unknown) => {
        if (!isAtual) return
        if (causa instanceof ErroDeConta && causa.status === 401)
          navigate('/login', { replace: true })
        else setErro(causa instanceof Error ? causa.message : 'Falha ao carregar a sessão.')
      })
    return () => {
      isAtual = false
    }
  }, [navigate])

  async function handleSair() {
    setSaindo(true)
    setErro('')
    try {
      await chamarContas('sair', okSchema, {})
      navigate('/login', { replace: true })
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : 'Falha ao sair.')
    } finally {
      setSaindo(false)
    }
  }

  const isAdm = conta !== null && conta.tipo !== 'padrao'
  return (
    <MolduraDeAcesso titulo={isAdm ? 'Administração de contas' : 'Minha conta'} larga={isAdm}>
      {erro && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {erro}
        </p>
      )}
      {!conta && !erro && (
        <p role="status" className="text-sm">
          Carregando sessão…
        </p>
      )}
      {conta && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <p className="font-semibold">{conta.nome}</p>
              <p className="text-sm text-muted-foreground">{conta.email}</p>
            </div>
            <Button variant="outline" disabled={isSaindo} onClick={() => void handleSair()}>
              Sair
            </Button>
          </div>
          {isAdm && <UsuariosConvidados />}
        </>
      )}
    </MolduraDeAcesso>
  )
}
