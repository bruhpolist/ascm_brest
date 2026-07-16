import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '../features/auth/model/auth-context'
import { AppRouter } from './router/app-router'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  )
}
