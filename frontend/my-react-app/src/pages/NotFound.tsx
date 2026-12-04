import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="section section-cream">
      <div className="container">
        <div className="empty-state">
          <span className="hero-eyebrow">404</span>
          <h3>We could not find that page</h3>
          <p>
            The link may be broken, or the page may have moved. Everything
            else is still where you left it.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <Link to="/" className="btn-primary">
              Back to home
            </Link>
            <Link to="/marketplace" className="btn-outline">
              Browse devices
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
