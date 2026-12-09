import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Maximize2,
  Monitor,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';

interface Windows11InstallerModalProps {
  isOpen: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isDesktopApp: boolean;
  isIOS: boolean;
  onTriggerBrowserInstall: () => Promise<boolean>;
}

const INSTALLER_VERSION = '2.7.0';

function buildWindows11BatchInstaller(appUrl: string, launchFullscreen: boolean): string {
  const cleanUrl = appUrl.replace(/"/g, '');
  const browserFlags = launchFullscreen
    ? `--app=$appUrl --start-fullscreen --class=GridironFranchise27`
    : `--app=$appUrl --window-size=1440,900 --class=GridironFranchise27`;

  const lines = [
    '@echo off',
    'setlocal EnableExtensions',
    `title Gridiron Franchise 27 - Windows 11 Installer (v${INSTALLER_VERSION})`,
    'color 0B',
    'echo.',
    'echo ====================================================================',
    `echo   GRIDIRON FRANCHISE 27 - WINDOWS 11 DESKTOP INSTALLER (v${INSTALLER_VERSION})`,
    `echo   Display Mode: ${launchFullscreen ? 'Full Screen Mode' : 'Window Mode (1440x900)'}`,
    'echo ====================================================================',
    'echo.',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\Programs\\GridironFranchise27"',
    `set "APP_URL=${cleanUrl}"`,
    '',
    'echo [1/4] Creating Windows 11 installation directory...',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    '',
    'echo [2/4] Downloading app icon and configuring Windows 11 runtime...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '  "$ErrorActionPreference = \'SilentlyContinue\'; ^',
    '   $installDir = $env:INSTALL_DIR; ^',
    '   $appUrl = $env:APP_URL; ^',
    '   $iconPath = Join-Path $installDir \'gridiron27.ico\'; ^',
    '   try { Invoke-WebRequest -Uri ($appUrl.TrimEnd(\'/\') + \'/favicon.ico\') -OutFile $iconPath -TimeoutSec 10 } catch {}; ^',
    '   $candidates = @( ^',
    '     (Join-Path ${env:ProgramFiles(x86)} \'Microsoft\\Edge\\Application\\msedge.exe\'), ^',
    '     (Join-Path $env:ProgramFiles \'Microsoft\\Edge\\Application\\msedge.exe\'), ^',
    '     (Join-Path $env:ProgramFiles \'Google\\Chrome\\Application\\chrome.exe\'), ^',
    '     (Join-Path ${env:ProgramFiles(x86)} \'Google\\Chrome\\Application\\chrome.exe\'), ^',
    '     (Join-Path $env:LOCALAPPDATA \'Google\\Chrome\\Application\\chrome.exe\'), ^',
    '     (Join-Path $env:ProgramFiles \'BraveSoftware\\Brave-Browser\\Application\\brave.exe\') ^',
    '   ); ^',
    '   $browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; ^',
    '   if (-not $browser) { Start-Process $appUrl; exit 0 }; ^',
    '   $ws = New-Object -ComObject WScript.Shell; ^',
    '   $desktop = [Environment]::GetFolderPath(\'Desktop\'); ^',
    '   $startMenu = Join-Path $env:APPDATA \'Microsoft\\Windows\\Start Menu\\Programs\'; ^',
    '   foreach ($dir in @($desktop, $startMenu)) { ^',
    '     $lnk = $ws.CreateShortcut((Join-Path $dir \'Gridiron Franchise 27.lnk\')); ^',
    '     $lnk.TargetPath = $browser; ^',
    `     $lnk.Arguments = \"${browserFlags}\"; ^`,
    '     $lnk.WorkingDirectory = $installDir; ^',
    '     $lnk.Description = \'Gridiron Franchise 27 - Pro Football & Owner Simulator\'; ^',
    '     if (Test-Path $iconPath) { $lnk.IconLocation = $iconPath }; ^',
    '     $lnk.Save() ^',
    '   }; ^',
    '   $regPath = \'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\GridironFranchise27\'; ^',
    '   New-Item -Path $regPath -Force | Out-Null; ^',
    '   Set-ItemProperty -Path $regPath -Name \'DisplayName\' -Value \'Gridiron Franchise 27\'; ^',
    `   Set-ItemProperty -Path $regPath -Name \'DisplayVersion\' -Value \'${INSTALLER_VERSION}\'; ^`,
    '   Set-ItemProperty -Path $regPath -Name \'Publisher\' -Value \'Gridiron Franchise Studio\'; ^',
    '   Set-ItemProperty -Path $regPath -Name \'InstallLocation\' -Value $installDir; ^',
    '   Set-ItemProperty -Path $regPath -Name \'UninstallString\' -Value (Join-Path $installDir \'Uninstall-GridironFranchise27.bat\'); ^',
    '   if (Test-Path $iconPath) { Set-ItemProperty -Path $regPath -Name \'DisplayIcon\' -Value $iconPath }"',
    '',
    'echo [3/4] Writing Windows 11 Uninstaller...',
    '(',
    '  echo @echo off',
    '  echo echo Uninstalling Gridiron Franchise 27...',
    '  echo del /q "%%USERPROFILE%%\\Desktop\\Gridiron Franchise 27.lnk" 2^>nul',
    '  echo del /q "%%APPDATA%%\\Microsoft\\Windows\\Start Menu\\Programs\\Gridiron Franchise 27.lnk" 2^>nul',
    '  echo reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\GridironFranchise27" /f 2^>nul',
    '  echo rmdir /s /q "%INSTALL_DIR%" 2^>nul',
    '  echo echo Gridiron Franchise 27 has been removed.',
    '  echo pause',
    ') > "%INSTALL_DIR%\\Uninstall-GridironFranchise27.bat"',
    '',
    'echo [4/4] Launching Gridiron Franchise 27...',
    'if exist "%USERPROFILE%\\Desktop\\Gridiron Franchise 27.lnk" (',
    '  start "" "%USERPROFILE%\\Desktop\\Gridiron Franchise 27.lnk"',
    ') else (',
    '  start "" "%APP_URL%"',
    ')',
    'echo.',
    `echo Gridiron Franchise 27 v${INSTALLER_VERSION} installed! Shortcuts added to Desktop & Start Menu.`,
    'timeout /t 3 >nul',
    'exit /b 0',
  ];
  return lines.join('\r\n');
}

function buildWindows11PowerShellInstaller(appUrl: string, launchFullscreen: boolean): string {
  const cleanUrl = appUrl.replace(/'/g, '');
  const browserArgs = launchFullscreen
    ? `--app=$AppUrl --start-fullscreen --class=GridironFranchise27`
    : `--app=$AppUrl --window-size=1440,900 --class=GridironFranchise27`;

  return [
    `# Gridiron Franchise 27 - Windows 11 PowerShell Installer v${INSTALLER_VERSION}`,
    `$ErrorActionPreference = 'SilentlyContinue'`,
    `$AppUrl = '${cleanUrl}'`,
    `$InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\\GridironFranchise27'`,
    `New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null`,
    `$IconPath = Join-Path $InstallDir 'gridiron27.ico'`,
    `try { Invoke-WebRequest -Uri ($AppUrl.TrimEnd('/') + '/favicon.ico') -OutFile $IconPath -TimeoutSec 10 } catch {}`,
    `$Browsers = @(`,
    `  (Join-Path \${env:ProgramFiles(x86)} 'Microsoft\\Edge\\Application\\msedge.exe'),`,
    `  (Join-Path $env:ProgramFiles 'Microsoft\\Edge\\Application\\msedge.exe'),`,
    `  (Join-Path $env:ProgramFiles 'Google\\Chrome\\Application\\chrome.exe'),`,
    `  (Join-Path \${env:ProgramFiles(x86)} 'Google\\Chrome\\Application\\chrome.exe'),`,
    `  (Join-Path $env:LOCALAPPDATA 'Google\\Chrome\\Application\\chrome.exe'),`,
    `  (Join-Path $env:ProgramFiles 'BraveSoftware\\Brave-Browser\\Application\\brave.exe')`,
    `)`,
    `$Browser = $Browsers | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1`,
    `if (-not $Browser) { Start-Process $AppUrl; exit 0 }`,
    `$WScript = New-Object -ComObject WScript.Shell`,
    `$Targets = @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'))`,
    `foreach ($Dir in $Targets) {`,
    `  $Shortcut = $WScript.CreateShortcut((Join-Path $Dir 'Gridiron Franchise 27.lnk'))`,
    `  $Shortcut.TargetPath = $Browser`,
    `  $Shortcut.Arguments = "${browserArgs}"`,
    `  $Shortcut.WorkingDirectory = $InstallDir`,
    `  $Shortcut.Description = 'Gridiron Franchise 27 - Pro Football & Owner Simulator'`,
    `  if (Test-Path $IconPath) { $Shortcut.IconLocation = $IconPath }`,
    `  $Shortcut.Save()`,
    `}`,
    `$RegPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\GridironFranchise27'`,
    `New-Item -Path $RegPath -Force | Out-Null`,
    `Set-ItemProperty -Path $RegPath -Name 'DisplayName' -Value 'Gridiron Franchise 27'`,
    `Set-ItemProperty -Path $RegPath -Name 'DisplayVersion' -Value '${INSTALLER_VERSION}'`,
    `Set-ItemProperty -Path $RegPath -Name 'Publisher' -Value 'Gridiron Franchise Studio'`,
    `Set-ItemProperty -Path $RegPath -Name 'InstallLocation' -Value $InstallDir`,
    `if (Test-Path $IconPath) { Set-ItemProperty -Path $RegPath -Name 'DisplayIcon' -Value $IconPath }`,
    `Write-Host 'Gridiron Franchise 27 installed to Windows 11 Desktop & Start Menu!' -ForegroundColor Green`,
    `Start-Process (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Gridiron Franchise 27.lnk')`,
  ].join('\r\n');
}

export const Windows11InstallerModal: React.FC<Windows11InstallerModalProps> = ({
  isOpen,
  onClose,
  isInstallable,
  isInstalled,
  isDesktopApp,
  isIOS,
  onTriggerBrowserInstall,
}) => {
  const [downloadedFile, setDownloadedFile] = useState<'BAT' | 'PS1' | null>(null);
  const [launchFullscreen, setLaunchFullscreen] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadWin11Batch = () => {
    const content = buildWindows11BatchInstaller(currentOrigin, launchFullscreen);
    triggerDownload(content, `Gridiron-Franchise-27-v${INSTALLER_VERSION}-Win11-Setup.bat`, 'application/x-msdos-program');
    setDownloadedFile('BAT');
    setInstallFeedback(
      `Downloaded Gridiron-Franchise-27-v${INSTALLER_VERSION}-Win11-Setup.bat (${launchFullscreen ? 'Full Screen' : 'Windowed'} launch). If SmartScreen prompts, click "More info" -> "Run anyway".`
    );
  };

  const handleDownloadWin11PowerShell = () => {
    const content = buildWindows11PowerShellInstaller(currentOrigin, launchFullscreen);
    triggerDownload(content, `Install-GridironFranchise27-v${INSTALLER_VERSION}.ps1`, 'text/plain;charset=utf-8');
    setDownloadedFile('PS1');
    setInstallFeedback(
      `Downloaded Install-GridironFranchise27-v${INSTALLER_VERSION}.ps1. Right-click -> "Run with PowerShell" on Windows 11.`
    );
  };

  const handleBrowserInstall = async () => {
    const accepted = await onTriggerBrowserInstall();
    if (accepted) {
      setInstallFeedback('Gridiron Franchise 27 was installed as a standalone Windows 11 desktop app.');
    } else {
      setInstallFeedback('Prompt dismissed — you can install anytime or use the Windows 11 Setup (.bat / .ps1) below.');
    }
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText('npm run build:win11');
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#0B0F17] border border-amber-500/40 flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-2xl text-white">
                  Windows 11 Desktop Installer
                </h2>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[11px] font-mono-tabular font-bold text-amber-300">
                  v{INSTALLER_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Windows 11 (x64 &amp; ARM64) · Edge / Chrome / Brave Runtime · Window &amp; Full Screen Support
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close installer modal"
            className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* What's New in Installer v2.7.0 */}
        <div className="rounded-lg bg-[#0B0F17] border border-amber-500/25 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            What&apos;s Included in v{INSTALLER_VERSION}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            32 Team Playbooks · Short, Medium &amp; Deep Passing Tiers · Classic Movie Trick Plays · Super Bowl Venue Picker · Offense &amp; Defense Gameplay Sliders · Native Window &amp; Full Screen Display Modes (F11).
          </p>
        </div>

        {isInstalled && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3.5 flex items-center gap-3 text-sm text-emerald-300">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>
              {isDesktopApp
                ? `Running inside the installed Windows 11 Desktop App (v${INSTALLER_VERSION}).`
                : 'Gridiron Franchise 27 is already running in standalone desktop mode.'}
            </span>
          </div>
        )}

        {installFeedback && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 leading-relaxed">
            {installFeedback}
          </div>
        )}

        {/* Display Mode Preference for Shortcut */}
        <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Maximize2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong className="text-white">Windows 11 Shortcut Launch Mode:</strong>{' '}
              Choose how desktop &amp; Start Menu shortcuts open the game.
            </span>
          </div>
          <div className="flex items-center gap-1 bg-[#131A26] p-1 rounded-lg border border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setLaunchFullscreen(false)}
              className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                !launchFullscreen
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Window Mode
            </button>
            <button
              type="button"
              onClick={() => setLaunchFullscreen(true)}
              className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                launchFullscreen
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Full Screen Mode
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option 1: Download Windows 11 Setup (.bat / .ps1) */}
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-amber-400 font-semibold">
                <span>Recommended for Windows 11</span>
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h3 className="font-display font-bold text-xl text-white">
                Windows 11 Setup (.bat / .ps1)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Creates Desktop &amp; Start Menu shortcuts (Edge, Chrome, or Brave), registers Gridiron Franchise 27 in Windows Installed Apps with a clean uninstaller, and launches in {launchFullscreen ? 'Full Screen Mode' : 'Window Mode (1440×900)'}.
              </p>
            </div>
            <div className="space-y-2">
              <button
                onClick={handleDownloadWin11Batch}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                {downloadedFile === 'BAT' ? 'Download .bat Again' : `Download Win 11 Setup (.bat)`}
              </button>
              <button
                onClick={handleDownloadWin11PowerShell}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-white/10 text-slate-200 font-semibold text-xs transition-colors"
              >
                <Terminal className="w-3.5 h-3.5 text-sky-400" />
                {downloadedFile === 'PS1' ? 'Download .ps1 Again' : 'Download PowerShell Script (.ps1)'}
              </button>
            </div>
          </div>

          {/* Option 2: Direct Browser / Edge App Install */}
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs text-sky-400 font-semibold">
                Microsoft Edge / Chrome App
              </div>
              <h3 className="font-display font-bold text-xl text-white">
                Instant One-Click Desktop Install
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {isIOS
                  ? 'On iPhone/iPad Safari, tap the Share button and choose Add to Home Screen.'
                  : isInstallable
                    ? 'Your browser is ready to install Gridiron Franchise 27 natively with full offline caching.'
                    : 'Open this app directly in Microsoft Edge or Chrome (outside preview frames) and click the Install icon in the address bar, or use the .bat / .ps1 installer.'}
              </p>
            </div>
            {isInstallable ? (
              <button
                onClick={handleBrowserInstall}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors"
              >
                <Monitor className="w-4 h-4" />
                Install App Now
              </button>
            ) : (
              <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 text-center">
                {isIOS ? 'Safari Share -> Add to Home Screen' : 'Service worker active · Edge/Chrome address bar ready'}
              </div>
            )}
          </div>
        </div>

        {/* Option 3: Build Standalone .EXE (NSIS + Inno Setup) */}
        <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display font-bold text-lg text-white">
                Compile Standalone Windows 11 .EXE Installer (NSIS &amp; Inno Setup)
              </h3>
            </div>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              x64 + ARM64 · F11 Fullscreen
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Includes Electron desktop runtime (`electron/main.cjs`), NSIS packaging (`electron-builder.json`), and Inno Setup (`installer/GridironFranchise27.iss`) targeting Windows 11 build 22000+ with native Window &amp; Full Screen support:
          </p>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#131A26] border border-white/10 px-3 py-2">
            <code className="text-xs font-mono-tabular text-amber-300 truncate">
              npm run build:win11
            </code>
            <button
              onClick={handleCopyCommand}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-slate-200 shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedCmd ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
