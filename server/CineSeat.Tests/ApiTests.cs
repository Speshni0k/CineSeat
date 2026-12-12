using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using CineSeat.Api;
using CineSeat.Api.Data;
using CineSeat.Api.Models;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace CineSeat.Tests;

/// <summary>The real API over HTTP (auth, routing, rate limits, error handling) on a real PostgreSQL.</summary>
public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    readonly PostgresFixture _pg = new();

    public async Task InitializeAsync() => await _pg.InitializeAsync();
    async Task IAsyncLifetime.DisposeAsync() { await base.DisposeAsync(); await _pg.DisposeAsync(); }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", _pg.ConnectionString);
        builder.UseSetting("Jwt:Key", Convert.ToBase64String(Guid.NewGuid().ToByteArray()) + Convert.ToBase64String(Guid.NewGuid().ToByteArray()));
        // TestServer has no client IP, so every request would share one rate-limit bucket: let each test pick its own IP.
        builder.ConfigureServices(s => s.AddTransient<IStartupFilter, TestIpFilter>());
    }

    class TestIpFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use((ctx, nxt) =>
            {
                if (IPAddress.TryParse(ctx.Request.Headers["X-Test-IP"], out var ip)) ctx.Connection.RemoteIpAddress = ip;
                return nxt(ctx);
            });
            next(app);
        };
    }

    public AppDbContext NewContext() => _pg.NewContext();
}

public class ApiTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    const string Password = "Test-pass-123";

    HttpClient Client(string? token = null)
    {
        var c = api.CreateClient();
        c.DefaultRequestHeaders.Add("X-Test-IP", $"10.{Random.Shared.Next(256)}.{Random.Shared.Next(256)}.{Random.Shared.Next(1, 255)}");
        if (token != null) c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    async Task<string> RegisterAsync(string name = "Tester")
    {
        var res = await Client().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"{Guid.NewGuid():N}@test.local", Password, name));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        return (await res.Content.ReadFromJsonAsync<AuthResponse>())!.Token;
    }

    /// <summary>A fresh hall (A1-A3) with a movie and a showtime tomorrow.</summary>
    async Task<(int ShowtimeId, int[] SeatIds, int HallId, int MovieId)> ShowtimeAsync()
    {
        await using var db = api.NewContext();
        var hall = new Hall { Name = "H" + Guid.NewGuid().ToString("N")[..6] };
        for (var n = 1; n <= 3; n++) hall.Seats.Add(new Seat { Row = "A", Number = n });
        var movie = new Movie { Title = "Test", Genre = "Drama", DurationMinutes = 100, PosterUrl = "posters/x.svg" };
        var show = new Showtime { Movie = movie, Hall = hall, StartsAt = DateTime.UtcNow.AddDays(1), Price = 10m };
        db.Add(show);
        await db.SaveChangesAsync();
        return (show.Id, hall.Seats.OrderBy(s => s.Number).Select(s => s.Id).ToArray(), hall.Id, movie.Id);
    }

    [Fact]
    public async Task Protected_endpoints_need_a_valid_token()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client().GetAsync("/api/bookings/mine")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client("not.a.token").GetAsync("/api/bookings/mine")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client().GetAsync("/api/admin/halls")).StatusCode);
    }

    [Fact]
    public async Task User_cannot_see_or_cancel_someone_elses_booking()
    {
        var (show, seats, _, _) = await ShowtimeAsync();
        var alice = Client(await RegisterAsync("Alice"));
        var bob = Client(await RegisterAsync("Bob"));

        var created = await alice.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(show, [seats[0]]));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var ticket = (await created.Content.ReadFromJsonAsync<TicketDto>())!;

        Assert.Empty((await bob.GetFromJsonAsync<List<TicketDto>>("/api/bookings/mine"))!);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.DeleteAsync($"/api/bookings/{ticket.Id}")).StatusCode);
        Assert.Single((await alice.GetFromJsonAsync<List<TicketDto>>("/api/bookings/mine"))!);

        Assert.Equal(HttpStatusCode.NoContent, (await alice.DeleteAsync($"/api/bookings/{ticket.Id}")).StatusCode);
        Assert.Empty((await alice.GetFromJsonAsync<List<TicketDto>>("/api/bookings/mine"))!);
    }

    [Fact]
    public async Task Simultaneous_clicks_on_one_seat_book_it_once()
    {
        var (show, seats, _, _) = await ShowtimeAsync();
        var clients = new List<HttpClient>();
        for (var i = 0; i < 12; i++) clients.Add(Client(await RegisterAsync($"User {i}")));

        var results = await Task.WhenAll(clients.Select(c =>
            c.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(show, [seats[1]]))));

        Assert.Single(results, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Equal(11, results.Count(r => r.StatusCode == HttpStatusCode.Conflict));
        var problem = await results.First(r => r.StatusCode == HttpStatusCode.Conflict).Content.ReadAsStringAsync();
        Assert.Contains("someone has just booked", problem);
    }

    [Fact]
    public async Task Wrong_passwords_lock_the_account()
    {
        var email = $"{Guid.NewGuid():N}@test.local";
        var c = Client();
        Assert.Equal(HttpStatusCode.OK, (await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest(email, Password, "Locked"))).StatusCode);

        for (var i = 0; i < 4; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, "Wrong-pass-1"))).StatusCode);
        // The 5th wrong password locks the account.
        Assert.Equal(HttpStatusCode.TooManyRequests, (await c.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, "Wrong-pass-1"))).StatusCode);

        // Even the right password, from another IP, fails while the account is locked.
        var locked = await Client().PostAsJsonAsync("/api/auth/login", new LoginRequest(email, Password));
        Assert.Equal(HttpStatusCode.TooManyRequests, locked.StatusCode);
        Assert.Contains("Try again in 5 minutes", await locked.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Too_many_login_attempts_from_one_ip_get_429()
    {
        var c = Client();
        var codes = new List<HttpStatusCode>();
        for (var i = 0; i < 11; i++)
            codes.Add((await c.PostAsJsonAsync("/api/auth/login", new LoginRequest($"{Guid.NewGuid():N}@test.local", "Wrong-pass-1"))).StatusCode);

        Assert.All(codes.Take(10), s => Assert.Equal(HttpStatusCode.Unauthorized, s));
        Assert.Equal(HttpStatusCode.TooManyRequests, codes[10]);
    }

    [Fact]
    public async Task Only_admins_can_add_movies_and_showtimes()
    {
        var (_, _, hallId, movieId) = await ShowtimeAsync();
        var movie = new CreateMovieRequest("New film", "Drama", "A short test synopsis.", 95, "PG", 7, 2026, null, null, "posters/x.svg");

        var user = Client(await RegisterAsync());
        Assert.Equal(HttpStatusCode.Forbidden, (await user.PostAsJsonAsync("/api/admin/movies", movie)).StatusCode);

        var admin = Client(await AdminTokenAsync());
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/movies", movie)).StatusCode);

        // The hall is busy at the existing showtime (tomorrow), free two days later.
        await using var db = api.NewContext();
        var busyAt = db.Showtimes.Single(s => s.HallId == hallId).StartsAt;
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/admin/showtimes",
            new CreateShowtimeRequest(movieId, hallId, busyAt.AddMinutes(30), 10))).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/showtimes",
            new CreateShowtimeRequest(movieId, hallId, busyAt.AddDays(2), 10))).StatusCode);
    }

    async Task<string> AdminTokenAsync()
    {
        var email = $"{Guid.NewGuid():N}@admin.local";
        using (var scope = api.Services.CreateScope())
        {
            var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
            if (!await roles.RoleExistsAsync(SeedData.AdminRole)) await roles.CreateAsync(new IdentityRole(SeedData.AdminRole));
            var users = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
            var admin = new AppUser { UserName = email, Email = email, DisplayName = "Admin" };
            Assert.True((await users.CreateAsync(admin, Password)).Succeeded);
            await users.AddToRoleAsync(admin, SeedData.AdminRole);
        }
        var res = await Client().PostAsJsonAsync("/api/auth/login", new LoginRequest(email, Password));
        return (await res.Content.ReadFromJsonAsync<AuthResponse>())!.Token;
    }
}
