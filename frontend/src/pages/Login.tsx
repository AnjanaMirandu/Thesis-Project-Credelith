import {t,useLanguage} from '../lib/i18n'
import {useState,FormEvent} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import api,{TOKEN_KEY,errorMessage} from '../lib/api'
import {useSession} from '../lib/session'

export default function Login({adminOnly=false}:{adminOnly?:boolean}) {
  useLanguage()
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[loading,setLoading]=useState(false),[error,setError]=useState(''),[show,setShow]=useState(false)
  const {refresh,logout}=useSession(),navigate=useNavigate(),location=useLocation()
  const portal=adminOnly?'admin':'student'
  async function submit(event:FormEvent) {
    event.preventDefault();if(loading)return;setLoading(true);setError('')
    try {
      const {data}=await api.post('/api/auth/login',{email:email.trim(),password,portal})
      if(typeof data.token!=='string')throw new Error('Invalid response')
      localStorage.setItem(TOKEN_KEY,data.token)
      const user=await refresh();if(!user)throw new Error('Could not load account')
      if(user.role!==portal){logout();setError(adminOnly?'Use the student sign-in page for this account.':'Use the administrator sign-in page for this account.');return}
      const home=adminOnly?'/admin':'/student/credentials',requested=location.state?.returnTo,allowed=adminOnly?/^\/admin(?:\?|\/|$)/:/^\/student\//
      navigate(typeof requested==='string'&&allowed.test(requested)&&!requested.startsWith('/admin/login')&&!requested.startsWith('/student/login')?requested:home,{replace:true})
    } catch(failure) {setError(errorMessage(failure,'Unable to sign in. Please check your email and password.'))}
    finally {setLoading(false)}
  }
  return <div className={`auth-layout ${adminOnly?'admin-login-page':'student-login-page'}`}>
    <section className="auth-copy"><p className="eyebrow">{t(adminOnly?'Administrator access':'Student access')}</p><h1>{t(adminOnly?'Manage academic records.':'Your academic wallet.')}<br/><em>{t(adminOnly?'Authorised access.':'Your sharing choices.')}</em></h1><p>{t(adminOnly?'Review documents, manage optional sharing approvals and support student accounts.':'Access your issued documents, request academic records and share the details you choose.')}</p></section>
    <section className="auth-panel"><h2>{t(adminOnly?'Administrator sign in':'Student sign in')}</h2><p>{t(adminOnly?'Use your authorised administrator account.':'Use your student account to access your personal wallet.')}</p>
      <form onSubmit={submit} className="auth-form" aria-busy={loading}>{error && <div className="notice notice-error" role="alert">{t(error)}</div>}<div><label htmlFor="login-email">{t('Email address')}</label><input id="login-email" type="email" autoComplete="username" required value={email} onChange={event=>setEmail(event.target.value)} placeholder={t('Your account email')}/></div><div><label htmlFor="login-password">{t('Password')}</label><div className="password-field"><input id="login-password" type={show?'text':'password'} autoComplete="current-password" required value={password} onChange={event=>setPassword(event.target.value)}/><button type="button" aria-pressed={show} onClick={()=>setShow(!show)}>{t(show?'Hide':'Show')}</button></div></div><button className="primary-link" disabled={loading}>{t(loading?'Signing in...':adminOnly?'Sign in to administration':'Sign in to student wallet')}</button></form>
      {adminOnly?<p className="auth-switch"><Link to="/">{t('Return to overview')}</Link></p>:<p className="auth-switch">{t('New student?')} <Link to="/register">{t('Create an account')}</Link></p>}
    </section>
  </div>
}
