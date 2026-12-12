param(
  [switch]$SkipFrontendBuild = $false,
  [switch]$SkipBackendSmokeTest = $false
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root

function Step($message) {
  Write-Host "`n=== $message ===" -ForegroundColor Cyan
}

function Invoke-Checked([string]$command, [string[]]$arguments) {
  & $command @arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$command exited with code $LASTEXITCODE."
  }
}

$npmCommand = (Get-Command npm.cmd -ErrorAction Stop).Source
$venvPath = Join-Path $root '.venv311'
$venvPython = Join-Path $venvPath 'Scripts\python.exe'

Step 'Tạo virtual environment'
if (-not (Test-Path $venvPython)) {
  $localPython = Get-Item -Path (Join-Path $root '.runtime\python\cpython-3.11.*\python.exe') -ErrorAction SilentlyContinue |
    Select-Object -First 1
  if ($localPython) {
    Invoke-Checked $localPython.FullName @('-m', 'venv', $venvPath)
  } else {
    $launcher = Get-Command py.exe -ErrorAction Stop
    Invoke-Checked $launcher.Source @('-3.11', '-m', 'venv', $venvPath)
  }
} else {
  Write-Host 'Đã có sẵn .venv311, dùng lại môi trường hiện có.' -ForegroundColor Yellow
}

Step 'Cài thư viện backend'
Invoke-Checked $venvPython @('-m', 'pip', 'install', '-r', (Join-Path $root 'backend\requirements.txt'))

Step 'Khởi tạo database'
Invoke-Checked $venvPython @('-m', 'backend.app.db_init')

if (-not $SkipBackendSmokeTest) {
  Step 'Kiểm tra backend import'
  Invoke-Checked $venvPython @('-c', "import backend.app.main; print('Backend import OK')")
}

Step 'Cài thư viện frontend'
Push-Location (Join-Path $root 'frontend')
try {
  Invoke-Checked $npmCommand @('install')

  if (-not $SkipFrontendBuild) {
    Step 'Build frontend'
    Invoke-Checked $npmCommand @('run', 'build')
  }
} finally {
  Pop-Location
}

Step 'Hoàn tất'
Write-Host 'Đã cài thư viện và build xong project.' -ForegroundColor Green
Write-Host 'Lệnh chạy backend:' -ForegroundColor Yellow
Write-Host '  .\.venv311\Scripts\python.exe -m uvicorn backend.app.main:app --reload --port 8000'
Write-Host 'Lệnh chạy frontend:' -ForegroundColor Yellow
Write-Host '  cd frontend'
Write-Host '  npm.cmd run dev'
