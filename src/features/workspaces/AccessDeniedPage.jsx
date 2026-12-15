import { Link, Navigate } from 'react-router'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getVerifiedIdentity } from '../auth/identity.js'

export default function AccessDeniedPage() {
  const auth = useAuth()
  const identity = getVerifiedIdentity(auth)

  if (identity?.role === 'manager') return <Navigate to="/manager" replace />

  return (
    <section className="auth-state-panel" aria-labelledby="access-denied-title">
      <h1 id="access-denied-title">Manager access is required</h1>
      <p>Your verified profile does not have manager access. You can continue to your employee workspace.</p>
      <div className="auth-state-actions">
        <Link className="signup-button" to="/employee">Go to employee workspace</Link>
      </div>
    </section>
  )
}
