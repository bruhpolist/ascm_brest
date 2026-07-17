import { HashRouter } from 'react-router-dom'
import { AuthProvider } from '../features/auth/model/auth-context'
import { AppRouter } from './router/app-router'

export function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </HashRouter>
  )
}
