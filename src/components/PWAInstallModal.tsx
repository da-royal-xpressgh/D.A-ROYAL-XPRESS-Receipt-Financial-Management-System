import React, { useState } from 'react';
import { Download, Monitor, Smartphone, Apple, CheckCircle2, X, ExternalLink, ShieldCheck } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isStandalone, isIOS, isAndroid, promptInstall } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'prompt' | 'windows' | 'android' | 'ios'>(
    isIOS ? 'ios' : isAndroid ? 'android' : 'windows'
  );
  const [installSuccess, setInstallSuccess] = useState(false);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    const installed = await promptInstall();
    if (installed) {
      setInstallSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-amber-500/30 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl text-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/icons/pwa-192x192.png"
              alt="D.A ROYAL XPRESS Icon"
              className="w-10 h-10 rounded-xl shadow-md border border-amber-500/40"
            />
            <div>
              <h3 className="font-bold text-base text-slate-100 flex items-center gap-1.5">
                Install D.A ROYAL XPRESS
                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded font-mono font-medium">
                  v2.4 PWA
                </span>
              </h3>
              <p className="text-xs text-slate-400">Enterprise Receipt & Financial Management</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {isStandalone ? (
            <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-4 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h4 className="font-semibold text-emerald-300">Application Already Installed</h4>
              <p className="text-xs text-slate-300">
                You are currently running D.A ROYAL XPRESS in standalone app mode with instant desktop/mobile integration.
              </p>
            </div>
          ) : (
            <>
              {isInstallable && (
                <div className="bg-gradient-to-br from-amber-950/30 via-slate-850 to-slate-900 border border-amber-500/40 rounded-xl p-4 text-center space-y-3">
                  <div className="inline-flex p-3 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <Download className="w-6 h-6 animate-bounce" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-100 text-sm">Direct One-Click Installation</h4>
                    <p className="text-xs text-slate-300 mt-1">
                      Click below to install directly to your device home screen or application launcher.
                    </p>
                  </div>
                  <button
                    onClick={handleInstallClick}
                    disabled={installSuccess}
                    className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {installSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-slate-950" />
                        <span>Installed Successfully!</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Install Application Now</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Platform instructions tabs */}
              <div className="space-y-3 pt-2">
                <div className="flex rounded-lg bg-slate-800 p-1 gap-1 text-xs font-medium">
                  <button
                    onClick={() => setActiveTab('windows')}
                    className={`flex-1 py-1.5 px-2 rounded-md flex items-center justify-center gap-1.5 transition-colors ${
                      activeTab === 'windows'
                        ? 'bg-amber-500 text-slate-950 font-bold shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>PC / Mac</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('android')}
                    className={`flex-1 py-1.5 px-2 rounded-md flex items-center justify-center gap-1.5 transition-colors ${
                      activeTab === 'android'
                        ? 'bg-amber-500 text-slate-950 font-bold shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Android</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('ios')}
                    className={`flex-1 py-1.5 px-2 rounded-md flex items-center justify-center gap-1.5 transition-colors ${
                      activeTab === 'ios'
                        ? 'bg-amber-500 text-slate-950 font-bold shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Apple className="w-3.5 h-3.5" />
                    <span>iPhone / iPad</span>
                  </button>
                </div>

                {/* Tab content */}
                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 text-xs text-slate-300 space-y-2.5">
                  {activeTab === 'windows' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-200">How to install on Windows PC / macOS (Chrome, Edge, Brave):</p>
                      <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                        <li>Look at the right side of the browser address bar (URL bar).</li>
                        <li>
                          Click the <span className="text-amber-400 font-semibold">Install icon</span> (computer screen with down arrow).
                        </li>
                        <li>Click <span className="font-semibold text-white">"Install"</span> when prompted.</li>
                        <li>D.A ROYAL XPRESS will launch in its own standalone window with taskbar & desktop shortcuts.</li>
                      </ol>
                    </div>
                  )}

                  {activeTab === 'android' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-200">How to install on Android (Chrome / Samsung Internet):</p>
                      <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                        <li>Tap the <span className="text-amber-400 font-semibold">three dots menu (⋮)</span> in the top-right corner of Chrome.</li>
                        <li>Select <span className="font-semibold text-white">"Install app"</span> or <span className="font-semibold text-white">"Add to Home screen"</span>.</li>
                        <li>Confirm by tapping <span className="font-semibold text-white">"Install"</span>.</li>
                        <li>The official D.A ROYAL XPRESS app icon will be added to your home screen and app drawer.</li>
                      </ol>
                    </div>
                  )}

                  {activeTab === 'ios' && (
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-200">How to install on iPhone & iPad (Safari):</p>
                      <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                        <li>
                          Open this website in <span className="font-semibold text-white">Apple Safari</span>.
                        </li>
                        <li>
                          Tap the <span className="text-amber-400 font-semibold">Share button</span> (the square icon with an arrow pointing up at the bottom of the screen).
                        </li>
                        <li>Scroll down and tap <span className="font-semibold text-white">"Add to Home Screen"</span>.</li>
                        <li>Tap <span className="font-semibold text-white">"Add"</span> in the upper-right corner.</li>
                        <li>Open the app directly from your home screen as a standalone application.</li>
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Value props */}
          <div className="border-t border-slate-800 pt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Full-screen workstation</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Instant startup caching</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Hardware accelerated UI</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Verified TLS & Security</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/80 flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono text-[10px] text-slate-500">Standalone App Integration</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
