using Calculator.Domain;
using Microsoft.Extensions.DependencyInjection;

namespace Calculator.Application.Tests;

public sealed class DependencyInjectionTests
{
    private static ServiceProvider BuildProvider() =>
        new ServiceCollection().AddCalculator().BuildServiceProvider(validateScopes: true);

    [Fact]
    public void AddCalculator_Always_RegistersOneOperationPerOperationType()
    {
        // Arrange
        using var provider = BuildProvider();

        // Act
        var registered = provider.GetServices<OperationBase>().Select(o => o.Type).Order();

        // Assert
        Assert.Equal(Enum.GetValues<OperationType>().Order(), registered);
    }

    [Theory]
    [InlineData(OperationType.Add, "5")]
    [InlineData(OperationType.Subtract, "-1")]
    [InlineData(OperationType.Multiply, "6")]
    [InlineData(OperationType.Divide, "0.6666666666666666666666666667")]
    public void AddCalculator_ResolvedService_CalculatesEveryOperation(OperationType operation, string expected)
    {
        // Arrange
        using var provider = BuildProvider();
        var service = provider.GetRequiredService<CalculatorService>();

        // Act
        var result = service.Calculate(2m, operation, 3m);

        // Assert
        Assert.Equal(decimal.Parse(expected, System.Globalization.CultureInfo.InvariantCulture), result);
    }

    [Fact]
    public void AddCalculator_Always_ReturnsSameCollectionForChaining()
    {
        var services = new ServiceCollection();

        Assert.Same(services, services.AddCalculator());
    }
}
