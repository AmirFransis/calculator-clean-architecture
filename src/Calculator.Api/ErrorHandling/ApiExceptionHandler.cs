using Calculator.Domain.Exceptions;
using Microsoft.AspNetCore.Diagnostics;

namespace Calculator.Api.ErrorHandling;

/// <summary>
/// Central exception-to-HTTP mapping (RFC 9457 ProblemDetails), so endpoints contain no try/catch.
/// <list type="bullet">
/// <item><see cref="CalculationException"/>: 422. The request is well-formed but can't be computed.</item>
/// <item><see cref="BadHttpRequestException"/> (unreadable or malformed body): its own status code, 400.</item>
/// <item>Anything else is not handled here, so the default handler returns a 500 ProblemDetails
/// without exception details.</item>
/// </list>
/// </summary>
internal sealed class ApiExceptionHandler(IProblemDetailsService problemDetailsService) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title) = exception switch
        {
            CalculationException calculation => (StatusCodes.Status422UnprocessableEntity, TitleFor(calculation)),
            BadHttpRequestException badRequest => (badRequest.StatusCode, "Invalid request body"),
            _ => (0, null),
        };

        if (title is null)
        {
            return false;
        }

        httpContext.Response.StatusCode = status;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails =
            {
                Status = status,
                Title = title,
                Detail = exception.Message,
            },
        });
    }

    private static string TitleFor(CalculationException exception) => exception switch
    {
        DivisionByZeroException => "Division by zero",
        CalculationOverflowException => "Result out of range",
        _ => "Calculation failed",
    };
}
