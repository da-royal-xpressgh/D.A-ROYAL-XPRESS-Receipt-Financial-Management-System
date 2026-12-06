import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  users: User[];
  formatUserRole: (role?: string) => string;
  onSwitchUserLocal: (user: User) => Promise<void> | void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users,
  formatUserRole,
  onSwitchUserLocal,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedUserId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="darx-operator-switch-title"
    >
      <div className="relative w-full max-w-md bg-[#121620] border border-[#d4af37]/40 rounded-2xl shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-[#161c28] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1f2636] to-[#111520] border border-[#d4af37]/50 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#f5cf58]" />
            </div>
            <div className="min-w-0">
              <h3
                id="darx-operator-switch-title"
                className="font-brand font-bold text-sm sm:text-base text-slate-100 truncate"
              >
                Switch Active Operator
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Local Fallback Session Selector
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close operator switch modal"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto">
          <p className="text-xs text-slate-300 leading-relaxed">
            Select a verified staff profile to operate under. All receipts, transactions, and audit logs are attributed to the active operator.
          </p>

          <div className="space-y-2">
            {users
              .filter((u) => u.active)
              .map((u) => {
                const isCurrent = currentUser?.id === u.id;
                const isBusy = selectedUserId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setSelectedUserId(u.id);
                      await onSwitchUserLocal(u);
                    }}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                      isCurrent
                        ? 'bg-[#1c2436] border-[#d4af37] shadow-md'
                        : 'bg-[#151a26] border-slate-800 hover:bg-[#1b2130] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                          u.role === 'admin'
                            ? 'bg-gradient-to-br from-[#d4af37] to-[#b38f24] text-slate-900'
                            : 'bg-slate-800 text-slate-200 border border-slate-700'
                        }`}
                      >
                        {u.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-100 truncate">
                          {u.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono truncate">
                          {u.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[11px] font-semibold text-[#f5cf58]">
                        {formatUserRole(u.role)}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Active Now
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
};
