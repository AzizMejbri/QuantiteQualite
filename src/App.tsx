import { Route, Routes } from 'react-router-dom'
import { HomeRedirect } from './components/HomeRedirect'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { EraPage } from './pages/EraPage'
import { LoginPage } from './pages/LoginPage'
import { MuseumPage } from './pages/MuseumPage'
import { NotFoundPage } from './pages/NotFoundPage'

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomeRedirect />} />
        <Route path="login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="museum" element={<MuseumPage />} />
          <Route path="era/:eraId" element={<EraPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
