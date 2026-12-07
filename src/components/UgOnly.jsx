import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isPg } from '../utils/level'

// Route guard for tools that only exist for NEET UG (rank predictor, UG papers / mock tests).
// PG students get a clear explanation and a way forward instead of UG content. Admins pass through.
export default function UgOnly({ title, reason, children }) {
  const { user } = useAuth()
  if (!isPg(user) || user?.role === 'ADMIN') return children

  return (
    <div className="page-container">
      <div className="page-header animate-in">
        <div>
          <p className="section-label">NEET PG</p>
          <h1 className="page-title">{title} is not available for PG</h1>
          <p className="page-subtitle">{reason}</p>
        </div>
      </div>
      <div className="card animate-in" style={{ padding: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="material-icons" style={{ color: 'var(--primary)', fontSize: '2rem' }}>school</span>
        <p style={{ flex: '1 1 260px', fontSize: '0.92rem', lineHeight: 1.5 }}>
          Add your NEET PG rank in <strong>My Profile</strong>, then use the <strong>PG College Predictor</strong> to see
          MD / MS / DNB seats you can reach, by speciality, quota and category.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/dashboard/profile" className="btn-secondary">My Profile</Link>
          <Link to="/dashboard/college-predictor" className="btn-primary">PG College Predictor</Link>
        </div>
      </div>
    </div>
  )
}
