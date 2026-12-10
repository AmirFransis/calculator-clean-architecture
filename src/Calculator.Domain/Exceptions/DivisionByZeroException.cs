namespace Calculator.Domain.Exceptions;

/// <summary>The divisor of a division is zero.</summary>
public sealed class DivisionByZeroException : CalculationException
{
    public DivisionByZeroException()
        : base("Cannot divide by zero.")
    {
    }
}
