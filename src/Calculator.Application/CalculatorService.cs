using Calculator.Application.Exceptions;
using Calculator.Domain;

namespace Calculator.Application;

/// <summary>
/// The "calculate" use case: resolves the strategy for an <see cref="OperationType"/> and applies it.
/// Hosts (the API) depend on this, not on individual strategies.
/// Domain exceptions (<see cref="Domain.Exceptions.CalculationException"/>) propagate unchanged.
/// </summary>
public sealed class CalculatorService
{
    private readonly Dictionary<OperationType, OperationBase> _operations;

    public CalculatorService(IEnumerable<OperationBase> operations)
    {
        ArgumentNullException.ThrowIfNull(operations);

        _operations = [];
        foreach (var operation in operations)
        {
            if (!_operations.TryAdd(operation.Type, operation))
            {
                throw new ArgumentException(
                    $"More than one operation is registered for '{operation.Type}'.", nameof(operations));
            }
        }
    }

    public decimal Calculate(decimal left, OperationType operation, decimal right)
    {
        if (!_operations.TryGetValue(operation, out var strategy))
        {
            throw new UnsupportedOperationException(operation);
        }

        return strategy.Apply(left, right);
    }
}
