import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { ErrorBox, Loading } from '../components'
import { useApi } from '../useApi'
import { longDate, money, time } from '../format'
import { PENDING_KEY } from './Seats'

function readPending() {
  try {
    const p = JSON.parse(sessionStorage.getItem(PENDING_KEY))
    return Number.isInteger(p?.showtimeId) && Array.isArray(p.seatIds) && p.seatIds.length ? p : null
  } catch {
    return null
  }
}

export default function Checkout() {
  const [pending] = useState(readPending)
  if (!pending) return <Navigate to="/" replace />
  return <CheckoutView pending={pending} />
}

function CheckoutView({ pending }) {
  const navigate = useNavigate()
  const { data: map, error, loading, reload } = useApi(`/api/showtimes/${pending.showtimeId}/seats`)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)

  if (loading) return <main className="page"><Loading /></main>
  if (error) return <main className="page"><ErrorBox error={error} onRetry={reload} /></main>

  const seats = map.seats.filter((s) => pending.seatIds.includes(s.id))
  const groups = ['Standard', 'Vip'].map((type) => ({ type, seats: seats.filter((s) => s.type === type) })).filter((g) => g.seats.length)
  const total = seats.reduce((sum, s) => sum + s.price, 0)

  const backToSeats = (message) =>
    navigate(`/seats/${map.showtimeId}`, { state: { keep: seats.map((s) => s.id), message } })

  const confirm = async () => {
    setBusy(true)
    setFailure(null)
    try {
      const ticket = await api('/api/bookings', { method: 'POST', body: pending })
      sessionStorage.removeItem(PENDING_KEY)
      navigate('/success', { replace: true, state: { ticket } })
    } catch (e) {
      if (e.status === 409) return backToSeats(e.message) // someone was faster: pick again
      setFailure(e)
      setBusy(false)
    }
  }

  return (
    <main className="page narrow">
      <h1 className="page-title">Booking Detail</h1>
      <h2 className="sub-title">Schedule</h2>
      <dl className="detail-list">
        <div><dt>Movie Title</dt><dd>{map.movie.title}</dd></div>
        <div><dt>Date</dt><dd>{longDate(map.startsAt)}</dd></div>
        <div className="pair">
          <div><dt>Ticket ({seats.length})</dt><dd>{seats.map((s) => s.row + s.number).join(', ')}</dd></div>
          <div><dt>Hours</dt><dd>{time(map.startsAt)}</dd></div>
        </div>
        <div><dt>Hall</dt><dd>{map.hall}</dd></div>
      </dl>

      <h2 className="sub-title small">Transaction Detail</h2>
      <table className="price-table">
        <tbody>
          {groups.map((g) => (
            <tr key={g.type}>
              <th scope="row">{g.type === 'Vip' ? 'VIP SEAT' : 'REGULAR SEAT'}</th>
              <td>{money(g.seats[0].price)} <span className="muted">x{g.seats.length}</span></td>
            </tr>
          ))}
          <tr className="total-row"><th scope="row">Total payment</th><td>{money(total)}</td></tr>
        </tbody>
      </table>

      <p className="fineprint">*You can cancel this booking in My Tickets until the showtime starts. This is a demo: no real payment is taken.</p>
      {failure && <ErrorBox error={failure} />}
      {seats.some((s) => s.taken) ? (
        <button className="btn btn-green btn-xl btn-block" onClick={() => backToSeats('Some of your seats were just booked by someone else. Please choose again.')}>
          Choose other seats
        </button>
      ) : (
        <button className="btn btn-green btn-xl btn-block" onClick={confirm} disabled={busy}>
          {busy ? 'Booking…' : 'Confirm Booking'}
        </button>
      )}
      <Link to={`/seats/${map.showtimeId}`} className="btn btn-outline btn-xl btn-block">Back</Link>
    </main>
  )
}
