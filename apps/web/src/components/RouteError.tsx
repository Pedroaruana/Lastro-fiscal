import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { LogoMark } from './Logo'

const isChunkError = (e: unknown) =>
  e instanceof Error && /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(e.message)

export const RouteError = () => {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : null
  const chunk = isChunkError(error)
  const ref = Math.random().toString(36).slice(2, 8).toUpperCase()

  if (import.meta.env.DEV) console.error(error)

  const title = status === 404 ? 'Essa página não existe.' : chunk ? 'Saiu uma versão nova.' : 'Algo quebrou por aqui.'
  const sub =
    status === 404
      ? 'Confira o endereço ou volte para o início.'
      : chunk
        ? 'Recarregue a página para usar a versão mais recente.'
        : 'O erro foi registrado. Tente de novo; se continuar, mande o código abaixo para o suporte.'

  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-center">
      <div className="max-w-[520px]">
        <LogoMark className="mx-auto size-10" />
        <h1 className="h-display mt-6 text-5xl">{title}</h1>
        <p className="mt-4 text-muted">{sub}</p>
        <div className="mt-8 flex justify-center gap-3">
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Recarregar
          </button>
          <Link to="/" className="btn">
            Ir para o início
          </Link>
        </div>
        {!status && <p className="mt-8 font-mono text-xs text-muted">código {ref}</p>}
      </div>
    </main>
  )
}
