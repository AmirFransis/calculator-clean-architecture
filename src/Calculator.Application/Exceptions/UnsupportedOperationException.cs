using Calculator.Domain;

namespace Calculator.Application.Exceptions;

public sealed class UnsupportedOperationException : Exception
{
    public UnsupportedOperationException(OperationType operation)
        : base(string.Empty)
    {
    }

    public OperationType Operation { get; }
}
