using Calculator.Domain.Exceptions;

namespace Calculator.Domain;

/// <summary>
/// Strategy base for a binary arithmetic operation (Template Method).
/// Subclasses implement only <see cref="Execute"/>. <see cref="Apply"/> is non-virtual so that
/// every operation translates <see cref="OverflowException"/> into the domain's
/// <see cref="CalculationOverflowException"/>, and no operation can forget to.
/// </summary>
public abstract class OperationBase
{
    public abstract OperationType Type { get; }

    public decimal Apply(decimal left, decimal right)
    {
        try
        {
            return Execute(left, right);
        }
        catch (OverflowException ex)
        {
            throw new CalculationOverflowException(Type, ex);
        }
    }

    /// <summary>Pure arithmetic. Let <see cref="OverflowException"/> propagate; don't catch it.</summary>
    protected abstract decimal Execute(decimal left, decimal right);
}
