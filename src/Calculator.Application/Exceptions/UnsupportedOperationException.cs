using Calculator.Domain;

namespace Calculator.Application.Exceptions;

/// <summary>
/// No strategy is registered for the requested operation. This is a caller/input error, not a
/// domain calculation failure, so it deliberately does not derive from CalculationException.
/// </summary>
public sealed class UnsupportedOperationException : Exception
{
    public UnsupportedOperationException(OperationType operation)
        : base($"Operation '{operation}' is not supported.")
    {
        Operation = operation;
    }

    public OperationType Operation { get; }
}
