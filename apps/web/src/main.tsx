import { StrictMode, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { MarketingLayout } from './components/MarketingLayout'
import { RouteError } from './components/RouteError'
import './index.css'

const page =
  <M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M & string) =>
  async () => ({ Component: (await load())[name] as ComponentType })

const router = createBrowserRouter([
  {
    element: <MarketingLayout />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <div className="min-h-screen bg-bg" />,
    children: [
      { path: '/', lazy: page(() => import('./pages/marketing/Landing'), 'Landing') },
      { path: '/legal', lazy: page(() => import('./pages/marketing/Legal'), 'Legal') },
      { path: '/changelog', lazy: page(() => import('./pages/marketing/Support'), 'Changelog') },
      { path: '/status', lazy: page(() => import('./pages/marketing/Support'), 'Status') }
    ]
  },
  { path: '/entrar', errorElement: <RouteError />, lazy: page(() => import('./pages/auth/Auth'), 'Login') },
  { path: '/cadastro', errorElement: <RouteError />, lazy: page(() => import('./pages/auth/Auth'), 'Signup') },
  { path: '/onboarding', errorElement: <RouteError />, lazy: page(() => import('./pages/auth/Onboarding'), 'Onboarding') },
  {
    path: '/app',
    errorElement: <RouteError />,
    lazy: page(() => import('./pages/app/AppLayout'), 'AppLayout'),
    children: [
      { index: true, lazy: page(() => import('./pages/app/Dashboard'), 'Dashboard') },
      { path: 'inbox', lazy: page(() => import('./pages/app/Inbox'), 'Inbox') },
      { path: 'conciliacao', lazy: page(() => import('./pages/app/Reconcile'), 'Reconcile') },
      { path: 'empresas', lazy: page(() => import('./pages/app/Companies'), 'Companies') },
      { path: 'empresas/:id', lazy: page(() => import('./pages/app/Companies'), 'CompanyDetail') },
      { path: 'documentos/:id', lazy: page(() => import('./pages/app/DocumentDetail'), 'DocumentDetail') },
      { path: 'conta', lazy: page(() => import('./pages/app/Account'), 'Account') },
      { path: 'agente', lazy: page(() => import('./pages/app/Agent'), 'Agent') },
      { path: 'auditoria', lazy: page(() => import('./pages/app/Audit'), 'Audit') },
      { path: 'configuracoes', lazy: page(() => import('./pages/app/Settings'), 'Settings') }
    ]
  },
  { path: '*', lazy: page(() => import('./pages/marketing/Support'), 'NotFound') }
])

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado')

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)
