// Estrutura de formulário adaptada de Login 1, Hirael (Mohammad Shehadeh, MIT).
// https://hirael.com/blocks/auth/login-01
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowRight, CircleAlert, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { chamarContas, contaSchema, okSchema } from './api-de-contas'
import { MolduraDeAcesso } from './moldura-de-acesso'

type Modo = 'login' | 'recuperar' | 'ativar' | 'redefinir'
const titulos: Record<Modo, string> = {
  login: 'Entrar na sua conta',
  recuperar: 'Recuperar acesso',
  ativar: 'Ativar sua conta',
  redefinir: 'Redefinir sua senha',
}

function CampoSenha({
  nome,
  rotulo,
  autocomplete,
  min,
}: {
  nome: string
  rotulo: string
  autocomplete: string
  min?: number
}) {
  const [isVisivel, setVisivel] = useState(false)
  return (
    <Field className="gap-2">
      <FieldLabel htmlFor={nome}>{rotulo}</FieldLabel>
      <div className="relative">
        <Input
          id={nome}
          name={nome}
          type={isVisivel ? 'text' : 'password'}
          autoComplete={autocomplete}
          className="h-11 rounded-sm pr-12"
          required
          minLength={min}
          maxLength={256}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute right-1.5 top-1/2 -translate-y-1/2"
          aria-label={
            isVisivel ? 'Ocultar ' + rotulo.toLowerCase() : 'Mostrar ' + rotulo.toLowerCase()
          }
          aria-pressed={isVisivel}
          onClick={() => setVisivel(!isVisivel)}
        >
          {isVisivel ? <EyeOff /> : <Eye />}
        </Button>
      </div>
    </Field>
  )
}

export function AcessoPage({ modo }: { modo: Modo }) {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [lembrar, setLembrar] = useState(false)
  const [isEnviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const isLogin = modo === 'login'
  const isRecuperar = modo === 'recuperar'
  const isTroca = !isLogin && !isRecuperar
  const token = hash.slice(1)
  const isLinkValido = /^[0-9a-f]{64}$/.test(token)

  async function handleEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (isEnviando) return
    const dados = new FormData(evento.currentTarget)
    setErro('')
    setEnviando(true)
    try {
      if (isLogin) {
        await chamarContas('login', contaSchema, {
          email: dados.get('email'),
          senha: dados.get('senha'),
          lembrar,
        })
        navigate('/conta', { replace: true })
      } else if (isRecuperar) {
        await chamarContas('recuperar', okSchema, { email: dados.get('email') })
        setMensagem(
          'Se houver uma conta ativa com esse e-mail, você receberá o link e a senha temporária.',
        )
      } else {
        if (dados.get('senha') !== dados.get('confirmacao'))
          throw new Error('As novas senhas precisam ser iguais.')
        await chamarContas(modo, okSchema, {
          token,
          temporaria: dados.get('temporaria'),
          senha: dados.get('senha'),
        })
        setMensagem(
          modo === 'ativar'
            ? 'Conta ativada. Entre com a sua nova senha.'
            : 'Senha atualizada. Entre com a sua nova senha.',
        )
      }
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : 'Não foi possível continuar.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <MolduraDeAcesso titulo={titulos[modo]}>
      {mensagem ? (
        <p role="status" className="text-sm">
          {mensagem}
        </p>
      ) : isTroca && !isLinkValido ? (
        <p role="alert" className="text-sm text-destructive">
          Abra o link completo recebido no e-mail.
        </p>
      ) : (
        <form onSubmit={handleEnviar}>
          <FieldGroup className="gap-5">
            {erro && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-sm border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {erro}
              </p>
            )}
            {!isTroca && (
              <Field className="gap-2">
                <FieldLabel htmlFor="email">E-mail</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className="h-11 rounded-sm"
                  placeholder="nome@exemplo.com"
                  required
                  maxLength={254}
                />
              </Field>
            )}
            {isLogin && (
              <>
                <CampoSenha nome="senha" rotulo="Senha" autocomplete="current-password" />
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="lembrar"
                      checked={lembrar}
                      onCheckedChange={(valor) => setLembrar(valor === true)}
                    />
                    <FieldLabel htmlFor="lembrar" className="cursor-pointer text-sm font-normal">
                      Manter minha sessão
                    </FieldLabel>
                  </div>
                  <Link to="/recuperar-senha" className="underline underline-offset-4">
                    Esqueci minha senha
                  </Link>
                </div>
              </>
            )}
            {isTroca && (
              <>
                <CampoSenha
                  nome="temporaria"
                  rotulo="Senha temporária"
                  autocomplete="one-time-code"
                />
                <p className="-mb-2 text-sm text-muted-foreground">
                  Escolha uma senha de pelo menos 12 caracteres.
                </p>
                <CampoSenha nome="senha" rotulo="Nova senha" autocomplete="new-password" min={12} />
                <CampoSenha
                  nome="confirmacao"
                  rotulo="Confirme a nova senha"
                  autocomplete="new-password"
                  min={12}
                />
              </>
            )}
            <Button type="submit" size="lg" disabled={isEnviando} className="h-11 rounded-sm">
              {isEnviando ? (
                <>
                  <Loader2 aria-hidden className="motion-safe:animate-spin" /> Aguarde…
                </>
              ) : (
                <>
                  {isLogin ? 'Entrar' : isRecuperar ? 'Enviar e-mail' : 'Salvar nova senha'}{' '}
                  <ArrowRight aria-hidden />
                </>
              )}
            </Button>
          </FieldGroup>
        </form>
      )}
      {!isLogin && (
        <Link to="/login" className="mt-5 inline-block text-sm underline underline-offset-4">
          Voltar para o login
        </Link>
      )}
    </MolduraDeAcesso>
  )
}
