using CineSeat.Api.Data;
using CineSeat.Api.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CineSeat.Api.Services;

/// <summary>A booking rule was broken. StatusCode is the HTTP status the API returns.</summary>
public class BookingException(int statusCode, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

public class BookingService(AppDbContext db, TimeProvider clock)
{
    public const int MaxSeatsPerBooking = 10;
    public const decimal VipMultiplier = 1.5m;

    public static decimal SeatPrice(decimal basePrice, SeatType type) =>
        type == SeatType.Vip ? Math.Round(basePrice * VipMultiplier, 2) : basePrice;

    public async Task<Booking> CreateAsync(string userId, int showtimeId, IReadOnlyCollection<int> seatIds, CancellationToken ct = default)
    {
        var ids = seatIds.Distinct().ToList();
        if (ids.Count == 0) throw new BookingException(400, "Choose at least one seat.");
        if (ids.Count > MaxSeatsPerBooking) throw new BookingException(400, $"You can book up to {MaxSeatsPerBooking} seats at once.");

        var showtime = await db.Showtimes.AsNoTracking().FirstOrDefaultAsync(s => s.Id == showtimeId, ct)
            ?? throw new BookingException(404, "This showtime does not exist.");
        if (showtime.StartsAt <= clock.GetUtcNow().UtcDateTime)
            throw new BookingException(400, "This showtime has already started.");

        var seats = await db.Seats.AsNoTracking()
            .Where(s => ids.Contains(s.Id) && s.HallId == showtime.HallId).ToListAsync(ct);
        if (seats.Count != ids.Count) throw new BookingException(400, "Some seats are not in this hall.");

        // One person cannot buy out a whole showtime.
        var alreadyMine = await db.BookedSeats.CountAsync(b => b.ShowtimeId == showtimeId && b.Booking.UserId == userId, ct);
        if (alreadyMine + ids.Count > MaxSeatsPerBooking)
            throw new BookingException(400, $"You can have up to {MaxSeatsPerBooking} seats per showtime. You already have {alreadyMine}.");

        // Quick check for a friendly message; the unique index below is the real guard against races.
        if (await db.BookedSeats.AnyAsync(b => b.ShowtimeId == showtimeId && ids.Contains(b.SeatId), ct))
            throw SeatsTaken();

        var booking = new Booking
        {
            UserId = userId,
            ShowtimeId = showtimeId,
            CreatedAt = clock.GetUtcNow().UtcDateTime,
            Seats = seats.Select(s => new BookedSeat { ShowtimeId = showtimeId, SeatId = s.Id, Price = SeatPrice(showtime.Price, s.Type) }).ToList(),
        };
        booking.Total = booking.Seats.Sum(s => s.Price);
        db.Bookings.Add(booking);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            db.ChangeTracker.Clear();
            throw SeatsTaken();
        }
        return booking;
    }

    public async Task CancelAsync(string userId, int bookingId, CancellationToken ct = default)
    {
        var booking = await db.Bookings.Include(b => b.Showtime)
            .FirstOrDefaultAsync(b => b.Id == bookingId && b.UserId == userId, ct)
            ?? throw new BookingException(404, "Booking not found.");
        if (booking.Showtime.StartsAt <= clock.GetUtcNow().UtcDateTime)
            throw new BookingException(400, "You cannot cancel a booking after the showtime has started.");
        db.Bookings.Remove(booking); // cascade frees the seats
        await db.SaveChangesAsync(ct);
    }

    private static BookingException SeatsTaken() =>
        new(409, "Sorry, someone has just booked one of these seats. Please choose other seats.");
}
