import { Navigate } from 'react-router'
import { useAuth } from '../components/auth/AuthProvider.jsx'
import AuthRecoveryPage from '../features/auth/AuthRecoveryPage.jsx'
import { getVerifiedIdentity, getWorkspacePath } from '../features/auth/identity.js'

function CheckingSession() {
  return (
    <main className="auth-state-page">
      <section className="auth-state-panel" role="status" aria-live="polite">
        <h1>Checking your account…</h1>
        <p>Your workspace will open after the session and profile are verified.</p>
      </section>
    </main>
  )
}

export default function HomePage() {
  const auth = useAuth()
  const identity = getVerifiedIdentity(auth)

  if (auth.status === 'unauthenticated') return <Navigate to="/login" replace />
  if (auth.status === 'loading') return <CheckingSession />
  if (!identity) return <AuthRecoveryPage />

  return <Navigate to={getWorkspacePath(identity.role)} replace />
}
