using Calculator.Domain;
using Calculator.Domain.Exceptions;

namespace Calculator.Domain.Tests;

public sealed class OperationBaseTests
{
    [Fact]
    public void Apply_ExecuteReturnsValue_ReturnsThatValue()
    {
        // Arrange
        var operation = new StubOperation((left, right) => left + right);

        // Act
        var result = operation.Apply(2m, 3m);

        // Assert
        Assert.Equal(5m, result);
    }

    [Fact]
    public void Apply_ExecuteThrowsOverflow_ThrowsCalculationOverflowException()
    {
        // Arrange
        var operation = new StubOperation((_, _) => throw new OverflowException());

        // Act & Assert
        Assert.Throws<CalculationOverflowException>(() => operation.Apply(1m, 1m));
    }

    [Fact]
    public void Apply_ExecuteThrowsOverflow_PreservesOperationTypeAndInnerException()
    {
        // Arrange
        var inner = new OverflowException("boom");
        var operation = new StubOperation((_, _) => throw inner, OperationType.Multiply);

        // Act
        var exception = Assert.Throws<CalculationOverflowException>(() => operation.Apply(1m, 1m));

        // Assert
        Assert.Equal(OperationType.Multiply, exception.Operation);
        Assert.Same(inner, exception.InnerException);
    }

    [Fact]
    public void Apply_ExecuteThrowsNonOverflowException_PropagatesUnchanged()
    {
        // Arrange
        var operation = new StubOperation((_, _) => throw new InvalidOperationException());

        // Act & Assert
        Assert.Throws<InvalidOperationException>(() => operation.Apply(1m, 1m));
    }

    private sealed class StubOperation(
        Func<decimal, decimal, decimal> execute,
        OperationType type = OperationType.Add) : OperationBase
    {
        public override OperationType Type => type;

        protected override decimal Execute(decimal left, decimal right) => execute(left, right);
    }
}
