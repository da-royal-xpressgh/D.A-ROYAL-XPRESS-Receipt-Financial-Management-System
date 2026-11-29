import React from 'react';
import { OFFICIAL_COMPANY_INFO, DEFAULT_BRAND_LOGO_SVG } from '../constants/company';

interface BrandLogoProps {
  logoUrl?: string;
  variant?: 'receipt' | 'header' | 'sidebar' | 'compact';
  className?: string;
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  variant = 'header',
  className = '',
  showTagline = true,
}) => {
  // If a custom logo was uploaded, use it; otherwise use the official royal crest vector
  const effectiveLogo = logoUrl && logoUrl.trim().length > 0 ? logoUrl : DEFAULT_BRAND_LOGO_SVG;

  if (variant === 'compact') {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#1c222d] to-[#0e1117] border border-[#d4af37]/40 flex items-center justify-center shadow-md">
          <span className="font-brand font-bold text-[#f5cf58] text-xs tracking-wider">D·A</span>
        </div>
        <div>
          <span className="font-brand font-bold text-sm tracking-wide text-slate-100">D.A ROYAL XPRESS</span>
        </div>
      </div>
    );
  }

  if (variant === 'receipt') {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        {logoUrl && logoUrl.trim().length > 0 ? (
          <img
            src={logoUrl}
            alt="D.A ROYAL XPRESS"
            className="max-h-20 max-w-[240px] object-contain mb-2"
          />
        ) : (
          <img
            src={DEFAULT_BRAND_LOGO_SVG}
            alt="D.A ROYAL XPRESS"
            className="h-16 w-auto object-contain mb-1"
          />
        )}
        <h1 className="font-brand font-extrabold text-2xl tracking-[0.18em] text-[#12151b] leading-tight">
          {OFFICIAL_COMPANY_INFO.companyName}
        </h1>
        {showTagline && (
          <p className="text-[11px] font-bold tracking-[0.25em] text-[#a88720] mt-0.5 uppercase">
            {OFFICIAL_COMPANY_INFO.tagline}
          </p>
        )}
        <p className="text-[9.5px] font-medium tracking-[0.18em] text-slate-500 mt-0.5">
          {OFFICIAL_COMPANY_INFO.motto}
        </p>
      </div>
    );
  }

  // Header and Sidebar variant
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {logoUrl && logoUrl.trim().length > 0 ? (
        <img
          src={logoUrl}
          alt="D.A ROYAL XPRESS"
          className="h-10 max-w-[140px] object-contain rounded"
        />
      ) : (
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#242c3d] via-[#161b26] to-[#0c0f17] border border-[#d4af37]/50 flex items-center justify-center shadow-lg shadow-[#d4af37]/5">
          <div className="text-center leading-none">
            <span className="font-brand font-black text-xs text-[#f5cf58] tracking-widest block">D·A</span>
            <span className="text-[7px] text-amber-200/70 tracking-tighter block font-mono">ROYAL</span>
          </div>
        </div>
      )}
      <div>
        <div className="flex items-center gap-2">
          <span className="font-brand font-bold text-base tracking-wider text-slate-100">
            D.A ROYAL XPRESS
          </span>
          <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 bg-[#d4af37]/15 text-[#f5cf58] border border-[#d4af37]/30 rounded">
            Enterprise
          </span>
        </div>
        {showTagline && (
          <p className="text-[9.5px] font-medium text-slate-400 tracking-wider">
            {OFFICIAL_COMPANY_INFO.tagline}
          </p>
        )}
      </div>
    </div>
  );
};
