import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, HeartHandshake, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import type { Product, RetentionCampaign } from '../../types/acidmart';

interface RetentionEngineViewProps {
  products: Product[];
}

interface GeneratedRetention {
  campaign_type: string;
  target_segment: string;
  offer_details: string;
  message_copy: string;
  loyalty_rule: string;
  recommendations: Array<{ product_id: number; name: string; clothing_type: string; selling_price: number; pairing_reason: string }>;
  sending_notice: string;
}

export default function RetentionEngineView({ products }: RetentionEngineViewProps) {
  const [campaigns, setCampaigns] = useState<RetentionCampaign[]>([]);
  const [draft, setDraft] = useState<GeneratedRetention | null>(null);
  const [form, setForm] = useState({
    campaign_name: '',
    target_segment: 'Returning',
    campaign_type: 'Thank-You',
    product_id: products[0]?.id ? String(products[0].id) : '',
    offer_details: '',
    scheduled_date: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadRetention = async () => {
    try {
      setCampaigns(await api.get<RetentionCampaign[]>('/api/retention'));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load retention campaigns.');
    }
  };

  useEffect(() => {
    void loadRetention();
  }, []);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.post<GeneratedRetention>('/api/retention/generate', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
      });
      setDraft(res);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Generation failed.');
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    setErr('');
    try {
      await api.post('/api/retention', {
        save: true,
        campaign_name: form.campaign_name || `${draft.campaign_type} · ${draft.target_segment}`,
        target_segment: draft.target_segment,
        campaign_type: draft.campaign_type,
        product_id: form.product_id ? Number(form.product_id) : null,
        offer_details: draft.offer_details,
        message_copy: draft.message_copy,
        loyalty_rule: draft.loyalty_rule,
        scheduled_date: form.scheduled_date,
        authorisation_confirmed: 0,
      });
      setMsg('Saved retention campaign draft. Explicit admin authorisation is still required before marking Approved.');
      await loadRetention();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save retention draft.');
    }
  };

  const handleApprove = async (id: number, confirm: boolean) => {
    try {
      await api.post(`/api/retention/${id}/approve`, { confirm });
      await loadRetention();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not update authorization.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Repeat Purchases & Loyalty · Explicit Authorisation Required
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Customer Retention Engine</h1>
        <p className="text-sm text-[#888888] mt-1">
          Plan returning-buyer campaigns, cross-sell product pairings, loyalty triggers, and feedback requests. Messages are never dispatched automatically.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="text-sm font-semibold text-white flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-[#B6FF00]" /> Retention Campaign Generator
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Campaign Name</label>
            <input value={form.campaign_name} onChange={(e) => setForm({ ...form, campaign_name: e.target.value })} placeholder="Drop 01 Collector Appreciation" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Campaign Type</label>
              <select value={form.campaign_type} onChange={(e) => setForm({ ...form, campaign_type: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {['Thank-You', 'New Collection', 'Product Recommendation', 'Returning Offer', 'Feedback Request'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Target Segment</label>
              <select value={form.target_segment} onChange={(e) => setForm({ ...form, target_segment: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {['First-Time', 'Returning', 'High-Value', 'Inactive'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Anchor Product</label>
            <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Offer Details</label>
              <input value={form.offer_details} onChange={(e) => setForm({ ...form, offer_details: e.target.value })} placeholder="Early drop access / 10% code" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Planned Date</label>
              <input type="date" value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-2 cursor-pointer">
            <Sparkles className="w-3.5 h-3.5" /> Generate Retention Draft
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {draft && (
            <div className="bg-[#151515] border border-[#B6FF00]/50 rounded p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase text-[#B6FF00]">{draft.campaign_type} · {draft.target_segment}</span>
                <button type="button" onClick={handleSave} className="px-3 py-1.5 bg-[#B6FF00] text-black font-mono text-xs font-bold rounded cursor-pointer">
                  Save Draft
                </button>
              </div>
              <textarea
                rows={3}
                value={draft.message_copy}
                onChange={(e) => setDraft({ ...draft, message_copy: e.target.value })}
                className="w-full bg-black border border-[#2A2A2A] rounded p-3 text-sm text-white"
              />
              <p className="text-xs text-[#CCCCCC]"><strong className="text-white">Loyalty Rule:</strong> {draft.loyalty_rule}</p>
              {draft.recommendations.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#888888] mb-1.5">Catalog Cross-Sell Pairings</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {draft.recommendations.map((r) => (
                      <div key={r.product_id} className="bg-black border border-[#242424] rounded p-2.5 text-xs">
                        <div className="text-white font-semibold">{r.name} · ${r.selling_price}</div>
                        <div className="text-[#888888] text-[11px]">{r.pairing_reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <p className="font-mono text-[10px] text-[#888888]">{draft.sending_notice}</p>
            </div>
          )}

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Saved Retention Campaigns ({campaigns.length})</h3>
            {campaigns.length === 0 ? (
              <p className="text-xs text-[#888888]">No retention plans saved yet.</p>
            ) : (
              <div className="space-y-2.5">
                {campaigns.map((c) => (
                  <div key={c.id} className="bg-black border border-[#242424] rounded p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-white font-semibold">{c.campaign_name}</span>
                        <span className="ml-2 font-mono text-[10px] text-[#B6FF00]">{c.campaign_type} · {c.target_segment}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleApprove(c.id, !c.authorisation_confirmed)}
                        className={`px-2.5 py-1 font-mono text-[10px] rounded flex items-center gap-1 cursor-pointer ${
                          c.authorisation_confirmed
                            ? 'bg-[#121F14] border border-[#234F2C] text-[#B6FF00]'
                            : 'bg-[#151515] border border-[#2A2A2A] text-[#CCCCCC]'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {c.authorisation_confirmed ? 'Authorised' : 'Authorise Campaign'}
                      </button>
                    </div>
                    <p className="text-[#CCCCCC]">{c.message_copy}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
