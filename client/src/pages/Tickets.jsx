import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api } from '../api'
import { ErrorBox, Loading } from '../components'
import { useApi } from '../useApi'
import { longDate, money, time } from '../format'

export function Success() {
  const { state } = useLocation()
  if (!state?.ticket) return <Navigate to="/tickets" replace />
  const t = state.ticket
  return (
    <main className="page narrow center">
      <h1 className="page-title">Booking Confirmed</h1>
      <svg className="check" viewBox="0 0 166 166" width="166" height="166" aria-hidden="true">
        <circle cx="83" cy="83" r="83" fill="#1de782" opacity=".25" />
        <circle cx="83" cy="83" r="59.5" fill="#1de782" />
        <path d="M56 84l18 18 37-38" fill="none" stroke="#101012" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="success-text">{t.movie.title} · {longDate(t.startsAt)}, {time(t.startsAt)} · seats {t.seats.join(', ')} · {money(t.total)}</p>
      <Link to="/tickets" className="btn btn-green btn-xl btn-block">View Ticket</Link>
      <Link to="/" className="btn btn-outline btn-xl btn-block">Back to Homepage</Link>
    </main>
  )
}

export default function Tickets() {
  const { data, error, loading, reload } = useApi('/api/bookings/mine')
  const [asking, setAsking] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const cancel = async (t) => {
    setBusy(true)
    try {
      await api(`/api/bookings/${t.id}`, { method: 'DELETE' })
      setMessage({ ok: true, text: `Booking for ${t.movie.title} is cancelled. Seats ${t.seats.join(', ')} are free again.` })
      reload()
    } catch (e) {
      setMessage({ ok: false, text: e.message })
    } finally {
      setBusy(false)
      setAsking(null)
    }
  }

  return (
    <main className="page">
      <h1 className="page-title">My Tickets</h1>
      {message && <p className={message.ok ? 'notice' : 'error-box'} role="status">{message.text}</p>}
      {loading && !data ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : data.length === 0 ? (
        <div className="empty">
          <p>You have no tickets yet.</p>
          <Link to="/" className="btn btn-green">Find a movie</Link>
        </div>
      ) : (
        <ul className="ticket-grid">
          {data.map((t) => (
            <li key={t.id} className={'ticket' + (t.canCancel ? '' : ' past')}>
              <div><span className="label">Date</span><strong>{longDate(t.startsAt)}</strong></div>
              <div><span className="label">Movie Title</span><strong>{t.movie.title}</strong></div>
              <div className="pair">
                <div><span className="label">Ticket ({t.seats.length})</span><strong>{t.seats.join(', ')}</strong></div>
                <div><span className="label">Hours</span><strong>{time(t.startsAt)}</strong></div>
              </div>
              <div className="pair">
                <div><span className="label">Hall</span><strong>{t.hall}</strong></div>
                <div><span className="label">Total</span><strong>{money(t.total)}</strong></div>
              </div>
              {!t.canCancel ? <p className="muted">This showtime has started.</p> : asking === t.id ? (
                <div className="confirm-row" role="group" aria-label="Confirm cancellation">
                  <span>Cancel this booking?</span>
                  <button className="btn btn-red" disabled={busy} onClick={() => cancel(t)}>{busy ? 'Cancelling…' : 'Yes, cancel'}</button>
                  <button className="btn btn-outline" disabled={busy} onClick={() => setAsking(null)}>Keep</button>
                </div>
              ) : (
                <button className="btn btn-outline btn-block" onClick={() => { setAsking(t.id); setMessage(null) }}>Cancel booking</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Link to="/" className="btn btn-outline btn-xl back-home">Back to Homepage</Link>
    </main>
  )
}
