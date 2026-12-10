using Calculator.Domain.Exceptions;
using Calculator.Domain.Operations;

namespace Calculator.Domain.Tests.Operations;

public sealed class SubtractOperationTests
{
    private readonly SubtractOperation _sut = new();

    public static TheoryData<decimal, decimal, decimal> ValidCases => new()
    {
        { 5m, 3m, 2m },          // positive result
        { 3m, 5m, -2m },         // negative result
        { -2m, -3m, 1m },        // subtracting a negative
        { 7m, 7m, 0m },          // a - a == 0
        { 7m, 0m, 7m },          // zero identity
        { 0.3m, 0.1m, 0.2m },    // exact decimal arithmetic
    };

    [Theory]
    [MemberData(nameof(ValidCases))]
    public void Apply_ValidOperands_ReturnsDifference(decimal left, decimal right, decimal expected)
    {
        // Act
        var result = _sut.Apply(left, right);

        // Assert
        Assert.Equal(expected, result);
    }

    public static TheoryData<decimal, decimal> OverflowCases => new()
    {
        { decimal.MinValue, 1m },
        { decimal.MaxValue, -1m },
    };

    [Theory]
    [MemberData(nameof(OverflowCases))]
    public void Apply_ResultOutOfRange_ThrowsCalculationOverflowException(decimal left, decimal right)
    {
        // Act
        var exception = Assert.Throws<CalculationOverflowException>(() => _sut.Apply(left, right));

        // Assert
        Assert.Equal(OperationType.Subtract, exception.Operation);
    }

    [Fact]
    public void Type_Always_IsSubtract()
    {
        Assert.Equal(OperationType.Subtract, _sut.Type);
    }
}
