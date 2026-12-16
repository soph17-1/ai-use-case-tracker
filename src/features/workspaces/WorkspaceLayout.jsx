import { Link, NavLink } from 'react-router'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { useLogout } from '../auth/useLogout.js'

export function WorkspaceLayout({ identity, children }) {
  const auth = useAuth()
  const logout = useLogout()
  const isManager = identity.role === 'manager'

  return (
    <div className="workspace-page">
      <header className="workspace-header">
        <Link className="workspace-brand" to={isManager ? '/manager' : '/employee'}>AI Use-Case Tracker</Link>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          <NavLink to="/employee" className={({ isActive }) => isActive ? 'workspace-nav__link is-active' : 'workspace-nav__link'}>
            Employee workspace
          </NavLink>
          {isManager && (
            <>
              <NavLink end to="/manager" className={({ isActive }) => isActive ? 'workspace-nav__link is-active' : 'workspace-nav__link'}>
                Manager Review
              </NavLink>
              <NavLink to="/manager/dashboard" className={({ isActive }) => isActive ? 'workspace-nav__link is-active' : 'workspace-nav__link'}>
                Manager Dashboard
              </NavLink>
            </>
          )}
        </nav>
        <div className="workspace-account">
          <span>{identity.profile.full_name}</span>
          <span className="workspace-account__role">{identity.role}</span>
          <button className="signup-text-button" type="button" onClick={logout.handleLogout} disabled={logout.isPending}>
            {logout.isPending ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>
      {logout.message && logout.status !== 'success' && (
        <p className={`workspace-notice${logout.status === 'error' ? ' workspace-notice--error' : ''}`} role={logout.status === 'error' ? 'alert' : 'status'}>
          {logout.message}
        </p>
      )}
      {logout.status === 'request-timeout' && (
        <button className="workspace-reload" type="button" onClick={() => window.location.reload()}>
          Reload to check session
        </button>
      )}
      {auth.status === 'authenticated' && auth.session?.user?.id === identity.id && children}
    </div>
  )
}
