using CineSeat.Api.Data;
using CineSeat.Api.Models;
using CineSeat.Api.Services;
using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;

namespace CineSeat.Tests;

/// <summary>Runs against a real PostgreSQL in Docker: the double-booking guard is a database index, so SQLite or in-memory would not prove it.</summary>
public class PostgresFixture : IAsyncLifetime
{
    readonly PostgreSqlContainer _pg = new PostgreSqlBuilder().WithImage("postgres:17-alpine").Build();
    public string ConnectionString => _pg.GetConnectionString();

    public async Task InitializeAsync()
    {
        await _pg.StartAsync();
        await using var db = NewContext();
        await db.Database.MigrateAsync();
    }

    public Task DisposeAsync() => _pg.DisposeAsync().AsTask();

    public AppDbContext NewContext() => new(new DbContextOptionsBuilder<AppDbContext>()
        .UseNpgsql(ConnectionString, o => o.MigrationsHistoryTable("__EFMigrationsHistory", AppDbContext.Schema)).Options);
}

class FixedClock(DateTime utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => new(utcNow, TimeSpan.Zero);
}

public class BookingServiceTests(PostgresFixture pg) : IClassFixture<PostgresFixture>
{
    static readonly DateTime Now = new(2026, 12, 12, 12, 0, 0, DateTimeKind.Utc);
    static readonly FixedClock Clock = new(Now);

    /// <summary>Fresh hall (A1-A4 standard, B1-B2 VIP), a movie, a future showtime and two users.</summary>
    async Task<(Showtime Show, List<Seat> Seats, string Alice, string Bob)> ArrangeAsync(int startsInHours = 5)
    {
        await using var db = pg.NewContext();
        var hall = new Hall { Name = "Test " + Guid.NewGuid().ToString("N")[..6] };
        for (var n = 1; n <= 4; n++) hall.Seats.Add(new Seat { Row = "A", Number = n });
        for (var n = 1; n <= 2; n++) hall.Seats.Add(new Seat { Row = "B", Number = n, Type = SeatType.Vip });
        var movie = new Movie { Title = "Test", Genre = "Drama", DurationMinutes = 100, PosterUrl = "posters/x.svg" };
        var show = new Showtime { Movie = movie, Hall = hall, StartsAt = Now.AddHours(startsInHours), Price = 10m };
        var alice = new AppUser { UserName = Guid.NewGuid() + "@a.test", DisplayName = "Alice" };
        var bob = new AppUser { UserName = Guid.NewGuid() + "@b.test", DisplayName = "Bob" };
        db.AddRange(show, alice, bob);
        await db.SaveChangesAsync();
        return (show, hall.Seats.OrderBy(s => s.Row).ThenBy(s => s.Number).ToList(), alice.Id, bob.Id);
    }

    BookingService Service(AppDbContext db) => new(db, Clock);

    [Fact]
    public async Task Books_seats_and_counts_vip_price()
    {
        var (show, seats, alice, _) = await ArrangeAsync();
        await using var db = pg.NewContext();

        var booking = await Service(db).CreateAsync(alice, show.Id, [seats[0].Id, seats[4].Id]); // A1 + B1 (VIP)

        Assert.Equal(25m, booking.Total); // 10 + 10 * 1.5
        Assert.Equal(2, await db.BookedSeats.CountAsync(b => b.ShowtimeId == show.Id));
    }

    [Fact]
    public async Task Seat_already_booked_returns_409()
    {
        var (show, seats, alice, bob) = await ArrangeAsync();
        await using (var db = pg.NewContext()) await Service(db).CreateAsync(alice, show.Id, [seats[0].Id]);

        await using var db2 = pg.NewContext();
        var ex = await Assert.ThrowsAsync<BookingException>(() => Service(db2).CreateAsync(bob, show.Id, [seats[0].Id, seats[1].Id]));

        Assert.Equal(409, ex.StatusCode);
        Assert.Equal(0, await db2.Bookings.CountAsync(b => b.UserId == bob)); // nothing half-booked
    }

    [Fact]
    public async Task Many_people_clicking_the_same_seat_at_once_get_exactly_one_booking()
    {
        var (show, seats, alice, bob) = await ArrangeAsync();
        const int attempts = 12;
        using var start = new Barrier(attempts);

        var results = await Task.WhenAll(Enumerable.Range(0, attempts).Select(i => Task.Run(async () =>
        {
            await using var db = pg.NewContext();
            start.SignalAndWait(); // release everyone at the same moment
            try
            {
                await Service(db).CreateAsync(i % 2 == 0 ? alice : bob, show.Id, [seats[2].Id]);
                return 201;
            }
            catch (BookingException e) { return e.StatusCode; }
        })));

        Assert.Equal(1, results.Count(r => r == 201));
        Assert.Equal(attempts - 1, results.Count(r => r == 409));
        await using var check = pg.NewContext();
        Assert.Equal(1, await check.BookedSeats.CountAsync(b => b.ShowtimeId == show.Id && b.SeatId == seats[2].Id));
    }

    [Fact]
    public async Task Database_index_rejects_a_duplicate_seat_even_without_the_service_check()
    {
        var (show, seats, alice, bob) = await ArrangeAsync();
        await using var db = pg.NewContext();
        db.Bookings.AddRange(
            new Booking { UserId = alice, ShowtimeId = show.Id, CreatedAt = Now, Seats = [new BookedSeat { ShowtimeId = show.Id, SeatId = seats[3].Id }] },
            new Booking { UserId = bob, ShowtimeId = show.Id, CreatedAt = Now, Seats = [new BookedSeat { ShowtimeId = show.Id, SeatId = seats[3].Id }] });

        var ex = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        Assert.Equal("23505", (ex.InnerException as Npgsql.PostgresException)?.SqlState);
    }

    [Fact]
    public async Task Cannot_book_a_started_showtime_or_a_seat_from_another_hall()
    {
        var (past, pastSeats, alice, _) = await ArrangeAsync(startsInHours: -1);
        var (show, _, _, _) = await ArrangeAsync();
        await using var db = pg.NewContext();

        Assert.Equal(400, (await Assert.ThrowsAsync<BookingException>(() => Service(db).CreateAsync(alice, past.Id, [pastSeats[0].Id]))).StatusCode);
        Assert.Equal(400, (await Assert.ThrowsAsync<BookingException>(() => Service(db).CreateAsync(alice, show.Id, [pastSeats[0].Id]))).StatusCode);
        Assert.Equal(400, (await Assert.ThrowsAsync<BookingException>(() => Service(db).CreateAsync(alice, show.Id, []))).StatusCode);
    }

    [Fact]
    public async Task One_user_cannot_hold_more_than_the_limit_per_showtime()
    {
        await using var setup = pg.NewContext();
        var hall = new Hall { Name = "Big " + Guid.NewGuid().ToString("N")[..6] };
        for (var n = 1; n <= 12; n++) hall.Seats.Add(new Seat { Row = "A", Number = n });
        var show = new Showtime { Movie = new Movie { Title = "Big", Genre = "Drama", PosterUrl = "posters/x.svg" }, Hall = hall, StartsAt = Now.AddHours(3), Price = 5m };
        var user = new AppUser { UserName = Guid.NewGuid() + "@c.test" };
        setup.AddRange(show, user);
        await setup.SaveChangesAsync();
        var ids = hall.Seats.OrderBy(s => s.Number).Select(s => s.Id).ToList();

        await using var db = pg.NewContext();
        await Service(db).CreateAsync(user.Id, show.Id, ids.Take(8).ToList());
        var ex = await Assert.ThrowsAsync<BookingException>(() => Service(db).CreateAsync(user.Id, show.Id, ids.Skip(8).Take(3).ToList()));

        Assert.Equal(400, ex.StatusCode);
        await Service(db).CreateAsync(user.Id, show.Id, ids.Skip(8).Take(2).ToList()); // exactly 10 is fine
    }

    [Fact]
    public async Task Cancel_frees_the_seat_and_only_the_owner_can_cancel()
    {
        var (show, seats, alice, bob) = await ArrangeAsync();
        int bookingId;
        await using (var db = pg.NewContext()) bookingId = (await Service(db).CreateAsync(alice, show.Id, [seats[1].Id])).Id;

        await using (var db = pg.NewContext())
            Assert.Equal(404, (await Assert.ThrowsAsync<BookingException>(() => Service(db).CancelAsync(bob, bookingId))).StatusCode);

        await using (var db = pg.NewContext()) await Service(db).CancelAsync(alice, bookingId);

        await using var after = pg.NewContext();
        var rebooked = await Service(after).CreateAsync(bob, show.Id, [seats[1].Id]);
        Assert.Equal(10m, rebooked.Total);
    }
}
