import { Navigate, Outlet } from 'react-router'
import { useAuth } from './AuthProvider.jsx'
import { getVerifiedIdentity } from '../../features/auth/identity.js'

export default function RequireRole({ allowedRoles }) {
  const identity = getVerifiedIdentity(useAuth())

  if (!identity) return <Navigate to="/recovery" replace />
  if (!allowedRoles.includes(identity.role)) return <Navigate to="/access-denied" replace />
  return <Outlet />
}
