import { Route, Routes } from 'react-router'
import HomePage from './pages/HomePage.jsx'

function NotFoundPage() {
  return <main className="p-8 text-center">Page not found.</main>
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
