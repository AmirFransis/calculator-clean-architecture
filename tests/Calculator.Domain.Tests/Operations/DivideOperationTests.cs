using Calculator.Domain.Exceptions;
using Calculator.Domain.Operations;

namespace Calculator.Domain.Tests.Operations;

public sealed class DivideOperationTests
{
    private readonly DivideOperation _sut = new();

    public static TheoryData<decimal, decimal, decimal> ValidCases => new()
    {
        { 12m, 3m, 4m },                                   // exact
        { 1m, 4m, 0.25m },                                 // fractional result
        { 12m, -3m, -4m },                                 // negative divisor
        { -12m, -3m, 4m },                                 // negative / negative
        { 0m, 5m, 0m },                                    // zero dividend
        { 0.3m, 0.1m, 3m },                                // exact decimal arithmetic
        { 1m, 3m, 0.3333333333333333333333333333m },       // repeating: rounded to 28 places
        { 2m, 3m, 0.6666666666666666666666666667m },       // repeating: last digit rounds up
        { 0.0000000000000001m, 10000000000000000m, 0m },   // 1e-32 underflows, so rounds to 0
    };

    [Theory]
    [MemberData(nameof(ValidCases))]
    public void Apply_ValidOperands_ReturnsQuotient(decimal left, decimal right, decimal expected)
    {
        // Act
        var result = _sut.Apply(left, right);

        // Assert
        Assert.Equal(expected, result);
    }

    // The divisor is always 0; these are the dividends. Includes 0, i.e. the 0 / 0 case.
    public static TheoryData<decimal> DividendsDividedByZero => new() { 5m, -5m, 0m };

    [Theory]
    [MemberData(nameof(DividendsDividedByZero))]
    public void Apply_DivisorIsZero_ThrowsDivisionByZeroException(decimal left)
    {
        Assert.Throws<DivisionByZeroException>(() => _sut.Apply(left, 0m));
    }

    [Fact]
    public void Apply_DivisorIsZero_ExceptionIsACalculationException()
    {
        var exception = Assert.Throws<DivisionByZeroException>(() => _sut.Apply(1m, 0m));

        Assert.IsAssignableFrom<CalculationException>(exception);
    }

    [Fact]
    public void Apply_ResultOutOfRange_ThrowsCalculationOverflowException()
    {
        // Act
        var exception = Assert.Throws<CalculationOverflowException>(() => _sut.Apply(decimal.MaxValue, 0.5m));

        // Assert
        Assert.Equal(OperationType.Divide, exception.Operation);
    }

    [Fact]
    public void Type_Always_IsDivide()
    {
        Assert.Equal(OperationType.Divide, _sut.Type);
    }
}
