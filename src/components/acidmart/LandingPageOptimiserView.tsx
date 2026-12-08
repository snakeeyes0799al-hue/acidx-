import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Globe, Info, Upload } from 'lucide-react';
import { api } from '../../services/api';
import type { LandingPageAuditResult, Product } from '../../types/acidmart';

interface LandingPageOptimiserViewProps {
  products: Product[];
}

export default function LandingPageOptimiserView({ products }: LandingPageOptimiserViewProps) {
  const lead = products[0];
  const [form, setForm] = useState({
    product_id: lead ? String(lead.id) : '',
    page_url: lead ? lead.product_url : 'https://acidmart.example.com/products/acid-01',
    attempt_live_fetch: false,
    manual_title: lead ? lead.name : '',
    manual_description: lead ? lead.description : '',
    manual_price_text: lead ? `$${lead.selling_price.toFixed(2)}` : '$125.00',
    cta_text: 'SHOP NOW',
    image_count: lead ? String(lead.images.length || 2) : '2',
    has_size_guide: true,
    has_reviews: false,
    has_shipping_info: true,
  });
  const [dataUrl, setDataUrl] = useState('');
  const [filename, setFilename] = useState('');
  const [audit, setAudit] = useState<LandingPageAuditResult | null>(null);
  const [history, setHistory] = useState<Array<{ id: number; manual_title: string; page_url: string; conversion_score: number; fetch_status: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const loadHistory = async () => {
    try {
      setHistory(await api.get('/api/landing-page'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => setDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const applyCatalogProduct = (pid: string) => {
    const p = products.find((x) => String(x.id) === pid);
    if (!p) {
      setForm((prev) => ({ ...prev, product_id: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      product_id: pid,
      page_url: p.product_url || prev.page_url,
      manual_title: p.name,
      manual_description: p.description,
      manual_price_text: `$${p.selling_price.toFixed(2)}`,
      image_count: String(p.images.length || 1),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr('');
    try {
      const res = await api.post<{ audit: LandingPageAuditResult }>('/api/landing-page/analyse', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
        image_count: Number(form.image_count || 0),
        dataUrl: dataUrl || undefined,
        filename: filename || undefined,
      });
      setAudit(res.audit);
      await loadHistory();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Landing page analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Fourthwall Product Page Audit · Honest Live Fetch Status
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Landing Page Optimiser</h1>
        <p className="text-sm text-[#888888] mt-1">
          Evaluate Fourthwall product titles, copy clarity, image ordering, sizing trust signals, and mobile purchase readiness.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Catalog Garment</label>
            <select
              value={form.product_id}
              onChange={(e) => applyCatalogProduct(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              <option value="">Manual Entry</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Fourthwall Product URL</label>
            <input
              type="url"
              value={form.page_url}
              onChange={(e) => setForm({ ...form, page_url: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Upload Page Screenshot (Optional)</label>
            <label className="flex items-center gap-2 px-3 py-2 text-xs bg-[#101010] border border-[#2A2A2A] rounded cursor-pointer truncate">
              <Upload className="w-3.5 h-3.5 text-[#B6FF00] shrink-0" />
              <span className="truncate">{filename || 'Choose PNG / JPG'}</span>
              <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleFile} className="hidden" />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Page Product Title</label>
            <input
              value={form.manual_title}
              onChange={(e) => setForm({ ...form, manual_title: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Displayed Price</label>
            <input
              value={form.manual_price_text}
              onChange={(e) => setForm({ ...form, manual_price_text: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Visible CTA Button Label</label>
            <input
              value={form.cta_text}
              onChange={(e) => setForm({ ...form, cta_text: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-7">
            <label className="block text-[11px] text-[#888888] mb-1">Product Description Copy</label>
            <textarea
              rows={3}
              value={form.manual_description}
              onChange={(e) => setForm({ ...form, manual_description: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div className="lg:col-span-5 space-y-2 text-xs pt-5">
            <label className="flex items-center gap-2 text-[#CCCCCC] cursor-pointer">
              <input
                type="checkbox"
                checked={form.attempt_live_fetch}
                onChange={(e) => setForm({ ...form, attempt_live_fetch: e.target.checked })}
              />
              Attempt public URL HTML check (honestly reports unavailable if unreachable)
            </label>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-1.5 text-[#CCCCCC]">
                <input
                  type="checkbox"
                  checked={form.has_size_guide}
                  onChange={(e) => setForm({ ...form, has_size_guide: e.target.checked })}
                /> Size Guide
              </label>
              <label className="flex items-center gap-1.5 text-[#CCCCCC]">
                <input
                  type="checkbox"
                  checked={form.has_reviews}
                  onChange={(e) => setForm({ ...form, has_reviews: e.target.checked })}
                /> Buyer Reviews
              </label>
              <label className="flex items-center gap-1.5 text-[#CCCCCC]">
                <input
                  type="checkbox"
                  checked={form.has_shipping_info}
                  onChange={(e) => setForm({ ...form, has_shipping_info: e.target.checked })}
                /> Shipping Clarity
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
        >
          <Globe className="w-3.5 h-3.5" /> {loading ? 'Analysing Page...' : 'Audit Landing Page'}
        </button>
      </form>

      {audit && (
        <div className="space-y-5">
          <div className="p-3.5 bg-[#101820] border border-[#243B4A] rounded flex items-center gap-2.5 text-xs text-[#93C5FD]">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              <strong>Live Inspection Status ({audit.fetch_status}):</strong> {audit.fetch_note}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Conversion-Readiness</h2>
                <span className="font-mono text-2xl font-bold text-[#B6FF00] tabular-nums">
                  {audit.conversion_score}/100
                </span>
              </div>
              <div className="divide-y divide-[#222222] text-xs">
                {audit.evaluations.map((ev) => (
                  <div key={ev.criterion} className="py-2 space-y-0.5">
                    <div className="flex justify-between font-semibold text-white">
                      <span>{ev.criterion}</span>
                      <span className="font-mono text-[#B6FF00] tabular-nums">{ev.score}/{ev.max}</span>
                    </div>
                    <p className="text-[#888888]">{ev.finding}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 space-y-4 text-xs">
              <div>
                <p className="font-mono text-[10px] uppercase text-[#B6FF00] mb-1">Optimised Product Title</p>
                <p className="p-2.5 bg-[#101010] border border-[#242424] rounded text-white font-semibold">
                  {audit.optimised_title}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-[#B6FF00] mb-1">Improved Product Description</p>
                <pre className="p-3 bg-[#101010] border border-[#242424] rounded text-[#CCCCCC] whitespace-pre-wrap font-sans">
                  {audit.optimised_description}
                </pre>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#888888] mb-1">Suggested Photo Sequence</p>
                  <ul className="space-y-1 text-[#CCCCCC] list-disc pl-4">
                    {audit.suggested_image_order.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#888888] mb-1">Priority Fixes</p>
                  <ul className="space-y-1 text-[#FCD34D] list-disc pl-4">
                    {audit.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-4 text-xs text-[#888888] font-mono">
          Saved page audits: {history.length} · Latest: {history[0].manual_title || history[0].page_url} ({history[0].conversion_score}/100)
        </div>
      )}
    </div>
  );
}
