using Calculator.Api.Calculations;
using Calculator.Api.ErrorHandling;
using Calculator.Application;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCalculator();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();

// Throw on unreadable bodies in every environment, so ApiExceptionHandler turns them into
// ProblemDetails consistently instead of returning a bare 400 outside Development.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);

var app = builder.Build();

app.UseExceptionHandler();

app.MapCalculationEndpoints();

app.Run();

/// <summary>Exposed for WebApplicationFactory in integration tests.</summary>
public partial class Program;
