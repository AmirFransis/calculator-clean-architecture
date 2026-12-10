using System.Globalization;
using Calculator.Domain;

namespace Calculator.Api.Calculations;

/// <summary>
/// Turns the string-based transport contract into domain values. Parsing is an API concern:
/// the domain only ever sees valid <see cref="decimal"/> values and defined <see cref="OperationType"/>s.
/// </summary>
internal static class CalculationRequestParser
{
    // Plain decimal notation only: optional sign, optional decimal point, surrounding whitespace.
    // No thousands separators, no exponent, no hex, always InvariantCulture.
    private const NumberStyles OperandStyle =
        NumberStyles.AllowLeadingWhite | NumberStyles.AllowTrailingWhite |
        NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint;

    private static readonly string AllowedOperations = string.Join(", ", Enum.GetNames<OperationType>());

    public static bool TryParse(
        CalculationRequest request,
        out (decimal Left, OperationType Operation, decimal Right) parsed,
        out Dictionary<string, string[]> errors)
    {
        errors = [];

        var left = ParseOperand(request.Left, "left", errors);
        var operation = ParseOperation(request.Operation, errors);
        var right = ParseOperand(request.Right, "right", errors);

        parsed = (left, operation, right);
        return errors.Count == 0;
    }

    private static decimal ParseOperand(string? value, string field, Dictionary<string, string[]> errors)
    {
        if (value is null)
        {
            errors[field] = [$"'{field}' is required."];
            return default;
        }

        if (!decimal.TryParse(value, OperandStyle, CultureInfo.InvariantCulture, out var number))
        {
            errors[field] =
            [
                string.Create(
                    CultureInfo.InvariantCulture,
                    $"'{field}' must be a plain decimal number such as \"-12.5\", between {decimal.MinValue} and {decimal.MaxValue}."),
            ];
        }

        return number;
    }

    private static OperationType ParseOperation(string? value, Dictionary<string, string[]> errors)
    {
        // Match by name only, so numeric strings like "0" or "99" can't map to an enum value.
        var name = Enum.GetNames<OperationType>()
            .FirstOrDefault(n => string.Equals(n, value?.Trim(), StringComparison.OrdinalIgnoreCase));

        if (name is null)
        {
            errors["operation"] = [$"'operation' must be one of: {AllowedOperations} (case-insensitive)."];
            return default;
        }

        return Enum.Parse<OperationType>(name);
    }
}
