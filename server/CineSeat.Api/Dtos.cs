using System.ComponentModel.DataAnnotations;

namespace CineSeat.Api;

public record RegisterRequest(
    [Required, EmailAddress, MaxLength(120)] string Email,
    [Required, StringLength(100, MinimumLength = 8)] string Password,
    [Required, StringLength(40, MinimumLength = 2)] string DisplayName);

public record LoginRequest([Required, MaxLength(120)] string Email, [Required, MaxLength(100)] string Password);

public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);
public record UserDto(string Email, string DisplayName, bool IsAdmin);

public record MovieListItem(int Id, string Title, string Genre, int DurationMinutes, string AgeRating, double Score, int Year, string PosterUrl);
public record ShowtimeItem(int Id, DateTime StartsAt, string Hall, decimal Price, int SeatsLeft);
public record MovieDetails(int Id, string Title, string Genre, string Synopsis, int DurationMinutes, string AgeRating,
    double Score, int Year, string Director, string Cast, string PosterUrl, List<ShowtimeItem> Showtimes);

public record SeatDto(int Id, string Row, int Number, string Type, decimal Price, bool Taken);
public record SeatMap(int ShowtimeId, DateTime StartsAt, string Hall, decimal Price, MovieListItem Movie, List<SeatDto> Seats);

public record CreateBookingRequest([Range(1, int.MaxValue)] int ShowtimeId, [Required, MinLength(1), MaxLength(10)] int[] SeatIds);
public record TicketDto(int Id, DateTime CreatedAt, decimal Total, int ShowtimeId, DateTime StartsAt, string Hall,
    MovieListItem Movie, List<string> Seats, bool CanCancel);

public record CreateMovieRequest(
    [Required, StringLength(120, MinimumLength = 1)] string Title,
    [Required, StringLength(40, MinimumLength = 2)] string Genre,
    [Required, StringLength(2000, MinimumLength = 10)] string Synopsis,
    [Range(30, 300)] int DurationMinutes,
    [Required, RegularExpression("^(G|PG|PG-13|R|NC-17|0\\+|6\\+|12\\+|16\\+|18\\+)$")] string AgeRating,
    [Range(0, 10)] double Score,
    [Range(1900, 2100)] int Year,
    [StringLength(120)] string? Director,
    [StringLength(400)] string? Cast,
    // Only our own poster files or an https image link: no javascript:/data: URLs.
    [Required, MaxLength(500), RegularExpression(@"^(posters/[a-z0-9-]+\.(svg|jpg|png|webp)|https://[^\s""'<>]+)$")] string PosterUrl);

public record CreateShowtimeRequest([Range(1, int.MaxValue)] int MovieId, [Range(1, int.MaxValue)] int HallId,
    DateTime StartsAt, [Range(1, 100)] decimal Price);

public record HallDto(int Id, string Name, int Seats);
public record AdminShowtimeDto(int Id, DateTime StartsAt, string Movie, string Hall, decimal Price, int Sold, int Seats);
