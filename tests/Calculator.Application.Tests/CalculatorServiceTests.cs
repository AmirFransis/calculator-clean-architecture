using Calculator.Application.Exceptions;
using Calculator.Domain;
using Calculator.Domain.Exceptions;
using Calculator.Domain.Operations;

namespace Calculator.Application.Tests;

public sealed class CalculatorServiceTests
{
    private static CalculatorService CreateSut() => new(
    [
        new AddOperation(),
        new SubtractOperation(),
        new MultiplyOperation(),
        new DivideOperation(),
    ]);

    public static TheoryData<decimal, OperationType, decimal, decimal> DispatchCases => new()
    {
        { 6m, OperationType.Add, 3m, 9m },
        { 6m, OperationType.Subtract, 3m, 3m },
        { 6m, OperationType.Multiply, 3m, 18m },
        { 6m, OperationType.Divide, 3m, 2m },
    };

    [Theory]
    [MemberData(nameof(DispatchCases))]
    public void Calculate_RegisteredOperation_DelegatesToMatchingStrategy(
        decimal left, OperationType operation, decimal right, decimal expected)
    {
        // Arrange
        var sut = CreateSut();

        // Act
        var result = sut.Calculate(left, operation, right);

        // Assert
        Assert.Equal(expected, result);
    }

    [Fact]
    public void Calculate_UndefinedOperationType_ThrowsUnsupportedOperationException()
    {
        // Arrange
        var sut = CreateSut();
        var undefined = (OperationType)99;

        // Act
        var exception = Assert.Throws<UnsupportedOperationException>(() => sut.Calculate(1m, undefined, 1m));

        // Assert
        Assert.Equal(undefined, exception.Operation);
    }

    [Fact]
    public void Calculate_DefinedButUnregisteredOperation_ThrowsUnsupportedOperationException()
    {
        // Arrange
        var sut = new CalculatorService([new AddOperation()]);

        // Act & Assert
        Assert.Throws<UnsupportedOperationException>(() => sut.Calculate(1m, OperationType.Divide, 1m));
    }

    [Fact]
    public void Calculate_DivideByZero_PropagatesDomainException()
    {
        var sut = CreateSut();

        Assert.Throws<DivisionByZeroException>(() => sut.Calculate(1m, OperationType.Divide, 0m));
    }

    [Fact]
    public void Calculate_Overflow_PropagatesDomainException()
    {
        var sut = CreateSut();

        Assert.Throws<CalculationOverflowException>(() => sut.Calculate(decimal.MaxValue, OperationType.Add, 1m));
    }

    [Fact]
    public void Constructor_DuplicateOperationType_ThrowsArgumentException()
    {
        Assert.Throws<ArgumentException>(() => new CalculatorService([new AddOperation(), new AddOperation()]));
    }

    [Fact]
    public void Constructor_NullOperations_ThrowsArgumentNullException()
    {
        Assert.Throws<ArgumentNullException>(() => new CalculatorService(null!));
    }
}
