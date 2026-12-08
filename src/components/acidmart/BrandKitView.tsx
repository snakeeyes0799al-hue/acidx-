import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Copy, Link2, Upload } from 'lucide-react';
import { api, fileToDataUrl } from '../../services/api';
import type { BrandKit, Product } from '../../types/acidmart';

interface BrandKitViewProps {
  brandKit: BrandKit | null;
  products: Product[];
  onRefresh: () => Promise<void>;
}

export default function BrandKitView({ brandKit, products, onRefresh }: BrandKitViewProps) {
  const [form, setForm] = useState({
    brand_name: 'ACIDMART',
    primary_color: '#B6FF00',
    secondary_color: '#151515',
    brand_fonts: 'Archivo, Plus Jakarta Sans',
    brand_voice: 'Bold, architectural independent streetwear',
    brand_description: '',
    website_url: 'https://acidmart.example.com',
    default_cta: 'SHOP NOW',
    default_language: 'English',
    instagram: '',
    tiktok: '',
    youtube: '',
    pinterest: '',
    analytics_ga_id: '',
    google_ads_conversion_id: '',
    meta_pixel_id: '',
    utm_source: 'instagram',
    utm_medium: 'paid_social',
    utm_campaign: 'drop_01',
    utm_content: 'creative_a',
  });

  const [selectedUtmBase, setSelectedUtmBase] = useState('https://acidmart.example.com');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [copiedUtm, setCopiedUtm] = useState(false);

  useEffect(() => {
    if (!brandKit) return;
    setForm({
      brand_name: brandKit.brand_name || 'ACIDMART',
      primary_color: brandKit.primary_color || '#B6FF00',
      secondary_color: brandKit.secondary_color || '#151515',
      brand_fonts: brandKit.brand_fonts || 'Archivo, Plus Jakarta Sans',
      brand_voice: brandKit.brand_voice || '',
      brand_description: brandKit.brand_description || '',
      website_url: brandKit.website_url || '',
      default_cta: brandKit.default_cta || 'SHOP NOW',
      default_language: brandKit.default_language || 'English',
      instagram: brandKit.social_urls?.instagram || '',
      tiktok: brandKit.social_urls?.tiktok || '',
      youtube: brandKit.social_urls?.youtube || '',
      pinterest: brandKit.social_urls?.pinterest || '',
      analytics_ga_id: brandKit.analytics_ga_id || '',
      google_ads_conversion_id: brandKit.google_ads_conversion_id || '',
      meta_pixel_id: brandKit.meta_pixel_id || '',
      utm_source: brandKit.utm_defaults?.utm_source || 'instagram',
      utm_medium: brandKit.utm_defaults?.utm_medium || 'paid_social',
      utm_campaign: brandKit.utm_defaults?.utm_campaign || 'drop_01',
      utm_content: 'creative_a',
    });
    if (brandKit.website_url) {
      setSelectedUtmBase(brandKit.website_url);
    }
  }, [brandKit]);

  const builtUtmUrl = (() => {
    try {
      const u = new URL(selectedUtmBase || 'https://acidmart.example.com');
      if (form.utm_source) u.searchParams.set('utm_source', form.utm_source);
      if (form.utm_medium) u.searchParams.set('utm_medium', form.utm_medium);
      if (form.utm_campaign) u.searchParams.set('utm_campaign', form.utm_campaign);
      if (form.utm_content) u.searchParams.set('utm_content', form.utm_content);
      return u.toString();
    } catch {
      return `${selectedUtmBase}?utm_source=${encodeURIComponent(form.utm_source)}&utm_medium=${encodeURIComponent(form.utm_medium)}&utm_campaign=${encodeURIComponent(form.utm_campaign)}`;
    }
  })();

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await api.put('/api/brand-kit', {
        brand_name: form.brand_name,
        primary_color: form.primary_color,
        secondary_color: form.secondary_color,
        brand_fonts: form.brand_fonts,
        brand_voice: form.brand_voice,
        brand_description: form.brand_description,
        website_url: form.website_url,
        default_cta: form.default_cta,
        default_language: form.default_language,
        social_urls: {
          instagram: form.instagram,
          tiktok: form.tiktok,
          youtube: form.youtube,
          pinterest: form.pinterest,
        },
        analytics_ga_id: form.analytics_ga_id,
        google_ads_conversion_id: form.google_ads_conversion_id,
        meta_pixel_id: form.meta_pixel_id,
        utm_defaults: {
          utm_source: form.utm_source,
          utm_medium: form.utm_medium,
          utm_campaign: form.utm_campaign,
        },
      });
      await onRefresh();
      setMsg('Brand Kit & UTM defaults synced across all ad studios.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save Brand Kit.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      const dataUrl = await fileToDataUrl(file);
      await api.post('/api/brand-kit/logo', { dataUrl, filename: file.name });
      await onRefresh();
      setMsg('Brand logo updated.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Logo upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const copyUtm = async () => {
    await navigator.clipboard.writeText(builtUtmUrl);
    setCopiedUtm(true);
    setTimeout(() => setCopiedUtm(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Central Identity & Attribution
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Brand Kit & Website UTM Studio</h1>
        <p className="text-sm text-[#888888] mt-1">
          Saved colors, fonts, voice, logo, and CTAs flow automatically into every Copywriter, Image, Video, and Lab generator.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <h2 className="text-base font-bold text-white">Core Brand Identity</h2>

          <div className="flex items-center gap-4 pb-3 border-b border-[#242424]">
            <div className="w-16 h-16 bg-[#0B0B0B] border border-[#2A2A2A] rounded flex items-center justify-center overflow-hidden">
              {brandKit?.logo_path ? (
                <img src={brandKit.logo_path} alt="Brand Logo" className="w-full h-full object-contain" />
              ) : (
                <span className="font-display font-extrabold text-xs text-[#B6FF00]">ACID</span>
              )}
            </div>
            <div>
              <label className="inline-flex items-center gap-2 px-3 py-2 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs font-medium text-white rounded cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#B6FF00]" />
                Upload Brand Logo
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleLogoUpload(e)}
                />
              </label>
              <p className="text-[11px] text-[#888888] mt-1">Transparent PNG or high-contrast square mark</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Brand Name</label>
              <input
                value={form.brand_name}
                onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Default CTA</label>
              <input
                value={form.default_cta}
                onChange={(e) => setForm({ ...form, default_cta: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Primary Accent Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.primary_color}
                  onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                  className="w-10 h-9 p-0.5 bg-[#0B0B0B] border rounded cursor-pointer"
                />
                <input
                  value={form.primary_color}
                  onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs font-mono border rounded"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Secondary Surface Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.secondary_color}
                  onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                  className="w-10 h-9 p-0.5 bg-[#0B0B0B] border rounded cursor-pointer"
                />
                <input
                  value={form.secondary_color}
                  onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs font-mono border rounded"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Brand Fonts</label>
              <input
                value={form.brand_fonts}
                onChange={(e) => setForm({ ...form, brand_fonts: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Default Ad Language</label>
              <input
                value={form.default_language}
                onChange={(e) => setForm({ ...form, default_language: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Brand Voice</label>
            <input
              value={form.brand_voice}
              onChange={(e) => setForm({ ...form, brand_voice: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Brand Description</label>
            <textarea
              rows={2}
              value={form.brand_description}
              onChange={(e) => setForm({ ...form, brand_description: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Store Website URL</label>
              <input
                value={form.website_url}
                onChange={(e) => setForm({ ...form, website_url: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Instagram URL</label>
              <input
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                placeholder="https://instagram.com/acidmart"
                className="w-full px-3 py-2 text-xs font-mono border rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-[#888888] mb-1">TikTok</label>
              <input
                value={form.tiktok}
                onChange={(e) => setForm({ ...form, tiktok: e.target.value })}
                className="w-full px-2.5 py-2 text-xs font-mono border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">YouTube</label>
              <input
                value={form.youtube}
                onChange={(e) => setForm({ ...form, youtube: e.target.value })}
                className="w-full px-2.5 py-2 text-xs font-mono border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Pinterest</label>
              <input
                value={form.pinterest}
                onChange={(e) => setForm({ ...form, pinterest: e.target.value })}
                className="w-full px-2.5 py-2 text-xs font-mono border rounded"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#B6FF00]" />
              <h2 className="text-base font-bold text-white">Website & UTM Tracking Manager</h2>
            </div>

            <div>
              <label className="block text-xs text-[#888888] mb-1">Quick-Select Store or Product Page</label>
              <select
                value={selectedUtmBase}
                onChange={(e) => setSelectedUtmBase(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border rounded"
              >
                <option value={form.website_url || 'https://acidmart.example.com'}>
                  Storefront — {form.website_url || 'https://acidmart.example.com'}
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.product_url || form.website_url}>
                    {p.name} — {p.product_url || form.website_url}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#888888] mb-1">utm_source</label>
                <input
                  value={form.utm_source}
                  onChange={(e) => setForm({ ...form, utm_source: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border rounded"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1">utm_medium</label>
                <input
                  value={form.utm_medium}
                  onChange={(e) => setForm({ ...form, utm_medium: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border rounded"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1">utm_campaign</label>
                <input
                  value={form.utm_campaign}
                  onChange={(e) => setForm({ ...form, utm_campaign: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border rounded"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1">utm_content</label>
                <input
                  value={form.utm_content}
                  onChange={(e) => setForm({ ...form, utm_content: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border rounded"
                />
              </div>
            </div>

            <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3 space-y-2">
              <span className="block font-mono text-[10px] uppercase text-[#888888]">
                Generated Tagged Campaign URL
              </span>
              <p className="font-mono text-xs text-[#B6FF00] break-all">{builtUtmUrl}</p>
              <button
                type="button"
                onClick={() => void copyUtm()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#151515] border border-[#2E2E2E] text-xs text-white rounded hover:border-[#B6FF00] cursor-pointer"
              >
                {copiedUtm ? <Check className="w-3.5 h-3.5 text-[#B6FF00]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUtm ? 'Copied URL' : 'Copy UTM URL'}
              </button>
            </div>
          </div>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <h2 className="text-base font-bold text-white">External Pixel & Analytics Reference IDs</h2>
            <p className="text-xs text-[#888888]">
              Store your live storefront tag IDs for campaign documentation. ACIDMART AD STUDIO never fabricates live conversion feeds without connecting your storefront analytics.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-[#888888] mb-1">GA4 Measurement ID</label>
                <input
                  value={form.analytics_ga_id}
                  onChange={(e) => setForm({ ...form, analytics_ga_id: e.target.value })}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full px-2.5 py-2 text-xs font-mono border rounded"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1">Google Ads ID</label>
                <input
                  value={form.google_ads_conversion_id}
                  onChange={(e) => setForm({ ...form, google_ads_conversion_id: e.target.value })}
                  placeholder="AW-123456789"
                  className="w-full px-2.5 py-2 text-xs font-mono border rounded"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1">Meta Pixel ID</label>
                <input
                  value={form.meta_pixel_id}
                  onChange={(e) => setForm({ ...form, meta_pixel_id: e.target.value })}
                  placeholder="1049281723"
                  className="w-full px-2.5 py-2 text-xs font-mono border rounded"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full mt-2 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving...' : 'Save Brand Kit & Tracking Config'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
