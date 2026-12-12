using CineSeat.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CineSeat.Api.Data;

public static class SeedData
{
    public const string AdminRole = "Admin";
    public const string DemoEmail = "demo@cineseat.app";
    public const string DemoPassword = "Demo1234!"; // public on purpose: shown in the README and on the login page
    const string BoxOfficeEmail = "boxoffice@cineseat.local"; // owns pre-sold seats; has no password, cannot log in

    static readonly (string Title, string Genre, int Minutes, string Age, double Score, int Year, string Director, string Cast, string Poster, string Synopsis)[] Movies =
    [
        ("Orbit of Ash", "Sci-Fi", 128, "PG-13", 8.1, 2026, "Mara Ellison", "Jonah Reyes, Ines Varga, Tomas Klee", "posters/orbit-of-ash.svg",
            "When a mining station loses contact with Earth, its last engineer must choose between a rescue ship and the strange signal coming from the planet below."),
        ("The Lantern Keeper", "Drama", 116, "PG", 7.8, 2026, "Owen Hart", "Clara Novak, Felix Duran", "posters/lantern-keeper.svg",
            "An old lighthouse keeper and a runaway teenager spend one stormy winter keeping the light on for a fishing town that has forgotten them both."),
        ("Midnight Bakery", "Comedy", 98, "PG", 7.2, 2025, "Lena Fischer", "Sam Okafor, Rita Moreau, Ben Castle", "posters/midnight-bakery.svg",
            "Three friends open a bakery that only works at night, and soon their customers include a sleepwalking mayor, a lost band and a very hungry ghost."),
        ("Glass Harbor", "Thriller", 121, "R", 7.9, 2026, "Victor Lang", "Nadia Sorel, Erik Holm", "posters/glass-harbor.svg",
            "A harbor pilot finds a ship that should not exist on her radar. Every night it comes closer, and every morning someone in town is missing."),
        ("Pip and the Paper Moon", "Animation", 92, "G", 8.4, 2026, "Aiko Tanabe", "Voices: Lily Chen, Marcus Bell", "posters/pip-paper-moon.svg",
            "A paper bird folds himself a moon to light the way home, and learns that the sky is much bigger than the page he was drawn on."),
        ("Northbound Wolves", "Adventure", 134, "PG-13", 7.6, 2025, "Hanna Berg", "Leo Marsh, Ada Quinn, Ivo Petrov", "posters/northbound-wolves.svg",
            "Two estranged brothers cross a frozen wilderness with a sled team to deliver medicine to a village cut off by the worst winter in fifty years."),
        ("The Quiet Floor", "Horror", 104, "R", 7.1, 2026, "Dario Vence", "Maya Kole, Peter Lund", "posters/quiet-floor.svg",
            "The new night guard of an empty office tower is told one rule: never get off the elevator on the 13th floor. Tonight the elevator stops there by itself."),
        ("Letters to Lisbon", "Romance", 112, "PG-13", 7.4, 2025, "Sofia Mendes", "Rui Alves, Emma Laurent", "posters/letters-to-lisbon.svg",
            "A translator finds a box of unsent love letters in a flea market and travels to Lisbon to deliver them, fifty years too late."),
        ("Ironclad Run", "Action", 126, "PG-13", 7.7, 2026, "Kurt Mason", "Dante Cole, Mia Torres, Glen Ashby", "posters/ironclad-run.svg",
            "A retired stunt driver has one night and one armored truck to get a witness across a city where every road is watched."),
    ];

    // Showtime slots per hall in minutes after midnight UTC, 2h40m apart (the longest film plus cleaning fits).
    static readonly int[][] SlotMinutes =
    [
        [480, 640, 800, 960, 1120, 1280],
        [500, 660, 820, 980, 1140, 1300],
        [520, 680, 840, 1000, 1160, 1320],
    ];

    public static async Task InitAsync(IServiceProvider sp, IConfiguration config, TimeProvider clock)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var users = sp.GetRequiredService<UserManager<AppUser>>();
        var roles = sp.GetRequiredService<RoleManager<IdentityRole>>();

        if (!await roles.RoleExistsAsync(AdminRole)) await roles.CreateAsync(new IdentityRole(AdminRole));
        var demo = await EnsureUserAsync(users, DemoEmail, "Demo Visitor", DemoPassword);
        // The demo password is public: lockout would let anyone lock all visitors out. The IP rate limit still applies.
        if (demo.LockoutEnabled) await users.SetLockoutEnabledAsync(demo, false);
        var boxOffice = await EnsureUserAsync(users, BoxOfficeEmail, "Box Office", null);

        // The admin exists only when its password is set in an environment variable (never in the repo).
        var adminEmail = config["Seed:AdminEmail"];
        var adminPassword = config["Seed:AdminPassword"];
        if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword))
        {
            var admin = await EnsureUserAsync(users, adminEmail, "Admin", adminPassword);
            if (!await users.IsInRoleAsync(admin, AdminRole)) await users.AddToRoleAsync(admin, AdminRole);
        }

        if (!await db.Halls.AnyAsync())
        {
            db.Halls.AddRange(MakeHall("Hall 1", 8, 12, vipRows: 2), MakeHall("Hall 2", 7, 10, vipRows: 1), MakeHall("Hall 3", 6, 8, vipRows: 1));
            await db.SaveChangesAsync();
        }
        if (!await db.Movies.AnyAsync())
        {
            db.Movies.AddRange(Movies.Select(m => new Movie
            {
                Title = m.Title, Genre = m.Genre, DurationMinutes = m.Minutes, AgeRating = m.Age, Score = m.Score, Year = m.Year,
                Director = m.Director, Cast = m.Cast, PosterUrl = m.Poster, Synopsis = m.Synopsis,
            }));
            await db.SaveChangesAsync();
        }
        await RollScheduleAsync(db, boxOffice.Id, clock.GetUtcNow().UtcDateTime);
    }

    /// <summary>Keeps showtimes for the next 7 days and removes old ones, so the free demo database stays small.</summary>
    public static async Task RollScheduleAsync(AppDbContext db, string boxOfficeUserId, DateTime nowUtc)
    {
        var today = nowUtc.Date;
        var old = today.AddDays(-2);
        await db.Bookings.Where(b => b.Showtime.StartsAt < old).ExecuteDeleteAsync();
        await db.Showtimes.Where(s => s.StartsAt < old).ExecuteDeleteAsync();

        var halls = await db.Halls.Include(h => h.Seats).OrderBy(h => h.Id).ToListAsync();
        var movieIds = await db.Movies.OrderBy(m => m.Id).Select(m => m.Id).ToListAsync();
        if (halls.Count == 0 || movieIds.Count == 0) return;

        for (var d = 0; d < 7; d++)
        {
            var day = today.AddDays(d);
            if (await db.Showtimes.AnyAsync(s => s.StartsAt >= day && s.StartsAt < day.AddDays(1))) continue;
            var rnd = new Random(day.DayOfYear * 31 + day.Year); // same demo data for the same day
            var slot = 0;
            for (var h = 0; h < halls.Count && h < SlotMinutes.Length; h++)
            {
                foreach (var minutes in SlotMinutes[h])
                {
                    var showtime = new Showtime
                    {
                        MovieId = movieIds[(day.DayOfYear * 5 + slot++) % movieIds.Count],
                        HallId = halls[h].Id,
                        StartsAt = DateTime.SpecifyKind(day.AddMinutes(minutes), DateTimeKind.Utc),
                        Price = minutes >= 960 ? 12m : 9.5m, // evening shows cost more
                    };
                    db.Showtimes.Add(showtime);
                    // Some seats are already sold, so the seat map looks like a real cinema.
                    var sold = halls[h].Seats.Where(_ => rnd.NextDouble() < 0.22).ToList();
                    if (sold.Count > 0)
                        db.Bookings.Add(new Booking
                        {
                            UserId = boxOfficeUserId, Showtime = showtime, CreatedAt = nowUtc, Total = sold.Count * showtime.Price,
                            Seats = sold.Select(s => new BookedSeat { Showtime = showtime, SeatId = s.Id, Price = showtime.Price }).ToList(),
                        });
                }
            }
            await db.SaveChangesAsync();
        }
    }

    static Hall MakeHall(string name, int rows, int perRow, int vipRows)
    {
        var hall = new Hall { Name = name };
        for (var r = 0; r < rows; r++)
            for (var n = 1; n <= perRow; n++)
                hall.Seats.Add(new Seat { Row = ((char)('A' + r)).ToString(), Number = n, Type = r >= rows - vipRows ? SeatType.Vip : SeatType.Standard });
        return hall;
    }

    static async Task<AppUser> EnsureUserAsync(UserManager<AppUser> users, string email, string name, string? password)
    {
        var user = await users.FindByEmailAsync(email);
        if (user != null) return user;
        user = new AppUser { UserName = email, Email = email, EmailConfirmed = true, DisplayName = name };
        var result = password == null ? await users.CreateAsync(user) : await users.CreateAsync(user, password);
        if (!result.Succeeded) throw new InvalidOperationException($"Seeding {email} failed: {string.Join("; ", result.Errors.Select(e => e.Description))}");
        return user;
    }
}
