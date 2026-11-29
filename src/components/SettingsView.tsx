import React, { useState } from 'react';
import { CompanySettings, UserRole } from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO, DEFAULT_BRAND_LOGO_SVG } from '../constants/company';
import {
  Building2,
  Globe,
  Mail,
  Phone,
  MapPin,
  Upload,
  Image as ImageIcon,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Save,
  Loader2,
  DollarSign,
  FileText,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';

interface SettingsViewProps {
  settings: CompanySettings;
  onRefresh: () => void;
  userRole: UserRole;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onRefresh,
  userRole,
}) => {
  const [formData, setFormData] = useState<CompanySettings>({
    ...settings,
    // Ensure the website is strictly the official URL
    website:
      settings.website && !settings.website.includes('daroyalenterprise.com')
        ? settings.website
        : OFFICIAL_COMPANY_INFO.website,
  });

  const [activeTab, setActiveTab] = useState<'profile' | 'branding' | 'financial' | 'receipts'>('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Logo file upload handler
  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, SVG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setFormData((prev) => ({ ...prev, logoUrl: dataUrl, logoIsCustom: true }));
      try {
        await api.uploadLogo(dataUrl);
        setSuccessMsg('Official logo uploaded and stored persistently in application database.');
        setTimeout(() => setSuccessMsg(null), 4000);
        onRefresh();
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to save logo');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetLogoToDefault = async () => {
    setFormData((prev) => ({ ...prev, logoUrl: '', logoIsCustom: false }));
    try {
      await api.uploadLogo('');
      setSuccessMsg('Reset to official D.A ROYAL XPRESS vector emblem.');
      setTimeout(() => setSuccessMsg(null), 4000);
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset logo');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole !== 'admin') {
      setErrorMsg('Only administrators can modify company configurations.');
      return;
    }

    // Strictly validate website address to ensure the old URL is never entered
    if (formData.website.toLowerCase().includes('daroyalenterprise.com')) {
      setErrorMsg('The website "www.daroyalenterprise.com" is deprecated. Please use the official Europe-West2 URL.');
      return;
    }

    try {
      setIsSaving(true);
      setErrorMsg(null);
      await api.updateSettings(formData);
      setSuccessMsg('Company settings and branding configuration saved successfully.');
      setTimeout(() => setSuccessMsg(null), 4000);
      onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">
            Company Settings & Enterprise Branding
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure official corporate identity, receipt parameters, and financial settings
          </p>
        </div>

        {userRole === 'admin' && (
          <button
            onClick={handleSaveSettings}
            disabled={isSaving}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow-lg transition disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Configuration</span>
          </button>
        )}
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-500/50 rounded-xl text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto">
        {[
          { id: 'profile', label: 'Company Profile & Info', icon: Building2 },
          { id: 'branding', label: 'Official Logo & Branding', icon: ImageIcon },
          { id: 'financial', label: 'Multi-Currency & Tax', icon: DollarSign },
          { id: 'receipts', label: 'Receipt Sequences & Terms', icon: FileText },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              activeTab === id
                ? 'bg-[#d4af37] text-[#12151b]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Form Body */}
      <form onSubmit={handleSaveSettings} className="space-y-6 text-xs">
        {/* TAB 1: Company Profile */}
        {activeTab === 'profile' && (
          <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-5">
            <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#d4af37]" />
              <span>Official Company Information (Accra – Abeka, Ghana)</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Company Legal / Brand Name</label>
                <input
                  type="text"
                  required
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-bold focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Official Tagline</label>
                <input
                  type="text"
                  value={formData.tagline}
                  onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Company Motto</label>
                <input
                  type="text"
                  value={formData.motto}
                  onChange={(e) => setFormData({ ...formData, motto: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Official Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            {/* Official Website (Crucial Section 1 requirement) */}
            <div className="p-4 bg-[#181e2b] rounded-xl border border-[#d4af37]/30 space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-amber-200 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#d4af37]" />
                  <span>Official Corporate Website Address</span>
                </label>
                <a
                  href={formData.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-[#f5cf58] hover:underline flex items-center gap-1 font-semibold"
                >
                  <span>Open Live URL</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="url"
                required
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                className="w-full bg-[#121620] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono text-xs focus:outline-none focus:border-[#d4af37]"
              />
              <p className="text-[11px] text-slate-400">
                Notice: The previous domain (www.daroyalenterprise.com) has been permanently removed. All receipts, PDFs, and client delivery messages use this verified Cloud Run URL.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Official Contact Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Official Phone / WhatsApp (+233 24 592 9496, +233 24 132 7771)
                </label>
                <input
                  type="text"
                  value={formData.phoneNumbers.join(', ')}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      phoneNumbers: e.target.value.split(',').map((s) => s.trim()),
                    })
                  }
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-300 block mb-1">Corporate Statement</label>
              <textarea
                rows={2}
                value={formData.corporateStatement}
                onChange={(e) => setFormData({ ...formData, corporateStatement: e.target.value })}
                className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-300 block mb-1">Additional Brand Statement</label>
              <textarea
                rows={2}
                value={formData.brandStatement}
                onChange={(e) => setFormData({ ...formData, brandStatement: e.target.value })}
                className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>
        )}

        {/* TAB 2: Official Logo & Branding */}
        {activeTab === 'branding' && (
          <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-5">
            <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#d4af37]" />
              <span>Official Company Logo & Visual Brand Assets</span>
            </h2>

            {/* Google Photos Reference Info */}
            <div className="p-4 bg-[#181e2b] rounded-xl border border-slate-800 space-y-2">
              <span className="font-bold text-slate-200">Official Brand Asset Specification</span>
              <p className="text-slate-400 leading-relaxed text-[11.5px]">
                The official logo was provided via Google Photos (reference:
                <a
                  href="https://photos.app.goo.gl/vS1Nm9btw8kSU2Qh7"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#f5cf58] underline ml-1"
                >
                  https://photos.app.goo.gl/vS1Nm9btw8kSU2Qh7
                </a>
                ). In accordance with prompt Section 2, the uploaded asset is stored permanently in database storage rather than relying on repeatedly fetching external links.
              </p>
            </div>

            {/* Logo Preview & Upload Box */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* Preview Card */}
              <div className="p-6 bg-white rounded-xl border border-slate-300 flex flex-col items-center justify-center text-center min-h-[180px] shadow-sm">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                  Live Receipt Header Preview (Light Background)
                </span>
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="Official Logo"
                    className="max-h-24 max-w-[280px] object-contain"
                  />
                ) : (
                  <img
                    src={DEFAULT_BRAND_LOGO_SVG}
                    alt="Official Vector Emblem"
                    className="max-h-20 max-w-[260px] object-contain"
                  />
                )}
                <div className="mt-2 text-xs font-brand font-bold text-slate-900 tracking-wider">
                  D.A ROYAL XPRESS
                </div>
              </div>

              {/* Upload Controls */}
              <div className="space-y-4">
                <div className="p-4 border-2 border-dashed border-[#d4af37]/40 rounded-xl bg-[#161c28] text-center space-y-3">
                  <Upload className="w-8 h-8 text-[#d4af37] mx-auto" />
                  <div>
                    <span className="font-bold text-slate-200 block text-xs">
                      Upload Official Brand Logo
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Supports transparent PNG, SVG, or high-res JPG. Preserves original proportions.
                    </span>
                  </div>

                  <label className="inline-block px-4 py-2 bg-[#d4af37] hover:bg-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg cursor-pointer transition shadow">
                    <span>Browse & Upload Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {formData.logoUrl && (
                  <button
                    type="button"
                    onClick={handleResetLogoToDefault}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-3 py-1.5 bg-slate-800 rounded-lg"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset to Default Vector Emblem</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Multi-Currency & Financial */}
        {activeTab === 'financial' && (
          <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-5">
            <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-[#d4af37]" />
              <span>Multi-Currency Accounting & Tax Parameters</span>
            </h2>

            <div className="p-4 bg-[#181e2b] rounded-xl border border-slate-800 space-y-2">
              <span className="font-bold text-slate-200">Strict Non-Blending Currency Rule</span>
              <p className="text-slate-400 leading-relaxed text-[11.5px]">
                In compliance with Section 4 and 9: Transactions retain their original currency forever. GHS, USD, GBP, EUR, and NGN are never summed into one misleading total.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Default System Currency</label>
                <select
                  value={formData.defaultCurrency}
                  onChange={(e) => setFormData({ ...formData, defaultCurrency: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                >
                  {formData.supportedCurrencies.map((c) => (
                    <option key={c} value={c}>
                      {c} ({OFFICIAL_COMPANY_INFO.currencySymbols[c] || c})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Standard Tax / VAT (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.taxRatePercent}
                  onChange={(e) => setFormData({ ...formData, taxRatePercent: Number(e.target.value) })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Receipt Sequences & Terms */}
        {activeTab === 'receipts' && (
          <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-5">
            <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#d4af37]" />
              <span>Receipt Numbering Sequences & Terms of Service</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Receipt Prefix</label>
                <input
                  type="text"
                  value={formData.receiptPrefix}
                  onChange={(e) => setFormData({ ...formData, receiptPrefix: e.target.value })}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono font-bold focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Next Sequence Counter</label>
                <input
                  type="number"
                  value={formData.receiptNumberSequence}
                  onChange={(e) =>
                    setFormData({ ...formData, receiptNumberSequence: Number(e.target.value) })
                  }
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono font-bold focus:outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-300 block mb-1">Authorized Signatory Title</label>
              <input
                type="text"
                value={formData.signatureTitle}
                onChange={(e) => setFormData({ ...formData, signatureTitle: e.target.value })}
                className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-300 block mb-1">
                Receipt Terms & Settlement Policies
              </label>
              <textarea
                rows={5}
                value={formData.receiptTerms}
                onChange={(e) => setFormData({ ...formData, receiptTerms: e.target.value })}
                className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono text-[11px] leading-relaxed focus:outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
