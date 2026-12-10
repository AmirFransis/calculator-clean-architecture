using Calculator.Domain.Exceptions;
using Calculator.Domain.Operations;

namespace Calculator.Domain.Tests.Operations;

public sealed class AddOperationTests
{
    private readonly AddOperation _sut = new();

    public static TheoryData<decimal, decimal, decimal> ValidCases => new()
    {
        { 2m, 3m, 5m },              // positives
        { -2m, -3m, -5m },           // negatives
        { -2m, 5m, 3m },             // mixed signs
        { 7m, 0m, 7m },              // zero identity
        { 0.1m, 0.2m, 0.3m },        // exact decimal arithmetic (would fail with double)
        { 1.005m, 2.995m, 4.000m },  // fractional carry
    };

    [Theory]
    [MemberData(nameof(ValidCases))]
    public void Apply_ValidOperands_ReturnsSum(decimal left, decimal right, decimal expected)
    {
        // Act
        var result = _sut.Apply(left, right);

        // Assert
        Assert.Equal(expected, result);
    }

    public static TheoryData<decimal, decimal> OverflowCases => new()
    {
        { decimal.MaxValue, 1m },
        { decimal.MinValue, -1m },
    };

    [Theory]
    [MemberData(nameof(OverflowCases))]
    public void Apply_ResultOutOfRange_ThrowsCalculationOverflowException(decimal left, decimal right)
    {
        // Act
        var exception = Assert.Throws<CalculationOverflowException>(() => _sut.Apply(left, right));

        // Assert
        Assert.Equal(OperationType.Add, exception.Operation);
    }

    [Fact]
    public void Type_Always_IsAdd()
    {
        Assert.Equal(OperationType.Add, _sut.Type);
    }
}
