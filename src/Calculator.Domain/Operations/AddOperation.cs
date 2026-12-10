namespace Calculator.Domain.Operations;

public sealed class AddOperation : OperationBase
{
    public override OperationType Type => OperationType.Add;

    protected override decimal Execute(decimal left, decimal right) => left + right;
}
