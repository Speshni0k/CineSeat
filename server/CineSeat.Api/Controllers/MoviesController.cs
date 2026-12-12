using CineSeat.Api.Data;
using CineSeat.Api.Models;
using CineSeat.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CineSeat.Api.Controllers;

[ApiController, Route("api")]
public class MoviesController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    internal static MovieListItem ToItem(Movie m) =>
        new(m.Id, m.Title, m.Genre, m.DurationMinutes, m.AgeRating, m.Score, m.Year, m.PosterUrl);

    [HttpGet("movies")]
    public async Task<List<MovieListItem>> List([FromQuery] string? search, [FromQuery] string? genre)
    {
        var q = db.Movies.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            if (s.Length > 60) s = s[..60];
            q = q.Where(m => EF.Functions.ILike(m.Title, "%" + EscapeLike(s) + "%", "\\"));
        }
        if (!string.IsNullOrWhiteSpace(genre) && genre.Length <= 40) q = q.Where(m => m.Genre == genre);
        var movies = await q.OrderByDescending(m => m.Score).ToListAsync();
        return movies.Select(ToItem).ToList();
    }

    [HttpGet("genres")]
    public Task<List<string>> Genres() => db.Movies.Select(m => m.Genre).Distinct().OrderBy(g => g).ToListAsync();

    [HttpGet("movies/{id:int}")]
    public async Task<ActionResult<MovieDetails>> Get(int id)
    {
        var m = await db.Movies.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (m == null) return NotFound();
        var now = clock.GetUtcNow().UtcDateTime;
        var showtimes = await db.Showtimes.AsNoTracking()
            .Where(s => s.MovieId == id && s.StartsAt > now && s.StartsAt < now.Date.AddDays(8))
            .OrderBy(s => s.StartsAt)
            .Select(s => new ShowtimeItem(s.Id, s.StartsAt, s.Hall.Name, s.Price,
                s.Hall.Seats.Count - db.BookedSeats.Count(b => b.ShowtimeId == s.Id)))
            .ToListAsync();
        return new MovieDetails(m.Id, m.Title, m.Genre, m.Synopsis, m.DurationMinutes, m.AgeRating, m.Score, m.Year,
            m.Director, m.Cast, m.PosterUrl, showtimes);
    }

    [HttpGet("showtimes/{id:int}/seats")]
    public async Task<ActionResult<SeatMap>> Seats(int id)
    {
        var s = await db.Showtimes.AsNoTracking().Include(x => x.Movie).Include(x => x.Hall).ThenInclude(h => h.Seats)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (s == null) return NotFound();
        var taken = (await db.BookedSeats.Where(b => b.ShowtimeId == id).Select(b => b.SeatId).ToListAsync()).ToHashSet();
        var seats = s.Hall.Seats.OrderBy(x => x.Row).ThenBy(x => x.Number)
            .Select(x => new SeatDto(x.Id, x.Row, x.Number, x.Type.ToString(), BookingService.SeatPrice(s.Price, x.Type), taken.Contains(x.Id)))
            .ToList();
        return new SeatMap(s.Id, s.StartsAt, s.Hall.Name, s.Price, ToItem(s.Movie), seats);
    }

    static string EscapeLike(string s) => s.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
