using Microsoft.Extensions.DependencyInjection;

namespace Calculator.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCalculator(this IServiceCollection services) => services;
}
