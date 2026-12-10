namespace Calculator.Domain.Operations;

public sealed class SubtractOperation : OperationBase
{
    public override OperationType Type => OperationType.Subtract;

    protected override decimal Execute(decimal left, decimal right) => left - right;
}
