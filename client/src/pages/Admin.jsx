import { useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { ErrorBox, Field, Loading, Logo } from '../components'
import { useApi } from '../useApi'
import { longDate, money, posterSrc, time } from '../format'

const THIS_YEAR = new Date().getFullYear()
const POSTERS = ['orbit-of-ash', 'lantern-keeper', 'midnight-bakery', 'glass-harbor', 'pip-paper-moon',
  'northbound-wolves', 'quiet-floor', 'letters-to-lisbon', 'ironclad-run'].map((p) => `posters/${p}.svg`)
const RATINGS = ['G', 'PG', 'PG-13', 'R', 'NC-17']

export default function Admin() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login?next=/admin" replace />
  if (!user.isAdmin) return <main className="page"><p className="error-box">This page is for administrators only.</p></main>

  return (
    <div className="admin">
      <header className="admin-top">
        <Logo />
        <div className="admin-user"><span className="avatar" aria-hidden="true">{user.displayName[0]}</span>{user.displayName}</div>
      </header>
      <div className="admin-body">
        <nav className="admin-nav" aria-label="Admin">
          <NavLink to="/admin" end>Movies</NavLink>
          <NavLink to="/admin/showtimes">Showtimes</NavLink>
          <Link to="/">Back to site</Link>
        </nav>
        <main className="admin-main">
          <Routes>
            <Route index element={<Movies />} />
            <Route path="showtimes" element={<Showtimes />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

/** Shared create-form logic: server validation errors go next to their fields. */
function useForm(initial, submit) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      await submit(form)
      setForm(initial)
    } catch (err) {
      setErrors({ ...err.fields, form: err.message })
    } finally {
      setBusy(false)
    }
  }
  return { form, set, errors, busy, onSubmit }
}

function Movies() {
  const movies = useApi('/api/movies')
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState('')
  const f = useForm(
    { title: '', genre: '', synopsis: '', durationMinutes: 110, ageRating: 'PG-13', score: 7.5, year: THIS_YEAR, director: '', cast: '', posterUrl: POSTERS[0] },
    async (form) => {
      const m = await api('/api/admin/movies', { method: 'POST', body: { ...form, durationMinutes: +form.durationMinutes, score: +form.score, year: +form.year } })
      setDone(`"${m.title}" is added. Now give it a showtime.`)
      setOpen(false)
      movies.reload()
    })

  return (
    <>
      <div className="admin-head">
        <h1>Movies</h1>
        <button className="btn btn-green" onClick={() => { setOpen(!open); setDone('') }} aria-expanded={open}>{open ? 'Close' : '+ Create new'}</button>
      </div>
      {done && <p className="notice" role="status">{done}</p>}
      {open && (
        <form className="admin-form" onSubmit={f.onSubmit}>
          <Field label="Title" id="title" error={f.errors.title}><input id="title" required maxLength={120} value={f.form.title} onChange={f.set('title')} /></Field>
          <Field label="Genre" id="genre" error={f.errors.genre}><input id="genre" required maxLength={40} value={f.form.genre} onChange={f.set('genre')} placeholder="Drama" /></Field>
          <Field label="Duration (min)" id="durationMinutes" error={f.errors.durationminutes}><input id="durationMinutes" type="number" min="30" max="300" value={f.form.durationMinutes} onChange={f.set('durationMinutes')} /></Field>
          <Field label="Age rating" id="ageRating"><select id="ageRating" value={f.form.ageRating} onChange={f.set('ageRating')}>{RATINGS.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <Field label="Score (0-10)" id="score" error={f.errors.score}><input id="score" type="number" step="0.1" min="0" max="10" value={f.form.score} onChange={f.set('score')} /></Field>
          <Field label="Year" id="year" error={f.errors.year}><input id="year" type="number" min="1900" max="2100" value={f.form.year} onChange={f.set('year')} /></Field>
          <Field label="Director" id="director"><input id="director" maxLength={120} value={f.form.director} onChange={f.set('director')} /></Field>
          <Field label="Cast" id="cast"><input id="cast" maxLength={400} value={f.form.cast} onChange={f.set('cast')} /></Field>
          <Field label="Poster (our file or an https:// image link)" id="posterUrl" error={f.errors.posterurl}>
            <input id="posterUrl" list="posters" required maxLength={500} value={f.form.posterUrl} onChange={f.set('posterUrl')} />
            <datalist id="posters">{POSTERS.map((p) => <option key={p} value={p} />)}</datalist>
          </Field>
          <Field label="Synopsis" id="synopsis" error={f.errors.synopsis}><textarea id="synopsis" required minLength={10} maxLength={2000} rows={3} value={f.form.synopsis} onChange={f.set('synopsis')} /></Field>
          {f.errors.form && <p className="form-error" role="alert">{f.errors.form}</p>}
          <button className="btn btn-green" disabled={f.busy}>{f.busy ? 'Saving…' : 'Save movie'}</button>
        </form>
      )}
      {movies.loading && !movies.data ? <Loading /> : movies.error ? <ErrorBox error={movies.error} onRetry={movies.reload} /> : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead><tr><th>#</th><th>Cover</th><th>Title</th><th>Genre</th><th>Rating</th><th>Action</th></tr></thead>
            <tbody>
              {movies.data.map((m, i) => (
                <tr key={m.id}>
                  <td>{i + 1}</td>
                  <td><img src={posterSrc(m.posterUrl)} alt="" width="68" height="101" loading="lazy" /></td>
                  <td>{m.title}</td>
                  <td>{m.genre}</td>
                  <td>{m.ageRating} · ★ {m.score.toFixed(1)}</td>
                  <td><Link className="btn btn-small" to={`/movie/${m.id}`}>View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function Showtimes() {
  const shows = useApi('/api/admin/showtimes')
  const movies = useApi('/api/movies')
  const halls = useApi('/api/admin/halls')
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState('')
  const f = useForm({ movieId: '', hallId: '', startsAt: '', price: 10 }, async (form) => {
    const s = await api('/api/admin/showtimes', {
      method: 'POST',
      // datetime-local is the admin's local time; the API stores UTC.
      body: { movieId: +form.movieId, hallId: +form.hallId, startsAt: new Date(form.startsAt).toISOString(), price: +form.price },
    })
    setDone(`Showtime added: ${s.hall}, ${longDate(s.startsAt)} at ${time(s.startsAt)}.`)
    setOpen(false)
    shows.reload()
  })

  return (
    <>
      <div className="admin-head">
        <h1>Showtimes</h1>
        <button className="btn btn-green" onClick={() => { setOpen(!open); setDone('') }} aria-expanded={open}>{open ? 'Close' : '+ Create new'}</button>
      </div>
      {done && <p className="notice" role="status">{done}</p>}
      {open && (
        <form className="admin-form" onSubmit={f.onSubmit}>
          <Field label="Movie" id="movieId" error={f.errors.movieid}>
            <select id="movieId" required value={f.form.movieId} onChange={f.set('movieId')}>
              <option value="">Choose a movie</option>
              {movies.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
          <Field label="Hall" id="hallId" error={f.errors.hallid}>
            <select id="hallId" required value={f.form.hallId} onChange={f.set('hallId')}>
              <option value="">Choose a hall</option>
              {halls.data?.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.seats} seats)</option>)}
            </select>
          </Field>
          <Field label="Starts at (your local time)" id="startsAt" error={f.errors.startsat}><input id="startsAt" type="datetime-local" required value={f.form.startsAt} onChange={f.set('startsAt')} /></Field>
          <Field label="Price ($)" id="price" error={f.errors.price}><input id="price" type="number" step="0.5" min="1" max="100" required value={f.form.price} onChange={f.set('price')} /></Field>
          {f.errors.form && <p className="form-error" role="alert">{f.errors.form}</p>}
          <button className="btn btn-green" disabled={f.busy}>{f.busy ? 'Saving…' : 'Save showtime'}</button>
        </form>
      )}
      {shows.loading && !shows.data ? <Loading /> : shows.error ? <ErrorBox error={shows.error} onRetry={shows.reload} /> : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead><tr><th>#</th><th>Date</th><th>Time</th><th>Movie</th><th>Hall</th><th>Price</th><th>Sold</th></tr></thead>
            <tbody>
              {shows.data.map((s, i) => (
                <tr key={s.id}>
                  <td>{i + 1}</td><td>{longDate(s.startsAt)}</td><td>{time(s.startsAt)}</td><td>{s.movie}</td>
                  <td>{s.hall}</td><td>{money(s.price)}</td><td>{s.sold}/{s.seats}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
