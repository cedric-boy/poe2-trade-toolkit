# Builds artifacts\POE-Live-Monitor-Setup-<version>.exe. Needs the .NET 10 SDK and Inno Setup.
param([string]$Iscc)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot

if (-not $Iscc) {
    $Iscc = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, "$env:LOCALAPPDATA\Programs") |
        ForEach-Object { Join-Path $_ 'Inno Setup *\ISCC.exe' } | Resolve-Path -ErrorAction Ignore |
        Select-Object -Last 1 -ExpandProperty Path
    if (-not $Iscc) { throw 'Inno Setup was not found. Install it from https://jrsoftware.org/isinfo.php or pass -Iscc <path to ISCC.exe>.' }
}

# Start empty, so files from an earlier build cannot end up in the installer.
$publish = Join-Path $root 'publish'
if (Test-Path $publish) { Remove-Item $publish -Recurse -Force }

# Self-contained: users do not need to install .NET.
dotnet publish "$root\PoeLiveMonitor.csproj" -c Release -r win-x64 --self-contained -p:DebugType=none -o $publish
if ($LASTEXITCODE) { throw 'Publishing failed.' }

& $Iscc /Qp "$PSScriptRoot\setup.iss"
if ($LASTEXITCODE) { throw 'Building the installer failed.' }
