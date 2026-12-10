namespace Calculator.Domain.Exceptions;

/// <summary>The result of an operation is outside the range of <see cref="decimal"/>.</summary>
public sealed class CalculationOverflowException : CalculationException
{
    public CalculationOverflowException(OperationType operation, Exception? innerException = null)
        : base($"The result of {operation} is too large or too small to represent.", innerException)
    {
        Operation = operation;
    }

    public OperationType Operation { get; }
}
