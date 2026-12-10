<#
.SYNOPSIS
    Runs every test suite: .NET (Domain, Application, Api) with coverage, then the frontend (Vitest).

.DESCRIPTION
    Both suites always run, even if the first one fails. A summary is printed at the end and the
    script exits 1 if anything failed. Coverage is reported per layer, measured by that layer's
    own test project (e.g. Calculator.Domain coverage comes from Calculator.Domain.Tests).
    Works on Windows PowerShell 5.1 and PowerShell 7+.

.PARAMETER NoCoverage
    Skip coverage collection (faster).

.EXAMPLE
    ./scripts/test.ps1
#>
[CmdletBinding()]
param(
    [switch]$NoCoverage
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$resultsRoot = Join-Path $root 'TestResults'
$layers = @('Domain', 'Application', 'Api')
$failures = New-Object System.Collections.Generic.List[string]

function Write-Section([string]$Text) {
    Write-Host ''
    Write-Host "=== $Text ===" -ForegroundColor Cyan
}

Push-Location $root
try {
    # ---------------------------------------------------------------- .NET
    Write-Section '.NET build'
    dotnet build Calculator.slnx --nologo -v quiet
    if ($LASTEXITCODE -ne 0) {
        $failures.Add('.NET build')
    }
    else {
        if (Test-Path $resultsRoot) { Remove-Item $resultsRoot -Recurse -Force }

        foreach ($layer in $layers) {
            Write-Section ".NET tests: Calculator.$layer.Tests"
            $testArgs = @('test', '--project', "tests/Calculator.$layer.Tests", '--no-build')
            if (-not $NoCoverage) {
                $testArgs += @('--coverage', '--coverage-output-format', 'cobertura',
                    '--results-directory', (Join-Path $resultsRoot $layer))
            }
            & dotnet @testArgs
            if ($LASTEXITCODE -ne 0) { $failures.Add("Calculator.$layer.Tests") }
        }

        if (-not $NoCoverage) {
            Write-Section 'Coverage (each layer measured by its own test project)'
            foreach ($layer in $layers) {
                $report = Get-ChildItem (Join-Path $resultsRoot $layer) -Filter '*.cobertura.xml' -ErrorAction SilentlyContinue |
                    Select-Object -First 1
                if (-not $report) { Write-Host ("  {0,-24} no report" -f "Calculator.$layer"); continue }

                [xml]$xml = Get-Content $report.FullName
                $package = $xml.coverage.packages.package | Where-Object { $_.name -eq "Calculator.$layer" }
                if ($package) {
                    Write-Host ("  {0,-24} line {1,7:P1}   branch {2,7:P1}" -f "Calculator.$layer",
                        [double]$package.'line-rate', [double]$package.'branch-rate')
                }
            }
            Write-Host "  Cobertura reports: $resultsRoot"
        }
    }

    # ------------------------------------------------------------ frontend
    Write-Section 'Frontend tests (Vitest)'
    Push-Location (Join-Path $root 'frontend')
    try {
        if (-not (Test-Path 'node_modules')) {
            npm ci --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { $failures.Add('npm ci') }
        }
        if (Test-Path 'node_modules') {
            npm test -- --run
            if ($LASTEXITCODE -ne 0) { $failures.Add('frontend tests') }
        }
    }
    finally {
        Pop-Location
    }
}
finally {
    Pop-Location
}

# ------------------------------------------------------------------ summary
Write-Section 'Summary'
if ($failures.Count -eq 0) {
    Write-Host 'All test suites passed.' -ForegroundColor Green
    exit 0
}

Write-Host ("FAILED: " + ($failures -join ', ')) -ForegroundColor Red
exit 1
