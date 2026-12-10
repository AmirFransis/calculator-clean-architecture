using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Calculator.Api.Tests;

public sealed class ErrorHandlingTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Theory]
    [InlineData("5")]
    [InlineData("0")]   // 0 / 0
    public async Task Post_DivideByZero_Returns422ProblemDetails(string left)
    {
        // Act
        var response = await _client.PostCalculationAsync(left, "divide", "0");

        // Assert
        var problem = await AssertProblemAsync(response, HttpStatusCode.UnprocessableEntity);
        Assert.Equal("Division by zero", problem.GetProperty("title").GetString());
        Assert.Equal("Cannot divide by zero.", problem.GetProperty("detail").GetString());
    }

    [Theory]
    [InlineData("79228162514264337593543950335", "multiply", "2")]
    [InlineData("79228162514264337593543950335", "add", "1")]
    [InlineData("-79228162514264337593543950335", "subtract", "1")]
    [InlineData("79228162514264337593543950335", "divide", "0.5")]
    public async Task Post_ResultOutOfRange_Returns422ProblemDetails(string left, string operation, string right)
    {
        // Act
        var response = await _client.PostCalculationAsync(left, operation, right);

        // Assert
        var problem = await AssertProblemAsync(response, HttpStatusCode.UnprocessableEntity);
        Assert.Equal("Result out of range", problem.GetProperty("title").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("detail").GetString()));
    }

    [Theory]
    [InlineData("{not json")]                                              // malformed JSON
    [InlineData("""{"left": 1, "operation": "add", "right": 2}""")]       // numbers instead of strings
    [InlineData("[]")]                                                     // wrong JSON shape
    public async Task Post_UnreadableBody_Returns400ProblemDetails(string body)
    {
        // Act
        var response = await _client.PostJsonAsync(body);

        // Assert
        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("title").GetString()));
    }

    private static async Task<JsonElement> AssertProblemAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.ReadJsonAsync();
        Assert.Equal((int)expected, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("type").GetString()));
        return problem;
    }
}
