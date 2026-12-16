import { Navigate, Route, Routes } from 'react-router'
import { LogoutProvider } from './features/auth/useLogout.js'
import RequireAuth from './components/auth/RequireAuth.jsx'
import RequireRole from './components/auth/RequireRole.jsx'
import LoginPage from './features/auth/LoginPage.jsx'
import SignUpPage from './features/auth/SignUpPage.jsx'
import AuthRecoveryPage from './features/auth/AuthRecoveryPage.jsx'
import AccessDeniedPage from './features/workspaces/AccessDeniedPage.jsx'
import EmployeeWorkspacePage from './features/workspaces/EmployeeWorkspacePage.jsx'
import ManagerWorkspacePage from './features/workspaces/ManagerWorkspacePage.jsx'
import ManagerDashboardPage from './features/workspaces/ManagerDashboardPage.jsx'
import HomePage from './pages/HomePage.jsx'
import SiteFooter from './components/SiteFooter.jsx'

export default function App() {
  return (
    <LogoutProvider>
      <div className="app-shell">
        <div className="app-route">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/recovery" element={<AuthRecoveryPage />} />
            <Route element={<RequireAuth />}>
              <Route path="/employee" element={<EmployeeWorkspacePage />} />
              <Route element={<RequireRole allowedRoles={['manager']} />}>
                <Route path="/manager" element={<ManagerWorkspacePage />} />
                <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
              </Route>
              <Route path="/access-denied" element={<AccessDeniedPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <SiteFooter />
      </div>
    </LogoutProvider>
  )
}
