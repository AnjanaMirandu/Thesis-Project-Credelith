import { Icon } from './components/WorkspaceUI'
import { t, useLanguage } from './lib/i18n'
import { useEffect, useState, ReactNode, lazy, Suspense, Fragment } from 'react'
import { Routes, Route, NavLink, Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from './lib/session'
const LandingPage=lazy(()=>import('./pages/LandingPage'))
import Login from './pages/Login'
import Register from './pages/Register'
const AdminDashboard=lazy(()=>import('./pages/AdminDashboard'))
import SharedLinks from './pages/SharedLinks'
const QualificationCatalogue=lazy(()=>import('./pages/QualificationCatalogue'))
import CredentialsList from './pages/CredentialsList'
import CredentialDetail from './pages/CredentialDetail'
import VerifyView from './pages/VerifyView'
import SharingHistory from './pages/SharingHistory'
import PrivacyDashboard from './pages/PrivacyDashboard'
import LanguageSwitcher from './components/LanguageSwitcher'
import DocumentRequests from './pages/DocumentRequests'
import CredelithLogo from './components/CredelithLogo'
const StudyOptions=lazy(()=>import('./pages/StudyOptions'))
const Universities=lazy(()=>import('./pages/Universities'))
const StudyDetail=lazy(()=>import('./pages/StudyDetail'))

function Protected({ role, children }: { role: string; children: ReactNode }) {
  useLanguage()
  const { user, loading } = useSession()
  const location = useLocation()
  if (loading) return <div className="state-panel" role="status">{t("Loading your workspace…")}</div>
  if (!user) return <Navigate to={role==='admin'?'/admin/login':'/student/login'} replace state={{ returnTo: location.pathname + location.search }} />
  if (user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/student/credentials'} replace />
  return <Fragment key={user.id}>{children}</Fragment>
}
function Home() {
  useLanguage()
  return <Suspense fallback={<div className="state-panel" role="status">{t('Loading programme catalogue…')}</div>}><LandingPage/></Suspense>
}
function LegacyLoginRedirect(){const location=useLocation();return <Navigate to="/student/login" replace state={location.state}/>}
function StudyDiscovery(){return <Suspense fallback={<div className="state-panel" role="status">{t('Loading programme catalogue…')}</div>}><StudyOptions/></Suspense>}
export default function App() {
  useLanguage()
  const { user, logout } = useSession()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const adminEntry=pathname==='/admin/login'
  const navigate = useNavigate()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [pathname])
  return <div className="app-frame">
    <a className="skip-link" href="#main-content">{t("Skip to content")}</a>
    <header className="site-header"><div className="header-inner">
      <Link className="brand" to="/" aria-label={t("Credelith home")}><CredelithLogo/></Link>
      <LanguageSwitcher/>
      <button className="menu-toggle" aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>{open ? t("Close menu") : t("Menu")}</button>
      {!user && <div className="mobile-sign-in-entries" aria-label={t('Sign-in options')}><NavLink to="/student/login">{t('Student sign in')}</NavLink><NavLink to="/admin/login">{t('Administrator sign in')}</NavLink></div>}
      {user?.role==='student' && pathname!=='/student/requests' && <Link className="primary-link mobile-request-shortcut" to="/student/requests"><Icon name="record"/>{t('Request a document')}<Icon name="arrow"/></Link>}
      <nav id="site-navigation" aria-label={t("Main navigation")} className={open ? 'nav-links is-open' : 'nav-links'} onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
        {!user && <><NavLink to="/" end>{t("Overview")}</NavLink><NavLink to="/study-options">{t('Find a degree')}</NavLink></>}
        {user?.role!=='admin' && <NavLink to="/universities">{t('Universities')}</NavLink>}
        {user?.role === 'student' && <><NavLink to="/student/credentials">{t("Credentials")}</NavLink><NavLink to="/student/study-options">{t('Find a degree')}</NavLink><NavLink className="nav-request-link" to="/student/requests">{t('Request a document')}</NavLink><NavLink to="/student/links">{t("Shared links")}</NavLink><NavLink to="/student/history">{t("Activity")}</NavLink></>}
        {user?.role === 'admin' && <NavLink to="/admin">{t('Administration')}</NavLink>}
        <NavLink to="/catalogue">{t("Qualification catalogue")}</NavLink>
        {user ? <button className="nav-button" onClick={() => {const destination=user.role==='admin'?'/admin/login':'/student/login';logout();navigate(destination)}}>{t("Sign out")}</button> : <><NavLink className="sign-in-entry" to="/student/login">{t('Student sign in')}</NavLink><NavLink className="sign-in-entry" to="/admin/login">{t('Administrator sign in')}</NavLink>{!adminEntry && <Link className="primary-link" to="/register">{t("Create student account") + " "}<span aria-hidden="true">↗</span></Link>}</>}
      </nav>
    </div></header>
    <main id="main-content" tabIndex={-1} className="content-shell"><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/catalogue" element={<Suspense fallback={<div className="state-panel" role="status">{t('Loading programme catalogue…')}</div>}><QualificationCatalogue/></Suspense>}/>
      <Route path="/study-options" element={<StudyDiscovery/>}/>
      <Route path="/universities" element={<Suspense fallback={<div className="state-panel" role="status">{t('Loading programme catalogue…')}</div>}><Universities/></Suspense>}/>
      <Route path="/universities/:institutionCode" element={<Suspense fallback={<div className="state-panel" role="status">{t('Loading programme catalogue…')}</div>}><StudyDetail university/></Suspense>}/>
      <Route path="/programmes/:institutionCode/:programmeCode" element={<Suspense fallback={<div className="state-panel" role="status">{t('Loading programme catalogue…')}</div>}><StudyDetail/></Suspense>}/>
      <Route path="/student/study-options" element={<Protected role="student"><StudyDiscovery/></Protected>}/>
      <Route path="/login" element={<LegacyLoginRedirect/>}/>
      <Route path="/student/login" element={<Login key="student-login"/>}/>
      <Route path="/admin/login" element={<Login key="admin-login" adminOnly/>}/>
      <Route path="/register" element={<Register />} />
      <Route path="/admin" element={<Protected role="admin"><Suspense fallback={<div className="state-panel" role="status">{t('Loading your workspace…')}</div>}><AdminDashboard /></Suspense></Protected>} />
      <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
      <Route path="/student/dashboard" element={<Navigate to="/student/credentials" replace/>} />
      <Route path="/student/credentials" element={<Protected role="student"><CredentialsList /></Protected>} />
      <Route path="/student/credentials/:id" element={<Protected role="student"><CredentialDetail /></Protected>} />
      <Route path="/student/history" element={<Protected role="student"><SharingHistory /></Protected>} />
      <Route path="/student/links" element={<Protected role="student"><SharedLinks/></Protected>}/>
      <Route path="/student/requests" element={<Protected role="student"><DocumentRequests/></Protected>}/>
      <Route path="/student/privacy" element={<Protected role="student"><PrivacyDashboard /></Protected>} />
      <Route path="/verify/:token" element={<VerifyView />} />
      <Route path="*" element={<section className="state-panel"><h1>{t("Page not found")}</h1><p>{t("This page may have moved.")}</p><Link className="primary-link" to="/">{t("Return to overview")}</Link></section>} />
    </Routes></main>
    <footer className="site-footer"><div><Link className="brand brand-footer" to="/" aria-label={t('Credelith home')}><CredelithLogo tagline={false}/></Link><span>{t("Privacy-Preserving Digital Academic Credential Verification")}</span></div><div className="footer-access"><p>{t("Academic records. Controlled disclosure.")}</p>{!user && !adminEntry && <Link className="text-link" to="/admin/login">{t('Administrator access')}</Link>}</div></footer>
  </div>
}
