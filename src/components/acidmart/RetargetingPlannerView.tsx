import { useEffect, useState, type FormEvent } from 'react';
import { Repeat, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import type { Product, RetargetingPlan } from '../../types/acidmart';

interface RetargetingPlannerViewProps {
  products: Product[];
}

export default function RetargetingPlannerView({ products }: RetargetingPlannerViewProps) {
  const [plans, setPlans] = useState<RetargetingPlan[]>([]);
  const [form, setForm] = useState({
    campaign_name: '',
    product_id: products[0] ? String(products[0].id) : '',
    audience_segment: 'product_visitors',
    platform: 'Meta + Google Ads',
    ad_copy: '',
  });
  const [metricsEdit, setMetricsEdit] = useState<Record<number, { impressions: string; clicks: string; conversions: string; spend: string; revenue: string }>>({});
  const [err, setErr] = useState('');

  const loadPlans = async () => {
    try {
      const rows = await api.get<RetargetingPlan[]>('/api/retargeting');
      setPlans(rows);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadPlans();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/retargeting', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
      });
      setForm((prev) => ({ ...prev, campaign_name: '', ad_copy: '' }));
      await loadPlans();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create retargeting plan.');
    }
  };

  const saveMetrics = async (id: number) => {
    const m = metricsEdit[id];
    if (!m) return;
    await api.patch(`/api/retargeting/${id}/results`, {
      impressions: Number(m.impressions || 0),
      clicks: Number(m.clicks || 0),
      conversions: Number(m.conversions || 0),
      spend: Number(m.spend || 0),
      revenue: Number(m.revenue || 0),
    });
    await loadPlans();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Consent-First Strategy · Unverified Until Live Pixel Connected
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Customer Retargeting Planner</h1>
        <p className="text-sm text-[#888888] mt-1">
          Plan sequences for product-page visitors, abandoned carts, and previous buyers with GA4, Meta Pixel, and Google Ads remarketing setup guidance.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleCreate} className="bg-[#151515] border border-[#242424] rounded p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs text-[#888888] mb-1">Campaign Name *</label>
          <input
            required
            value={form.campaign_name}
            onChange={(e) => setForm({ ...form, campaign_name: e.target.value })}
            placeholder="e.g. ACID-01 Cart Recovery 7D"
            className="w-full px-3 py-2 text-xs border rounded"
          />
        </div>
        <div>
          <label className="block text-xs text-[#888888] mb-1">Audience Segment</label>
          <select
            value={form.audience_segment}
            onChange={(e) => setForm({ ...form, audience_segment: e.target.value })}
            className="w-full px-2.5 py-2 text-xs border rounded"
          >
            <option value="product_visitors">Product-Page Visitors (14D)</option>
            <option value="abandoned_cart">Abandoned Cart (7D)</option>
            <option value="previous_customers">Previous ACIDMART Buyers</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#888888] mb-1">Product</label>
          <select
            value={form.product_id}
            onChange={(e) => setForm({ ...form, product_id: e.target.value })}
            className="w-full px-2.5 py-2 text-xs border rounded"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="py-2 px-4 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Repeat className="w-4 h-4" /> Build Retargeting Plan
        </button>
      </form>

      <div className="space-y-4">
        {plans.map((plan) => {
          const checklist: string[] = JSON.parse(plan.consent_checklist_json || '[]');
          const guidance: Record<string, string> = JSON.parse(plan.tracking_guidance_json || '{}');
          const edit = metricsEdit[plan.id] || {
            impressions: String(plan.impressions),
            clicks: String(plan.clicks),
            conversions: String(plan.conversions),
            spend: String(plan.spend),
            revenue: String(plan.revenue),
          };
          return (
            <div key={plan.id} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#B6FF00]">
                    {plan.audience_segment.replace('_', ' ')} · {plan.platform}
                  </p>
                  <h3 className="text-lg font-bold text-white">{plan.campaign_name}</h3>
                </div>
                <span className="font-mono text-[11px] text-[#FCD34D] bg-[#211A0A] border border-[#594414] px-2.5 py-1 rounded">
                  {plan.integration_verified ? 'Integration Verified' : 'Planned Only — Integration Unverified'}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3.5 space-y-2">
                  <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">
                    Recommended Message & Ad Copy
                  </span>
                  <p className="text-[#CCCCCC]">{plan.recommended_message}</p>
                  <p className="text-white border-t border-[#242424] pt-2">{plan.ad_copy}</p>
                </div>

                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3.5 space-y-1.5">
                  <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">
                    Platform Tracking Guidance (Google Ads / Meta Pixel / GA4)
                  </span>
                  <p className="text-[#CCCCCC]"><strong className="text-white">Google Ads:</strong> {guidance.google_ads_remarketing}</p>
                  <p className="text-[#CCCCCC]"><strong className="text-white">Meta Pixel:</strong> {guidance.meta_pixel}</p>
                  <p className="text-[#CCCCCC]"><strong className="text-white">GA4:</strong> {guidance.ga4_audiences}</p>
                </div>
              </div>

              <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3.5 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#B6FF00]">
                  <ShieldCheck className="w-3.5 h-3.5" /> Privacy, Consent & Policy Checklist
                </div>
                {checklist.map((c, idx) => (
                  <p key={idx} className="text-[#CCCCCC]">• {c}</p>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end pt-2 border-t border-[#242424]">
                {(['impressions', 'clicks', 'conversions', 'spend', 'revenue'] as const).map((field) => (
                  <div key={field}>
                    <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">{field}</label>
                    <input
                      type="number"
                      value={edit[field]}
                      onChange={(e) =>
                        setMetricsEdit({
                          ...metricsEdit,
                          [plan.id]: { ...edit, [field]: e.target.value },
                        })
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => void saveMetrics(plan.id)}
                  className="py-1.5 px-3 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs font-mono text-[#B6FF00] rounded cursor-pointer"
                >
                  Save Manual Results
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
