# Calculator

A calculator for **add, subtract, multiply and divide**. It has a .NET 10 back end built as a pragmatic Clean Architecture (Domain, Application, and an ASP.NET Core Minimal API) and a small React front end. It was built test-first: the git history has a `(red)` commit followed by a `(green)` commit for each step.

## Quick start

**Prerequisites**
- .NET SDK 10.0.400 or later. [global.json](global.json) pins it, with `latestFeature` roll-forward.
- Node.js 24 with npm 11.
- PowerShell. The scripts are verified on Windows PowerShell 5.1 and written to also run on PowerShell 7.

| Task | Command |
|---|---|
| Run API + UI | `./scripts/run.ps1`, then open http://localhost:5173. The API listens on http://localhost:5080. Ctrl+C stops both. |
| Run all tests, with coverage | `./scripts/test.ps1` |
| Build the submission ZIP | `./scripts/package.ps1` (see [Packaging](#packaging)) |
| .NET only | `dotnet build Calculator.slnx` / `dotnet test Calculator.slnx` |
| Frontend only | `cd frontend; npm ci; npm test -- --run` / `npm run build` |

[Calculator.Api.http](src/Calculator.Api/Calculator.Api.http) has ready-made requests for every kind of response.

## Architecture

```
 React (Vite) ──/api proxy──▶  Calculator.Api  ──▶  Calculator.Application  ──▶  Calculator.Domain
  keypad + api.ts                HTTP adapter         CalculatorService           OperationBase + 4 strategies
                                 parse/validate       resolves strategy           domain exceptions
                                 ProblemDetails                                    (no dependencies)
```

Dependencies point inward only. The Domain references nothing, Application references only the Domain, and the Api references Application.

| Piece | Why it exists |
|---|---|
| **Domain** | Holds the arithmetic rules and their failure modes with no framework dependencies, so they can be tested in isolation. |
| `OperationBase` (Strategy + Template Method) | The single strategy abstraction. Its non-virtual `Apply()` wraps `Execute()` and translates overflow in one place. |
| `Add/Subtract/Multiply/DivideOperation` | One rule per class. A new operation is a new class plus one DI line. |
| `CalculationException` → `DivisionByZeroException`, `CalculationOverflowException` | One domain base type that the API maps to 422. |
| **Application**: `CalculatorService` | The "calculate" use case. Hosts call it without knowing about strategies. |
| `AddCalculator()` | Strategy registration lives next to the strategies, so the API's `Program.cs` needs one line. |
| **Api** (Minimal API) | Thin HTTP adapter. It parses the string contract, calls the service and maps errors. It has no business logic. |
| `ApiExceptionHandler` | Central mapping of exceptions to RFC 9457 ProblemDetails, so endpoints have no try/catch. |
| **frontend** | The "Pill Calculator" keypad. A pure reducer holds the state; `api.ts` is the only code that talks to the API, and every calculation goes through it. See [Frontend (keypad)](#frontend-keypad). |
| Vite dev proxy | The browser calls `/api` on the same origin, so no CORS configuration is needed in development. |

### Deliberately not built
I kept the architecture pragmatic: no layer or abstraction without a reason.
- **Infrastructure layer.** There is no persistence and no external I/O.
- **MediatR / CQRS.** A single use case doesn't need a dispatcher.
- **`ICalculatorService` interface.** It would have one implementation. The API tests use the real service, and the one test that needs a broken service changes DI registrations instead (see below).
- **`IOperation` next to `OperationBase`.** It would be redundant, and it would let a strategy skip the overflow wrapper.
- **Other things left out:** value objects, a `Result<T>` type, repositories, AutoMapper, a separate Contracts project, Playwright E2E and MSW.
- **Borderline but kept:**
  - The Application layer is little more than a lookup today, but it is the seam for any second host.
  - The Strategy pattern is more ceremony than a `switch` for four operators. It is kept as a deliberate, demonstrable application of the Open/Closed principle.

## API

`POST /api/calculations`

```json
{ "left": "0.1", "operation": "add", "right": "0.2" }
```
```json
{ "result": "0.3" }
```

- `operation` is `add`, `subtract`, `multiply` or `divide`, case-insensitive.
- Operands and the result are **strings** (see the design decisions).

| Status | When | Body |
|---|---|---|
| 200 | Success | `{ "result": "…" }` |
| 400 | Missing or invalid operand, unknown operation, malformed or wrongly typed JSON | `ValidationProblemDetails` with per-field `errors`, or `ProblemDetails` |
| 422 | Division by zero, result out of range | `ProblemDetails` with `title` "Division by zero" or "Result out of range" |
| 500 | Anything unexpected | Generic `ProblemDetails`, with no exception details |

## Design decisions

0. **.NET 10 (LTS), not .NET 11 (STS).**
   - The brief specifies .NET 10, and it is the Long-Term Support release, the conventional choice for code that has to be maintained.
   - .NET 11 is a Standard-Term Support release. It is newer, but this app uses none of its features.
   - [global.json](global.json) pins SDK 10.0.400 (with `latestFeature` roll-forward), and every NuGet package is pinned to a 10.0.x-compatible version. This mattered in practice: the latest `Microsoft.AspNetCore.Mvc.Testing` targets only `net11.0`, so it is pinned to 10.0.16.
1. **`decimal`, not `double`.**
   - Base-10 arithmetic is exact, so `0.1 + 0.2` is `0.3`, which is what a calculator user expects.
   - The cost is a smaller range (±79,228,162,514,264,337,593,543,950,335) and no NaN or ∞. Both limits are handled explicitly as errors.
2. **Numbers travel as JSON strings.**
   - A JavaScript `number` is a double. A 28-digit result like `1/3` or `decimal.MaxValue` would be silently rounded in the browser.
   - With strings, the value the user sees is exactly what the server computed.
3. **Overflow is translated once, in `OperationBase.Apply` (Template Method).** The alternative was catching it in `CalculatorService`. I rejected that for two reasons:
   - The Domain would then throw .NET's own `OverflowException`, and only the Application would translate it. So the domain's error contract would depend on who called it.
   - Domain tests would assert a different exception than the API sees.

   The cost of the chosen design is that strategies inherit from a base class rather than being composed. Because `Apply` is non-virtual, no new operation can forget the translation.
4. **Division by zero is an explicit domain guard** (`DivisionByZeroException`). It doesn't rely on .NET's own `DivideByZeroException`, so every domain failure is a `CalculationException`.
5. **Status codes.**
   - **422** for domain errors: the request is well-formed, but the calculation can't be done.
   - **400** for input the API can't accept.
   - **500** for everything else.
6. **Deviation from the original plan: `UnsupportedOperationException` returns 500, not 400.**
   - The API's parser already rejects unknown operation names, including numeric strings like `"99"`, with 400 before the service is called.
   - So this exception can only occur when an operation exists in the `OperationType` enum but has no registered strategy. That is a server misconfiguration, not a client error.
   - A test covers it: [UnhandledErrorTests.cs](tests/Calculator.Api.Tests/UnhandledErrorTests.cs) removes the `DivideOperation` registration with `ConfigureTestServices`. It then asserts a 500 ProblemDetails that doesn't leak the exception type, message or stack trace.
7. **Input format.**
   - Only plain decimal notation is accepted: an optional sign, digits, an optional decimal point, and surrounding whitespace.
   - Exponents, thousands separators, hex, `NaN` and `Infinity` are rejected.
   - Parsing and formatting always use `InvariantCulture`. A test runs the API under `de-DE` to prove it.
   - The server is the authority. The keypad can only produce valid input anyway: it types plain digits, and it caps each typed operand at 28 digits so the value always fits in `decimal`. If a 400 ever arrives, the keypad shows "Number out of range".
8. **Precision.**
   - Division rounds to `decimal`'s 28–29 significant digits, so `1/3` is `0.3333333333333333333333333333`.
   - Results smaller than 10⁻²⁸ round to 0.
   - Results are returned with trailing zeros trimmed (`2.50 × 2` returns `"5"`).
   - Tests pin all of these behaviours.
9. **Consistent error bodies in every environment.**
   - `RouteHandlerOptions.ThrowOnBadRequest` is on everywhere, so malformed bodies always become ProblemDetails and not a bare 400.
   - Unhandled exceptions never expose the developer exception page through the API.

## Frontend (keypad)

The UI follows the "Pill Calculator" design: [design/README.md](design/README.md), [design/tokens.css](design/tokens.css), and the full design system it links to. That spec is used **as a visual spec only**:
- The design system's `bundle.js` does its own exact arithmetic (BigInt), so it is **not used**, and neither is its CSS.
- Every calculation is one `POST /api/calculations` with two string operands, so the tested domain stays the single source of truth.
- Numbers stay strings end to end; there is no `Number()` or `parseFloat` in the frontend.

| Piece | Why it exists |
|---|---|
| `calculatorReducer.ts` | All keypad behaviour as a pure `useReducer` reducer (entry, operators, chaining, pending, errors), plus selectors for what the display shows. Unit-tested on its own. |
| `Keypad.tsx` / `Keypad.css` | Renders the spec (layout, three key roles, every state) and runs the reducer's pending request through `api.ts`. |
| `keymap.ts`, `fit.ts`, `errorCopy.ts` | Pure helpers for the keyboard map, the long-result font step-down, and error copy, each with its own tests. |
| `styles/tokens.css` | A verbatim copy of `design/tokens.css`. A test fails if the two drift apart. |

**Behaviour**
- **Expression line and main line:** after `9 ×` the expression line reads "9 ×". While the second number is typed it reads "9 × 7", and the main line keeps showing 9. The main line only changes when "=" brings the result (63), and the expression then reads "9 × 7 =".
- **Chaining:** `12 ÷ 4 = × 2 =` continues from the result. `12 ÷ 4 × 2 =` evaluates `12 ÷ 4` first, then `3 × 2`. Each step is one API call with two operands.
- **Pending "=":** the key shows a spinner (a static "…" under reduced motion) and is `aria-busy` and `aria-disabled`. Only **AC** works while a request is in flight. AC cancels: the fetch is aborted, and a response that still arrives is discarded, so the user is never stuck if the API hangs.
- **Typed operands are capped at 28 digits**, so they always fit in `decimal` and the keypad can't produce a 400.
- **Errors** appear in the display panel with `role="alert"`. The next key clears them. Following the design's content rule (short, sentence case, no punctuation), raw server messages are never shown:

  | Outcome | Display text |
  |---|---|
  | 422 | The server's title: "Division by zero" or "Result out of range" |
  | 400 | "Number out of range" |
  | No response | "Service unavailable" |
  | Anything else | "Something went wrong" |
- **Long results** never wrap. The font steps down 48 → 34 → 24px until the value fits (measured, and re-fitted on resize), then the line scrolls sideways with a fade on the clipped edge. A result shows its start first; typed input shows its end.
- **Copy button:** shown only with a result. It copies the raw value: "-5" with an ASCII hyphen, while the display shows "−5" with U+2212.
- **Keyboard,** listening on the whole page: digits, `.` and `,`, `+ - * /` and `x`, `Enter` or `=`, `Backspace`, and `Escape` or `Delete` (AC). Chords with Ctrl, Alt or Meta are left to the browser. Enter on a focused key activates that key. A physical key press flashes its on-screen pill.
- **Accessibility:**
  - Keys have spoken labels ("All clear", "Divide" and so on).
  - The main line is `role="status"`, and the selected operator has `aria-pressed`.
  - Focus rings appear only on keyboard focus, and still show in forced-colors mode.
  - Light and dark themes follow the OS.

**Deliberately different from the design**
- The second number is typed on the expression line ("9 × 7"), and the main line keeps the first number until "=" shows the result. The spec puts the number being typed on the main line, with the expression line at "9 ×" until "=". The change came from manual testing: with the spec's behaviour the second number replaced the first on the main line before "=", which felt wrong, and with `9 × 9` it looked as if nothing had been typed.
- `12 ÷ =` does nothing. The bundle computes `12 ÷ 12`.
- **No ± key.** It was removed at the author's request, along with the spec's `F9` shortcut, and AC now spans two columns to fill the top row. Typed numbers are always positive; negative numbers come from results (`2 − 7 =` gives −5) and can be chained (`+ 1 =` sends `"-5"`).

## Testing

| Suite | Tests | Coverage (line / branch) | Approach |
|---|---|---|---|
| `Calculator.Domain.Tests` | 49 | 100% / 100% | Each strategy covers signs, identities, exact decimals, rounding, underflow, overflow and zero divisors. `OperationBase` is tested through a test-only subclass. |
| `Calculator.Application.Tests` | 16 | 100% / 100% | Strategy dispatch, unknown and unregistered operations, duplicate registration, exception propagation, and the DI wiring through a real `ServiceCollection`. |
| `Calculator.Api.Tests` | 51 | 98.9% / 96.2% | Integration tests through `WebApplicationFactory` and the real pipeline: 200s, every 400 and 422 path, a culture-independence check, and the 500 path. |
| `frontend` (Vitest + Testing Library) | 157 | — | The reducer (54) and the pure helpers (keymap 27, errorCopy 9, fit 6) are unit-tested. `api.ts` (7) is tested with `fetch` stubbed. `Keypad` (51) and `App` (2) are tested with `api` mocked, using accessible queries (role, name). jsdom has no layout, so the long-result tests stub element widths. One test checks for token drift. |

Coverage is measured per layer by that layer's own test project; `./scripts/test.ps1` prints it.

**Test conventions.** Test names follow `Method_Scenario_Expected`, tests use Arrange/Act/Assert, and data-driven tests use `TheoryData<decimal,…>` because `decimal` can't be an attribute argument.

**TDD process.**
- Every behaviour was added as a `test(...) … (red)` commit followed by a `feat(...) … (green)` commit. Run `git log --oneline` to see it.
- To make each red run fail on an assertion rather than a compile error, the red commits include compile-only shells whose members throw `NotImplementedException`.
- One commit is labelled differently: the 500 test passed on its first run, because the framework's default handler already behaved correctly. It is committed as a plain `test(api)` commit. I confirmed it can fail by temporarily disabling the exception handler; the developer exception page then leaked the stack trace and the test failed.

## Project structure

```
src/
  Calculator.Domain/         OperationType, OperationBase, Operations/, Exceptions/
  Calculator.Application/    CalculatorService, DependencyInjection (AddCalculator), Exceptions/
  Calculator.Api/            Program.cs, Calculations/ (endpoint, contracts, parser), ErrorHandling/
tests/
  Calculator.Domain.Tests/  Calculator.Application.Tests/  Calculator.Api.Tests/
frontend/                    Vite + React + TypeScript; src/api.ts, src/calculator/ (reducer, Keypad, keymap, fit, errorCopy), src/styles/tokens.css
design/                      the keypad's visual spec: README, design sheet, tokens.css
scripts/                     run.ps1, test.ps1, package.ps1
CLAUDE.md                    working conventions used during development
```

## Packaging

`./scripts/package.ps1` builds `dist/calculator-submission.zip`:
- **What goes in:**
  - The file list comes from `git ls-files`, so `.gitignore` excludes `node_modules`, `bin`, `obj`, `dist` and `TestResults`.
  - `transcript.txt` and `questionnaire.pdf` **must be in the repository root**. The script fails with a clear message if either is missing, and adds them even if they are git-ignored.
  - The `.git` folder is included so the TDD history travels with the code. Use `-NoHistory` to leave it out.
- **Checks after building:** the script re-opens the ZIP and verifies there are no `node_modules/`, `bin/` or `obj/` entries, both required files are at the root, and the ZIP is **under 5 MB**. An invalid ZIP is deleted.

## How AI was used

**Tools**
- Claude Code (VS Code extension, Claude Opus 5.5) – the coding agent: planning, implementation, tests, scripts.
- Claude Design – designed the keypad UI (layout, states, tokens), handed to the agent as a visual spec.
- Claude (chat) – a second model I used as an independent reviewer: I sent it the plan, code and test output at each checkpoint and challenged the agent's decisions based on that review.
- Commits made by the agent carry a `Co-Authored-By: Claude` trailer, so AI involvement is visible in the git history.

**Workflow**
1. **Plan before code.** I started in plan mode and asked for structure, design decisions and open questions – no code. The plan went through three revisions before I approved it.
2. **I set the direction.** I changed the scope from a console UI to React, and asked for pragmatic Clean Architecture + SOLID where every layer has a one-line justification and the model flags its own over-engineering.
3. **CLAUDE.md first**, so the conventions (layer rules, TDD loop, naming, commit format) were fixed before any code.
4. **TDD with proof.** I required the failing test output to be shown before every red commit. Commits stayed local; I pushed to GitHub myself.
5. **Review checkpoints** after each layer: I read the git log and key files before letting work continue.
6. **Feature branch for the redesign.** The keypad UI was built on `feat/keypad-ui`, so `main` stayed a passing, submittable fallback. I tested it in the browser and merged it myself.

**Where I corrected or redirected the AI**
- **DRY in the plan:** the first plan duplicated overflow handling in all four strategies. I asked to centralize it (Template Method in `OperationBase`) and to justify it against handling it in the service.
- **Requirement gaps:** the plan had no "How AI was used" section, and the ZIP did not include the transcript and questionnaire. Both were added, and `package.ps1` now fails if either is missing.
- **.NET version:** kept .NET 10 (LTS) instead of upgrading to .NET 11 (STS), for stability and so reviewers can run it easily.
- **Naming:** `ZeroDividendCases` was misleading (the divisor is zero, not the dividend), so I missed the 0/0 test while reviewing. Renamed.
- **Testability:** the model said the 500 path couldn't be tested without an `ICalculatorService` interface. I suggested overriding DI registrations in `WebApplicationFactory` instead, and that became the test, with no new abstraction.
- **Accepted a deviation:** `UnsupportedOperationException` → 500 rather than 400, on condition that it's documented.
- **Display:** in a manual browser test, a 28-digit result wrapped mid-number. I considered rounding to 3 decimals and rejected it, because it would hide real results (0.0004 → 0.000) and undo the `decimal` decision. The redesign fixed it instead.
- **Design handoff:** the Claude Design bundle computes in JavaScript (BigInt). I had the agent use the design as a visual spec only, so all arithmetic still goes through the API and the tested domain.
- **Spec reading:** the agent claimed the design spec had no keyboard section, and that it made every key ignore presses while a request is pending. Both were wrong. I asked it to re-read the full spec, and it listed seven areas it had missed.
- **Pending state:** AC cancels an in-flight request, so the user can't get stuck if the API hangs, with a test that a late response is discarded.
- **Raw 400 messages:** rejected showing them. Operands are capped at decimal's precision at the source, and errors use short copy per the design's content rule.
- **Minus sign:** U+2212 on the display, ASCII "-" for the API and the clipboard, with tests for all three.
- **Chaining:** left to right, one API call per step, documented as having no operator precedence (2 + 3 × 4 = 20).
- **Scope:** cut the ± key as out of scope (the task requires only four operations). Negative numbers still appear as results, and the minus-sign tests use a negative result instead.

**What I verified myself**
- Ran the test suites independently (Domain 49/49 before moving on, and the full suite before each merge).
- Read the Divide test data: `0.3 / 0.1 = 3` (fails with `double`), 28-digit rounding of 1/3 and 2/3, underflow to 0, and 0/0.
- Checked that the API uses `TryParse` + `InvariantCulture` and rejects `"99"` as an operation.
- Ran the original form in the browser (`0.1+0.2`, `10/0`, `abc`, overflow, `1/3`), and then the keypad (chaining, division by zero, the long result, copy, keyboard input).
- Ran `package.ps1` without the required files to confirm it fails.
- Checked that the questionnaire and transcript are not tracked in git before pushing to GitHub.

**What I learned**
- Planning before coding made the biggest difference: most of my corrections happened in the plan, where they were cheap, not in the code.
- The agent is most useful when it's challenged. Asking it to flag its own over-engineering, or to re-read the spec, consistently improved the result.
