using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Calculator.Api.Tests;

/// <summary>Small helpers so tests can send exact JSON and read the raw response.</summary>
internal static class ApiTestClient
{
    public const string CalculationsPath = "/api/calculations";

    public static Task<HttpResponseMessage> PostJsonAsync(this HttpClient client, string json)
    {
        var content = new StringContent(json, Encoding.UTF8);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/json");
        return client.PostAsync(CalculationsPath, content, TestContext.Current.CancellationToken);
    }

    public static Task<HttpResponseMessage> PostCalculationAsync(
        this HttpClient client, string left, string operation, string right) =>
        client.PostJsonAsync(JsonSerializer.Serialize(new { left, operation, right }));

    public static async Task<JsonElement> ReadJsonAsync(this HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return JsonDocument.Parse(body).RootElement.Clone();
    }
}
