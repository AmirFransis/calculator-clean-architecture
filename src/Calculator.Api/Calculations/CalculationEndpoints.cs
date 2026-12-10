using System.Globalization;
using Calculator.Application;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Calculator.Api.Calculations;

public static class CalculationEndpoints
{
    public static IEndpointRouteBuilder MapCalculationEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/calculations", Calculate);
        return endpoints;
    }

    private static Results<Ok<CalculationResponse>, ValidationProblem> Calculate(
        CalculationRequest request, CalculatorService calculator)
    {
        if (!CalculationRequestParser.TryParse(request, out var input, out var errors))
        {
            return TypedResults.ValidationProblem(errors);
        }

        var result = calculator.Calculate(input.Left, input.Operation, input.Right);

        return TypedResults.Ok(new CalculationResponse(Format(result)));
    }

    private static string Format(decimal value)
    {
        var text = value.ToString(CultureInfo.InvariantCulture);
        return text.Contains('.', StringComparison.Ordinal) ? text.TrimEnd('0').TrimEnd('.') : text;
    }
}
