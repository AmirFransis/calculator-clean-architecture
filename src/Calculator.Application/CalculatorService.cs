using Calculator.Domain;

namespace Calculator.Application;

public sealed class CalculatorService
{
    public CalculatorService(IEnumerable<OperationBase> operations)
    {
    }

    public decimal Calculate(decimal left, OperationType operation, decimal right) => throw new NotImplementedException();
}
