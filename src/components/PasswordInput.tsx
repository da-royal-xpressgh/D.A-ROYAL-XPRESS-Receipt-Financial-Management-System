import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  inputClassName?: string;
  containerClassName?: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  inputClassName = '',
  containerClassName = '',
  className = '',
  disabled,
  ...props
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className={`relative w-full ${containerClassName}`}>
      <input
        {...props}
        disabled={disabled}
        type={visible ? 'text' : 'password'}
        className={`w-full bg-[#181e2b] border border-slate-700 rounded-lg pl-3.5 pr-11 py-2.5 text-sm sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37]/40 transition-colors disabled:opacity-50 ${className} ${inputClassName}`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        disabled={disabled}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex items-center justify-center w-11 text-slate-400 hover:text-[#f5cf58] focus:outline-none focus-visible:text-[#f5cf58] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {visible ? (
          <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};
