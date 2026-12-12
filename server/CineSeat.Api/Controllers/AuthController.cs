using System.Security.Claims;
using CineSeat.Api.Data;
using CineSeat.Api.Models;
using CineSeat.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CineSeat.Api.Controllers;

[ApiController, Route("api/auth"), EnableRateLimiting("auth")]
public class AuthController(UserManager<AppUser> users, SignInManager<AppUser> signIn, TokenService tokens) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        var user = new AppUser { UserName = req.Email.Trim(), Email = req.Email.Trim(), DisplayName = req.DisplayName.Trim() };
        var result = await users.CreateAsync(user, req.Password);
        if (!result.Succeeded)
        {
            foreach (var e in result.Errors)
                ModelState.AddModelError(e.Code.Contains("Password") ? "password" : "email",
                    e.Code is "DuplicateUserName" or "DuplicateEmail" ? "An account with this email already exists." : e.Description);
            return ValidationProblem(ModelState);
        }
        return await Issue(user);
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var user = await users.FindByEmailAsync(req.Email.Trim());
        // Same message for "no such user" and "wrong password", so emails can't be probed.
        if (user == null || user.PasswordHash == null) return Problem("Wrong email or password.", statusCode: 401);
        var result = await signIn.CheckPasswordSignInAsync(user, req.Password, lockoutOnFailure: true);
        if (result.IsLockedOut) return Problem("Too many failed attempts. Try again in 5 minutes.", statusCode: 429);
        if (!result.Succeeded) return Problem("Wrong email or password.", statusCode: 401);
        return await Issue(user);
    }

    [Authorize, HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await users.FindByIdAsync(User.FindFirstValue("sub")!);
        if (user == null) return Unauthorized();
        return new UserDto(user.Email!, user.DisplayName, await users.IsInRoleAsync(user, SeedData.AdminRole));
    }

    async Task<AuthResponse> Issue(AppUser user)
    {
        var roles = await users.GetRolesAsync(user);
        var (token, expires) = tokens.Create(user, roles);
        return new AuthResponse(token, expires, new UserDto(user.Email!, user.DisplayName, roles.Contains(SeedData.AdminRole)));
    }
}
