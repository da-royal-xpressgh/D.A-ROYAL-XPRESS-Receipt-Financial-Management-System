import React, { useState, useEffect } from 'react';
import {
  Download,
  Monitor,
  Smartphone,
  Apple,
  CheckCircle2,
  X,
  ShieldCheck,
  AlertTriangle,
  Info,
  Terminal,
  ExternalLink,
  Loader2,
  FolderDown,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AppInstallHubModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type PlatformKey = 'windows' | 'android' | 'macos' | 'ios';

interface PlatformMeta {
  key: PlatformKey;
  name: string;
  filename: string;
  format: string;
  icon: React.ElementType;
  minReq: string;
  osBadge: string;
  description: string;
  buildCommand: string;
  securityNote: string;
}

const PLATFORMS: Record<PlatformKey, PlatformMeta> = {
  windows: {
    key: 'windows',
    name: 'Windows Desktop',
    filename: 'DA-Royal-Xpress-Windows-Installer.zip',
    format: 'Compressed ZIP Package (.zip containing Setup.exe)',
    icon: Monitor,
    minReq: 'Windows 10 / 11 (64-bit), 4 GB RAM, 500 MB free storage',
    osBadge: 'Windows 64-bit ZIP',
    description: 'Official Windows installation package containing the genuine installer, setup guide, version manifest, and cryptographic checksums.',
    buildCommand: 'npm run package:win && python3 scripts/pack_zip.py',
    securityNote:
      'Right-click the downloaded ZIP -> select "Extract All". Inside the extracted folder, launch DA-Royal-Xpress-Setup.exe. If SmartScreen appears, click "More info" and select "Run anyway".',
  },
  android: {
    key: 'android',
    name: 'Android Mobile',
    filename: 'DA-Royal-Xpress.apk',
    format: 'Android Package (.apk)',
    icon: Smartphone,
    minReq: 'Android 8.0 (Oreo) or higher, 2 GB RAM',
    osBadge: 'Android 8.0+',
    description: 'Native Android mobile package designed for mobile receipt issuance, WhatsApp dispatch, and offline audits.',
    buildCommand: 'npm run package:android',
    securityNote:
      'If prompted with "Install unknown apps", tap Settings, toggle "Allow from this source", and return to complete installation.',
  },
  macos: {
    key: 'macos',
    name: 'macOS Desktop',
    filename: 'DA-Royal-Xpress.dmg',
    format: 'Apple Disk Image (.dmg)',
    icon: Apple,
    minReq: 'macOS 12 (Monterey) or higher (Apple Silicon M1/M2/M3 & Intel)',
    osBadge: 'macOS 12+',
    description: 'Universal Apple desktop bundle with native macOS windowing and automated printer integration.',
    buildCommand: 'npx @electron/packager . "D.A ROYAL XPRESS" --platform=darwin --arch=universal',
    securityNote:
      'Open the .dmg and drag D.A ROYAL XPRESS to Applications. If Gatekeeper blocks opening, go to System Settings > Privacy & Security and click "Open Anyway".',
  },
  ios: {
    key: 'ios',
    name: 'iPhone / iPad',
    filename: 'DA-Royal-Xpress.ipa',
    format: 'iOS Enterprise Package / TestFlight',
    icon: Smartphone,
    minReq: 'iOS 16.0 or iPadOS 16.0 or higher',
    osBadge: 'iOS 16+',
    description: 'Enterprise iOS application distributed via authorized Apple Developer Enterprise Profile or TestFlight.',
    buildCommand: 'npx cap sync ios && xcodebuild -workspace ios/App/App.xcworkspace',
    securityNote:
      'For enterprise-signed builds, navigate to Settings > General > VPN & Device Management and trust the Enterprise Developer profile.',
  },
};

type DownloadStatus = 'idle' | 'processing' | 'downloading' | 'failed' | 'unavailable';

export const AppInstallHubModal: React.FC<AppInstallHubModalProps> = ({ isOpen, onClose }) => {
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformKey>('windows');
  const [platformStatus, setPlatformStatus] = useState<Record<string, any>>({});
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus>('idle');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [pwaInstalledSuccess, setPwaInstalledSuccess] = useState(false);

  const { isInstallable, isStandalone, isIOS, isAndroid, install: promptNativeInstall } = usePWAInstall();

  // Auto-detect user platform on modal open
  useEffect(() => {
    if (!isOpen) return;

    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('android')) {
      setSelectedPlatform('android');
    } else if (ua.includes('iphone') || ua.includes('ipad')) {
      setSelectedPlatform('ios');
    } else if (ua.includes('mac') && !ua.includes('iphone')) {
      setSelectedPlatform('macos');
    } else {
      setSelectedPlatform('windows');
    }

    // Reset download feedback states
    setDownloadStatus('idle');
    setDownloadNotice(null);
    setDownloadError(null);

    // Fetch live backend installer availability
    fetchPlatformStatus();
  }, [isOpen]);

  const fetchPlatformStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/download/status');
      if (res.ok) {
        const data = await res.json();
        if (data.platforms) {
          setPlatformStatus(data.platforms);
        }
      }
    } catch (err) {
      console.warn('Could not query installer package status:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  if (!isOpen) return null;

  const currentPlatformMeta = PLATFORMS[selectedPlatform];
  const backendInfo = platformStatus[selectedPlatform];
  const isAvailable = Boolean(backendInfo?.available);

  const handleSelectPlatform = (key: PlatformKey) => {
    setSelectedPlatform(key);
    setDownloadStatus('idle');
    setDownloadNotice(null);
    setDownloadError(null);
  };

  const handleDownloadClick = () => {
    // 1. Prevent duplicate downloads while already processing
    if (downloadStatus === 'processing') {
      return;
    }

    // 2. If the installer is not available, show the required prompt message
    if (!isAvailable) {
      setDownloadStatus('unavailable');
      setDownloadNotice(null);
      setDownloadError('The installer for this platform is currently unavailable. Please contact the administrator.');
      return;
    }

    // 3. Set processing state ("Preparing your installer...")
    setDownloadStatus('processing');
    setDownloadError(null);
    setDownloadNotice('Preparing your installer...');

    try {
      // 4. Trigger genuine browser download through anchor click
      // Uses the verified backend route that serves Content-Disposition: attachment
      const downloadUrl = `/api/download/${selectedPlatform}`;
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', currentPlatformMeta.filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // 5. Update state to "downloading" with exact prompt wording
      setTimeout(() => {
        setDownloadStatus('downloading');
        if (selectedPlatform === 'windows') {
          setDownloadNotice(
            'Your D.A ROYAL XPRESS Windows installation package has been downloaded successfully. Open your Downloads folder, right-click the ZIP file and select Extract All. Then open the extracted folder and follow the installation instructions.'
          );
        } else {
          setDownloadNotice(
            'Your D.A ROYAL XPRESS installer is downloading. Please check your Downloads folder.'
          );
        }
      }, 700);
    } catch (err) {
      console.error('Download trigger error:', err);
      setDownloadStatus('failed');
      setDownloadError('Download failed. Please try again.');
      setDownloadNotice(null);
    }
  };

  // Human-readable size formatter
  const formatFileSize = (bytes?: number) => {
    if (!bytes || bytes <= 0) return 'Unavailable';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0f1422] border border-slate-700/80 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl text-slate-100 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-[#141b2d] to-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold font-mono">
              <Download className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-heading font-extrabold text-base text-slate-100">
                  D.A ROYAL XPRESS Application Installer
                </h3>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded font-mono font-bold">
                  Multi-Platform
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Download actual installation packages for Windows, Android, macOS & iOS
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Installer Hub"
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Platform Selection Tabs */}
        <div className="p-3 bg-slate-950/70 border-b border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          {(Object.keys(PLATFORMS) as PlatformKey[]).map((key) => {
            const p = PLATFORMS[key];
            const Icon = p.icon;
            const isSelected = selectedPlatform === key;
            const hasFile = Boolean(platformStatus[key]?.available);

            return (
              <button
                key={key}
                onClick={() => handleSelectPlatform(key)}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md font-bold'
                    : 'bg-[#151b2a] hover:bg-[#1a2236] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className={`w-5 h-5 mb-1 ${isSelected ? 'text-slate-950' : 'text-amber-400'}`} />
                <span className="text-xs font-semibold">{p.name}</span>
                <span
                  className={`text-[9px] mt-1 px-1.5 py-0.2 rounded font-mono ${
                    isSelected
                      ? 'bg-slate-950/20 text-slate-950 font-bold'
                      : hasFile
                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                      : 'bg-slate-800/80 text-slate-400'
                  }`}
                >
                  {hasFile ? 'Ready to Download' : p.osBadge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
          {/* Native PWA Install Banner (Android / Windows / iOS Safari) */}
          {isStandalone ? (
            <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 flex items-center gap-3 text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold text-xs text-emerald-100">Running in Standalone App Mode</div>
                <div className="text-[11px] text-emerald-300/90">
                  D.A ROYAL XPRESS is installed on this device with quick shortcuts for Create Receipt, Customers & Reports.
                </div>
              </div>
            </div>
          ) : isInstallable ? (
            <div className="p-4 rounded-xl bg-gradient-to-r from-amber-500/15 via-slate-900 to-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-300 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-amber-200">Instant App Install (Android & Windows)</h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Install D.A ROYAL XPRESS directly as a standalone app with home-screen shortcuts and offline shell caching.
                  </p>
                </div>
              </div>
              <button
                onClick={async () => {
                  const ok = await promptNativeInstall();
                  if (ok) setPwaInstalledSuccess(true);
                }}
                disabled={pwaInstalledSuccess}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs shadow-lg shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{pwaInstalledSuccess ? 'Installed!' : 'Install Web App'}</span>
              </button>
            </div>
          ) : (isIOS || isAndroid) ? (
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 text-slate-300 text-[11px]">
              <span className="font-bold text-amber-300">Mobile App Installation Tip: </span>
              {isIOS
                ? 'In Safari, tap the Share button and select "Add to Home Screen" to install D.A ROYAL XPRESS.'
                : 'In Chrome or Edge, open the browser menu (⋮) and tap "Install app" or "Add to Home screen" to install with full shortcuts.'}
            </div>
          ) : null}

          {/* Download Started Notification Banner */}
          {downloadStatus === 'downloading' && (
            <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 shadow-lg animate-in fade-in duration-200">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-sm text-emerald-100 leading-relaxed">
                    {downloadNotice || 'Your D.A ROYAL XPRESS installer is downloading. Please check your Downloads folder.'}
                  </p>
                  <p className="text-xs text-emerald-300/90">
                    File: <code className="bg-emerald-900/60 px-1.5 py-0.5 rounded font-mono font-bold text-white">{backendInfo?.filename || currentPlatformMeta.filename}</code> ({formatFileSize(backendInfo?.size)}).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Download Failed Alert */}
          {downloadStatus === 'failed' && (
            <div className="p-4 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 shadow-lg animate-in fade-in duration-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <div>
                  <div className="font-bold text-sm text-red-100">Download failed. Please try again.</div>
                  <div className="text-[11px] text-red-300">A network interruption occurred. Click below to retry.</div>
                </div>
              </div>
              <button
                onClick={handleDownloadClick}
                className="px-3 py-1.5 bg-red-800 hover:bg-red-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Platform Unavailable Alert */}
          {downloadStatus === 'unavailable' && (
            <div className="p-4 rounded-xl bg-amber-950/80 border border-amber-500/50 text-amber-200 shadow-lg animate-in fade-in duration-200">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-sm text-amber-100">
                    The installer for this platform is currently unavailable. Please contact the administrator.
                  </div>
                  <div className="text-xs text-amber-300/90">
                    This runtime instance lacks the required platform SDK. To compile, run the build command shown below.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Selected Platform Detail Card */}
          <div className="bg-[#141b2a] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] uppercase font-mono text-amber-400 tracking-wider block">
                  Target Installation Package
                </span>
                <h4 className="text-base font-bold text-white font-heading mt-0.5">
                  {currentPlatformMeta.name}
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">{currentPlatformMeta.description}</p>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[11px] text-slate-400">Package Filename:</div>
                <div className="font-mono font-bold text-amber-300 text-xs bg-slate-900/80 px-2 py-1 rounded border border-slate-700/80 mt-0.5">
                  {currentPlatformMeta.filename}
                </div>
                {isAvailable && (
                  <div className="text-[10px] font-mono text-emerald-400 mt-1 font-semibold">
                    Size: {formatFileSize(backendInfo?.size)}
                  </div>
                )}
              </div>
            </div>

            {/* Platform Specifications Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-slate-300">
              <div className="bg-[#0f1422] p-3 rounded-lg border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Package Format</span>
                <span className="font-mono text-slate-200 mt-0.5 block">{currentPlatformMeta.format}</span>
              </div>
              <div className="bg-[#0f1422] p-3 rounded-lg border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">System Requirements</span>
                <span className="text-slate-200 mt-0.5 block">{currentPlatformMeta.minReq}</span>
              </div>
            </div>
          </div>

          {/* Installer Availability & Interactive Download Action Section */}
          <div className="bg-[#121724] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderDown className="w-4 h-4 text-amber-400" />
                <h5 className="font-bold text-sm text-slate-200">Installer Package Action</h5>
              </div>
              <span
                className={`text-[10px] px-2.5 py-1 rounded-full font-mono font-bold uppercase tracking-wider ${
                  isAvailable
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isAvailable ? 'Ready to download.' : 'Uncompiled in Container'}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {isAvailable
                ? `The verified ${currentPlatformMeta.name} installer is hosted and ready (${formatFileSize(backendInfo?.size)}). Clicking below initiates a direct browser download with Content-Disposition: attachment directly into your Downloads folder.`
                : `A verified installer for ${currentPlatformMeta.name} is not pre-packaged in this container. Click below to verify availability or review build instructions.`}
            </p>

            {/* Main Interactive Download Button Supporting All 5 Requested States */}
            <div>
              <button
                onClick={handleDownloadClick}
                disabled={downloadStatus === 'processing'}
                className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl font-extrabold text-sm shadow-xl transition-all cursor-pointer active:scale-98 ${
                  downloadStatus === 'processing'
                    ? 'bg-slate-700 text-slate-300 cursor-not-allowed opacity-75'
                    : downloadStatus === 'downloading'
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'
                    : downloadStatus === 'failed'
                    ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20'
                    : downloadStatus === 'unavailable'
                    ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-500/20'
                    : isAvailable
                    ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 shadow-amber-500/25'
                    : 'bg-slate-800 hover:bg-slate-750 text-amber-400 border border-amber-500/30 shadow-slate-900/40'
                }`}
              >
                {downloadStatus === 'processing' ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Preparing your installer...</span>
                  </>
                ) : downloadStatus === 'downloading' ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-white" />
                    <span>Download Started – Click to Download Again</span>
                  </>
                ) : downloadStatus === 'failed' ? (
                  <>
                    <RotateCcw className="w-5 h-5" />
                    <span>Download failed. Please try again.</span>
                  </>
                ) : downloadStatus === 'unavailable' ? (
                  <>
                    <AlertTriangle className="w-5 h-5" />
                    <span>The installer for this platform is currently unavailable. Please contact the administrator.</span>
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    <span>
                      {isAvailable
                        ? `DOWNLOAD & INSTALL (${formatFileSize(backendInfo?.size)})`
                        : `DOWNLOAD & INSTALL ${currentPlatformMeta.name.toUpperCase()}`}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Build command info for unavailable platforms */}
            {!isAvailable && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-mono text-amber-400 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    Production Packaging Command:
                  </span>
                  <span className="text-[10px] text-slate-500">Requires native platform toolchain</span>
                </div>
                <div className="bg-slate-950 p-2.5 rounded font-mono text-[11px] text-amber-300 border border-slate-800/80 overflow-x-auto select-all">
                  {currentPlatformMeta.buildCommand}
                </div>
              </div>
            )}
          </div>

          {/* Post-Download Installation & Security Instructions */}
          <div className="bg-[#141b2a] border border-slate-800 rounded-xl p-4 space-y-3">
            <h5 className="font-bold text-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Post-Download Running Instructions & Security Prompts</span>
            </h5>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-slate-300">
              <div className="bg-[#0f1422] p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                  1. Where to Find the File
                </span>
                <p className="leading-relaxed">
                  Open your device's <strong>Downloads</strong> folder or press <kbd className="bg-slate-800 px-1 py-0.5 rounded font-mono text-[10px] text-slate-200">Ctrl + J</kbd> (Windows/Chrome) or <kbd className="bg-slate-800 px-1 py-0.5 rounded font-mono text-[10px] text-slate-200">Cmd + Option + L</kbd> (Mac) to locate <code className="text-amber-300 font-mono">{currentPlatformMeta.filename}</code>.
                </p>
              </div>

              <div className="bg-[#0f1422] p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                  2. Security Prompt Handling
                </span>
                <p className="leading-relaxed">
                  {currentPlatformMeta.securityNote}
                </p>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 pt-1 flex items-center gap-1.5 border-t border-slate-800/80">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>
                All official packages are authored and maintained by <strong>{OFFICIAL_COMPANY_INFO.founder}</strong> for <strong>D.A ROYAL XPRESS</strong>.
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-4 border-t border-slate-800 bg-[#0c101a] flex items-center justify-between text-xs shrink-0">
          <div className="text-slate-400 text-[11px] flex items-center gap-2">
            <span>Official Portal:</span>
            <a
              href={OFFICIAL_COMPANY_INFO.website}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-amber-400/90 hover:underline flex items-center gap-1"
            >
              <span>d-a-royal-xpress-technology...run.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-lg text-xs transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
