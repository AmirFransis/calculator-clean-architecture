<#
.SYNOPSIS
    Runs the API and the frontend together for local development.

.DESCRIPTION
    Starts the API (http://localhost:5080) as a child process, then the Vite dev server
    (http://localhost:5173) in the foreground. Vite proxies /api to the API, so no CORS is needed.
    When Vite exits or you press Ctrl+C, the API process tree is stopped too.
    Works on Windows PowerShell 5.1 and PowerShell 7+.

.EXAMPLE
    ./scripts/run.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root 'frontend'
$onWindows = $env:OS -eq 'Windows_NT'

function Stop-ProcessTree([System.Diagnostics.Process]$Process) {
    if (-not $Process -or $Process.HasExited) { return }
    if ($onWindows) {
        # dotnet run spawns the API as a child process; /T stops the whole tree.
        taskkill /PID $Process.Id /T /F 2>$null | Out-Null
    }
    else {
        $Process.Kill($true)
    }
}

if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
    Write-Host 'Installing frontend dependencies (npm ci)...' -ForegroundColor Cyan
    Push-Location $frontend
    try {
        npm ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    }
    finally {
        Pop-Location
    }
}

Write-Host 'Starting API on http://localhost:5080 ...' -ForegroundColor Cyan
$api = Start-Process -FilePath 'dotnet' `
    -ArgumentList @('run', '--project', (Join-Path $root 'src/Calculator.Api'), '--launch-profile', 'http') `
    -WorkingDirectory $root -NoNewWindow -PassThru

try {
    Write-Host 'Starting frontend on http://localhost:5173 (Ctrl+C stops both) ...' -ForegroundColor Cyan
    Push-Location $frontend
    try {
        npm run dev -- --port 5173 --strictPort
    }
    finally {
        Pop-Location
    }
}
finally {
    Write-Host 'Stopping API ...' -ForegroundColor Cyan
    Stop-ProcessTree $api
}
