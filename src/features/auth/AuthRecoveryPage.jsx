import { Link, Navigate, useNavigate } from 'react-router'
import { useEffect } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { useLogout } from './useLogout.js'
import { getVerifiedIdentity, getWorkspacePath } from './identity.js'
import AuthLayout from './AuthLayout.jsx'

function LogoutAction() {
  const logout = useLogout()
  const auth = useAuth()

  if (!auth.session?.user?.id) return null

  return (
    <div className="auth-state-actions">
      <button className="signup-button signup-button--secondary" type="button" onClick={logout.handleLogout} disabled={logout.isPending}>
        {logout.isPending ? 'Signing out…' : 'Sign out'}
      </button>
      {logout.message && logout.status !== 'success' && (
        <p className={logout.status === 'error' ? 'auth-state-error' : 'auth-state-note'} role={logout.status === 'error' ? 'alert' : 'status'}>
          {logout.message}
        </p>
      )}
      {logout.status === 'request-timeout' && (
        <button className="signup-text-button" type="button" onClick={() => window.location.reload()}>
          Reload to check session
        </button>
      )}
    </div>
  )
}

export default function AuthRecoveryPage() {
  const auth = useAuth()
  const logout = useLogout()
  const navigate = useNavigate()
  const identity = getVerifiedIdentity(auth)
  const sessionUserId = auth.session?.user?.id
  const hasActiveSession = Boolean(sessionUserId)
  const matchingSession = Boolean(sessionUserId && auth.user?.id === sessionUserId)
  const canRetryProfile = auth.status === 'profile-error' && matchingSession
  const isSessionError = auth.status === 'error'
  const isLoading = auth.status === 'loading'
  const isUnauthenticated = auth.status === 'unauthenticated'
  const isProfileError = auth.status === 'profile-error'
  const isInconsistentIdentity = auth.status === 'authenticated' && !identity
  const canReload = isSessionError
    || isInconsistentIdentity
    || (isProfileError && !matchingSession)

  useEffect(() => {
    if (auth.status === 'unauthenticated' && logout.status === 'success') {
      navigate('/login', { replace: true })
    }
  }, [auth.status, logout.status, navigate])

  if (identity) return <Navigate to={getWorkspacePath(identity.role)} replace />

  return (
    <AuthLayout page="recovery" compact>
      <section className="auth-state-panel" aria-labelledby="recovery-title">
        <h1 id="recovery-title">
          {isLoading
            ? 'Checking your account…'
            : isSessionError
              ? 'We couldn’t check your session.'
              : isUnauthenticated
                ? 'No active session.'
                : isInconsistentIdentity
                  ? 'Account identity could not be verified.'
                  : 'We couldn’t verify your profile.'}
        </h1>
        <p role={isSessionError ? 'alert' : 'status'}>
          {isLoading
            ? 'Protected workspace content stays hidden until your account is checked.'
            : isSessionError
              ? 'Reload to check the current sign-in state before continuing.'
              : isUnauthenticated
                ? 'There is no active sign-in session to verify. Sign in to continue.'
                : isInconsistentIdentity
                  ? hasActiveSession
                    ? 'A session is active, but its identity does not match the verified profile state. Reload to check the current account.'
                    : 'The account identity is inconsistent and no active session is available. Reload to check again.'
                  : hasActiveSession
                    ? matchingSession
                      ? 'A session is active, but its matching profile could not be verified.'
                      : 'A session is active, but the session and profile identities do not match.'
                    : 'The profile could not be verified, and no active session is available.'}
        </p>
        <div className="auth-state-actions">
          {canRetryProfile && (
            <button className="signup-button" type="button" onClick={auth.retryProfile}>
              Retry profile check
            </button>
          )}
          {canReload && (
            <button className="signup-button signup-button--secondary" type="button" onClick={() => window.location.reload()}>
              Reload and check again
            </button>
          )}
          <LogoutAction />
          {(isUnauthenticated || (!hasActiveSession && !isLoading && !isSessionError)) && (
            <Link className="signup-text-button" to="/login">Go to sign in</Link>
          )}
        </div>
      </section>
    </AuthLayout>
  )
}
