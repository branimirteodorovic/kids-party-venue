using HealthChecks.UI.Client;
using KidsPartyVenue.API.Extensions;
using KidsPartyVenue.API.Middleware;
using KidsPartyVenue.Application;
using KidsPartyVenue.Infrastructure;
using KidsPartyVenue.Infrastructure.Configuration;
using KidsPartyVenue.Infrastructure.Identity;
using KidsPartyVenue.Presentation;
using KidsPartyVenue.Presentation.Endpoints;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Npgsql;
using Serilog;
using Scalar.AspNetCore;
using KidsPartyVenue.Infrastructure.BackgroundJobs;
using KidsPartyVenue.Infrastructure.Storage;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, loggerConfig) => loggerConfig.ReadFrom.Configuration(context.Configuration));

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// By default minimal APIs throw on an unreadable request only in Development and answer an empty 400 elsewhere.
// Throwing everywhere lets GlobalExceptionHandler give it an error code.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

builder.Services.AddEndpointsApiExplorer();

builder.Services.AddApplication(KidsPartyVenue.Application.AssemblyReference.Assembly);

string databaseConnectionString = builder.Configuration.GetConnectionStringOrThrow("Database");

builder.Services.AddInfrastructure(
    builder.Configuration,
    databaseConnectionString);

builder.Services.AddPresentation();

builder.Services.AddHealthChecks()
    .AddNpgSql(sp => sp.GetRequiredService<NpgsqlDataSource>());

builder.Services.AddForwardedHeaders(builder.Configuration);
builder.Services.AddRateLimiting();
builder.Services.AddRequestLanguage();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();

    app.ApplyMigrations();

    await app.SeedDevelopmentDataAsync();
}

app.UseForwardedHeaders();

// Before request logging, so photos don't fill the log
app.UseLocalMedia();

app.UseBackgroundJobsDashboard(app.Configuration);
app.RegisterRecurringJobs();

app.MapHealthChecks("health", new HealthCheckOptions
{
    ResponseWriter = UIResponseWriter.WriteHealthCheckUIResponse
});

app.UseRequestLocalization();

app.UseLogContextTraceLogging();

app.UseSerilogRequestLogging();

app.UseExceptionHandler();

app.UseAuthentication();

// After authentication, because uploads are limited per user
app.UseRateLimiter();

app.UseAuthorization();

app.MapEndpoints();

app.Run();
