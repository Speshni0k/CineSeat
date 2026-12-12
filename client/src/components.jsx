import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { api } from './api'
import { useAuth } from './auth'

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="CineSeat home">
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
        <rect x="4" y="8" width="32" height="24" rx="6" fill="#1de782" />
        <rect x="10" y="14" width="8" height="8" rx="2" fill="#020700" />
        <rect x="22" y="14" width="8" height="8" rx="2" fill="#020700" />
        <rect x="10" y="24" width="20" height="3" rx="1.5" fill="#020700" />
      </svg>
      <span>Cine<b>Seat</b></span>
    </Link>
  )
}

export function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <header className="header">
      <Logo />
      <nav className="header-actions" aria-label="Account">
        {user ? (
          <>
            {user.isAdmin && <NavLink to="/admin" className="btn btn-ghost">Admin</NavLink>}
            <NavLink to="/tickets" className="btn btn-ghost">My Tickets</NavLink>
            <button className="btn btn-red" onClick={() => { logout(); navigate('/') }}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-green">Login</Link>
            <Link to="/register" className="btn btn-outline">Register</Link>
          </>
        )}
      </nav>
    </header>
  )
}

/** Loads data from the API. `reload` fetches again. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const load = useCallback(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    api(path)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }))
    return () => { alive = false }
  }, [path])
  useEffect(load, [load])
  return { ...state, reload: load }
}

export function Loading() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{slow ? 'Waking up the server. It runs on free hosting and sleeps when nobody visits, so the first load can take up to a minute.' : 'Loading…'}</p>
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="error-box" role="alert">
      <p>{error.message}</p>
      {onRetry && <button className="btn btn-outline" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function Field({ label, error, children, id }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <p className="field-error" id={id + '-error'}>{error}</p>}
    </div>
  )
}

export function PasswordInput({ id, value, onChange, placeholder, autoComplete, error }) {
  const [show, setShow] = useState(false)
  return (
    <div className="input-wrap">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder}
        autoComplete={autoComplete} required aria-invalid={!!error} aria-describedby={error ? id + '-error' : undefined} />
      <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {show && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  )
}
