import { Link, NavLink } from 'react-router'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import BrandMark from '../../components/BrandMark.jsx'
import { useLogout } from '../auth/useLogout.js'

function WorkspaceIcon({ name }) {
  const common = { 'aria-hidden': true, fill: 'none', height: 20, viewBox: '0 0 24 24', width: 20 }
  if (name === 'cases') return <svg {...common}><path d="M4 6.5h16M4 12h16M4 17.5h16" /><path d="m2.5 6.5 1.5-2h16l1.5 2M2.5 17.5l1.5 2h16l1.5-2" /></svg>
  if (name === 'review') return <svg {...common}><path d="m4 6 1.5 1.5L8 5M11 6h9M4 13l1.5 1.5L8 12m3 1h9M4 20l1.5 1.5L8 19m3 1h9" /></svg>
  return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.2" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.2" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.2" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.2" /></svg>
}

function getInitials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'
}

export function WorkspaceLayout({ identity, children }) {
  const auth = useAuth()
  const logout = useLogout()
  const isManager = identity.role === 'manager'

  return (
    <div className="workspace-page">
      <aside className="workspace-sidebar" aria-label="Workspace sidebar">
        <Link className="workspace-brand" to={isManager ? '/manager' : '/employee'}>
          <BrandMark size={34} />
          <span>AI Tracker</span>
        </Link>
        <div className="workspace-nav-label">Workspace</div>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          <NavLink to="/employee" aria-label="Employee workspace" className={({ isActive }) => isActive ? 'workspace-nav__link is-active' : 'workspace-nav__link'}>
            <WorkspaceIcon name="cases" /><span>My use cases</span>
          </NavLink>
          {isManager && (
            <>
              <NavLink end to="/manager" aria-label="Manager Review" className={({ isActive }) => isActive ? 'workspace-nav__link is-active' : 'workspace-nav__link'}>
                <WorkspaceIcon name="review" /><span>Review</span>
              </NavLink>
              <NavLink to="/manager/dashboard" aria-label="Manager Dashboard" className={({ isActive }) => isActive ? 'workspace-nav__link is-active' : 'workspace-nav__link'}>
                <WorkspaceIcon name="dashboard" /><span>Dashboard</span>
              </NavLink>
            </>
          )}
        </nav>
        <div className="workspace-sidebar__bottom">
          <div className="workspace-sidebar__account">
            <div className="workspace-account">
              <span className="workspace-account__avatar" aria-hidden="true">{getInitials(identity.profile.full_name)}</span>
              <span className="workspace-account__details">
                <span className="workspace-account__name">{identity.profile.full_name}</span>
                <span className="workspace-account__role">{identity.role}</span>
              </span>
            </div>
            <button className="workspace-signout" type="button" onClick={logout.handleLogout} disabled={logout.isPending}>
              {logout.isPending ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace-content">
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
    </div>
  )
}
