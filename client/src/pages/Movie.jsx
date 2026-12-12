import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorBox, Loading } from '../components'
import { useApi } from '../useApi'
import { dayKey, duration, longDate, money, posterSrc, time } from '../format'

export default function Movie() {
  const { id } = useParams()
  const { data: movie, error, loading, reload } = useApi(`/api/movies/${id}`)
  const [day, setDay] = useState(null)
  const [showId, setShowId] = useState(null)

  // Next 7 days; a day without showtimes is shown but disabled.
  const days = useMemo(() => {
    const byDay = {}
    for (const s of movie?.showtimes || []) (byDay[dayKey(s.startsAt)] ||= []).push(s)
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() + i)
      return { key: dayKey(d), date: d, shows: byDay[dayKey(d)] || [] }
    })
  }, [movie])

  if (loading) return <main className="page"><Loading /></main>
  if (error) return <main className="page"><ErrorBox error={error} onRetry={error.status === 404 ? null : reload} /></main>

  const activeDay = days.find((d) => d.key === day) || days.find((d) => d.shows.length) || days[0]
  const show = activeDay.shows.find((s) => s.id === showId)

  return (
    <main className="page movie-page">
      <div className="movie-booking">
        <section aria-labelledby="date-h">
          <h2 id="date-h" className="section-title">Date</h2>
          <div className="date-row">
            {days.map((d) => (
              <button key={d.key} className={'date-box' + (d.key === activeDay.key ? ' active' : '')} disabled={!d.shows.length}
                aria-pressed={d.key === activeDay.key} onClick={() => { setDay(d.key); setShowId(null) }}>
                <span>{d.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                <b>{d.date.toLocaleDateString('en-GB', { weekday: 'short' })}</b>
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="time-h">
          <h2 id="time-h" className="section-title">Time</h2>
          {activeDay.shows.length ? (
            <div className="time-row">
              {activeDay.shows.map((s) => (
                <button key={s.id} className={'time-btn' + (s.id === showId ? ' active' : '')} aria-pressed={s.id === showId}
                  disabled={s.seatsLeft === 0} onClick={() => setShowId(s.id)}>
                  <b>{time(s.startsAt)}</b>
                  <span>{s.hall} · {s.seatsLeft ? `${s.seatsLeft} seats` : 'Sold out'}</span>
                </button>
              ))}
            </div>
          ) : <p className="muted">No showtimes in the next 7 days.</p>}
        </section>
      </div>

      <aside className="movie-side">
        <div className="movie-info">
          <img src={posterSrc(movie.posterUrl)} alt={`Poster of ${movie.title}`} width="250" height="375" />
          <div>
            <h1 className="movie-title">{movie.title}</h1>
            <p className="movie-synopsis">{movie.synopsis}</p>
            <dl className="movie-facts">
              <dt>Duration</dt><dd>{duration(movie.durationMinutes)}</dd>
              <dt>Type</dt><dd>{movie.genre}</dd>
              <dt>Rating</dt><dd>{movie.ageRating} · ★ {movie.score.toFixed(1)}</dd>
              <dt>Director</dt><dd>{movie.director}</dd>
              <dt>Cast</dt><dd>{movie.cast}</dd>
            </dl>
          </div>
        </div>

        <div className="summary-box" aria-live="polite">
          {show ? (
            <>
              <h2>{show.hall}</h2>
              <p>{longDate(show.startsAt)}<br />{time(show.startsAt)} · from {money(show.price)}</p>
              <small>*Seat selection can be done after this</small>
              <Link to={`/seats/${show.id}`} className="btn btn-green btn-block">Proceed</Link>
            </>
          ) : (
            <>
              <h2>Pick a time</h2>
              <p>Choose a date and a showtime to see the seats.</p>
              <button className="btn btn-green btn-block" disabled>Proceed</button>
            </>
          )}
        </div>
      </aside>
    </main>
  )
}
