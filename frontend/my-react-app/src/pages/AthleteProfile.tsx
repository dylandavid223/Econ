import { Link, useParams } from 'react-router-dom'

/**
 * The profile page for a single athlete.
 *
 * The route already exists (/athlete/:id) and is linked from the athletes
 * grid - the profile data itself arrives with the public athletes API.
 */
export default function AthleteProfile() {
  const { id } = useParams()

  return (
    <section className="section section-cream">
      <div className="container">
        <div className="empty-state">
          <span className="hero-eyebrow">Athlete Profile</span>
          <h3>Profile {id ?? ''}</h3>
          <p>
            Individual athlete profiles are published once a profile is
            verified. The athletes directory lists every public profile.
          </p>
          <Link to="/athletes" className="btn-primary">
            Browse athletes
          </Link>
        </div>
      </div>
    </section>
  )
}
