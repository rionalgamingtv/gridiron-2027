import React, { useState } from 'react';
import { CheckCircle2, Copy, Download, Monitor, ShieldCheck, Terminal, X } from 'lucide-react';

interface Windows11InstallerModalProps {
  isOpen: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isDesktopApp: boolean;
  isIOS: boolean;
  onTriggerBrowserInstall: () => Promise<boolean>;
}

function buildWindows11BatchInstaller(appUrl: string): string {
  const cleanUrl = appUrl.replace(/"/g, '');
  const lines = [
    '@echo off',
    'setlocal EnableExtensions',
    'title Gridiron Franchise 27 - Windows 11 Installer',
    'color 0B',
    'echo.',
    'echo ============================================================',
    'echo   GRIDIRON FRANCHISE 27 - WINDOWS 11 INSTALLER (v1.0.0)',
    'echo ============================================================',
    'echo.',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\Programs\\GridironFranchise27"',
    `set "APP_URL=${cleanUrl}"`,
    '',
    'echo [1/4] Creating Windows 11 installation directory...',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    '',
    'echo [2/4] Downloading app icon and configuring runtime...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '  "$ErrorActionPreference = \'SilentlyContinue\'; ^',
    '   $installDir = $env:INSTALL_DIR; ^',
    '   $appUrl = $env:APP_URL; ^',
    '   $iconPath = Join-Path $installDir \'gridiron27.ico\'; ^',
    '   try { Invoke-WebRequest -Uri ($appUrl.TrimEnd(\'/\') + \'/favicon.ico\') -OutFile $iconPath -TimeoutSec 8 } catch {}; ^',
    '   $candidates = @( ^',
    '     (Join-Path ${env:ProgramFiles(x86)} \'Microsoft\\Edge\\Application\\msedge.exe\'), ^',
    '     (Join-Path $env:ProgramFiles \'Microsoft\\Edge\\Application\\msedge.exe\'), ^',
    '     (Join-Path $env:ProgramFiles \'Google\\Chrome\\Application\\chrome.exe\'), ^',
    '     (Join-Path ${env:ProgramFiles(x86)} \'Google\\Chrome\\Application\\chrome.exe\'), ^',
    '     (Join-Path $env:LOCALAPPDATA \'Google\\Chrome\\Application\\chrome.exe\') ^',
    '   ); ^',
    '   $browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; ^',
    '   if (-not $browser) { Start-Process $appUrl; exit 0 }; ^',
    '   $ws = New-Object -ComObject WScript.Shell; ^',
    '   $desktop = [Environment]::GetFolderPath(\'Desktop\'); ^',
    '   $startMenu = Join-Path $env:APPDATA \'Microsoft\\Windows\\Start Menu\\Programs\'; ^',
    '   foreach ($dir in @($desktop, $startMenu)) { ^',
    '     $lnk = $ws.CreateShortcut((Join-Path $dir \'Gridiron Franchise 27.lnk\')); ^',
    '     $lnk.TargetPath = $browser; ^',
    '     $lnk.Arguments = \"--app=$appUrl --class=GridironFranchise27\"; ^',
    '     $lnk.WorkingDirectory = $installDir; ^',
    '     $lnk.Description = \'Gridiron Franchise 27 - Pro Football & Owner Simulator\'; ^',
    '     if (Test-Path $iconPath) { $lnk.IconLocation = $iconPath }; ^',
    '     $lnk.Save() ^',
    '   }; ^',
    '   $regPath = \'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\GridironFranchise27\'; ^',
    '   New-Item -Path $regPath -Force | Out-Null; ^',
    '   Set-ItemProperty -Path $regPath -Name \'DisplayName\' -Value \'Gridiron Franchise 27\'; ^',
    '   Set-ItemProperty -Path $regPath -Name \'DisplayVersion\' -Value \'1.0.0\'; ^',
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
    'echo Installation complete! Shortcuts added to Desktop and Start Menu.',
    'timeout /t 3 >nul',
    'exit /b 0',
  ];
  return lines.join('\r\n');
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
  const [downloadedBat, setDownloadedBat] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const handleDownloadWin11Installer = () => {
    const content = buildWindows11BatchInstaller(currentOrigin);
    const blob = new Blob([content], { type: 'application/x-msdos-program' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Gridiron-Franchise-27-Win11-Installer.bat';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadedBat(true);
    setInstallFeedback('Downloaded Gridiron-Franchise-27-Win11-Installer.bat. Run it on Windows 11 to install Desktop & Start Menu shortcuts.');
  };

  const handleBrowserInstall = async () => {
    const accepted = await onTriggerBrowserInstall();
    if (accepted) {
      setInstallFeedback('Gridiron Franchise 27 was installed as a standalone Windows desktop app.');
    } else {
      setInstallFeedback('Prompt dismissed — you can install anytime or use the Windows 11 Setup (.bat) below.');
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
      <div className="max-w-2xl w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#0B0F17] border border-amber-500/40 flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-2xl text-white">
                Windows 11 Desktop Installer
              </h2>
              <p className="text-xs text-slate-400">
                Windows 11 (x64 &amp; ARM64) · Standalone Window · Offline Cache · Desktop &amp; Start Menu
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

        {isInstalled && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3.5 flex items-center gap-3 text-sm text-emerald-300">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>
              {isDesktopApp
                ? 'Running inside the installed Windows 11 Desktop App.'
                : 'Gridiron Franchise 27 is already running in standalone desktop mode.'}
            </span>
          </div>
        )}

        {installFeedback && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200">
            {installFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option 1: Download Windows 11 Setup (.bat) */}
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-amber-400 font-semibold">
                <span>Recommended for Windows 11</span>
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h3 className="font-display font-bold text-xl text-white">
                Windows 11 Quick Setup (.bat)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Downloads a self-contained Windows 11 setup script that creates Desktop &amp; Start Menu shortcuts,
                registers Gridiron Franchise 27 in Windows Installed Apps with an uninstaller, and launches in a dedicated window.
              </p>
            </div>
            <button
              onClick={handleDownloadWin11Installer}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              {downloadedBat ? 'Download Installer Again (.bat)' : 'Download Win 11 Installer (.bat)'}
            </button>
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
                    : 'Open this app directly in Microsoft Edge or Chrome (outside preview frames) and click the Install icon in the address bar, or use the .bat installer.'}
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
              x64 + ARM64
            </span>
          </div>
          <p className="text-xs text-slate-400">
            This repository includes full Electron desktop runtime (`electron/main.cjs`), NSIS packaging (`electron-builder.json`), and an Inno Setup script (`installer/GridironFranchise27.iss`) targeting Windows 11 build 22000+. Run on Windows 11 to compile the offline `.exe` setup wizard:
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
