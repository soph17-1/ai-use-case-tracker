import { Navigate, Outlet } from 'react-router'
import { useAuth } from './AuthProvider.jsx'
import AuthRecoveryPage from '../../features/auth/AuthRecoveryPage.jsx'
import { getVerifiedIdentity } from '../../features/auth/identity.js'
import { WorkspaceLayout } from '../../features/workspaces/WorkspaceLayout.jsx'

function CheckingSession() {
  return (
    <main className="auth-state-page">
      <section className="auth-state-panel" role="status" aria-live="polite">
        <h1>Checking your account…</h1>
        <p>Your workspace will appear after the session and profile are verified.</p>
      </section>
    </main>
  )
}

export default function RequireAuth() {
  const auth = useAuth()
  const identity = getVerifiedIdentity(auth)

  if (auth.status === 'unauthenticated') return <Navigate to="/login" replace />
  if (auth.status === 'loading') return <CheckingSession />
  if (!identity) return <AuthRecoveryPage />

  return (
    <WorkspaceLayout identity={identity}>
      <Outlet />
    </WorkspaceLayout>
  )
}
