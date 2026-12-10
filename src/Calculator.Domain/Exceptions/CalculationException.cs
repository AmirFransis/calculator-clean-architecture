namespace Calculator.Domain.Exceptions;

/// <summary>Base type for every error the domain raises when a calculation cannot be completed.</summary>
public abstract class CalculationException : Exception
{
    protected CalculationException(string message, Exception? innerException = null)
        : base(message, innerException)
    {
    }
}
