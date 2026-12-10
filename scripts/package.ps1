<#
.SYNOPSIS
    Builds the submission ZIP and verifies it.

.DESCRIPTION
    - File list: git ls-files (tracked + untracked-but-not-ignored), so .gitignore decides what is
      excluded (node_modules, bin, obj, dist, TestResults, ...).
    - Required at the ZIP root: transcript.txt and questionnaire.pdf. They must exist in the
      repository root. They are added explicitly even if git-ignored. The script fails if either is missing.
    - The .git directory is included so the TDD commit history is part of the submission
      (use -NoHistory to leave it out).
    - The ZIP is then re-opened and checked: no node_modules/, bin/ or obj/ entries, both
      required files present at the root, and total size under 5 MB. An invalid ZIP is deleted.
    Works on Windows PowerShell 5.1 and PowerShell 7+.

.PARAMETER NoHistory
    Do not include the .git directory.

.PARAMETER OutFile
    Output path, relative to the repository root. Default: dist/calculator-submission.zip

.EXAMPLE
    ./scripts/package.ps1
#>
[CmdletBinding()]
param(
    [switch]$NoHistory,
    [string]$OutFile = 'dist/calculator-submission.zip'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$requiredFiles = @('transcript.txt', 'questionnaire.pdf')
$maxBytes = 5MB
$forbiddenSegment = '(^|/)(node_modules|bin|obj)/'

function Fail([string]$Message) {
    Write-Host ''
    Write-Host "PACKAGING FAILED: $Message" -ForegroundColor Red
    exit 1
}

Push-Location $root
try {
    # ----------------------------------------------------------- preconditions
    $missing = @($requiredFiles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $root $_) -PathType Leaf) })
    if ($missing.Count -gt 0) {
        Fail ("required submission file(s) missing from the repository root ($root): " +
            ($missing -join ', ') + ". Add them there and run this script again.")
    }

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Fail 'git is not on PATH.' }

    $dirty = git status --porcelain
    if ($dirty) {
        Write-Host 'WARNING: the working tree has uncommitted changes; they are included as they are on disk.' -ForegroundColor Yellow
    }

    # -------------------------------------------------------------- file list
    $raw = git -c core.quotepath=off ls-files --cached --others --exclude-standard -z
    if ($LASTEXITCODE -ne 0) { Fail 'git ls-files failed.' }

    $entries = New-Object 'System.Collections.Generic.SortedSet[string]' ([StringComparer]::Ordinal)
    foreach ($path in ($raw -split "`0")) {
        # Skip empty strings and tracked files deleted from disk.
        if ($path -and (Test-Path -LiteralPath (Join-Path $root $path) -PathType Leaf)) {
            [void]$entries.Add($path)
        }
    }
    foreach ($file in $requiredFiles) { [void]$entries.Add($file) }   # even if git-ignored

    if (-not $NoHistory) {
        $gitDir = Join-Path $root '.git'
        Get-ChildItem -LiteralPath $gitDir -Recurse -File -Force | ForEach-Object {
            [void]$entries.Add('.git/' + $_.FullName.Substring($gitDir.Length + 1).Replace('\', '/'))
        }
    }

    # ------------------------------------------------------------- write ZIP
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem

    $zipPath = Join-Path $root $OutFile
    $zipDir = Split-Path -Parent $zipPath
    if (-not (Test-Path $zipDir)) { New-Item -ItemType Directory -Path $zipDir | Out-Null }
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

    $archive = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($entry in $entries) {
            $source = Join-Path $root $entry
            [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, $source, $entry, [System.IO.Compression.CompressionLevel]::Optimal)
        }
    }
    finally {
        $archive.Dispose()
    }

    # ----------------------------------------------------------------- verify
    $problems = New-Object System.Collections.Generic.List[string]
    $archive = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
    try {
        $names = @($archive.Entries | ForEach-Object { $_.FullName })
    }
    finally {
        $archive.Dispose()
    }

    $forbidden = @($names | Where-Object { $_ -notlike '.git/*' -and $_ -match $forbiddenSegment })
    if ($forbidden.Count -gt 0) {
        $problems.Add("contains build/dependency folders: " + (($forbidden | Select-Object -First 5) -join ', '))
    }
    foreach ($file in $requiredFiles) {
        if ($names -notcontains $file) { $problems.Add("$file is not at the ZIP root") }
    }

    $size = (Get-Item $zipPath).Length
    $sizeMb = [math]::Round($size / 1MB, 2)
    if ($size -ge $maxBytes) { $problems.Add("ZIP is $sizeMb MB; the limit is 5 MB") }

    if ($problems.Count -gt 0) {
        Remove-Item $zipPath -Force
        Fail ($problems -join '; ')
    }

    Write-Host ''
    Write-Host "OK: $zipPath" -ForegroundColor Green
    Write-Host ("    {0} entries, {1} MB (limit 5 MB), history {2}" -f $names.Count, $sizeMb,
        $(if ($NoHistory) { 'excluded' } else { 'included' }))
    exit 0
}
finally {
    Pop-Location
}
