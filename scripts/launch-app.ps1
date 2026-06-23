$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$port = 4173

$listening = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue

if (-not $listening) {
    if (-not (Test-Path "$root\dist\index.html")) {
        Write-Host "Building JobMailAI..."
        npm run build | Out-Null
    }

    Write-Host "Starting local server on port $port..."
    Start-Process -WindowStyle Hidden -FilePath "cmd.exe" `
        -ArgumentList "/c npm run preview -- --port $port --strictPort" `
        -WorkingDirectory $root

    $tries = 0
    while (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) -and $tries -lt 20) {
        Start-Sleep -Milliseconds 500
        $tries++
    }
}

$edgePaths = @(
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
)
$edge = $edgePaths | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { $edge = "msedge" }

Start-Process $edge -ArgumentList "--app=http://localhost:$port"
