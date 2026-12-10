namespace Calculator.Domain.Operations;

public sealed class AddOperation : OperationBase
{
    public override OperationType Type => throw new NotImplementedException();

    protected override decimal Execute(decimal left, decimal right) => throw new NotImplementedException();
}
