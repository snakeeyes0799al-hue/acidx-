import { useEffect, useState, type FormEvent } from 'react';
import { Download, RefreshCw, Save, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import type { CreativeAutopilotPackage, Product } from '../../types/acidmart';

interface CreativeAutopilotViewProps {
  products: Product[];
}

export default function CreativeAutopilotView({ products }: CreativeAutopilotViewProps) {
  const [config, setConfig] = useState({
    product_id: products[0] ? String(products[0].id) : '',
    platform: 'Instagram',
    objective: 'Conversions',
    target_audience: 'Streetwear collectors 18–32',
    tone: 'Bold Streetwear',
    creative_format: '9:16 Reels + 4:5 Carousel',
  });
  const [pack, setPack] = useState<CreativeAutopilotPackage | null>(null);
  const [savedList, setSavedList] = useState<Array<{ id: number; platform: string; headline: string; tone: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const loadSaved = async () => {
    try {
      setSavedList(await api.get('/api/autopilot'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadSaved();
  }, []);

  const handleGenerate = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setErr('');
    setNotice('');
    try {
      const res = await api.post<CreativeAutopilotPackage>('/api/autopilot/generate', {
        ...config,
        product_id: config.product_id ? Number(config.product_id) : null,
      });
      setPack(res);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!pack) return;
    setErr('');
    try {
      await api.post('/api/autopilot/save', pack);
      setNotice('Saved editable creative package to SQLite studio archive.');
      await loadSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save package.');
    }
  };

  const handleExportTxt = () => {
    if (!pack) return;
    const content = [
      `ACIDMART CREATIVE AUTOPILOT BRIEF (${pack.platform} · ${pack.objective})`,
      `Recommended Format: ${pack.recommended_format}`,
      `Audience Angle: ${pack.audience_angle}`,
      `Concept: ${pack.main_concept}`,
      `Headline: ${pack.headline}`,
      `Primary Text: ${pack.primary_text}`,
      `Short Description: ${pack.short_description}`,
      `CTA: ${pack.cta_text}`,
      `Hashtags: ${pack.hashtags}`,
      '',
      'IMAGE CREATIVE LAYOUT:',
      ...pack.image_layout.zones.map((z) => `- ${z}`),
      '',
      'VIDEO STORYBOARD:',
      ...pack.video_storyboard.map((s) => `[${s.second}] ${s.visual} | Overlay: ${s.overlay}`),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acidmart_autopilot_${pack.platform.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Grounded in Product Catalog & Brand Kit · Zero Invented Claims
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Creative Autopilot</h1>
        <p className="text-sm text-[#888888] mt-1">
          Build a complete ad package—concept, copy, visual layout zones, and video storyboard—from verified product specs.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {notice && <div className="p-3 bg-[#121F14] border border-[#245B2C] text-sm text-[#B6FF00] rounded">{notice}</div>}

      <form onSubmit={handleGenerate} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Product</label>
            <select
              value={config.product_id}
              onChange={(e) => setConfig({ ...config, product_id: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.clothing_type})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Advertising Platform</label>
            <select
              value={config.platform}
              onChange={(e) => setConfig({ ...config, platform: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              {['Instagram', 'TikTok', 'Facebook', 'YouTube', 'Pinterest', 'Google Ads'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Campaign Objective</label>
            <select
              value={config.objective}
              onChange={(e) => setConfig({ ...config, objective: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              {['Conversions', 'Product Launch Awareness', 'Retargeting', 'Traffic'].map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Target Audience</label>
            <input
              value={config.target_audience}
              onChange={(e) => setConfig({ ...config, target_audience: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Advertising Tone</label>
            <select
              value={config.tone}
              onChange={(e) => setConfig({ ...config, tone: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              {['Bold Streetwear', 'Minimal Editorial', 'High Urgency', 'Technical Utility'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Creative Format</label>
            <input
              value={config.creative_format}
              onChange={(e) => setConfig({ ...config, creative_format: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5" /> {loading ? 'Generating Package...' : 'Generate Complete Ad Package'}
        </button>
      </form>

      {pack && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-3">
            <div>
              <h2 className="text-base font-bold text-white">Editable Advertising Package</h2>
              <p className="font-mono text-[11px] text-[#B6FF00]">
                Recommended: {pack.recommended_format}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1E1E1E] border border-[#2F2F2F] text-xs text-white rounded cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Regenerate
              </button>
              <button
                type="button"
                onClick={handleExportTxt}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1E1E1E] border border-[#2F2F2F] text-xs text-white rounded cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Brief
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#B6FF00] text-black text-xs font-bold rounded cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Package
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-[#888888] mb-1">Main Concept</label>
                <input
                  value={pack.main_concept}
                  onChange={(e) => setPack({ ...pack, main_concept: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#888888] mb-1">Headline</label>
                <input
                  value={pack.headline}
                  onChange={(e) => setPack({ ...pack, headline: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#888888] mb-1">Primary Advertising Text</label>
                <textarea
                  rows={3}
                  value={pack.primary_text}
                  onChange={(e) => setPack({ ...pack, primary_text: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#888888] mb-1">CTA</label>
                  <input
                    value={pack.cta_text}
                    onChange={(e) => setPack({ ...pack, cta_text: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#888888] mb-1">Suggested Angle</label>
                  <input
                    value={pack.audience_angle}
                    onChange={(e) => setPack({ ...pack, audience_angle: e.target.value })}
                    className="w-full px-3 py-2 border rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#888888] mb-1">Hashtags</label>
                <input
                  value={pack.hashtags}
                  onChange={(e) => setPack({ ...pack, hashtags: e.target.value })}
                  className="w-full px-3 py-2 font-mono border rounded"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-[#101010] border border-[#242424] rounded p-4 space-y-2">
                <p className="font-mono text-[10px] uppercase text-[#B6FF00]">
                  Image Layout Blueprint ({pack.image_layout.canvas_ratio})
                </p>
                <ul className="space-y-1.5 text-[#CCCCCC] list-disc pl-4">
                  {pack.image_layout.zones.map((z, i) => (
                    <li key={i}>{z}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#101010] border border-[#242424] rounded p-4 space-y-2">
                <p className="font-mono text-[10px] uppercase text-[#B6FF00]">Video Ad Storyboard</p>
                <div className="divide-y divide-[#222222]">
                  {pack.video_storyboard.map((s) => (
                    <div key={s.second} className="py-2 space-y-0.5">
                      <span className="font-mono text-white font-bold">{s.second}</span>
                      <p className="text-[#CCCCCC]">{s.visual}</p>
                      <p className="font-mono text-[11px] text-[#888888]">Overlay: {s.overlay}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {savedList.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
          <h2 className="text-base font-bold text-white">Saved Autopilot Archive ({savedList.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {savedList.map((s) => (
              <div key={s.id} className="bg-[#101010] border border-[#242424] rounded p-3">
                <p className="font-bold text-white truncate">{s.headline}</p>
                <p className="font-mono text-[11px] text-[#B6FF00]">{s.platform} · {s.tone}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
