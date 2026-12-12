using CineSeat.Api.Data;
using CineSeat.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CineSeat.Api.Controllers;

[ApiController, Route("api/admin"), Authorize(Roles = SeedData.AdminRole)]
public class AdminController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    const int CleaningMinutes = 20;

    [HttpGet("halls")]
    public Task<List<HallDto>> Halls() =>
        db.Halls.OrderBy(h => h.Id).Select(h => new HallDto(h.Id, h.Name, h.Seats.Count)).ToListAsync();

    [HttpGet("showtimes")]
    public async Task<List<AdminShowtimeDto>> Showtimes()
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return await db.Showtimes.AsNoTracking().Where(s => s.StartsAt > now).OrderBy(s => s.StartsAt).Take(300)
            .Select(s => new AdminShowtimeDto(s.Id, s.StartsAt, s.Movie.Title, s.Hall.Name, s.Price,
                db.BookedSeats.Count(b => b.ShowtimeId == s.Id), s.Hall.Seats.Count))
            .ToListAsync();
    }

    [HttpPost("movies")]
    public async Task<ActionResult<MovieListItem>> CreateMovie(CreateMovieRequest r)
    {
        var movie = new Movie
        {
            Title = r.Title.Trim(), Genre = r.Genre.Trim(), Synopsis = r.Synopsis.Trim(), DurationMinutes = r.DurationMinutes,
            AgeRating = r.AgeRating, Score = Math.Round(r.Score, 1), Year = r.Year, Director = r.Director?.Trim() ?? "",
            Cast = r.Cast?.Trim() ?? "", PosterUrl = r.PosterUrl.Trim(),
        };
        db.Movies.Add(movie);
        await db.SaveChangesAsync();
        return Created($"/api/movies/{movie.Id}", MoviesController.ToItem(movie));
    }

    [HttpPost("showtimes")]
    public async Task<ActionResult<ShowtimeItem>> CreateShowtime(CreateShowtimeRequest r)
    {
        var movie = await db.Movies.FindAsync(r.MovieId);
        var hall = await db.Halls.Include(h => h.Seats).FirstOrDefaultAsync(h => h.Id == r.HallId);
        if (movie == null || hall == null) return Problem("Movie or hall not found.", statusCode: 400);

        var start = r.StartsAt.Kind == DateTimeKind.Unspecified ? DateTime.SpecifyKind(r.StartsAt, DateTimeKind.Utc) : r.StartsAt.ToUniversalTime();
        if (start <= clock.GetUtcNow().UtcDateTime) return Problem("The showtime must be in the future.", statusCode: 400);
        var end = start.AddMinutes(movie.DurationMinutes + CleaningMinutes);

        // Same hall, overlapping time: an existing show starts before ours ends and ends after ours starts.
        var clash = await db.Showtimes.Where(s => s.HallId == r.HallId && s.StartsAt < end && s.StartsAt > start.AddHours(-6))
            .Select(s => new { s.StartsAt, s.Movie.DurationMinutes }).ToListAsync();
        if (clash.Any(s => s.StartsAt.AddMinutes(s.DurationMinutes + CleaningMinutes) > start))
            return Problem($"{hall.Name} is busy at this time. Pick another time or hall.", statusCode: 409);

        var showtime = new Showtime { MovieId = movie.Id, HallId = hall.Id, StartsAt = start, Price = Math.Round(r.Price, 2) };
        db.Showtimes.Add(showtime);
        await db.SaveChangesAsync();
        return Created($"/api/showtimes/{showtime.Id}/seats", new ShowtimeItem(showtime.Id, start, hall.Name, showtime.Price, hall.Seats.Count));
    }
}
