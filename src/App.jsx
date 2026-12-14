import { Route, Routes } from 'react-router'
import LoginPage from './features/auth/LoginPage.jsx'
import SignUpPage from './features/auth/SignUpPage.jsx'
import HomePage from './pages/HomePage.jsx'

function NotFoundPage() {
  return <main className="p-8 text-center">Page not found.</main>
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignUpPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
