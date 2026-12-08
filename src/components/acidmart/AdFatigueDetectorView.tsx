import { useEffect, useState, type FormEvent } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { AdFatigueCreativeReport, Product } from '../../types/acidmart';

interface AdFatigueDetectorViewProps {
  products: Product[];
}

export default function AdFatigueDetectorView({ products }: AdFatigueDetectorViewProps) {
  const [creatives, setCreatives] = useState<AdFatigueCreativeReport[]>([]);
  const [form, setForm] = useState({
    creative_name: 'Concept C · Bold Acid-Lime Hook',
    product_id: products[0] ? String(products[0].id) : '',
    recorded_date: '2026-12-08',
    impressions: '6200',
    clicks: '118',
    conversions: '4',
    spend: '185',
    revenue: '500',
    frequency: '3.6',
    engagement_rate: '2.1',
    creative_age_days: '24',
  });
  const [err, setErr] = useState('');

  const loadReport = async () => {
    try {
      const res = await api.get<{ report: { creatives: AdFatigueCreativeReport[] } }>('/api/fatigue');
      setCreatives(res.report.creatives);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadReport();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/fatigue', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
        impressions: Number(form.impressions || 0),
        clicks: Number(form.clicks || 0),
        conversions: Number(form.conversions || 0),
        spend: Number(form.spend || 0),
        revenue: Number(form.revenue || 0),
        frequency: Number(form.frequency || 0),
        engagement_rate: Number(form.engagement_rate || 0),
        creative_age_days: Number(form.creative_age_days || 0),
      });
      await loadReport();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to log creative snapshot.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Period-Over-Period Creative Decay · Minimum Sample Enforcement
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Ad Fatigue Detector</h1>
        <p className="text-sm text-[#888888] mt-1">
          Compare current vs prior reporting windows across CTR, CPC, CVR, frequency, engagement, and creative age. Requires 2+ periods and 500+ impressions before flagging fatigue.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#B6FF00]" />
          <h2 className="text-base font-bold text-white">Log Period Snapshot (Compare Against Prior Window)</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          <div className="col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Creative Name</label>
            <input
              required
              value={form.creative_name}
              onChange={(e) => setForm({ ...form, creative_name: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Date</label>
            <input
              type="date"
              value={form.recorded_date}
              onChange={(e) => setForm({ ...form, recorded_date: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs font-mono border rounded"
            />
          </div>
          {[
            { k: 'impressions', label: 'Impressions' },
            { k: 'clicks', label: 'Clicks' },
            { k: 'conversions', label: 'Purchases' },
            { k: 'spend', label: 'Spend ($)' },
            { k: 'revenue', label: 'Revenue ($)' },
            { k: 'frequency', label: 'Frequency' },
            { k: 'engagement_rate', label: 'Eng. Rate (%)' },
            { k: 'creative_age_days', label: 'Age (Days)' },
          ].map((f) => (
            <div key={f.k}>
              <label className="block text-[11px] text-[#888888] mb-1">{f.label}</label>
              <input
                type="number"
                step="any"
                value={form[f.k as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [f.k]: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono border rounded tabular-nums"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Reporting Window
        </button>
      </form>

      <div className="space-y-4">
        {creatives.map((c) => {
          const isWarn = c.status === 'replace_recommended' || c.status === 'watch';
          return (
            <div
              key={c.creative_name}
              className={`bg-[#151515] rounded p-5 space-y-3 border ${
                c.status === 'replace_recommended'
                  ? 'border-[#7F1D1D]'
                  : c.status === 'watch'
                    ? 'border-[#594414]'
                    : 'border-[#242424]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{c.creative_name}</h3>
                  <p className="font-mono text-[11px] text-[#888888] tabular-nums">
                    {c.periods_count} period(s) · {c.total_impressions.toLocaleString()} total impressions · Latest CTR {c.latest.ctr}% · CPC ${c.latest.cpc}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase">
                  {isWarn ? (
                    <span className="text-[#FCA5A5] flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4" />
                      {c.status === 'replace_recommended' ? 'Replace Recommended' : 'Watch Decay'}
                    </span>
                  ) : c.status === 'healthy' ? (
                    <span className="text-[#B6FF00] flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Healthy
                    </span>
                  ) : (
                    <span className="text-[#888888]">Insufficient Data</span>
                  )}
                </div>
              </div>

              {c.deltas && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
                  <div className="bg-[#101010] border border-[#242424] rounded p-2.5">
                    <span className="text-[10px] text-[#888888] block">CTR Change</span>
                    <span className={c.deltas.ctr_change_pct < 0 ? 'text-[#FCA5A5]' : 'text-[#B6FF00]'}>
                      {c.deltas.ctr_change_pct}%
                    </span>
                  </div>
                  <div className="bg-[#101010] border border-[#242424] rounded p-2.5">
                    <span className="text-[10px] text-[#888888] block">CPC Change</span>
                    <span className={c.deltas.cpc_change_pct > 15 ? 'text-[#FCA5A5]' : 'text-white'}>
                      {c.deltas.cpc_change_pct > 0 ? `+${c.deltas.cpc_change_pct}` : c.deltas.cpc_change_pct}%
                    </span>
                  </div>
                  <div className="bg-[#101010] border border-[#242424] rounded p-2.5">
                    <span className="text-[10px] text-[#888888] block">CVR Change</span>
                    <span className={c.deltas.cvr_change_pct < 0 ? 'text-[#FCA5A5]' : 'text-[#B6FF00]'}>
                      {c.deltas.cvr_change_pct}%
                    </span>
                  </div>
                  <div className="bg-[#101010] border border-[#242424] rounded p-2.5">
                    <span className="text-[10px] text-[#888888] block">Freq / Age</span>
                    <span className="text-white">{c.latest.frequency} / {c.latest.creative_age_days}d</span>
                  </div>
                </div>
              )}

              <div className="text-xs space-y-1">
                <p className="font-mono text-[10px] uppercase text-[#888888]">Diagnostic Evidence</p>
                <ul className="list-disc pl-4 text-[#CCCCCC] space-y-0.5">
                  {c.evidence.map((ev, i) => <li key={i}>{ev}</li>)}
                </ul>
              </div>

              {c.recommendations.hooks.length > 0 && (
                <div className="bg-[#101010] border border-[#242424] rounded p-3 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase text-[#B6FF00]">Recommended Creative Replacements</p>
                  <p className="text-[#CCCCCC]"><strong>Hook:</strong> {c.recommendations.hooks[0]}</p>
                  <p className="text-[#CCCCCC]"><strong>Headline:</strong> {c.recommendations.headlines[0]}</p>
                  <p className="text-[#CCCCCC]"><strong>Visual:</strong> {c.recommendations.visuals[0]}</p>
                  <p className="text-[#CCCCCC]"><strong>CTAs:</strong> {c.recommendations.ctas.join(' · ')}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
