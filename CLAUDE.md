# CLAUDE.md: Working conventions

A calculator (add, subtract, multiply, divide) built for an evaluation.
Stack: C# / .NET 10, ASP.NET Core Minimal API, React + TypeScript (Vite), xUnit v3, Vitest.

## Architecture

```
src/Calculator.Domain        → no project references
src/Calculator.Application   → Domain
src/Calculator.Api           → Application (+ Domain for exception types)
frontend/                    → talks to Api over HTTP only
tests/Calculator.<Layer>.Tests  one test project per layer; frontend tests live in frontend/
```

- **Dependencies point inward only:** Api → Application → Domain. Domain never references a framework package.
- **Be pragmatic:** add a layer, project, interface or package only with a one-line reason for it. No MediatR, no Infrastructure layer, no repository, no AutoMapper, and no interface that has a single implementation and nothing to mock.
- **Domain**
  - Every operation derives from `OperationBase` and implements **only** `protected Execute(decimal, decimal)`.
  - The public `Apply()` is non-virtual and turns `OverflowException` into `CalculationOverflowException`, so don't catch overflow in an operation.
  - All domain errors derive from `CalculationException`.
- **Application:** `CalculatorService` resolves the operation by `OperationType` from the registered `OperationBase` instances. `AddCalculator()` registers everything.
- **Api:** endpoints contain no logic. They bind, validate, call the service and return. Errors are mapped centrally by an `IExceptionHandler`, so endpoints have no try/catch.
- **Frontend:** keypad behaviour lives in the pure reducer (`frontend/src/calculator/calculatorReducer.ts`). Every calculation goes through `api.ts`, so the frontend never does arithmetic and numbers stay strings (no `Number()`). Styles use only `styles/tokens.css`, a verbatim copy of `design/tokens.css` that a test keeps in sync.

## Domain rules
- Use `decimal` everywhere, never `double` or `float`, for operands and results.
- Over HTTP, operands and the result are **JSON strings** (`"0.1"`), parsed and formatted with `CultureInfo.InvariantCulture`. Results are normalized, with trailing zeros trimmed.
- Error → HTTP mapping (all RFC 9457 ProblemDetails, `application/problem+json`):

  | Cause | Status |
  |---|---|
  | `CalculationException` (division by zero, overflow) | 422 |
  | Invalid input: missing or non-numeric operand, unknown operation, malformed JSON | 400 |
  | Anything else | 500, with no stack trace outside Development |

## TDD workflow (mandatory)
1. **Red:** write one failing test, run it, and see it fail for the right reason. Commit it.
2. **Green:** write the minimum production code to pass, then run the whole suite. Commit it.
3. **Refactor:** this is optional. Keep the suite green, then commit.

No production code without a failing test first. Order: Domain → Application → Api → Frontend.

## Tests
- **.NET**
  - xUnit v3 with Arrange / Act / Assert sections and plain `Assert` (no assertion libraries).
  - Names follow `Method_Scenario_Expected`, e.g. `Apply_DivisorIsZero_ThrowsDivisionByZeroException`.
  - For data-driven tests use `[Theory]` with `TheoryData<decimal, decimal, decimal>` (or `MemberData`), because decimal can't be an attribute literal.
  - Api tests are integration tests through `WebApplicationFactory<Program>`, using the real service with no mocks.
- **Frontend:** Vitest + React Testing Library, with `fetch` stubbed using `vi.fn()` (no MSW). Query the DOM by role or label.
- **Coverage:** aim for about 100% line and branch coverage on Domain and Application.

## Commits
Conventional Commits: `type(scope): summary`
- Types: `test`, `feat`, `fix`, `style`, `refactor`, `chore`, `docs`, `build`
- Scopes: `domain`, `application`, `api`, `frontend`, `scripts`
- TDD steps get a suffix, `(red)` or `(green)`, for example:
  - `test(domain): divide by zero throws DivisionByZeroException (red)`
  - `feat(domain): guard divide by zero (green)`
- One logical step per commit. Never commit with failing tests, except for a `(red)` commit.

## Commands
| Task | Command |
|---|---|
| Run API + frontend | `./scripts/run.ps1` (API http://localhost:5080, UI http://localhost:5173) |
| Run all tests | `./scripts/test.ps1` |
| Build submission ZIP | `./scripts/package.ps1` (needs `transcript.txt` + `questionnaire.pdf` in the repo root; `-NoHistory` leaves out `.git`) |
| Build .NET | `dotnet build Calculator.slnx` (warnings are errors) |
| .NET tests | `dotnet test Calculator.slnx` |
| Frontend tests | `cd frontend; npm test -- --run` |
| Frontend build | `cd frontend; npm run build` |

Scripts are PowerShell and must work on both Windows PowerShell 5.1 and pwsh 7.

Windows PowerShell 5.1 gotchas:
- `Get-Content`/`Set-Content` default to the ANSI codepage and corrupt UTF-8 glyphs such as ÷ × − ±. Edit non-ASCII files with the editor tools.
- Double quotes inside a here-string break native-command arguments. Write commit messages to a file and use `git commit -F <file>`.

## Submission
- The ZIP must be **under 5 MB** and must not contain `node_modules/`, `bin/` or `obj/`.
- It must contain `transcript.txt` and `questionnaire.pdf` at the root.
- The README must keep the **"How AI was used"** section. Its placeholders are for the author to fill in, so don't write that content.
