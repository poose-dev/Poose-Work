import type { ReactNode } from 'react'
import simboloClaro from '@/assets/simbolo-poose-claro.png'
import simboloEscuro from '@/assets/simbolo-poose-escuro.png'

export function MolduraDeAcesso({
  titulo,
  children,
  larga = false,
}: {
  titulo: string
  children: ReactNode
  larga?: boolean
}) {
  return (
    <main className="relative isolate grid min-h-svh place-items-center overflow-hidden bg-background px-5 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[32px_32px] opacity-65 [mask-image:radial-gradient(ellipse_at_center,var(--foreground)_12%,transparent_70%)]"
      />
      <section
        aria-labelledby="titulo-acesso"
        className={`w-full rounded-sm border border-border bg-card text-card-foreground shadow-[8px_8px_0_var(--border)] ${larga ? 'max-w-2xl' : 'max-w-md'}`}
      >
        <header className="flex flex-col items-center gap-3 border-b border-border px-6 py-7 text-center">
          <div className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight">
            <img src={simboloClaro} alt="" className="size-7 object-contain dark:hidden" />
            <img src={simboloEscuro} alt="" className="hidden size-7 object-contain dark:block" />
            Poose Work
          </div>
          <h1 id="titulo-acesso" className="text-base font-semibold text-muted-foreground">
            {titulo}
          </h1>
        </header>
        <div className="p-6 sm:p-8">{children}</div>
      </section>
    </main>
  )
}
