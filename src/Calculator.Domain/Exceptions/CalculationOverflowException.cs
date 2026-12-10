namespace Calculator.Domain.Exceptions;

public sealed class CalculationOverflowException : CalculationException
{
    public CalculationOverflowException(OperationType operation, Exception? innerException = null)
        : base(string.Empty, innerException)
    {
    }

    public OperationType Operation { get; }
}
