<#
.SYNOPSIS
    Integrate the Kilo AI-DLC Bundle into a target project.
.DESCRIPTION
    Copies .aidlc/ engine and scripts/ build pipeline into the target project,
    then runs the build. Safe to re-run — idempotent update.
.PARAMETER TargetDir
    Target project directory. Defaults to current working directory.
.PARAMETER Update
    Update mode: force-overwrite existing files without asking.
.EXAMPLE
    ./setup.ps1
    ./setup.ps1 -TargetDir D:\Projects\my-app
    ./setup.ps1 -Update
#>

param(
    [string]$TargetDir = (Get-Location).Path,
    [switch]$Update
)

$BundleDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ErrorActionPreference = "Stop"

function Write-Step($msg) {
    Write-Host "[setup] $msg" -ForegroundColor Cyan
}

function Write-Ok($msg) {
    Write-Host "  OK  $msg" -ForegroundColor Green
}

function Write-Skip($msg) {
    Write-Host "  --  $msg" -ForegroundColor Yellow
}

function Write-Err($msg) {
    Write-Host "  ERR $msg" -ForegroundColor Red
}

# --- Validate prerequisites ---
Write-Step "Validating prerequisites..."

$hasBun = Get-Command "bun" -ErrorAction SilentlyContinue
if (-not $hasBun) {
    Write-Err "bun not found. Install with: powershell -c `"irm bun.sh/install.ps1 | iex`""
    exit 1
} else {
    $bunVer = & bun --version
    Write-Ok "bun $bunVer"
}

$hasNode = Get-Command "node" -ErrorAction SilentlyContinue
if (-not $hasNode) {
    Write-Err "Node.js not found. Install from https://nodejs.org"
    exit 1
} else {
    $nodeVer = & node --version
    Write-Ok "Node.js $nodeVer"
}

# --- Validate target ---
if (-not (Test-Path -LiteralPath $TargetDir)) {
    Write-Err "Target directory does not exist: $TargetDir"
    exit 1
}

$targetResolved = (Resolve-Path $TargetDir).Path
$bundleResolved = (Resolve-Path $BundleDir).Path

# Prevent bundle-from-within-bundle
if ($targetResolved -eq $bundleResolved) {
    Write-Err "Target is the bundle itself. Run this from your project directory."
    exit 1
}

Write-Ok "Target: $targetResolved"

# --- Copy .aidlc/ engine ---
Write-Step "Copying .aidlc/ engine..."

$srcAidlc = Join-Path $BundleDir ".aidlc"
$dstAidlc = Join-Path $TargetDir ".aidlc"

if (Test-Path -LiteralPath $dstAidlc) {
    if ($Update) {
        Write-Skip ".aidlc/ exists, overwriting (--update)..."
        Remove-Item -Recurse -Force -LiteralPath $dstAidlc
        Copy-Item -Recurse -LiteralPath $srcAidlc -Destination $dstAidlc
        Write-Ok ".aidlc/ updated"
    } else {
        Write-Skip ".aidlc/ exists, skipping (use -Update to overwrite)"
    }
} else {
    Copy-Item -Recurse -LiteralPath $srcAidlc -Destination $dstAidlc
    Write-Ok ".aidlc/ copied"
}

# --- Copy scripts/ build pipeline ---
Write-Step "Copying scripts/ build pipeline..."

$srcScripts = Join-Path $BundleDir "scripts"
$dstScripts = Join-Path $TargetDir "scripts"

if (Test-Path -LiteralPath $dstScripts) {
    if ($Update) {
        Write-Skip "scripts/ exists, overwriting (--update)..."
        Remove-Item -Recurse -Force -LiteralPath $dstScripts
        Copy-Item -Recurse -LiteralPath $srcScripts -Destination $dstScripts
        Write-Ok "scripts/ updated"
    } else {
        Write-Skip "scripts/ exists, skipping (use -Update to overwrite)"
    }
} else {
    Copy-Item -Recurse -LiteralPath $srcScripts -Destination $dstScripts
    Write-Ok "scripts/ copied"
}

# --- Ensure aidlc/ workspace dir exists ---
$aidlcDir = Join-Path $TargetDir "aidlc"
if (-not (Test-Path -LiteralPath $aidlcDir)) {
    New-Item -ItemType Directory -Path $aidlcDir -Force | Out-Null
    Write-Ok "aidlc/ workspace directory created"
}

# --- Seed aidlc/active-memory from templates (if empty) ---
$activeMemoryDir = Join-Path $TargetDir "aidlc/active-memory"
$memorySeed = Join-Path $BundleDir "templates/active-memory"
if ((Test-Path -LiteralPath $memorySeed) -and -not (Test-Path -LiteralPath $activeMemoryDir)) {
    Copy-Item -Recurse -LiteralPath $memorySeed -Destination $activeMemoryDir
    Write-Ok "aidlc/active-memory/ seeded from templates"
    Write-Skip "Edit aidlc/spaces/default/memory/ for version-controlled rules"
}

# --- Run build ---
Write-Step "Running build..."
Push-Location $TargetDir
try {
    $output = & bun scripts/package.ts 2>&1
    Write-Host $output
    if ($LASTEXITCODE -ne 0) {
        Write-Err "Build failed (exit code $LASTEXITCODE)"
        exit 1
    }
    Write-Ok "Build complete: .kilo/ generated"
} finally {
    Pop-Location
}

# --- Verify ---
Write-Step "Verifying..."
$kiloDir = Join-Path $TargetDir ".kilo"
if (Test-Path -LiteralPath $kiloDir) {
    $fileCount = (Get-ChildItem -Recurse -LiteralPath $kiloDir | Measure-Object).Count
    Write-Ok ".kilo/ exists with $fileCount items"
} else {
    Write-Err ".kilo/ not found — build may have failed"
    exit 1
}

Write-Host ""
Write-Host "==============================" -ForegroundColor Green
Write-Host "  Integration complete!" -ForegroundColor Green
Write-Host "==============================" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. cd $TargetDir"
Write-Host "  2. aidlc engine doctor"
Write-Host "  3. aidlc engine status"
Write-Host "  4. Add these to .gitignore if not present:"
Write-Host "       .kilo/"
Write-Host "       aidlc/active-memory/"
Write-Host "       aidlc/.aidlc-*"
Write-Host "       aidlc/spaces/*/intents/.aidlc-*"
Write-Host ""