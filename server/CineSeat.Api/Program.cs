using System.Threading.RateLimiting;
using CineSeat.Api.Data;
using CineSeat.Api.Models;
using CineSeat.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
// Local secrets live in a git-ignored file next to the solution (see docs/environment.md).
if (!builder.Environment.IsEnvironment("Testing")) // tests bring their own database and key
    config.AddJsonFile(Path.Combine(builder.Environment.ContentRootPath, "..", "secrets.json"), optional: true);

builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 64 * 1024); // the API only takes small JSON

var connectionString = config.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Set ConnectionStrings__DefaultConnection.");
builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connectionString,
    npg => npg.MigrationsHistoryTable("__EFMigrationsHistory", AppDbContext.Schema)));

builder.Services.AddIdentityCore<AppUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8;
        o.Password.RequireDigit = true;
        o.Password.RequireUppercase = true;
        o.Password.RequireLowercase = true;
        o.Password.RequireNonAlphanumeric = false;
        o.Lockout.MaxFailedAccessAttempts = 5;
        o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    })
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager();

var jwt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
var signingKey = jwt.SigningKey(); // fails at startup if the key is missing or short
builder.Services.AddSingleton(jwt);
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<BookingService>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = jwt.Issuer,
        ValidAudience = jwt.Audience,
        IssuerSigningKey = signingKey,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        NameClaimType = "name",
        RoleClaimType = "role",
        ClockSkew = TimeSpan.FromMinutes(1),
    };
});
builder.Services.AddAuthorization();

var origins = (config["Cors:Origins"] ?? "http://localhost:5173")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins)
    .WithMethods("GET", "POST", "DELETE").WithHeaders("Content-Type", "Authorization")));

// Per-IP limits; the auth limit slows down password guessing on top of the account lockout.
string Ip(HttpContext c) => c.Connection.RemoteIpAddress?.ToString() ?? "unknown";
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.OnRejected = (ctx, ct) => new ValueTask(Results.Problem("Too many requests. Please wait a minute.", statusCode: 429)
        .ExecuteAsync(ctx.HttpContext));
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(c =>
        RateLimitPartition.GetFixedWindowLimiter(Ip(c), _ => new FixedWindowRateLimiterOptions { PermitLimit = 200, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("auth", c => RateLimitPartition.GetFixedWindowLimiter(Ip(c), _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("booking", c => RateLimitPartition.GetFixedWindowLimiter(Ip(c), _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
});

if (config.GetValue<bool>("Proxy:Trusted"))
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.KnownIPNetworks.Clear(); // the host's proxy address is not fixed; ForwardLimit=1 takes only the hop it added
        o.KnownProxies.Clear();
    });

builder.Services.AddProblemDetails();
builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddHsts(o => o.MaxAge = TimeSpan.FromDays(365));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.SwaggerDoc("v1", new OpenApiInfo { Title = "CineSeat API", Version = "v1", Description = "Movie ticket booking API. Log in with POST /api/auth/login, then press Authorize and paste the token." });
    o.AddSecurityDefinition("bearer", new OpenApiSecurityScheme { Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT" });
    o.AddSecurityRequirement(doc => new OpenApiSecurityRequirement { [new OpenApiSecuritySchemeReference("bearer", doc)] = [] });
});

var app = builder.Build();

if (config.GetValue<bool>("Proxy:Trusted")) app.UseForwardedHeaders();

// Booking rules become clean problem responses; anything else is a 500 without internal details.
app.UseExceptionHandler(e => e.Run(async ctx =>
{
    var error = ctx.Features.Get<IExceptionHandlerFeature>()?.Error;
    var (status, message) = error switch
    {
        BookingException be => (be.StatusCode, be.Message),
        BadHttpRequestException bad => (bad.StatusCode, "The request could not be read."), // e.g. 413 for bodies over the limit
        _ => (500, "Something went wrong. Please try again.")
    };
    if (status == 500) app.Logger.LogError(error, "Unhandled error");
    await Results.Problem(message, statusCode: status).ExecuteAsync(ctx);
}));

app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h.XContentTypeOptions = "nosniff";
    h.XFrameOptions = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    h["Cross-Origin-Resource-Policy"] = "cross-origin";
    if (!ctx.Request.Path.StartsWithSegments("/swagger"))
        h.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
    await next();
});
if (!app.Environment.IsDevelopment()) app.UseHsts();

app.UseSwagger();
app.UseSwaggerUI(o => o.DocumentTitle = "CineSeat API");
app.UseCors();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health");
app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();

if (!app.Environment.IsEnvironment("Testing"))
{
    async Task SeedAsync()
    {
        using var scope = app.Services.CreateScope();
        await SeedData.InitAsync(scope.ServiceProvider, config, TimeProvider.System);
    }
    using (var scope = app.Services.CreateScope())
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    await SeedAsync();
    // Keep the 7-day schedule filled even if the server never sleeps.
    _ = Task.Run(async () =>
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        try
        {
            while (await timer.WaitForNextTickAsync(app.Lifetime.ApplicationStopping))
                try { await SeedAsync(); } catch (Exception e) { app.Logger.LogError(e, "Schedule refresh failed"); }
        }
        catch (OperationCanceledException) { } // app is stopping
    });
}

app.Run();

public partial class Program;
