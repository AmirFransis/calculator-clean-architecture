using Calculator.Domain.Exceptions;
using Calculator.Domain.Operations;

namespace Calculator.Domain.Tests.Operations;

public sealed class MultiplyOperationTests
{
    private readonly MultiplyOperation _sut = new();

    public static TheoryData<decimal, decimal, decimal> ValidCases => new()
    {
        { 4m, 3m, 12m },           // positives
        { 7m, 0m, 0m },            // multiply by zero
        { 7m, 1m, 7m },            // identity
        { 7m, -1m, -7m },          // negation
        { -4m, -3m, 12m },         // negative x negative
        { 0.5m, 0.5m, 0.25m },     // fractional
        { 0.1m, 3m, 0.3m },        // exact decimal arithmetic
        { 0.0000000000000001m, 0.0000000000000001m, 0m }, // 1e-32 underflows past 28 decimal places, so rounds to 0
    };

    [Theory]
    [MemberData(nameof(ValidCases))]
    public void Apply_ValidOperands_ReturnsProduct(decimal left, decimal right, decimal expected)
    {
        // Act
        var result = _sut.Apply(left, right);

        // Assert
        Assert.Equal(expected, result);
    }

    public static TheoryData<decimal, decimal> OverflowCases => new()
    {
        { decimal.MaxValue, 2m },
        { decimal.MinValue, 2m },
        { decimal.MaxValue, decimal.MaxValue },
    };

    [Theory]
    [MemberData(nameof(OverflowCases))]
    public void Apply_ResultOutOfRange_ThrowsCalculationOverflowException(decimal left, decimal right)
    {
        // Act
        var exception = Assert.Throws<CalculationOverflowException>(() => _sut.Apply(left, right));

        // Assert
        Assert.Equal(OperationType.Multiply, exception.Operation);
    }

    [Fact]
    public void Type_Always_IsMultiply()
    {
        Assert.Equal(OperationType.Multiply, _sut.Type);
    }
}
