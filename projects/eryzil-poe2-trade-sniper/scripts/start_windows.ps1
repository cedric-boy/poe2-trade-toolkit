$ErrorActionPreference = "Stop"

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Stop-WithMessage {
    param([string]$Message)
    Write-Host ""
    Write-Host "ERROR: $Message" -ForegroundColor Red
    Write-Host ""
    Write-Host "Press any key to close this window..."
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
    exit 1
}

function Find-Python {
    $minimumMessage = "Python 3.11 or newer is required. Install it from https://www.python.org/downloads/ and make sure 'Add Python to PATH' is checked."
    $candidates = @(
        @{ Name = "py -3"; Command = "py"; Arguments = @("-3") },
        @{ Name = "python"; Command = "python"; Arguments = @() },
        @{ Name = "python3"; Command = "python3"; Arguments = @() }
    )

    foreach ($candidate in $candidates) {
        try {
            $checkCode = "import sys; print(sys.executable); print(f'{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}'); raise SystemExit(0 if sys.version_info >= (3, 11) else 11)"
            $output = & $candidate.Command @($candidate.Arguments) -c $checkCode 2>$null

            if ($LASTEXITCODE -eq 0 -and $output.Count -ge 2) {
                return @{
                    Command = $candidate.Command
                    Arguments = $candidate.Arguments
                    Version = $output[1]
                    Executable = $output[0]
                }
            }
        }
        catch {
            # This candidate is not available. Try the next one.
        }
    }

    Stop-WithMessage $minimumMessage
}

try {
    $projectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
    Set-Location $projectRoot

    Write-Host "PoE2 Trade Sniper Windows launcher" -ForegroundColor Yellow
    Write-Host "Project folder: $projectRoot"

    if (-not (Test-Path "app.py") -or -not (Test-Path "requirements.txt")) {
        Stop-WithMessage "This launcher must stay in the PoE2 Trade Sniper project folder, next to app.py and requirements.txt."
    }

    Write-Step "Checking Python..."
    $python = Find-Python
    Write-Host "Found Python $($python.Version): $($python.Executable)" -ForegroundColor Green

    if (-not (Test-Path ".venv\Scripts\python.exe")) {
        Write-Step "Creating virtual environment..."
        & $python.Command @($python.Arguments) -m venv .venv
        if ($LASTEXITCODE -ne 0) {
            Stop-WithMessage "Could not create the virtual environment."
        }
    }
    else {
        Write-Host "Virtual environment already exists." -ForegroundColor Green
    }

    Write-Step "Activating virtual environment..."
    $venvPath = Join-Path $projectRoot ".venv"
    $venvPython = Join-Path $venvPath "Scripts\python.exe"

    if (-not (Test-Path $venvPython)) {
        Stop-WithMessage "The virtual environment exists, but .venv\Scripts\python.exe was not found. Delete .venv and run the launcher again."
    }

    $venvCheckCode = "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}'); raise SystemExit(0 if sys.version_info >= (3, 11) else 11)"
    $venvVersion = & $venvPython -c $venvCheckCode 2>$null
    if ($LASTEXITCODE -ne 0) {
        Stop-WithMessage "The existing .venv could not run Python 3.11 or newer. Delete the .venv folder, then double-click Start-PoE2-Trade-Sniper.bat again."
    }

    # This activates the venv for this launcher without running Activate.ps1,
    # which avoids Windows execution-policy problems for beginners.
    $env:VIRTUAL_ENV = $venvPath
    $env:PATH = (Join-Path $venvPath "Scripts") + ";" + $env:PATH
    Write-Host "Using local virtual environment: $venvPath (Python $venvVersion)" -ForegroundColor Green

    Write-Step "Upgrading pip..."
    & $venvPython -m pip install --upgrade pip
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Pip upgrade failed, but the launcher will still try to install dependencies." -ForegroundColor Yellow
    }

    Write-Step "Installing dependencies..."
    & $venvPython -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Stop-WithMessage "Could not install dependencies. Check your internet connection, then run the launcher again."
    }

    Write-Step "Starting PoE2 Trade Sniper..."
    Write-Host "If the browser does not open automatically, go to http://localhost:8501" -ForegroundColor Green
    Write-Host "Keep this window open while using the app. Press Ctrl+C here to stop it." -ForegroundColor DarkGray
    Write-Host ""

    & $venvPython -m streamlit run app.py
    if ($LASTEXITCODE -ne 0) {
        Stop-WithMessage "Streamlit stopped with an error."
    }

    Write-Host ""
    Write-Host "PoE2 Trade Sniper has stopped. Press any key to close this window..."
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}
catch {
    Stop-WithMessage $_.Exception.Message
}
