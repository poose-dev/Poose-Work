import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { LayoutApp } from '@/app/layout-app'
import { AcessoPage } from '@/features/acesso/acesso-page'
import { ContaPage } from '@/features/acesso/conta-page'
import { AnoPage } from '@/features/ano/ano-page'
import { ArquivadosPage } from '@/features/arquivados/arquivados-page'
import { BackupPage } from '@/features/backup/backup-page'
import { CategoriasPage } from '@/features/categorias/categorias-page'
import { CofrePage } from '@/features/cofre/cofre-page'
import { NumerosPage } from '@/features/dados/numeros-page'
import { TempoPage } from '@/features/dados/tempo-page'
import { VisaoGeralPage } from '@/features/dados/visao-geral-page'
import { DiaPage } from '@/features/dia/dia-page'
import { GruposPage } from '@/features/grupos/grupos-page'
import { InicioPage } from '@/features/inicio/inicio-page'
import { MesPage } from '@/features/mes/mes-page'
import { NotaPage } from '@/features/notas/nota-page'
import { NotasPage } from '@/features/notas/notas-page'
import { NotificacoesPage } from '@/features/notificacoes/notificacoes-page'
import { NovoProcedimentoPage } from '@/features/procedimentos/novo-procedimento-page'
import { ProcedimentoPage } from '@/features/procedimentos/procedimento-page'
import { ProcedimentosPage } from '@/features/procedimentos/procedimentos-page'
import { SemanaPage } from '@/features/semana/semana-page'

/** Exportadas à parte para os testes montarem o app com um roteador em memória. */
const rotasLocais: RouteObject[] = [
  {
    element: <LayoutApp />,
    children: [
      { path: '/', element: <Navigate to="/inicio" replace /> },
      { path: '/inicio', element: <InicioPage /> },
      { path: '/dia/:data', element: <DiaPage /> },
      { path: '/semana/:data', element: <SemanaPage /> },
      { path: '/mes/:data', element: <MesPage /> },
      { path: '/ano/:ano', element: <AnoPage /> },
      { path: '/grupos', element: <GruposPage /> },
      { path: '/notificacoes', element: <NotificacoesPage /> },
      { path: '/procedimentos', element: <ProcedimentosPage /> },
      { path: '/procedimentos/novo', element: <NovoProcedimentoPage /> },
      { path: '/procedimentos/:id', element: <ProcedimentoPage /> },
      { path: '/notas', element: <NotasPage /> },
      { path: '/notas/:id', element: <NotaPage /> },
      { path: '/categorias', element: <CategoriasPage /> },
      { path: '/arquivados', element: <ArquivadosPage /> },
      { path: '/dados', element: <Navigate to="/dados/visao-geral" replace /> },
      { path: '/dados/visao-geral', element: <VisaoGeralPage /> },
      { path: '/dados/numeros', element: <NumerosPage /> },
      { path: '/dados/tempo', element: <TempoPage /> },
      { path: '/backup', element: <BackupPage /> },
      { path: '/cofre', element: <CofrePage /> },
      { path: '*', element: <Navigate to="/inicio" replace /> },
    ],
  },
]

export const rotas: RouteObject[] = [
  { path: '/login', element: <AcessoPage key="login" modo="login" /> },
  { path: '/recuperar-senha', element: <AcessoPage key="recuperar" modo="recuperar" /> },
  { path: '/ativar-conta', element: <AcessoPage key="ativar" modo="ativar" /> },
  { path: '/redefinir-senha', element: <AcessoPage key="redefinir" modo="redefinir" /> },
  { path: '/conta', element: <ContaPage /> },
  // A versão online só expõe contas nesta fase. O calendário local usa dados da origem,
  // compartilhados entre contas que usassem o mesmo perfil de navegador.
  ...(import.meta.env.VITE_POOSE_CONTAS === '1'
    ? [{ path: '*', element: <Navigate to="/login" replace /> }]
    : rotasLocais),
]

// No GitHub Pages o app mora em /memoria/ (`base` do Vite); no dev, na raiz.
export const router = createBrowserRouter(rotas, {
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
})
