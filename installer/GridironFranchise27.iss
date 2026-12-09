#define MyAppName "Gridiron Franchise 27"
#define MyAppVersion "2.7.0"
#define MyAppPublisher "Gridiron Franchise Studio"
#define MyAppExeName "Gridiron Franchise 27.exe"

[Setup]
AppId={{8D6E3F40-27A1-4F91-B270-202620270027}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\Programs\GridironFranchise27
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
OutputDir=..\release
OutputBaseFilename=Gridiron-Franchise-27-Win11-Setup-v2.7.0
SetupIconFile=..\build\icon.ico
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
MinVersion=10.0.22000
ArchitecturesAllowed=x64compatible arm64
ArchitecturesInstallIn64BitMode=x64compatible arm64

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "fullscreenicon"; Description: "Create Full Screen Desktop Shortcut"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\release\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\resources\icon.ico"
Name: "{group}\{#MyAppName} (Full Screen)"; Filename: "{app}\{#MyAppExeName}"; Parameters: "--fullscreen"; IconFilename: "{app}\resources\icon.ico"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon
Name: "{autodesktop}\{#MyAppName} (Full Screen)"; Filename: "{app}\{#MyAppExeName}"; Parameters: "--fullscreen"; Tasks: fullscreenicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
