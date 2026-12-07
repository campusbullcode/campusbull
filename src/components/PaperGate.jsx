import { useParams } from 'react-router-dom'
import UgOnly from './UgOnly'
import PgOnly from './PgOnly'

// Papers are separated by level through their slug: "neet-pg-<year>" is a PG paper, everything else is UG.
export const isPgSlug = (slug) => String(slug || '').toLowerCase().startsWith('neet-pg')

export default function PaperGate({ children }) {
  const { slug } = useParams()
  if (isPgSlug(slug)) {
    return <PgOnly title="PG papers" reason="This is a NEET PG paper.">{children}</PgOnly>
  }
  return (
    <UgOnly title="Question Papers" reason="These are NEET UG previous-year papers. NEET PG papers are in PG Papers.">
      {children}
    </UgOnly>
  )
}
