namespace Calculator.Domain.Operations;

public sealed class MultiplyOperation : OperationBase
{
    public override OperationType Type => OperationType.Multiply;

    protected override decimal Execute(decimal left, decimal right) => left * right;
}
