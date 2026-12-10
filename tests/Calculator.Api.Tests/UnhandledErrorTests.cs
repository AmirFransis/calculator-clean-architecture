using System.Net;
using Calculator.Domain;
using Calculator.Domain.Operations;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Calculator.Api.Tests;

/// <summary>
/// A defined operation with no registered strategy is a server misconfiguration, not a client error:
/// the request passes validation, the service throws UnsupportedOperationException, and the API
/// must answer with a generic 500 ProblemDetails that leaks no exception details.
/// </summary>
public sealed class UnhandledErrorTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory
        .WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            var divide = services.Single(d =>
                d.ServiceType == typeof(OperationBase) && d.ImplementationType == typeof(DivideOperation));
            services.Remove(divide);
        }))
        .CreateClient();

    [Fact]
    public async Task Post_OperationWithoutRegisteredStrategy_Returns500ProblemDetailsWithoutExceptionDetails()
    {
        // Act
        var response = await _client.PostCalculationAsync("6", "divide", "3");

        // Assert
        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        var problem = await response.ReadJsonAsync();
        Assert.Equal(500, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("title").GetString()));

        Assert.False(problem.TryGetProperty("exception", out _), $"Body leaks exception details: {body}");
        Assert.DoesNotContain("UnsupportedOperationException", body, StringComparison.Ordinal);
        Assert.DoesNotContain("Divide", body, StringComparison.Ordinal);   // the exception message
        Assert.DoesNotContain(" at ", body, StringComparison.Ordinal);     // stack-trace frames
    }
}
