import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/model/use-auth'
import { AppHeader } from '../../widgets/app-header/ui/app-header'
import { Sidebar } from '../../widgets/sidebar/ui/sidebar'

export function AppLayout() {
  const { isAuthenticated, isAuthLoading } = useAuth()
  const location = useLocation()

  if (isAuthLoading) {
    return null
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <div className="shell">
      <Sidebar />
      <div className="shell__body">
        <AppHeader />
        <main className="page">
          <div className="motion-page" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
