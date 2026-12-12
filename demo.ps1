param([switch]$Stop)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$runtime = Join-Path $root '.runtime\demo'
$processFile = Join-Path $runtime 'servers.json'
$frontendUrl = 'http://127.0.0.1:5173'
$backendUrl = 'http://127.0.0.1:8000'

if ($Stop) {
    if (Test-Path -LiteralPath $processFile) {
        foreach ($server in (Get-Content -LiteralPath $processFile -Raw | ConvertFrom-Json)) {
            $process = Get-Process -Id $server.id -ErrorAction SilentlyContinue
            if ($process -and $process.StartTime.ToFileTimeUtc().ToString() -eq $server.startTime) {
                Stop-Process -InputObject $process
            }
        }
        Remove-Item -LiteralPath $processFile
    }
    return
}

$python = Join-Path $root '.venv311\Scripts\python.exe'
$frontend = Join-Path $root 'frontend'
$node = (Get-Command node.exe).Source
if (-not (Test-Path -LiteralPath $python) -or -not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules\vite\bin\vite.js'))) {
    throw 'Run setup-build.ps1 to install the project dependencies first.'
}
if (netstat -ano -p tcp | Select-String -Pattern ':(8000|5173)\s+\S+\s+LISTENING') {
    throw 'Port 8000 or 5173 is already in use. Stop the running servers before starting the demo.'
}

New-Item -ItemType Directory -Force -Path $runtime | Out-Null
$demoEnv = @{
    DATABASE_SCHEMA = 'driversafe_demo'
    SECRET_KEY = (& $python -c 'import secrets; print(secrets.token_urlsafe(48))')
    STORAGE_PATH = (Join-Path $runtime 'storage')
    EMAIL_OUTBOX_PATH = (Join-Path $runtime 'outbox')
    SMTP_FROM = 'dacn2-demo@example.com'
    FRONTEND_ORIGIN = $frontendUrl
    VITE_API_BASE_URL = "$backendUrl/api/v1"
    VITE_DEMO_MODE = 'true'
    YOLO_CONFIG_DIR = (Join-Path $runtime 'yolo')
    MPLCONFIGDIR = (Join-Path $runtime 'matplotlib')
}
if ($LASTEXITCODE -ne 0 -or -not $demoEnv.SECRET_KEY) { throw 'Could not generate a signing key for the demo.' }
$originalEnv = @{}
$servers = @()

Push-Location $root
try {
    foreach ($key in $demoEnv.Keys) {
        $originalEnv[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $demoEnv[$key], 'Process')
    }

    & $python -m backend.app.demo
    if ($LASTEXITCODE -ne 0) { throw 'Demo database setup failed.' }

    $servers += Start-Process -FilePath $python -ArgumentList @('-m', 'uvicorn', 'backend.app.main:app', '--host', '127.0.0.1', '--port', '8000') -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtime 'backend.stdout.log') -RedirectStandardError (Join-Path $runtime 'backend.stderr.log')
    $servers += Start-Process -FilePath $node -ArgumentList @('node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5173', '--strictPort') -WorkingDirectory $frontend -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtime 'frontend.stdout.log') -RedirectStandardError (Join-Path $runtime 'frontend.stderr.log')

    foreach ($url in @("$backendUrl/api/v1/health", $frontendUrl)) {
        $ready = $false
        for ($attempt = 0; $attempt -lt 30; $attempt++) {
            try {
                $ready = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200
            } catch {
                if ($servers | Where-Object HasExited) { break }
            }
            if ($ready) { break }
            Start-Sleep -Seconds 1
        }
        if (-not $ready) { throw "Could not start $url. See logs in $runtime." }
    }
    $servers | ForEach-Object { @{ id = $_.Id; startTime = $_.StartTime.ToFileTimeUtc().ToString() } } |
        ConvertTo-Json | Set-Content -LiteralPath $processFile -Encoding utf8
} catch {
    $servers | Where-Object { -not $_.HasExited } | Stop-Process
    throw
} finally {
    foreach ($key in $originalEnv.Keys) {
        [Environment]::SetEnvironmentVariable($key, $originalEnv[$key], 'Process')
    }
    Pop-Location
}

Write-Host "Demo: $frontendUrl"
Write-Host "Accounts: $(Join-Path $runtime 'accounts.json')"
Write-Host "SOS outbox: $(Join-Path $runtime 'outbox')"
