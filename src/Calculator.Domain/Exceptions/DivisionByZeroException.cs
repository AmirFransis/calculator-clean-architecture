namespace Calculator.Domain.Exceptions;

public sealed class DivisionByZeroException : CalculationException
{
    public DivisionByZeroException()
        : base(string.Empty)
    {
    }
}
