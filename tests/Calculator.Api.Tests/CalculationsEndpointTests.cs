using System.Globalization;
using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Calculator.Api.Tests;

public sealed class CalculationsEndpointTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Theory]
    [InlineData("6", "add", "3", "9")]
    [InlineData("6", "subtract", "3", "3")]
    [InlineData("6", "multiply", "3", "18")]
    [InlineData("6", "divide", "3", "2")]
    [InlineData("0.1", "add", "0.2", "0.3")]                          // exact decimal arithmetic end to end
    [InlineData("1", "divide", "3", "0.3333333333333333333333333333")]
    [InlineData("2.50", "multiply", "2", "5")]                        // trailing zeros trimmed
    [InlineData("1.5", "subtract", "1.5", "0")]
    [InlineData("-2", "multiply", "3", "-6")]
    [InlineData("79228162514264337593543950335", "add", "0", "79228162514264337593543950335")] // no precision loss
    [InlineData("6", "ADD", "3", "9")]                                // operation is case-insensitive
    public async Task Post_ValidRequest_Returns200WithResultAsString(
        string left, string operation, string right, string expected)
    {
        // Act
        var response = await _client.PostCalculationAsync(left, operation, right);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.ReadJsonAsync();
        Assert.Equal(expected, json.GetProperty("result").GetString());
    }

    [Fact]
    public async Task Post_ServerCultureUsesCommaDecimalSeparator_StillParsesAndFormatsInvariant()
    {
        // Arrange
        var original = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("de-DE");

        try
        {
            // Act
            var response = await _client.PostCalculationAsync("1.5", "add", "1.25");

            // Assert
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var json = await response.ReadJsonAsync();
            Assert.Equal("2.75", json.GetProperty("result").GetString());
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }
}
