using Calculator.Api.Calculations;
using Calculator.Application;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCalculator();

var app = builder.Build();

app.MapCalculationEndpoints();

app.Run();

/// <summary>Exposed for WebApplicationFactory in integration tests.</summary>
public partial class Program;
