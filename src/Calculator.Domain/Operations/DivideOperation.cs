using Calculator.Domain.Exceptions;

namespace Calculator.Domain.Operations;

public sealed class DivideOperation : OperationBase
{
    public override OperationType Type => OperationType.Divide;

    protected override decimal Execute(decimal left, decimal right)
    {
        // Explicit guard: the domain raises its own exception rather than relying on the
        // BCL's DivideByZeroException, so the API can map every CalculationException to 422.
        if (right == 0m)
        {
            throw new DivisionByZeroException();
        }

        return left / right;
    }
}
