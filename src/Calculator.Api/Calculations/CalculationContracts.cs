namespace Calculator.Api.Calculations;

/// <summary>
/// Operands are strings so that decimal precision survives the trip through JavaScript,
/// whose number type is a double. Operation is the name of an operation, case-insensitive.
/// </summary>
public sealed record CalculationRequest(string? Left, string? Operation, string? Right);

/// <summary>The result as an invariant-culture decimal string with trailing zeros trimmed.</summary>
public sealed record CalculationResponse(string Result);
