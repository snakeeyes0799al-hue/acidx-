import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Trash2, Upload, Edit3, Check, X } from 'lucide-react';
import { api, fileToDataUrl } from '../../services/api';
import SafeEditorialImage from '../SafeEditorialImage';
import type { Product } from '../../types/acidmart';

interface ProductLibraryViewProps {
  products: Product[];
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM = {
  name: '',
  description: '',
  selling_price: '95',
  production_cost: '28',
  product_url: 'https://acidmart.example.com/products/',
  available_sizes: 'S, M, L, XL',
  clothing_type: 'Hoodie',
  category: 'Core Drop',
  tags: 'heavyweight,streetwear',
};

export default function ProductLibraryView({ products, onRefresh }: ProductLibraryViewProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [viewTypeByProduct, setViewTypeByProduct] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const computedMargin = (() => {
    const sp = Number(form.selling_price || 0);
    const pc = Number(form.production_cost || 0);
    if (sp <= 0) return '0.0%';
    return `${(((sp - pc) / sp) * 100).toFixed(1)}%`;
  })();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        ...form,
        selling_price: Number(form.selling_price || 0),
        production_cost: Number(form.production_cost || 0),
      };
      if (editingId) {
        await api.put(`/api/products/${editingId}`, payload);
        setMessage('Product record updated.');
        setEditingId(null);
      } else {
        await api.post('/api/products', payload);
        setMessage('New ACIDMART product created.');
      }
      setForm(EMPTY_FORM);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      description: p.description,
      selling_price: String(p.selling_price),
      production_cost: String(p.production_cost),
      product_url: p.product_url,
      available_sizes: p.available_sizes,
      clothing_type: p.clothing_type,
      category: p.category,
      tags: p.tags,
    });
  };

  const handleDelete = async (id: number) => {
    setBusy(true);
    setError('');
    try {
      await api.del(`/api/products/${id}`);
      await onRefresh();
      setMessage('Product deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadImage = async (productId: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const dataUrl = await fileToDataUrl(file);
      const view_type = viewTypeByProduct[productId] || 'front';
      await api.post(`/api/products/${productId}/images`, {
        dataUrl,
        filename: file.name,
        view_type,
      });
      await onRefresh();
      setMessage(`Uploaded untouched ${view_type} photo for product #${productId}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Artwork Integrity Enforced · JPG / PNG / WEBP
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">ACIDMART Product Library</h1>
        <p className="text-sm text-[#888888] mt-1">
          Upload front, back, and close-up garment photographs. Original clothing logos, prints, and colors remain untouched across all studios.
        </p>
      </div>

      {error && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{error}</div>}
      {message && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{message}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              {editingId ? 'Edit Product Record' : 'Add Product Record'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className="text-xs text-[#888888] hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Product Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. ACID-04 Heavyweight Zip Hoodie"
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Clothing Type</label>
              <input
                value={form.clothing_type}
                onChange={(e) => setForm({ ...form, clothing_type: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Price ($)</label>
              <input
                type="number"
                step="0.01"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                className="w-full px-2.5 py-2 text-sm font-mono border rounded tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Cost ($)</label>
              <input
                type="number"
                step="0.01"
                value={form.production_cost}
                onChange={(e) => setForm({ ...form, production_cost: e.target.value })}
                className="w-full px-2.5 py-2 text-sm font-mono border rounded tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Margin</label>
              <div className="px-2.5 py-2 text-sm font-mono bg-[#0B0B0B] border border-[#242424] rounded text-[#B6FF00] tabular-nums">
                {computedMargin}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Available Sizes</label>
            <input
              value={form.available_sizes}
              onChange={(e) => setForm({ ...form, available_sizes: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Product URL</label>
            <input
              value={form.product_url}
              onChange={(e) => setForm({ ...form, product_url: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Tags (comma separated)</label>
            <input
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Fabric gsm, fit profile, print finish..."
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'Save Changes' : 'Create Product'}
          </button>
        </form>

        <div className="xl:col-span-2 space-y-4">
          {products.map((p) => {
            const primaryImg = p.images?.[0]?.file_path || '';
            return (
              <div key={p.id} className="bg-[#151515] border border-[#242424] rounded p-5">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="w-full md:w-44 h-44 shrink-0 bg-[#0B0B0B] border border-[#242424] rounded overflow-hidden">
                    <SafeEditorialImage src={primaryImg} alt={p.name} className="w-full h-full object-cover" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] uppercase tracking-wider text-[#B6FF00]">
                          {p.category} · {p.clothing_type}
                        </p>
                        <h3 className="text-lg font-bold text-white">{p.name}</h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(p)}
                          aria-label={`Edit ${p.name}`}
                          className="p-2 bg-[#0B0B0B] border border-[#2A2A2A] text-[#CCCCCC] hover:text-white rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-2 bg-[#0B0B0B] border border-[#2A2A2A] text-[#CCCCCC] hover:text-[#FCA5A5] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-[#CCCCCC]">{p.description || 'No description saved.'}</p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#242424] font-mono text-xs">
                      <div>
                        <span className="block text-[#888888]">Price</span>
                        <span className="text-white font-bold tabular-nums">${Number(p.selling_price).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="block text-[#888888]">Cost</span>
                        <span className="text-white tabular-nums">${Number(p.production_cost).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="block text-[#888888]">Margin</span>
                        <span className="text-[#B6FF00] font-bold tabular-nums">{Number(p.profit_margin).toFixed(1)}%</span>
                      </div>
                      <div>
                        <span className="block text-[#888888]">Sizes</span>
                        <span className="text-white">{p.available_sizes}</span>
                      </div>
                    </div>

                    <div className="pt-3 flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Select photo view for ${p.name}`}
                        value={viewTypeByProduct[p.id] || 'front'}
                        onChange={(e) =>
                          setViewTypeByProduct({ ...viewTypeByProduct, [p.id]: e.target.value })
                        }
                        className="px-2.5 py-1.5 text-xs border rounded"
                      >
                        <option value="front">Front View</option>
                        <option value="back">Back View</option>
                        <option value="close-up">Close-Up View</option>
                        <option value="lifestyle">Lifestyle Fit</option>
                      </select>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B0B0B] border border-[#2E2E2E] hover:border-[#B6FF00] text-xs font-medium text-white rounded cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#B6FF00]" />
                        Upload Artwork Photo
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => void handleUploadImage(p.id, e)}
                        />
                      </label>

                      <span className="font-mono text-[11px] text-[#888888]">
                        {p.images.length} saved asset{p.images.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    {p.images.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        {p.images.map((img) => (
                          <div
                            key={img.id}
                            className="flex items-center gap-2 bg-[#0B0B0B] border border-[#242424] rounded px-2 py-1"
                          >
                            <img
                              src={img.file_path}
                              alt={img.view_type}
                              className="w-7 h-7 object-cover rounded-sm"
                            />
                            <span className="font-mono text-[10px] uppercase text-[#CCCCCC]">
                              {img.view_type}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
