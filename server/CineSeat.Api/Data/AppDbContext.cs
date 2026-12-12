using CineSeat.Api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CineSeat.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<AppUser>(options)
{
    public const string Schema = "cineseat";

    public DbSet<Movie> Movies => Set<Movie>();
    public DbSet<Hall> Halls => Set<Hall>();
    public DbSet<Seat> Seats => Set<Seat>();
    public DbSet<Showtime> Showtimes => Set<Showtime>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<BookedSeat> BookedSeats => Set<BookedSeat>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        // Own schema: the database is shared with another project and must not touch its tables.
        b.HasDefaultSchema(Schema);

        b.Entity<Movie>(e =>
        {
            e.Property(m => m.Title).HasMaxLength(120);
            e.Property(m => m.Genre).HasMaxLength(40);
            e.Property(m => m.Synopsis).HasMaxLength(2000);
            e.Property(m => m.AgeRating).HasMaxLength(10);
            e.Property(m => m.Director).HasMaxLength(120);
            e.Property(m => m.Cast).HasMaxLength(400);
            e.Property(m => m.PosterUrl).HasMaxLength(500);
        });
        b.Entity<Hall>().Property(h => h.Name).HasMaxLength(40);
        b.Entity<Seat>(e =>
        {
            e.Property(s => s.Row).HasMaxLength(2);
            e.HasIndex(s => new { s.HallId, s.Row, s.Number }).IsUnique();
        });
        b.Entity<Showtime>(e =>
        {
            e.Property(s => s.Price).HasPrecision(8, 2);
            e.HasIndex(s => s.StartsAt);
        });
        b.Entity<Booking>(e =>
        {
            e.Property(x => x.Total).HasPrecision(8, 2);
            e.HasIndex(x => x.UserId);
        });
        b.Entity<BookedSeat>(e =>
        {
            e.Property(x => x.Price).HasPrecision(8, 2);
            e.HasIndex(x => new { x.ShowtimeId, x.SeatId }).IsUnique();
            e.HasOne(x => x.Showtime).WithMany().HasForeignKey(x => x.ShowtimeId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Seat).WithMany().HasForeignKey(x => x.SeatId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Booking).WithMany(x => x.Seats).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
