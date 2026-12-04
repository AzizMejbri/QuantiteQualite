import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { EraPage } from './pages/EraPage'
import { LoginPage } from './pages/LoginPage'
import { MuseumPage } from './pages/MuseumPage'
import { NotFoundPage } from './pages/NotFoundPage'

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/login" replace />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="museum" element={<MuseumPage />} />
        <Route path="era/:eraId" element={<EraPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
