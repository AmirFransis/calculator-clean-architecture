namespace Calculator.Domain;

public abstract class OperationBase
{
    public abstract OperationType Type { get; }

    public decimal Apply(decimal left, decimal right) => Execute(left, right);

    protected abstract decimal Execute(decimal left, decimal right);
}
