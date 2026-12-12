using Microsoft.AspNetCore.Identity;

namespace CineSeat.Api.Models;

public class AppUser : IdentityUser
{
    public string DisplayName { get; set; } = "";
}

public class Movie
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Genre { get; set; } = "";
    public string Synopsis { get; set; } = "";
    public int DurationMinutes { get; set; }
    public string AgeRating { get; set; } = "";
    public double Score { get; set; }
    public int Year { get; set; }
    public string Director { get; set; } = "";
    public string Cast { get; set; } = "";
    public string PosterUrl { get; set; } = "";
    public List<Showtime> Showtimes { get; set; } = [];
}

public class Hall
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public List<Seat> Seats { get; set; } = [];
}

public enum SeatType { Standard, Vip }

public class Seat
{
    public int Id { get; set; }
    public int HallId { get; set; }
    public Hall Hall { get; set; } = null!;
    public string Row { get; set; } = "";
    public int Number { get; set; }
    public SeatType Type { get; set; }
}

public class Showtime
{
    public int Id { get; set; }
    public int MovieId { get; set; }
    public Movie Movie { get; set; } = null!;
    public int HallId { get; set; }
    public Hall Hall { get; set; } = null!;
    public DateTime StartsAt { get; set; } // UTC
    public decimal Price { get; set; }     // standard seat price; VIP seats cost more
}

public class Booking
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public AppUser User { get; set; } = null!;
    public int ShowtimeId { get; set; }
    public Showtime Showtime { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public decimal Total { get; set; }
    public List<BookedSeat> Seats { get; set; } = [];
}

// One row per seat sold. The unique index (ShowtimeId, SeatId) is what stops double booking.
public class BookedSeat
{
    public int Id { get; set; }
    public int BookingId { get; set; }
    public Booking Booking { get; set; } = null!;
    public int ShowtimeId { get; set; }
    public Showtime Showtime { get; set; } = null!;
    public int SeatId { get; set; }
    public Seat Seat { get; set; } = null!;
    public decimal Price { get; set; }
}
