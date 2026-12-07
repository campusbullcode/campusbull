import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isPg } from '../utils/level'

// Route guard for tools that only exist for NEET PG (percentile generator, PG papers).
// UG students get a clear explanation instead of PG content. Admins pass through.
export default function PgOnly({ title, reason, children }) {
  const { user } = useAuth()
  if (isPg(user) || user?.role === 'ADMIN') return children

  return (
    <div className="page-container">
      <div className="page-header animate-in">
        <div>
          <p className="section-label">NEET PG</p>
          <h1 className="page-title">{title} is for NEET PG students</h1>
          <p className="page-subtitle">{reason}</p>
        </div>
      </div>
      <div className="card animate-in" style={{ padding: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="material-icons" style={{ color: 'var(--primary)', fontSize: '2rem' }}>school</span>
        <p style={{ flex: '1 1 260px', fontSize: '0.92rem', lineHeight: 1.5 }}>
          Your profile is set to <strong>UG</strong>. If you are preparing for NEET PG, change your level in <strong>My Profile</strong>.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/dashboard/profile" className="btn-secondary">My Profile</Link>
          <Link to="/dashboard" className="btn-primary">Back to Home</Link>
        </div>
      </div>
    </div>
  )
}
