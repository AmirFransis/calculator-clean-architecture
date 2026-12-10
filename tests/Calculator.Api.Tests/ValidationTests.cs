using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Calculator.Api.Tests;

public sealed class ValidationTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory.CreateClient();

    public static TheoryData<string> InvalidOperands => new()
    {
        "",
        "   ",
        "abc",
        "NaN",
        "Infinity",
        "1e3",                              // scientific notation is not accepted
        "1,000",                            // thousands separators are not accepted
        "1.2.3",
        "--5",
        "0x10",
        "79228162514264337593543950336",    // decimal.MaxValue + 1: out of range
    };

    [Theory]
    [MemberData(nameof(InvalidOperands))]
    public async Task Post_InvalidLeftOperand_Returns400WithLeftError(string left)
    {
        // Act
        var response = await _client.PostCalculationAsync(left, "add", "1");

        // Assert
        var errors = await AssertValidationProblemAsync(response);
        Assert.True(errors.TryGetProperty("left", out _), $"Expected an error for 'left', got: {errors}");
    }

    [Theory]
    [MemberData(nameof(InvalidOperands))]
    public async Task Post_InvalidRightOperand_Returns400WithRightError(string right)
    {
        // Act
        var response = await _client.PostCalculationAsync("1", "add", right);

        // Assert
        var errors = await AssertValidationProblemAsync(response);
        Assert.True(errors.TryGetProperty("right", out _), $"Expected an error for 'right', got: {errors}");
    }

    [Theory]
    [InlineData("")]
    [InlineData("modulo")]
    [InlineData("+")]
    [InlineData("99")]      // numeric enum values must not leak through
    [InlineData("0")]
    public async Task Post_UnknownOperation_Returns400WithOperationError(string operation)
    {
        // Act
        var response = await _client.PostCalculationAsync("1", operation, "1");

        // Assert
        var errors = await AssertValidationProblemAsync(response);
        Assert.True(errors.TryGetProperty("operation", out _), $"Expected an error for 'operation', got: {errors}");
    }

    [Fact]
    public async Task Post_AllFieldsMissing_Returns400WithAnErrorPerField()
    {
        // Act
        var response = await _client.PostJsonAsync("{}");

        // Assert
        var errors = await AssertValidationProblemAsync(response);
        Assert.True(errors.TryGetProperty("left", out _));
        Assert.True(errors.TryGetProperty("operation", out _));
        Assert.True(errors.TryGetProperty("right", out _));
    }

    [Fact]
    public async Task Post_LeadingAndTrailingWhitespace_IsAccepted()
    {
        var response = await _client.PostCalculationAsync(" 2 ", "add", "\t3\t");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private static async Task<JsonElement> AssertValidationProblemAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.ReadJsonAsync();
        Assert.Equal(400, problem.GetProperty("status").GetInt32());
        return problem.GetProperty("errors");
    }
}
