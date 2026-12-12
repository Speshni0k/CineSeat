# CineSeat: Movie Ticket Booking

**A full-stack cinema booking site: pick a movie, choose a showtime, click your seats on the hall map and book.** The front end is React, the back end is an ASP.NET Core Web API with a PostgreSQL database. The design is not mine: I coded it from a Figma file and drew the screens the file does not have in the same style.

**Live site:** https://speshni0k.github.io/CineSeat/
**API (Swagger):** https://cineseat-api-kit0.onrender.com/swagger

**Demo login:** `demo@cineseat.app` / `Demo1234!` (or create your own account in a few seconds).

**Design:** [Movie Ticket Booking Website](https://www.figma.com/community/file/1262616070745601648/movie-ticket-booking-website) by **AmreelN** (Figma Community), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

> **The first load can take about 50 seconds.** The API runs on Render's free plan, which puts it to sleep when nobody visits. The site shows a "waking up the server" message while it starts; after that everything is fast.

![Home page: Now Showing with search and genre filter](docs/images/home.png)

## What's inside

### Find a movie

The home page shows every movie that is playing. Type in the search box and the list filters as you type; tap a genre to see only that genre. All movies are made up, and their posters are drawn in code (see `client/scripts/make-posters.mjs`), so there are no copyright problems.

### Pick a date and a time

A movie page shows the next 7 days. Days without showtimes are greyed out. Each time button shows the hall and how many seats are still free.

![Movie page with dates, times and the booking summary](docs/images/movie.png)

### Choose your seats

The hall map shows free seats in white, taken seats in grey and your seats in green. The back row is VIP and costs 1.5 times the normal price. The total updates as you click. You can book up to 10 seats per showtime.

![Seat map with three seats selected and the total at the bottom](docs/images/seats.png)

### No double booking, even at the same second

Two people can click the same seat at the same moment. Only one of them gets it:

- The database has a **unique index on (ShowtimeId, SeatId)**, so PostgreSQL itself refuses a second row for the same seat.
- The API catches that error and answers **409 Conflict** with a clear message.
- The site takes you back to the seat map, shows "Sorry, someone has just booked one of these seats", greys out the lost seat and keeps the others you picked.

A test starts 12 bookings for the same seat at the same time against a real PostgreSQL, and checks that exactly one wins (`server/CineSeat.Tests`).

| Booking detail | My Tickets |
|---|---|
| ![Booking detail with price breakdown](docs/images/checkout.png) | ![My Tickets with cancel buttons](docs/images/tickets.png) |

### Accounts and My Tickets

Register with a name, email and password, or log in with the demo account. **My Tickets** lists your bookings. You can cancel a booking until the showtime starts, and the seats become free again at once.

### Admin page

Users with the **Admin** role get an admin page (designed after the "Admin Movie" frames in the Figma file). An admin can add a movie and add a showtime. The API checks that the hall is free at that time, so two shows never overlap in one hall.

![Admin page: add a showtime](docs/images/admin.png)

### On phones and tablets

| Home | Seats | My Tickets |
|---|---|---|
| ![Phone home](docs/images/phone-home.png) | ![Phone seat map](docs/images/phone-seats.png) | ![Phone tickets](docs/images/phone-tickets.png) |

## Architecture

```
Browser (React app on GitHub Pages)
        │  HTTPS, JSON, JWT in the Authorization header
        ▼
ASP.NET Core Web API (Docker on Render)
        │  EF Core + Npgsql
        ▼
PostgreSQL (Supabase)
```

| Part | Stack |
|---|---|
| `client/` | React 19, Vite, React Router (HashRouter, so links work on GitHub Pages), plain CSS, self-hosted Poppins and Roboto fonts |
| `server/CineSeat.Api` | ASP.NET Core Web API (.NET 10), EF Core with migrations, PostgreSQL, ASP.NET Identity, JWT login, Swagger |
| `server/CineSeat.Tests` | xUnit tests on a real PostgreSQL in Docker (Testcontainers): the booking rules, plus HTTP tests of the whole API (login, someone else's tickets, simultaneous bookings, account lockout, rate limits, admin rights) |
| Hosting | Client: GitHub Pages (GitHub Actions). API: Render, Docker, free plan. Database: Supabase |

Main API endpoints (all documented in Swagger):

| Method | Path | Who |
|---|---|---|
| GET | `/api/movies?search=&genre=`, `/api/genres`, `/api/movies/{id}` | everyone |
| GET | `/api/showtimes/{id}/seats` | everyone |
| POST | `/api/auth/register`, `/api/auth/login` | everyone |
| GET / POST / DELETE | `/api/bookings/mine`, `/api/bookings`, `/api/bookings/{id}` | logged-in users |
| GET / POST | `/api/admin/halls`, `/api/admin/showtimes`, `/api/admin/movies` | Admin role |

## Security

- **Passwords** are hashed by ASP.NET Identity. After 5 wrong passwords an account is locked for 5 minutes (except the public demo account, so nobody can lock visitors out).
- **Login tokens** are short-lived JWTs (2 hours), checked for signature, issuer, audience and algorithm. The site keeps the token in `sessionStorage`, so it ends with the browser tab.
- **Rate limits** per IP address: 10 login or register attempts per minute, 30 bookings per minute, 200 requests per minute overall.
- **Validation on the server** for every request; the browser checks are only for convenience. Admin poster links must be our own files or `https://` links.
- **Security headers:** a strict Content Security Policy on the site (scripts, styles and fonts only from our own origin), plus `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` and HSTS on the API.
- **CORS** lets only the site's own address call the API.
- **No secrets in the repository.** The database connection string, the JWT key and the admin password live only in Render's environment variables. The database user can only use its own `cineseat` schema.
- **Errors** never show stack traces or database details to visitors.
- Dependabot watches the npm and NuGet packages; `npm audit` and `dotnet list package --vulnerable` are clean.

## Run it yourself

You need the .NET 10 SDK, Node.js 22 and Docker (for a local PostgreSQL and for the tests).

1. Start PostgreSQL: `docker run -d --name cineseat-pg -e POSTGRES_PASSWORD=devpass -p 5433:5432 postgres:17-alpine`
2. Create `server/secrets.json` (git-ignored):
   ```json
   {
     "ConnectionStrings:DefaultConnection": "Host=localhost;Port=5433;Database=postgres;Username=postgres;Password=devpass",
     "Jwt:Key": "any-random-string-of-at-least-32-characters",
     "Seed:AdminEmail": "admin@example.com",
     "Seed:AdminPassword": "ChooseAPassword1"
   }
   ```
3. Run the API: `cd server/CineSeat.Api && dotnet run --urls http://localhost:5080`. It creates the tables, the movies, a week of showtimes and the demo account. Swagger: http://localhost:5080/swagger
4. Run the site: `cd client && npm install && npm run dev`, then open http://localhost:5173/CineSeat/

Tests: `dotnet test server/CineSeat.sln` (Docker must be running).

## Deploy

- **API on Render:** New → Blueprint → this repository. `render.yaml` builds `server/Dockerfile` on the free plan. Render creates the JWT key by itself and asks for the connection string (Supabase **Session pooler**, port 5432, `SSL Mode=Require`), the admin email and the admin password.
- **Site on GitHub Pages:** every push to `main` that changes `client/` builds the site with `VITE_API_URL` pointing to the API and publishes it (`.github/workflows/pages.yml`).

Showtimes always cover the next 7 days: on every start the API adds missing days and deletes showtimes older than 2 days, so the free database stays small.

## Credits

- UI design: **AmreelN**, [Movie Ticket Booking Website](https://www.figma.com/community/file/1262616070745601648/movie-ticket-booking-website), Figma Community, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes from the original: the brand is "CineSeat" with a new logo; real movie posters are replaced by drawn posters for made-up films; prices are in dollars; the payment screens are replaced by a booking confirmation (no real payment); search, genre filter, VIP seats, cancelling and the admin forms are added in the same style.
- This is a portfolio project. It is not a template for sale.
