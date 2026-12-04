import { useState } from 'react'
import { useIconeDia } from '@/hooks/use-icone-dia'
import type { LucideIcon } from 'lucide-react'
import {
  Archive,
  Bell,
  Calendar,
  CalendarDays,
  CalendarFold,
  CalendarRange,
  ChartColumn,
  Clock,
  Contrast,
  FolderKanban,
  HardDriveDownload,
  House,
  LayoutDashboard,
  ListChecks,
  ListOrdered,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shapes,
  StickyNote,
  Tags,
} from 'lucide-react'
import { Link, useMatch } from 'react-router'
import { cn } from 'cn'
import { DicaDaBarra } from '@/app/dica-da-barra'
import { TRANSICAO_DA_BARRA, classesDoItemDaBarra } from '@/app/estilo-item-da-barra'
import { BuscaDaBarra } from '@/app/busca-da-barra'
import { filtrarDestinos, type DestinoDaBarra } from '@/lib/busca-da-barra'
import { ItemComRoda } from '@/app/roda-da-barra/item-com-roda'
import type { SetorDaRoda } from '@/app/roda-da-barra/roda-da-barra'
import { useRodaDaBarra } from '@/app/roda-da-barra/use-roda-da-barra'
import { useTotalArquivados } from '@/hooks/use-arquivados'
import { useLembreteDeBackup } from '@/hooks/use-lembrete-de-backup'
import { useDadosDosLembretes } from '@/hooks/contexto-lembretes'
import { textoDoBadge } from '@/domain/lembretes'
import simboloPooseClaro from '@/assets/simbolo-poose-claro.png'
import simboloPooseEscuro from '@/assets/simbolo-poose-escuro.png'
import { hoje } from '@/lib/datas'

interface LinkTelaProps {
  para: string
  icone: LucideIcon
  isAtiva: boolean
  isRecolhida: boolean
  /** Lembrete discreto: ponto no ícone, com o texto na dica e na descrição do link. */
  aviso?: string
  /** Avisos não vistos: badge vermelho à direita ou, recolhida, bolinha no ícone. */
  naoVistos?: number
  children: string
}

function LinkTela({
  para,
  icone: Icone,
  isAtiva,
  isRecolhida,
  aviso,
  naoVistos = 0,
  children,
}: LinkTelaProps) {
  const textoNaoVistos =
    naoVistos > 0
      ? `${naoVistos} ${naoVistos === 1 ? 'aviso não visto' : 'avisos não vistos'}`
      : undefined
  return (
    <DicaDaBarra
      texto={
        aviso
          ? `${children}: ${aviso}`
          : textoNaoVistos
            ? `${children}: ${textoNaoVistos}`
            : children
      }
      isLigada={isRecolhida || aviso !== undefined}
    >
      <Link
        to={para}
        aria-current={isAtiva ? 'page' : undefined}
        aria-description={aviso ?? textoNaoVistos}
        className={classesDoItemDaBarra(isAtiva, isRecolhida)}
      >
        <span className="relative shrink-0">
          <Icone aria-hidden className="size-4" />
          {aviso && (
            <span
              aria-hidden
              data-aviso
              className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-alerta ring-2 ring-barra"
            />
          )}
          {naoVistos > 0 && isRecolhida && (
            <span
              aria-hidden
              data-bolinha-nao-vistos=""
              className="absolute -top-1 -right-1 size-2.5 rounded-full bg-destructive ring-2 ring-barra"
            />
          )}
        </span>
        <span
          className={cn(
            'transition-opacity duration-200 motion-reduce:transition-none',
            isRecolhida && 'opacity-0',
          )}
        >
          {children}
        </span>
        {naoVistos > 0 && !isRecolhida && (
          <span
            aria-hidden
            data-badge-nao-vistos=""
            className="ml-auto flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1.5 text-[0.6875rem] leading-none font-bold text-papel tabular-nums"
          >
            {textoDoBadge(naoVistos)}
          </span>
        )}
      </Link>
    </DicaDaBarra>
  )
}

function LogoDaBarra({ isRecolhida }: { isRecolhida: boolean }) {
  return (
    <Link
      to="/inicio"
      aria-label="Poose Work — ir para o Início"
      data-logo
      onClick={() => {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      className={cn(
        'relative flex h-8 shrink-0 items-center overflow-hidden rounded-md transition-[width,opacity] hover:opacity-80 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-barra-texto',
        TRANSICAO_DA_BARRA,
        isRecolhida ? 'w-8' : 'w-40',
      )}
    >
      <img
        src={simboloPooseClaro}
        alt="Poose Work"
        className="size-8 shrink-0 object-contain dark:invisible"
      />
      <img
        src={simboloPooseEscuro}
        alt="Poose Work"
        className="invisible absolute inset-y-0 left-0 size-8 shrink-0 object-contain dark:visible"
      />
      <span
        aria-hidden
        data-logo-nome
        className={cn(
          'ml-2 shrink-0 text-base font-extrabold whitespace-nowrap text-barra-texto transition-opacity duration-200 motion-reduce:transition-none',
          isRecolhida && 'opacity-0',
        )}
      >
        Poose Work
      </span>
    </Link>
  )
}

interface BarraLateralProps {
  /** Só os ícones, para a tela principal ganhar espaço. Só o usuário muda (botão ou Ctrl+B). */
  isRecolhida: boolean
  onAlternarRecolhida: () => void
}

/** Moldura lateral: nome do app, botão de recolher e as telas (quatro delas abrem uma roda). */
export function BarraLateral({ isRecolhida, onAlternarRecolhida }: BarraLateralProps) {
  const rotaDia = useMatch('/dia/:data')
  const rotaSemana = useMatch('/semana/:data')
  const rotaMes = useMatch('/mes/:data')
  const rotaAno = useMatch('/ano/:ano')
  const isNoInicio = useMatch('/inicio') !== null
  const isNasCategorias = useMatch('/categorias') !== null
  const isNoBackup = useMatch('/backup') !== null
  const isNoCofre = useMatch('/cofre') !== null
  const isNosArquivados = useMatch('/arquivados') !== null
  const isNaVisaoGeral = useMatch('/dados/visao-geral') !== null
  const isNosNumeros = useMatch('/dados/numeros') !== null
  const isNoTempo = useMatch('/dados/tempo') !== null
  const isNosGrupos = useMatch('/grupos') !== null
  const isNasNotificacoes = useMatch('/notificacoes') !== null
  const isNasNotas = useMatch({ path: '/notas', end: false }) !== null
  const isNosProcedimentos = useMatch({ path: '/procedimentos', end: false }) !== null
  // "Semana", "Mês" e "Ano" abrem o período da data que está aberta; "Dia" abre hoje.
  const dataAberta =
    rotaDia?.params.data ?? rotaSemana?.params.data ?? rotaMes?.params.data ?? hoje()
  const anoAberto = rotaAno?.params.ano ?? dataAberta.slice(0, 4)

  const lembreteDeBackup = useLembreteDeBackup()
  const totalArquivados = useTotalArquivados()
  const { naoVistos } = useDadosDosLembretes()
  const controleDaRoda = useRodaDaBarra()
  const iconeDoDia = useIconeDia()

  const [consultaBusca, setConsultaBusca] = useState('')

  // Setores na ordem horária: topo, direita, baixo, esquerda.
  const setoresDoCalendario: SetorDaRoda[] = [
    {
      nome: 'Dia',
      icone: iconeDoDia,
      classeDoArco: 'stroke-roda-violeta-1',
      para: `/dia/${hoje()}`,
      isAtiva: rotaDia !== null,
    },
    {
      nome: 'Semana',
      icone: CalendarDays,
      classeDoArco: 'stroke-roda-violeta-2',
      para: `/semana/${dataAberta}`,
      isAtiva: rotaSemana !== null,
    },
    {
      nome: 'Mês',
      icone: Calendar,
      classeDoArco: 'stroke-roda-violeta-3',
      para: `/mes/${dataAberta}`,
      isAtiva: rotaMes !== null,
    },
    {
      nome: 'Ano',
      icone: CalendarRange,
      classeDoArco: 'stroke-roda-violeta-4',
      para: `/ano/${anoAberto}`,
      isAtiva: rotaAno !== null,
    },
  ]
  const setoresDaOrganizacao: SetorDaRoda[] = [
    {
      nome: 'Grupos',
      icone: FolderKanban,
      classeDoArco: 'stroke-roda-grupos',
      para: '/grupos',
      isAtiva: isNosGrupos,
    },
    {
      nome: 'Procedimentos',
      icone: ListOrdered,
      classeDoArco: 'stroke-roda-procedimentos',
      para: '/procedimentos',
      isAtiva: isNosProcedimentos,
    },
    {
      nome: 'Notas',
      icone: StickyNote,
      classeDoArco: 'stroke-roda-notas',
      para: '/notas',
      isAtiva: isNasNotas,
    },
    {
      nome: 'Categorias',
      icone: Tags,
      classeDoArco: 'stroke-roda-categorias',
      para: '/categorias',
      isAtiva: isNasCategorias,
    },
  ]
  const setoresDosAjustes: SetorDaRoda[] = [
    {
      nome: 'Arquivados',
      icone: Archive,
      classeDoArco: 'stroke-roda-arquivados',
      para: '/arquivados',
      isAtiva: isNosArquivados,
      selo: totalArquivados,
    },
    {
      nome: 'Backup',
      icone: HardDriveDownload,
      classeDoArco: 'stroke-roda-backup',
      para: '/backup',
      isAtiva: isNoBackup,
      aviso: lembreteDeBackup,
    },
    { nome: 'Tema', icone: Contrast, classeDoArco: 'stroke-roda-tema', isTema: true },
    {
      nome: 'Cofre',
      icone: Lock,
      classeDoArco: 'stroke-roda-cofre',
      para: '/cofre',
      isAtiva: isNoCofre,
    },
  ]

  const setoresDosDados: SetorDaRoda[] = [
    {
      nome: 'Visão geral',
      icone: LayoutDashboard,
      classeDoArco: 'stroke-roda-visao-geral',
      para: '/dados/visao-geral',
      isAtiva: isNaVisaoGeral,
    },
    {
      nome: 'Números',
      icone: ListChecks,
      classeDoArco: 'stroke-roda-numeros',
      para: '/dados/numeros',
      isAtiva: isNosNumeros,
    },
    {
      nome: 'Tempo',
      icone: Clock,
      classeDoArco: 'stroke-roda-tempo',
      para: '/dados/tempo',
      isAtiva: isNoTempo,
    },
  ]

  const todosDestinos: DestinoDaBarra[] = [
    {
      nome: 'Início',
      icone: House,
      para: '/inicio',
      isAtiva: isNoInicio,
    },
  ]

  for (const setor of setoresDoCalendario) {
    if (setor.para) {
      todosDestinos.push({
        nome: setor.nome,
        icone: setor.icone,
        para: setor.para,
        isAtiva: setor.isAtiva ?? false,
        grupo: 'Calendário',
      })
    }
  }

  for (const setor of setoresDaOrganizacao) {
    if (setor.para) {
      todosDestinos.push({
        nome: setor.nome,
        icone: setor.icone,
        para: setor.para,
        isAtiva: setor.isAtiva ?? false,
        grupo: 'Organização',
      })
    }
  }

  for (const setor of setoresDosAjustes) {
    if (setor.para) {
      todosDestinos.push({
        nome: setor.nome,
        icone: setor.icone,
        para: setor.para,
        isAtiva: setor.isAtiva ?? false,
        grupo: 'Ajustes',
      })
    }
  }

  for (const setor of setoresDosDados) {
    if (setor.para) {
      todosDestinos.push({
        nome: setor.nome,
        icone: setor.icone,
        para: setor.para,
        isAtiva: setor.isAtiva ?? false,
        grupo: 'Dados',
      })
    }
  }

  todosDestinos.push({
    nome: 'Notificações',
    icone: Bell,
    para: '/notificacoes',
    isAtiva: isNasNotificacoes,
  })

  const destinosFiltrados = filtrarDestinos(todosDestinos, consultaBusca)

  return (
    // O fundo acompanha a página inteira; o conteúdo fica preso no topo ao rolar.
    <div className="shrink-0 border-r border-barra-borda bg-barra text-barra-texto">
      <aside
        className={cn(
          // A tela principal é `flex-1`: acompanha a largura a cada quadro, sem pular.
          'sticky top-0 flex h-dvh flex-col overflow-x-hidden overflow-y-auto py-5 transition-[width,padding]',
          TRANSICAO_DA_BARRA,
          isRecolhida ? 'w-16 px-2' : 'w-56 px-3',
        )}
      >
        <div
          className={cn(
            'mb-4 flex items-center',
            isRecolhida ? 'flex-col gap-3' : 'justify-between pl-2',
          )}
        >
          <LogoDaBarra isRecolhida={isRecolhida} />
          <DicaDaBarra texto={isRecolhida ? 'Expandir menu' : 'Recolher menu'}>
            <button
              type="button"
              aria-label={isRecolhida ? 'Expandir menu' : 'Recolher menu'}
              aria-keyshortcuts="Control+B"
              onClick={onAlternarRecolhida}
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-barra-suave transition-colors hover:bg-barra-realce hover:text-barra-texto focus-visible:outline-2 focus-visible:outline-barra-texto"
            >
              {isRecolhida ? (
                <PanelLeftOpen aria-hidden className="size-4" />
              ) : (
                <PanelLeftClose aria-hidden className="size-4" />
              )}
            </button>
          </DicaDaBarra>
        </div>
        <BuscaDaBarra
          isRecolhida={isRecolhida}
          onAlternarRecolhida={onAlternarRecolhida}
          consulta={consultaBusca}
          onMudarConsulta={setConsultaBusca}
          destinosFiltrados={destinosFiltrados}
        />
        {!consultaBusca && (
          <nav aria-label="Telas" className="flex flex-1 flex-col gap-0.5">
            <LinkTela para="/inicio" icone={House} isAtiva={isNoInicio} isRecolhida={isRecolhida}>
              Início
            </LinkTela>
            <ItemComRoda
              id="calendario"
              nome="Calendário"
              icone={CalendarFold}
              setores={setoresDoCalendario}
              isRecolhida={isRecolhida}
              controle={controleDaRoda}
            />
            <ItemComRoda
              id="organizacao"
              nome="Organização"
              icone={Shapes}
              setores={setoresDaOrganizacao}
              isRecolhida={isRecolhida}
              controle={controleDaRoda}
            />
            <ItemComRoda
              id="ajustes"
              nome="Ajustes"
              icone={Settings}
              setores={setoresDosAjustes}
              isRecolhida={isRecolhida}
              aviso={lembreteDeBackup}
              controle={controleDaRoda}
            />
            <ItemComRoda
              id="dados"
              nome="Dados"
              icone={ChartColumn}
              setores={setoresDosDados}
              isRecolhida={isRecolhida}
              controle={controleDaRoda}
            />
            <LinkTela
              para="/notificacoes"
              icone={Bell}
              isAtiva={isNasNotificacoes}
              isRecolhida={isRecolhida}
              naoVistos={naoVistos}
            >
              Notificações
            </LinkTela>
          </nav>
        )}
      </aside>
    </div>
  )
}
