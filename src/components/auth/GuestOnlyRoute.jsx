import { Navigate } from 'react-router'
import { useAuth } from './AuthProvider.jsx'
import { getVerifiedIdentity, getWorkspacePath } from '../../features/auth/identity.js'

export default function GuestOnlyRoute() {
  const auth = useAuth()
  const identity = getVerifiedIdentity(auth)
  const destination = identity ? getWorkspacePath(identity.role) : null
  if (auth.status === 'authenticated' && !identity) return <Navigate to="/recovery" replace />
  return destination ? <Navigate to={destination} replace /> : null
}
