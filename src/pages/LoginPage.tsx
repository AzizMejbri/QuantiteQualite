import { Link } from 'react-router-dom'

export function LoginPage() {
  return (
    <section className="panel" aria-labelledby="login-title">
      <p className="app-kicker">Accès visiteur</p>
      <h2 id="login-title">Connexion</h2>
      <p className="panel-copy">
        L'authentification Supabase sera branchée au prochain jalon.
      </p>
      <Link className="button" to="/museum">
        Entrer dans le musée
      </Link>
    </section>
  )
}
