import { useEffect, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Plus, Users } from 'lucide-react';
import { api } from '../../services/api';
import type { InfluencerCollab, Product } from '../../types/acidmart';

interface InfluencerManagerViewProps {
  products: Product[];
}

function safeExternalUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}

const STAGES = ['Outreach', 'Negotiating', 'Contracted', 'Briefed', 'Live', 'Completed'];

export default function InfluencerManagerView({ products }: InfluencerManagerViewProps) {
  const [collabs, setCollabs] = useState<InfluencerCollab[]>([]);
  const [selected, setSelected] = useState<InfluencerCollab | null>(null);
  const [form, setForm] = useState({
    creator_name: '',
    platform: 'Instagram',
    profile_url: '',
    audience_size: '15000',
    contact_info: '',
    collaboration_type: 'Gifted + Affiliate',
    proposed_payment: '100',
    commission_pct: '12',
    campaign_status: 'Outreach',
    deliverables: '1x 9:16 Styling Reel + 2x Stories with tracking link',
    product_id: products[0] ? String(products[0].id) : '',
  });
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const loadCollabs = async () => {
    try {
      const list = await api.get<InfluencerCollab[]>('/api/influencers');
      setCollabs(list);
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadCollabs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setNotice('');
    try {
      const created = await api.post<InfluencerCollab>('/api/influencers', {
        ...form,
        audience_size: Number(form.audience_size || 0),
        proposed_payment: Number(form.proposed_payment || 0),
        commission_pct: Number(form.commission_pct || 0),
        product_id: form.product_id ? Number(form.product_id) : null,
      });
      setSelected(created);
      setForm((prev) => ({ ...prev, creator_name: '', profile_url: '', contact_info: '' }));
      setNotice(`Created collaboration + proposal & briefing brief for ${created.creator_name}.`);
      await loadCollabs();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create collaboration.');
    }
  };

  const handleUpdateMetrics = async (
    collab: InfluencerCollab,
    patch: Partial<Pick<InfluencerCollab, 'campaign_status' | 'clicks' | 'conversions' | 'revenue'>>
  ) => {
    try {
      const updated = await api.patch<InfluencerCollab>(`/api/influencers/${collab.id}`, patch);
      setSelected(updated);
      await loadCollabs();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to update creator status.');
    }
  };

  const copyText = (txt: string, label: string) => {
    void navigator.clipboard?.writeText(txt);
    setNotice(`${label} copied to clipboard.`);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Creator Pipeline & Affiliate Tracking · Manual / Authorised Entries Only
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Influencer Collaboration Manager</h1>
        <p className="text-sm text-[#888888] mt-1">
          Manage streetwear creator outreach, generate custom proposals and briefing docs, issue discount codes, and track attributed revenue & commission owed.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {notice && <div className="p-3 bg-[#121F14] border border-[#245B2C] text-sm text-[#B6FF00] rounded">{notice}</div>}

      <form onSubmit={handleCreate} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#B6FF00]" />
          <h2 className="text-base font-bold text-white">Add Creator & Generate Proposal / Brief</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Creator Name *</label>
            <input
              required
              value={form.creator_name}
              onChange={(e) => setForm({ ...form, creator_name: e.target.value })}
              placeholder="e.g. Tariq Fits"
              className="w-full px-3 py-1.5 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Platform</label>
            <select
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border rounded"
            >
              {['Instagram', 'TikTok', 'YouTube', 'Pinterest'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Profile URL</label>
            <input
              value={form.profile_url}
              onChange={(e) => setForm({ ...form, profile_url: e.target.value })}
              placeholder="https://instagram.com/..."
              className="w-full px-3 py-1.5 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Contact Email / Handle</label>
            <input
              value={form.contact_info}
              onChange={(e) => setForm({ ...form, contact_info: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Audience Size</label>
            <input
              type="number"
              value={form.audience_size}
              onChange={(e) => setForm({ ...form, audience_size: e.target.value })}
              className="w-full px-3 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Collaboration Type</label>
            <select
              value={form.collaboration_type}
              onChange={(e) => setForm({ ...form, collaboration_type: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border rounded"
            >
              {['Gifted + Affiliate', 'Paid Flat Fee + Commission', 'Paid Flat Fee Only', 'Affiliate Seeded'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Proposed Fee ($)</label>
            <input
              type="number"
              step="any"
              value={form.proposed_payment}
              onChange={(e) => setForm({ ...form, proposed_payment: e.target.value })}
              className="w-full px-3 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Affiliate Commission (%)</label>
            <input
              type="number"
              step="any"
              value={form.commission_pct}
              onChange={(e) => setForm({ ...form, commission_pct: e.target.value })}
              className="w-full px-3 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Deliverables</label>
            <input
              value={form.deliverables}
              onChange={(e) => setForm({ ...form, deliverables: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Featured Product</label>
            <select
              value={form.product_id}
              onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border rounded"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Creator & Generate Assets
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Creator Roster ({collabs.length})</h2>
          {collabs.length === 0 ? (
            <p className="text-xs text-[#888888]">No collaborations recorded yet. Add your first streetwear creator above.</p>
          ) : (
            <div className="space-y-2.5">
              {collabs.map((c) => {
                const href = safeExternalUrl(c.profile_url);
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className={`p-3.5 rounded border cursor-pointer transition-colors ${
                      selected?.id === c.id ? 'bg-[#1A1A1A] border-[#B6FF00]' : 'bg-[#101010] border-[#242424] hover:border-[#444]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-sm text-white truncate">{c.creator_name}</span>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-[#B6FF00]"
                            aria-label="Open creator profile"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <select
                        value={c.campaign_status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => void handleUpdateMetrics(c, { campaign_status: e.target.value })}
                        className="px-2 py-1 text-[11px] font-mono border rounded"
                      >
                        {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <p className="font-mono text-[11px] text-[#888888] mt-1 tabular-nums">
                      {c.platform} · {c.audience_size.toLocaleString()} reach · Code: <strong className="text-white">{c.discount_code}</strong> · Rev ${c.revenue.toFixed(2)} (Comm. ${c.commission_owed.toFixed(2)})
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-[#151515] border border-[#242424] rounded p-5 space-y-4 text-xs">
          {selected ? (
            <>
              <div className="flex items-center justify-between border-b border-[#242424] pb-2">
                <h2 className="text-base font-bold text-white">{selected.creator_name} Assets & Metrics</h2>
                <span className="font-mono text-[10px] uppercase text-[#888888]">Source: {selected.data_source}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-[#888888] mb-1">Clicks</label>
                  <input
                    type="number"
                    defaultValue={selected.clicks}
                    key={`c-${selected.id}-${selected.clicks}`}
                    onBlur={(e) => void handleUpdateMetrics(selected, { clicks: Number(e.target.value || 0) })}
                    className="w-full px-2 py-1 font-mono border rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#888888] mb-1">Conversions</label>
                  <input
                    type="number"
                    defaultValue={selected.conversions}
                    key={`conv-${selected.id}-${selected.conversions}`}
                    onBlur={(e) => void handleUpdateMetrics(selected, { conversions: Number(e.target.value || 0) })}
                    className="w-full px-2 py-1 font-mono border rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#888888] mb-1">Revenue ($)</label>
                  <input
                    type="number"
                    step="any"
                    defaultValue={selected.revenue}
                    key={`rev-${selected.id}-${selected.revenue}`}
                    onBlur={(e) => void handleUpdateMetrics(selected, { revenue: Number(e.target.value || 0) })}
                    className="w-full px-2 py-1 font-mono border rounded tabular-nums"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] uppercase text-[#B6FF00]">Outreach Proposal</span>
                  <button
                    type="button"
                    onClick={() => copyText(selected.proposal_text, 'Proposal')}
                    className="inline-flex items-center gap-1 text-[#CCCCCC] hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <pre className="p-3 bg-[#101010] border border-[#242424] rounded whitespace-pre-wrap font-sans text-[#CCCCCC]">
                  {selected.proposal_text}
                </pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] uppercase text-[#B6FF00]">Creator Briefing Document</span>
                  <button
                    type="button"
                    onClick={() => copyText(selected.briefing_doc, 'Creator Brief')}
                    className="inline-flex items-center gap-1 text-[#CCCCCC] hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <pre className="p-3 bg-[#101010] border border-[#242424] rounded whitespace-pre-wrap font-sans text-[#CCCCCC]">
                  {selected.briefing_doc}
                </pre>
              </div>
            </>
          ) : (
            <p className="text-[#888888]">Select or create an influencer partnership to inspect proposal copy, briefing docs, and tracking code.</p>
          )}
        </div>
      </div>
    </div>
  );
}
