import React from 'react';
import { WifiOff, AlertTriangle } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="alert"
      className="bg-amber-600 text-white px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center justify-between shadow-md sticky top-0 z-50 border-b border-amber-700 animate-in slide-in-from-top duration-300"
    >
      <div className="flex items-center gap-2 max-w-5xl mx-auto w-full">
        <WifiOff className="w-4 h-4 shrink-0 text-amber-200 animate-pulse" />
        <span className="font-semibold">Offline Mode Active:</span>
        <span className="text-amber-100 hidden sm:inline">
          You are currently disconnected. Existing cached records are readable, but an active network connection is required to record new transactions, register payments, or issue verified receipts.
        </span>
        <span className="text-amber-100 sm:hidden">
          Network required to record transactions or issue receipts.
        </span>
        <div className="ml-auto flex items-center gap-1.5 text-xs bg-amber-800/80 px-2 py-0.5 rounded text-amber-200">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Writes paused</span>
        </div>
      </div>
    </div>
  );
};
