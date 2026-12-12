import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { ErrorBox, Loading } from '../components'
import { useApi } from '../useApi'
import { longDate, money, time } from '../format'

export const PENDING_KEY = 'cineseat.pending'
const MAX = 10

export default function Seats() {
  const { showtimeId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: map, error, loading, reload } = useApi(`/api/showtimes/${showtimeId}/seats`)
  // Seats kept from the checkout page after a conflict; taken ones are dropped below.
  const [picked, setPicked] = useState(() => new Set(state?.keep || []))
  const [notice, setNotice] = useState(state?.message || '')

  const rows = useMemo(() => {
    const r = {}
    for (const s of map?.seats || []) (r[s.row] ||= []).push(s)
    return Object.entries(r)
  }, [map])

  if (loading && !map) return <main className="page"><Loading /></main>
  if (error) return <main className="page"><ErrorBox error={error} onRetry={reload} /></main>

  const chosen = map.seats.filter((s) => picked.has(s.id) && !s.taken)
  const total = chosen.reduce((sum, s) => sum + s.price, 0)
  // oxlint-disable-next-line react/purity -- re-checked on every render on purpose; the API also refuses started showtimes
  const started = new Date(map.startsAt) <= new Date()

  const toggle = (seat) => {
    const next = new Set(picked)
    if (next.has(seat.id)) next.delete(seat.id)
    else if (chosen.length >= MAX) return setNotice(`You can book up to ${MAX} seats at once.`)
    else next.add(seat.id)
    setNotice('')
    setPicked(next)
  }

  const proceed = () => {
    const pending = { showtimeId: map.showtimeId, seatIds: chosen.map((s) => s.id) }
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending))
    navigate(user ? '/checkout' : '/login?next=/checkout')
  }

  return (
    <main className="seat-page">
      <div className="page">
        <h1 className="page-title">Seat</h1>
        <p className="seat-sub">{map.movie.title} · {map.hall} · {longDate(map.startsAt)}, {time(map.startsAt)}</p>
        {started && <p className="error-box" role="alert">This showtime has already started.</p>}
        {notice && <p className="notice" role="alert">{notice}</p>}

        <div className="seat-scroll">
          <div className="seat-map" role="group" aria-label="Seats. The screen is at the bottom.">
            {rows.map(([row, seats]) => (
              <div className="seat-row" key={row}>
                <span className="row-label" aria-hidden="true">{row}</span>
                {seats.map((s) => {
                  const on = picked.has(s.id) && !s.taken
                  return (
                    <button key={s.id} className={`seat${s.type === 'Vip' ? ' vip' : ''}${on ? ' selected' : ''}`}
                      disabled={s.taken || started} aria-pressed={on} onClick={() => toggle(s)}
                      aria-label={`Seat ${s.row}${s.number}, ${s.type === 'Vip' ? 'VIP, ' : ''}${s.taken ? 'taken' : money(s.price)}`}>
                      {s.row}{s.number}
                    </button>
                  )
                })}
              </div>
            ))}
            <div className="screen">SCREEN</div>
          </div>
        </div>

        <ul className="legend" aria-label="Legend">
          <li><span className="seat demo" /> Available</li>
          <li><span className="seat demo selected" /> Selected</li>
          <li><span className="seat demo taken" /> Taken</li>
          <li><span className="seat demo vip" /> VIP ({money(map.price * 1.5)})</li>
        </ul>
      </div>

      <div className="seat-bar">
        <div className="seat-bar-inner">
          <div><span className="bar-label">TOTAL</span><strong aria-live="polite">{money(total)}</strong></div>
          <div className="bar-seats"><span className="bar-label">SEAT</span><strong>{chosen.map((s) => s.row + s.number).join(', ') || '—'}</strong></div>
          <div className="bar-actions">
            <button className="btn btn-outline btn-lg" onClick={() => navigate(`/movie/${map.movie.id}`)}>Back</button>
            <button className="btn btn-green btn-lg" disabled={!chosen.length || started} onClick={proceed}>Proceed</button>
          </div>
        </div>
      </div>
    </main>
  )
}
