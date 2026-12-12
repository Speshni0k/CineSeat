import { useEffect } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { Header } from './components'
import Admin from './pages/Admin'
import { Login, Register } from './pages/Auth'
import Checkout from './pages/Checkout'
import Home from './pages/Home'
import Movie from './pages/Movie'
import Seats from './pages/Seats'
import Tickets, { Success } from './pages/Tickets'

function RequireUser({ children }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return user ? children : <Navigate to={`/login?next=${pathname}`} replace />
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function Site() {
  const { pathname } = useLocation()
  const bare = pathname.startsWith('/admin') || pathname === '/register'
  return (
    <>
      <ScrollToTop />
      {!bare && <Header />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/movie/:id" element={<Movie />} />
        <Route path="/seats/:showtimeId" element={<Seats />} />
        <Route path="/checkout" element={<RequireUser><Checkout /></RequireUser>} />
        <Route path="/success" element={<RequireUser><Success /></RequireUser>} />
        <Route path="/tickets" element={<RequireUser><Tickets /></RequireUser>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={
          <main className="page narrow center">
            <h1 className="page-title">Page not found</h1>
            <p>This page does not exist.</p>
            <Link to="/" className="btn btn-green">Back to Homepage</Link>
          </main>
        } />
      </Routes>
      {!bare && (
        <footer className="footer">
          Portfolio project. Design: <a href="https://www.figma.com/community/file/1262616070745601648/movie-ticket-booking-website" target="_blank" rel="noopener noreferrer">Movie Ticket Booking Website</a> by AmreelN, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. All movies are made up.
        </footer>
      )}
    </>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Site />
      </AuthProvider>
    </HashRouter>
  )
}
