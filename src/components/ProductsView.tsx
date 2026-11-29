import React, { useState } from 'react';
import { ProductItem, ServiceCategory, CompanySettings } from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import {
  Briefcase,
  Search,
  Plus,
  Edit2,
  CheckCircle,
  XCircle,
  Tag,
  DollarSign,
  Layers,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

interface ProductsViewProps {
  products: ProductItem[];
  settings: CompanySettings;
  onRefresh: () => void;
  userRole: string;
}

const CATEGORIES: ServiceCategory[] = [
  'AI and Technology Training',
  'Mobile App Development',
  'Graphic Design and Branding',
  'Printing Services',
  'Plaques and Framing',
  'Web Development and Digital Solutions',
  'Custom Services',
];

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  settings,
  onRefresh,
  userRole,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState<ServiceCategory>('AI and Technology Training');
  const [formUnitPrice, setFormUnitPrice] = useState<string>('');
  const [formCurrency, setFormCurrency] = useState<string>('GHS');
  const [formUnit, setFormUnit] = useState('Service / Project');
  const [formCostPrice, setFormCostPrice] = useState<string>('');
  const [formActive, setFormActive] = useState(true);

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const openAddModal = () => {
    setEditingProduct(null);
    setFormName('');
    setFormDescription('');
    setFormCategory('AI and Technology Training');
    setFormUnitPrice('');
    setFormCurrency(settings.defaultCurrency || 'GHS');
    setFormUnit('Service / Project');
    setFormCostPrice('');
    setFormActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (product: ProductItem) => {
    setEditingProduct(product);
    setFormName(product.name);
    setFormDescription(product.description || '');
    setFormCategory(product.category);
    setFormUnitPrice(String(product.unitPrice));
    setFormCurrency(product.currency);
    setFormUnit(product.unit || 'Unit');
    setFormCostPrice(product.costPrice !== undefined ? String(product.costPrice) : '');
    setFormActive(product.active);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formUnitPrice) {
      setFormError('Service name and unit price are required.');
      return;
    }

    try {
      setIsSaving(true);
      setFormError(null);

      const payload = {
        name: formName.trim(),
        description: formDescription.trim(),
        category: formCategory,
        unitPrice: Number(formUnitPrice),
        currency: formCurrency,
        unit: formUnit.trim(),
        costPrice: formCostPrice ? Number(formCostPrice) : undefined,
        active: formActive,
      };

      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
      } else {
        await api.createProduct(payload);
      }

      onRefresh();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save product/service');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleProductActive = async (p: ProductItem) => {
    try {
      await api.updateProduct(p.id, { active: !p.active });
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">
            Products & Services Catalogue
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Standard service offerings across all 6 D.A ROYAL XPRESS technology and design sectors
          </p>
        </div>

        {userRole !== 'staff' && (
          <button
            onClick={openAddModal}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Service / Product</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search service name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
          />
        </div>

        <div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
          >
            <option value="all">All Service Sectors</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredProducts.map((p) => {
          const sym = OFFICIAL_COMPANY_INFO.currencySymbols[p.currency] || p.currency;
          return (
            <div
              key={p.id}
              className={`bg-[#141824] border rounded-xl p-5 flex flex-col justify-between transition hover:border-[#d4af37]/40 ${
                p.active ? 'border-slate-800' : 'border-red-950/40 opacity-70'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400/90 px-2 py-0.5 bg-amber-950/50 rounded border border-amber-800/40">
                    {p.category}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                      p.active
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {p.active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <h3 className="font-bold text-sm text-slate-100 leading-snug">{p.name}</h3>
                <p className="text-[11.5px] text-slate-400 leading-relaxed line-clamp-3">
                  {p.description}
                </p>
              </div>

              <div className="pt-4 mt-3 border-t border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-400">Standard Price ({p.unit})</div>
                  <div className="font-mono text-base font-bold text-amber-200">
                    {sym} {p.unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                {userRole !== 'staff' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleProductActive(p)}
                      className="p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded hover:bg-slate-700 transition"
                      title={p.active ? 'Deactivate' : 'Activate'}
                    >
                      {p.active ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-slate-500" />
                      )}
                    </button>
                    <button
                      onClick={() => openEditModal(p)}
                      className="p-1.5 text-slate-400 hover:text-[#f5cf58] bg-slate-800 rounded hover:bg-slate-700 transition"
                      title="Edit Service"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100">
                {editingProduct ? 'Edit Catalogue Item' : 'New Product / Service Entry'}
              </span>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Item / Service Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Master AI Tools & Platforms Masterclass"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Service Category</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as ServiceCategory)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Unit Price *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="1500.00"
                    value={formUnitPrice}
                    onChange={(e) => setFormUnitPrice(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Currency</label>
                  <select
                    value={formCurrency}
                    onChange={(e) => setFormCurrency(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                  >
                    {settings.supportedCurrencies.map((cur) => (
                      <option key={cur} value={cur}>
                        {cur} ({OFFICIAL_COMPANY_INFO.currencySymbols[cur] || cur})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Unit of Measurement</label>
                  <input
                    type="text"
                    placeholder="e.g. Project, Seat, 1,000 Copies"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Optional Cost Price</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 400.00"
                    value={formCostPrice}
                    onChange={(e) => setFormCostPrice(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Description & Scope</label>
                <textarea
                  rows={3}
                  placeholder="Detailed deliverables, duration, syllabus, or technical specs..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="prodActive"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-[#d4af37] focus:ring-0"
                />
                <label htmlFor="prodActive" className="text-slate-300 font-medium">
                  Service is available and active in catalogue
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  <span>{editingProduct ? 'Update Catalogue Item' : 'Add to Catalogue'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
