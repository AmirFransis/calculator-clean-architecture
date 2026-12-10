using Calculator.Domain;
using Calculator.Domain.Operations;
using Microsoft.Extensions.DependencyInjection;

namespace Calculator.Application;

public static class DependencyInjection
{
    /// <summary>
    /// Registers every operation strategy and the <see cref="CalculatorService"/>.
    /// All are stateless, so they are singletons. A new operation is one more line here.
    /// </summary>
    public static IServiceCollection AddCalculator(this IServiceCollection services)
    {
        services.AddSingleton<OperationBase, AddOperation>();
        services.AddSingleton<OperationBase, SubtractOperation>();
        services.AddSingleton<OperationBase, MultiplyOperation>();
        services.AddSingleton<OperationBase, DivideOperation>();
        services.AddSingleton<CalculatorService>();

        return services;
    }
}
