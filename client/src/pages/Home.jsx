import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorBox, Loading } from '../components'
import { useApi } from '../useApi'
import { posterSrc } from '../format'

export default function Home() {
  const [params, setParams] = useSearchParams()
  const genre = params.get('genre') || ''
  const search = params.get('q') || ''
  const [text, setText] = useState(search)

  // Search as you type, but wait for a short pause so we don't call the API on every key.
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.trim() === search) return
      const next = new URLSearchParams(params)
      if (text.trim()) next.set('q', text.trim())
      else next.delete('q')
      setParams(next, { replace: true })
    }, 300)
    return () => clearTimeout(t)
  }, [text, search, params, setParams])

  const query = new URLSearchParams()
  if (search) query.set('search', search)
  if (genre) query.set('genre', genre)
  const movies = useApi('/api/movies?' + query)
  const genres = useApi('/api/genres')

  const pickGenre = (g) => {
    const next = new URLSearchParams(params)
    if (g) next.set('genre', g)
    else next.delete('genre')
    setParams(next, { replace: true })
  }

  return (
    <main className="page">
      <h1 className="page-title center">Now Showing</h1>

      <div className="filters">
        <label className="search">
          <span className="sr-only">Search movies</span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" placeholder="Search by title" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="chips" role="group" aria-label="Filter by genre">
          <button className={'chip' + (!genre ? ' active' : '')} aria-pressed={!genre} onClick={() => pickGenre('')}>All</button>
          {genres.data?.map((g) => (
            <button key={g} className={'chip' + (genre === g ? ' active' : '')} aria-pressed={genre === g} onClick={() => pickGenre(g)}>{g}</button>
          ))}
        </div>
      </div>

      {movies.loading && !movies.data ? <Loading /> : movies.error ? <ErrorBox error={movies.error} onRetry={movies.reload} /> : (
        movies.data.length === 0 ? (
          <p className="empty">No movies match your search. <button className="link" onClick={() => { setText(''); setParams({}) }}>Show all movies</button></p>
        ) : (
          <ul className="movie-grid">
            {movies.data.map((m) => (
              <li key={m.id}>
                <Link to={`/movie/${m.id}`} className="movie-card">
                  <img src={posterSrc(m.posterUrl)} alt="" width="250" height="375" loading="lazy" />
                  <span className="movie-card-title">{m.title}</span>
                  <span className="movie-card-meta">{m.genre} · {m.ageRating} · ★ {m.score.toFixed(1)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )
      )}
    </main>
  )
}
