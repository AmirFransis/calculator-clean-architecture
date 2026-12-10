using System.Globalization;
using Calculator.Application;
using Calculator.Domain;

namespace Calculator.Api.Calculations;

public static class CalculationEndpoints
{
    public static IEndpointRouteBuilder MapCalculationEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/calculations", Calculate);
        return endpoints;
    }

    private static CalculationResponse Calculate(CalculationRequest request, CalculatorService calculator)
    {
        var left = decimal.Parse(request.Left!, CultureInfo.InvariantCulture);
        var right = decimal.Parse(request.Right!, CultureInfo.InvariantCulture);
        var operation = Enum.Parse<OperationType>(request.Operation!, ignoreCase: true);

        var result = calculator.Calculate(left, operation, right);

        return new CalculationResponse(Format(result));
    }

    private static string Format(decimal value)
    {
        var text = value.ToString(CultureInfo.InvariantCulture);
        return text.Contains('.', StringComparison.Ordinal) ? text.TrimEnd('0').TrimEnd('.') : text;
    }
}
