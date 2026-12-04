import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { EndingPage } from './pages/EndingPage'
import { EraPage } from './pages/EraPage'
import { IntroPage } from './pages/IntroPage'
import { LoginPage } from './pages/LoginPage'
import { MuseumPage } from './pages/MuseumPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { TitlePage } from './pages/TitlePage'

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TitlePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="intro" element={<IntroPage />} />
          <Route path="museum" element={<MuseumPage />} />
          <Route path="era/:eraId" element={<EraPage />} />
          <Route path="ending" element={<EndingPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
