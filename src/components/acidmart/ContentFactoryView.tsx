import { useEffect, useState } from 'react';
import { Check, Copy, Download, Factory, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { Product, SocialContentItem } from '../../types/acidmart';

interface ContentFactoryViewProps {
  products: Product[];
}

export default function ContentFactoryView({ products }: ContentFactoryViewProps) {
  const [productId, setProductId] = useState<string>(products[0] ? String(products[0].id) : '');
  const [startDate, setStartDate] = useState('2026-12-10');
  const [items, setItems] = useState<SocialContentItem[]>([]);
  const [viewMode, setViewMode] = useState<'weekly' | 'monthly'>('weekly');
  const [edits, setEdits] = useState<Record<number, { caption: string; status: string }>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const loadContent = async () => {
    try {
      setItems(await api.get<SocialContentItem[]>('/api/social-content'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadContent();
  }, []);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      await api.post('/api/social-content/generate', {
        product_id: productId ? Number(productId) : null,
        start_date: startDate,
      });
      await loadContent();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (item: SocialContentItem) => {
    const patch = edits[item.id];
    await api.patch(`/api/social-content/${item.id}`, {
      caption: patch?.caption ?? item.caption,
      status: patch?.status ?? item.status,
    });
    await loadContent();
  };

  const copyItem = async (item: SocialContentItem) => {
    const cap = edits[item.id]?.caption ?? item.caption;
    await navigator.clipboard.writeText(`${item.headline}\n\n${cap}\n\n${item.cta_text}\n${item.hashtags}`);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const exportPackJson = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acidmart_social_content_pack_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#242424] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            1 Product → 8 Platform-Native Assets
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Social Media Content Factory</h1>
          <p className="text-sm text-[#888888] mt-1">
            Generate unique IG Posts, Stories, Reels, TikToks, YouTube Shorts/Descriptions, Pinterest Pins, and Facebook Posts across a 4-week cadence.
          </p>
        </div>

        <button
          type="button"
          onClick={exportPackJson}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs font-mono text-[#B6FF00] rounded cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" /> Export Content Plan
        </button>
      </div>

      <div className="bg-[#151515] border border-[#242424] rounded p-5 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-[#888888] mb-1">Source Product</label>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-3 py-2 text-sm border rounded"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#888888] mb-1">Campaign Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-xs font-mono border rounded"
          />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGenerate()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
        >
          <Factory className="w-4 h-4" />
          {busy ? 'Generating...' : 'Generate 8-Asset Content Pack'}
        </button>

        <div className="ml-auto flex border border-[#2C2C2C] rounded overflow-hidden">
          {(['weekly', 'monthly'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-3 py-2 text-xs font-mono uppercase cursor-pointer ${
                viewMode === mode ? 'bg-[#B6FF00] text-black font-bold' : 'bg-[#0B0B0B] text-[#888888]'
              }`}
            >
              {mode} view
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'monthly' ? (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 overflow-x-auto">
          <h2 className="text-base font-bold text-white mb-3">Monthly Content Calendar Schedule ({items.length})</h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#242424] font-mono text-[11px] uppercase text-[#888888]">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Cadence</th>
                <th className="py-2 pr-3">Platform / Type</th>
                <th className="py-2 pr-3">Headline</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222222]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3 font-mono text-[#B6FF00]">{item.scheduled_date}</td>
                  <td className="py-2 pr-3 font-mono text-[#888888]">{item.week_label}</td>
                  <td className="py-2 pr-3 text-white">{item.content_type}</td>
                  <td className="py-2 pr-3 text-[#CCCCCC]">{item.headline}</td>
                  <td className="py-2 font-mono text-white">{item.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((item) => {
            const draftCap = edits[item.id]?.caption ?? item.caption;
            const draftStatus = edits[item.id]?.status ?? item.status;
            return (
              <div key={item.id} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-[#B6FF00]">
                      {item.week_label} · {item.scheduled_date} · {item.content_type}
                    </p>
                    <h3 className="text-base font-bold text-white">{item.headline}</h3>
                  </div>
                  <select
                    aria-label="Content status"
                    value={draftStatus}
                    onChange={(e) =>
                      setEdits({ ...edits, [item.id]: { caption: draftCap, status: e.target.value } })
                    }
                    className="px-2 py-1 text-xs font-mono border rounded"
                  >
                    <option>Draft</option>
                    <option>Ready</option>
                    <option>Scheduled</option>
                    <option>Published</option>
                  </select>
                </div>

                <textarea
                  rows={3}
                  value={draftCap}
                  onChange={(e) =>
                    setEdits({ ...edits, [item.id]: { caption: e.target.value, status: draftStatus } })
                  }
                  className="w-full px-3 py-2 text-xs border rounded"
                />

                <p className="text-[11px] text-[#888888] bg-[#0B0B0B] border border-[#242424] p-2.5 rounded">
                  <strong className="text-white">Creative / Shot Outline:</strong> {item.script_or_outline}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[11px] text-[#B6FF00]">{item.hashtags}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyItem(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0B0B0B] border border-[#2C2C2C] text-xs text-white rounded hover:border-[#B6FF00] cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-[#B6FF00]" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#B6FF00] text-black text-xs font-bold rounded cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
