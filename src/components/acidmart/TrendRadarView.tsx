import { useEffect, useState, type FormEvent } from 'react';
import { Compass, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { TrendResearchItem } from '../../types/acidmart';

const CATEGORIES = [
  'Streetwear',
  'Oversized fashion',
  'Minimalist fashion',
  'Graffiti culture',
  'Automotive-inspired fashion',
  'Alternative lifestyle',
  'Graphic T-shirts',
  'Hoodies and sweatshirts',
];

export default function TrendRadarView() {
  const [items, setItems] = useState<TrendResearchItem[]>([]);
  const [filterCat, setFilterCat] = useState('ALL');
  const [form, setForm] = useState({
    category: 'Streetwear',
    theme_name: '',
    aesthetic_notes: 'Heavy pigment wash, distressed raw hems, exposed seam contrast',
    fashion_keywords: 'washed charcoal, 480gsm, drop shoulder',
    content_format: 'POV studio try-on + garment scale close-up',
    graphic_theme: 'Industrial technical spec stencil',
    social_trend_notes: 'Manual observation from streetwear creator feeds',
  });
  const [err, setErr] = useState('');

  const loadTrends = async () => {
    try {
      setItems(await api.get<TrendResearchItem[]>(`/api/trends?category=${encodeURIComponent(filterCat)}`));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadTrends();
  }, [filterCat]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/trends', form);
      setForm((p) => ({ ...p, theme_name: '' }));
      await loadTrends();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save trend research.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Manual Research Log + Original ACIDMART Concept Builder
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Streetwear Trend Radar</h1>
        <p className="text-sm text-[#888888] mt-1">
          Log manually observed aesthetics, graphic themes, and social formats across 8 categories to generate original ACIDMART concepts—without fabricated live feeds.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Log Manual Trend Observation</h2>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Observed Theme Name *</label>
            <input
              required
              value={form.theme_name}
              onChange={(e) => setForm({ ...form, theme_name: e.target.value })}
              placeholder="e.g. Sun-Faded Mechanic Workwear"
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Aesthetic & Silhouette Notes</label>
            <textarea
              rows={2}
              value={form.aesthetic_notes}
              onChange={(e) => setForm({ ...form, aesthetic_notes: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Fashion Keywords</label>
              <input
                value={form.fashion_keywords}
                onChange={(e) => setForm({ ...form, fashion_keywords: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Graphic Design Theme</label>
              <input
                value={form.graphic_theme}
                onChange={(e) => setForm({ ...form, graphic_theme: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Observed Content Format</label>
            <input
              value={form.content_format}
              onChange={(e) => setForm({ ...form, content_format: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Social Media Trend Notes (Manual)</label>
            <textarea
              rows={2}
              value={form.social_trend_notes}
              onChange={(e) => setForm({ ...form, social_trend_notes: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Save Research & Generate Original Concept
          </button>
        </form>

        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#151515] border border-[#242424] rounded px-4 py-3">
            <span className="font-mono text-xs text-[#888888]">
              RESEARCH LOG ({items.length})
            </span>
            <select
              aria-label="Filter by trend category"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="px-2.5 py-1 text-xs border rounded"
            >
              <option value="ALL">All 8 Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          {items.map((item) => (
            <div key={item.id} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#B6FF00]">{item.category}</p>
                  <h3 className="text-lg font-bold text-white">{item.theme_name}</h3>
                </div>
                <span className="font-mono text-[10px] text-[#888888] uppercase border border-[#2C2C2C] px-2 py-0.5 rounded">
                  Origin: {item.data_origin}
                </span>
              </div>
              <div className="text-xs text-[#CCCCCC] space-y-1">
                <p><strong className="text-white">Aesthetic:</strong> {item.aesthetic_notes}</p>
                <p><strong className="text-white">Keywords:</strong> {item.fashion_keywords}</p>
                <p><strong className="text-white">Format & Graphic:</strong> {item.content_format} · {item.graphic_theme}</p>
              </div>
              <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3 text-xs space-y-1">
                <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">
                  Original ACIDMART Concept & Capsule Suggestion
                </span>
                <p className="text-white">{item.acidmart_concept}</p>
                <p className="text-[#888888]">{item.collection_idea}</p>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="bg-[#151515] border border-[#242424] rounded p-8 text-center text-sm text-[#888888]">
              No manual trend entries logged yet. Record your first streetwear aesthetic research on the left.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
