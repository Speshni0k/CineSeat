using System.Security.Claims;
using CineSeat.Api.Data;
using CineSeat.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace CineSeat.Api.Controllers;

[ApiController, Route("api/bookings"), Authorize]
public class BookingsController(AppDbContext db, BookingService bookings, TimeProvider clock) : ControllerBase
{
    string UserId => User.FindFirstValue("sub")!;

    [HttpGet("mine")]
    public async Task<List<TicketDto>> Mine()
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var list = await db.Bookings.AsNoTracking()
            .Where(b => b.UserId == UserId)
            .Include(b => b.Showtime).ThenInclude(s => s.Movie)
            .Include(b => b.Showtime).ThenInclude(s => s.Hall)
            .Include(b => b.Seats).ThenInclude(s => s.Seat)
            .OrderBy(b => b.Showtime.StartsAt)
            .ToListAsync();
        return list.Select(b => new TicketDto(b.Id, b.CreatedAt, b.Total, b.ShowtimeId, b.Showtime.StartsAt, b.Showtime.Hall.Name,
                MoviesController.ToItem(b.Showtime.Movie),
                b.Seats.OrderBy(s => s.Seat.Row).ThenBy(s => s.Seat.Number).Select(s => $"{s.Seat.Row}{s.Seat.Number}").ToList(),
                b.Showtime.StartsAt > now))
            .ToList();
    }

    [HttpPost, EnableRateLimiting("booking")]
    public async Task<ActionResult<TicketDto>> Create(CreateBookingRequest req)
    {
        var booking = await bookings.CreateAsync(UserId, req.ShowtimeId, req.SeatIds);
        var ticket = (await Mine()).First(t => t.Id == booking.Id);
        return Created($"/api/bookings/{booking.Id}", ticket);
    }

    [HttpDelete("{id:int}"), EnableRateLimiting("booking")]
    public async Task<IActionResult> Cancel(int id)
    {
        await bookings.CancelAsync(UserId, id);
        return NoContent();
    }
}
