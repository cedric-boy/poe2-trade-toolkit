; Built by build.ps1, which publishes the app to ..\publish first.
#define App "POE Live Monitor"
#define Exe App + ".exe"
; 1.0.0.0 in the file, 1.0.0 to people.
#define Version RemoveFileExt(GetVersionNumbersString("..\publish\" + Exe))
#define Url "https://github.com/henrypan16/poe2-live-monitor"

[Setup]
; Never change the AppId: it is how a newer installer recognises and replaces an older version.
AppId={{6B0C2C7E-3D0B-4B57-9A55-0C8C3C1D7F42}
AppName={#App}
AppVersion={#Version}
AppVerName={#App} {#Version}
AppPublisher=henrypan16
AppPublisherURL={#Url}
AppSupportURL={#Url}/issues
AppUpdatesURL={#Url}/releases
VersionInfoVersion={#Version}
; Installs for the current user only, so it needs no administrator rights.
PrivilegesRequired=lowest
DefaultDirName={autopf}\{#App}
DisableProgramGroupPage=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
SetupIconFile=..\app.ico
UninstallDisplayIcon={app}\{#Exe}
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
OutputDir=..\artifacts
OutputBaseFilename=POE-Live-Monitor-Setup-{#Version}

[Tasks]
Name: desktopicon; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked

[InstallDelete]
; Files of an older version that the new one no longer has.
Type: files; Name: "{app}\*.dll"

[Files]
Source: "..\publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{autoprograms}\{#App}"; Filename: "{app}\{#Exe}"
Name: "{autodesktop}\{#App}"; Filename: "{app}\{#Exe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#Exe}"; Description: "{cm:LaunchProgram,{#App}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  WebView2Key = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  WebView2Url = 'https://go.microsoft.com/fwlink/p/?LinkId=2124703';

function HasVersion(Root: Integer; Key: String): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(Root, Key, 'pv', Version) and (Version <> '') and (Version <> '0.0.0.0');
end;

function HasWebView2: Boolean;
begin
  Result := HasVersion(HKLM32, 'SOFTWARE\' + WebView2Key) or HasVersion(HKCU, 'Software\' + WebView2Key);
end;

// Windows 11 includes the WebView2 runtime; some Windows 10 computers lack it.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
begin
  Result := '';
  if HasWebView2 then Exit;
  try
    DownloadTemporaryFile(WebView2Url, 'WebView2Setup.exe', '', nil);
    if not Exec(ExpandConstant('{tmp}\WebView2Setup.exe'), '/silent /install', '', SW_HIDE, ewWaitUntilTerminated, Code) then
      Code := 1;
  except
    Log(GetExceptionMessage);
  end;
  if not HasWebView2 then
    Result := 'The Microsoft Edge WebView2 runtime is needed but could not be installed. ' +
      'Check your internet connection and try again, or install it from https://developer.microsoft.com/microsoft-edge/webview2/.';
end;
