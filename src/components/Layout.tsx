import { Outlet } from 'react-router-dom'

export function Layout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="app-kicker">Nuit de l'Info 2026 · TPS Challenge</p>
        <h1>The Shattered Portal</h1>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
