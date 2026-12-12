import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { Field, Logo, PasswordInput } from '../components'

const DEMO = { email: 'demo@cineseat.app', password: 'Demo1234!' }

// Only go back to our own pages after login (no open redirect to other sites).
function useNext() {
  const [params] = useSearchParams()
  const next = params.get('next') || '/'
  return /^\/[a-z0-9/-]*$/i.test(next) ? next : '/'
}

export function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const next = useNext()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={next} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(form.email, form.password)
      navigate(next, { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>Login to your account</h1>
        <div className="demo-box">
          <p>Just looking? Use the demo account: <b>{DEMO.email}</b> / <b>{DEMO.password}</b></p>
          <button type="button" className="link" onClick={() => setForm(DEMO)}>Fill in demo login</button>
        </div>
        <Field label="Email" id="email">
          <input id="email" type="email" autoComplete="email" required placeholder="you@example.com" maxLength={120}
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" id="password">
          <PasswordInput id="password" autoComplete="current-password" placeholder="Enter your password"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-green btn-block" disabled={busy || !form.email || !form.password}>{busy ? 'Logging in…' : 'Login now'}</button>
        <p className="switch">Don’t have an account ? <Link to={`/register${next !== '/' ? '?next=' + next : ''}`}>Register Here</Link></p>
      </form>
    </main>
  )
}

export function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const next = useNext()
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={next} replace />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const validate = () => {
    const e = {}
    if (form.displayName.trim().length < 2) e.displayname = 'Enter your name (2 letters or more).'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email.'
    if (form.password.length < 8 || !/\d/.test(form.password) || !/[a-z]/.test(form.password) || !/[A-Z]/.test(form.password))
      e.password = 'Use 8+ characters with a capital letter, a small letter and a digit.'
    if (form.confirm !== form.password) e.confirm = 'The passwords do not match.'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await register(form.email, form.password, form.displayName)
      navigate(next, { replace: true })
    } catch (err) {
      setErrors({ ...err.fields, form: Object.keys(err.fields).length ? '' : err.message })
      setBusy(false)
    }
  }

  const input = (k, props) => (
    <input id={k} value={form[k]} onChange={set(k)} required aria-invalid={!!errors[k.toLowerCase()]}
      aria-describedby={errors[k.toLowerCase()] ? k + '-error' : undefined} {...props} />
  )

  return (
    <main className="register-page">
      <div className="register-art">
        <Logo />
        <p className="welcome">Welcome.<br />Begin your cinematic adventure now with our ticketing platform!</p>
      </div>
      <form className="register-form" onSubmit={submit} noValidate>
        <h1>Create an account</h1>
        <Field label="Name" id="displayName" error={errors.displayname}>
          {input('displayName', { autoComplete: 'name', placeholder: 'Your name', maxLength: 40 })}
        </Field>
        <Field label="Email" id="email" error={errors.email}>
          {input('email', { type: 'email', autoComplete: 'email', placeholder: 'you@example.com', maxLength: 120 })}
        </Field>
        <Field label="Password" id="password" error={errors.password}>
          <PasswordInput id="password" autoComplete="new-password" placeholder="Enter your password" value={form.password} onChange={set('password')} error={errors.password} />
        </Field>
        <Field label="Confirm password" id="confirm" error={errors.confirm}>
          <PasswordInput id="confirm" autoComplete="new-password" placeholder="Confirm your password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        </Field>
        {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
        <button className="btn btn-green btn-block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="switch">Already have an account ? <Link to={`/login${next !== '/' ? '?next=' + next : ''}`}>Log in</Link></p>
      </form>
    </main>
  )
}
