import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import SeoPage from './pages/SeoPage'
import { SEO_PAGES } from './constants/seoPages'
import { trackPageView } from './utils/analytics'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import UgOnly from './components/UgOnly'
import PgOnly from './components/PgOnly'
import PaperGate from './components/PaperGate'
import PercentileGenerator from './pages/PercentileGenerator'
import PgPapers from './pages/PgPapers'
import LandingPage from './pages/LandingPage'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import RankPredictor from './pages/RankPredictor'
import MockTests from './pages/MockTests'
import MockTestInterface from './pages/MockTestInterface'
import QuestionPapers from './pages/QuestionPapers'
import PaperTest from './pages/PaperTest'
import CollegePredictor from './pages/CollegePredictor'
import PersonalizedGuide from './pages/PersonalizedGuide'
import ExpertCounselling from './pages/ExpertCounselling'
import AdminDashboard from './pages/admin/AdminDashboard'
import Profile from './pages/Profile'
import AdmissionCounselling from './pages/AdmissionCounselling'
import BangaloreColleges from './pages/BangaloreColleges'

const ProtectedRoute = ({ children, requireAdmin = false }) => {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div style={{height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>Loading...</div>
  if (!user) return <Navigate to="/" replace />
  if (requireAdmin && user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />
  
  const isProfileIncomplete = !user.ugOrPg || !user.bestRank || !user.phone || !user.address;
  const hasPrompted = sessionStorage.getItem('profilePrompted');

  if (isProfileIncomplete && !hasPrompted && location.pathname !== '/dashboard/profile') {
    sessionStorage.setItem('profilePrompted', 'true');
    return <Navigate to="/dashboard/profile" replace state={{ message: 'Please complete your profile to access all features.' }} />
  }

  return children
}

const AppRoutes = () => {
  const { user, loading } = useAuth()

  if (loading) return <div style={{height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)', color: 'white'}}>Loading...</div>

  return (
    <Routes>
      {/* Public / Auth Route */}
      <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />

      {/* Public App Routes */}
      <Route path="/dashboard" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="rank-predictor" element={
          <UgOnly title="The Rank Predictor" reason="It converts NEET UG marks (out of 720) into an estimated rank. Your NEET PG rank comes straight from your NBEMS scorecard.">
            <RankPredictor />
          </UgOnly>
        } />
        <Route path="mock-tests" element={
          <UgOnly title="Mock Tests" reason="The mock tests and papers here are NEET UG question papers. NEET PG mock tests are not available yet.">
            <MockTests />
          </UgOnly>
        } />
        <Route path="mock-test/:id" element={
          <UgOnly title="Mock Tests" reason="The mock tests and papers here are NEET UG question papers. NEET PG mock tests are not available yet.">
            <MockTestInterface />
          </UgOnly>
        } />
        <Route path="question-papers" element={
          <UgOnly title="Question Papers" reason="These are NEET UG previous-year papers. NEET PG papers are not available yet.">
            <QuestionPapers />
          </UgOnly>
        } />
        <Route path="paper-test/:slug" element={
          <PaperGate>
            <PaperTest />
          </PaperGate>
        } />
        <Route path="percentile" element={
          <PgOnly title="The Percentile Generator" reason="It estimates a NEET PG percentile and rank from a NEET PG score.">
            <PercentileGenerator />
          </PgOnly>
        } />
        <Route path="pg-papers" element={
          <PgOnly title="PG Previous Year Papers" reason="These are NEET PG papers.">
            <PgPapers />
          </PgOnly>
        } />
        <Route path="college-predictor" element={<CollegePredictor />} />
        <Route path="bangalore-colleges" element={<BangaloreColleges />} />
        <Route path="personalized-guide" element={<PersonalizedGuide />} />
        <Route path="admission-counselling" element={<AdmissionCounselling />} />
        <Route path="expert-counselling" element={<ExpertCounselling />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      
      {/* Admin only route */}
      <Route path="/admin" element={
        <ProtectedRoute requireAdmin={true}>
          <AdminDashboard />
        </ProtectedRoute>
      } />
      
      {/* Public, indexable SEO landing pages (also pre-rendered to static HTML at build time) */}
      {SEO_PAGES.map(p => <Route key={p.slug} path={`/${p.slug}`} element={<SeoPage />} />)}

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function PageTracker() {
  const { pathname, search } = useLocation()
  useEffect(() => { trackPageView(pathname + search) }, [pathname, search])
  return null
}

function App() {
  return (
    <BrowserRouter>
      <PageTracker />
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
