import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Award, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { AbWinnerResult, Campaign, PerformanceRecord, Product } from '../../types/acidmart';

interface CampaignsAndTrackerViewProps {
  products: Product[];
}

export default function CampaignsAndTrackerView({ products }: CampaignsAndTrackerViewProps) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [records, setRecords] = useState<PerformanceRecord[]>([]);
  const [winner, setWinner] = useState<AbWinnerResult | null>(null);

  const [campForm, setCampForm] = useState({
    campaign_name: '',
    product_id: products[0] ? String(products[0].id) : '',
    objective: 'Conversions',
    target_audience: 'Streetwear collectors 18–32',
    platform: 'Instagram',
    budget: '350',
    start_date: '2026-12-10',
    end_date: '2026-12-24',
    destination_url: 'https://acidmart.example.com',
    selected_creative: 'Concept C · Bold Headline',
    status: 'Draft',
  });

  const [metricForm, setMetricForm] = useState({
    creative_name: '',
    recorded_date: '2026-12-08',
    impressions: '2400',
    clicks: '72',
    website_visits: '64',
    add_to_carts: '11',
    purchases: '4',
    spend: '60',
    revenue: '480',
    data_source: 'manual',
  });

  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadAll = async () => {
    try {
      const [c, ab] = await Promise.all([
        api.get<Campaign[]>('/api/campaigns'),
        api.get<{ records: PerformanceRecord[]; winner_analysis: AbWinnerResult }>('/api/ab-tracker'),
      ]);
      setCampaigns(c);
      setRecords(ab.records);
      setWinner(ab.winner_analysis);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to load campaign data.');
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/api/campaigns', {
        ...campForm,
        product_id: campForm.product_id ? Number(campForm.product_id) : null,
        budget: Number(campForm.budget || 0),
      });
      setCampForm((f) => ({ ...f, campaign_name: '' }));
      setMsg('Campaign plan saved locally (ready for external ad manager launch).');
      await loadAll();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not save campaign.');
    }
  };

  const handleStatusChange = async (id: number, status: string) => {
    await api.patch(`/api/campaigns/${id}/status`, { status });
    await loadAll();
  };

  const handleLogMetric = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/api/ab-tracker', {
        ...metricForm,
        impressions: Number(metricForm.impressions || 0),
        clicks: Number(metricForm.clicks || 0),
        website_visits: Number(metricForm.website_visits || 0),
        add_to_carts: Number(metricForm.add_to_carts || 0),
        purchases: Number(metricForm.purchases || 0),
        spend: Number(metricForm.spend || 0),
        revenue: Number(metricForm.revenue || 0),
      });
      setMetricForm((m) => ({ ...m, creative_name: '' }));
      setMsg('Creative metrics logged and winner evaluation recalculated.');
      await loadAll();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not record performance row.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Multi-Platform Planning & Sample-Guarded Winner Detection
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Campaign Planner & A/B Test Tracker</h1>
        <p className="text-sm text-[#888888] mt-1">
          Campaigns are planning blueprints (not automatically published to external networks). Winner detection blocks premature winners below 1,000 impressions and 30 clicks.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form onSubmit={handleCreateCampaign} className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <h2 className="text-base font-bold text-white">New Campaign Blueprint</h2>
          <div>
            <label className="block text-xs text-[#888888] mb-1">Campaign Name *</label>
            <input
              required
              value={campForm.campaign_name}
              onChange={(e) => setCampForm({ ...campForm, campaign_name: e.target.value })}
              placeholder="e.g. DROP 02 · TikTok Conversion Push"
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Platform</label>
              <select
                value={campForm.platform}
                onChange={(e) => setCampForm({ ...campForm, platform: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                <option>Instagram</option>
                <option>TikTok</option>
                <option>Google Ads</option>
                <option>Facebook</option>
                <option>YouTube</option>
                <option>Pinterest</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Product</label>
              <select
                value={campForm.product_id}
                onChange={(e) => setCampForm({ ...campForm, product_id: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Budget ($)</label>
              <input
                type="number"
                value={campForm.budget}
                onChange={(e) => setCampForm({ ...campForm, budget: e.target.value })}
                className="w-full px-2.5 py-2 text-xs font-mono border rounded tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Start Date</label>
              <input
                type="date"
                value={campForm.start_date}
                onChange={(e) => setCampForm({ ...campForm, start_date: e.target.value })}
                className="w-full px-2 py-2 text-xs font-mono border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">End Date</label>
              <input
                type="date"
                value={campForm.end_date}
                onChange={(e) => setCampForm({ ...campForm, end_date: e.target.value })}
                className="w-full px-2 py-2 text-xs font-mono border rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Objective</label>
              <input
                value={campForm.objective}
                onChange={(e) => setCampForm({ ...campForm, objective: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Initial Status</label>
              <select
                value={campForm.status}
                onChange={(e) => setCampForm({ ...campForm, status: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                <option>Draft</option>
                <option>Ready</option>
                <option>Active</option>
                <option>Paused</option>
                <option>Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Destination URL</label>
            <input
              value={campForm.destination_url}
              onChange={(e) => setCampForm({ ...campForm, destination_url: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Save Campaign Plan
          </button>
        </form>

        <div className="xl:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Planned Campaigns ({campaigns.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242424] font-mono text-[11px] uppercase text-[#888888]">
                  <th className="py-2 pr-3">Campaign</th>
                  <th className="py-2 pr-3">Platform</th>
                  <th className="py-2 pr-3">Budget</th>
                  <th className="py-2 pr-3">Origin</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222222]">
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-white">{c.campaign_name}</p>
                      <p className="font-mono text-[10px] text-[#888888]">{c.start_date} → {c.end_date}</p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#CCCCCC]">{c.platform}</td>
                    <td className="py-2.5 pr-3 font-mono text-white tabular-nums">${Number(c.budget).toFixed(2)}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#888888]">{c.data_origin}</td>
                    <td className="py-2.5">
                      <select
                        value={c.status}
                        onChange={(e) => void handleStatusChange(c.id, e.target.value)}
                        className="px-2 py-1 text-xs font-mono border rounded"
                      >
                        {['Draft', 'Ready', 'Active', 'Paused', 'Completed'].map((st) => (
                          <option key={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">A/B Creative Performance & Winner Detection</h2>
            <p className="text-xs text-[#888888]">
              Log real or test creative results to calculate CTR, Conversion Rate, CPC, CPA, and ROAS.
            </p>
          </div>
          {winner && (
            <div
              className={`px-3 py-2 rounded border text-xs flex items-center gap-2 ${
                winner.status === 'winner_detected'
                  ? 'bg-[#142009] border-[#436812] text-[#B6FF00]'
                  : 'bg-[#211A0A] border-[#594414] text-[#FCD34D]'
              }`}
            >
              {winner.status === 'winner_detected' ? (
                <Award className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{winner.message}</span>
            </div>
          )}
        </div>

        {winner?.status === 'winner_detected' && winner.recommendations?.best_overall && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Best Overall', item: winner.recommendations.best_overall },
              { label: 'Highest ROAS', item: winner.recommendations.highest_roas },
              { label: 'Highest CTR', item: winner.recommendations.highest_ctr },
              { label: 'Lowest CPC', item: winner.recommendations.lowest_cpc },
              { label: 'Most Purchases', item: winner.recommendations.most_purchases },
            ].map((card) => (
              <div key={card.label} className="bg-[#0B0B0B] border border-[#242424] rounded p-3">
                <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">{card.label}</span>
                <p className="text-xs font-bold text-white truncate mt-1">{card.item?.creative_name}</p>
                <p className="font-mono text-[11px] text-[#888888] tabular-nums mt-1">
                  CTR {card.item?.ctr}% · ROAS {card.item?.roas}x
                </p>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleLogMetric} className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 items-end bg-[#0B0B0B] border border-[#242424] p-3.5 rounded">
          <div className="col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Creative Name *</label>
            <input
              required
              value={metricForm.creative_name}
              onChange={(e) => setMetricForm({ ...metricForm, creative_name: e.target.value })}
              placeholder="Concept B · Lifestyle"
              className="w-full px-2.5 py-1.5 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Date</label>
            <input
              type="date"
              value={metricForm.recorded_date}
              onChange={(e) => setMetricForm({ ...metricForm, recorded_date: e.target.value })}
              className="w-full px-2 py-1.5 text-xs font-mono border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Impr.</label>
            <input
              type="number"
              value={metricForm.impressions}
              onChange={(e) => setMetricForm({ ...metricForm, impressions: e.target.value })}
              className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Clicks</label>
            <input
              type="number"
              value={metricForm.clicks}
              onChange={(e) => setMetricForm({ ...metricForm, clicks: e.target.value })}
              className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Orders</label>
            <input
              type="number"
              value={metricForm.purchases}
              onChange={(e) => setMetricForm({ ...metricForm, purchases: e.target.value })}
              className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Spend ($)</label>
            <input
              type="number"
              step="0.01"
              value={metricForm.spend}
              onChange={(e) => setMetricForm({ ...metricForm, spend: e.target.value })}
              className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Rev ($)</label>
            <input
              type="number"
              step="0.01"
              value={metricForm.revenue}
              onChange={(e) => setMetricForm({ ...metricForm, revenue: e.target.value })}
              className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Source</label>
            <select
              value={metricForm.data_source}
              onChange={(e) => setMetricForm({ ...metricForm, data_source: e.target.value })}
              className="w-full px-2 py-1.5 text-xs border rounded"
            >
              <option value="manual">manual</option>
              <option value="actual">actual</option>
              <option value="estimated">estimated</option>
            </select>
          </div>
          <button
            type="submit"
            className="py-1.5 px-3 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer"
          >
            Log Row
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#242424] font-mono text-[11px] uppercase text-[#888888]">
                <th className="py-2 pr-3">Creative</th>
                <th className="py-2 pr-3">Origin</th>
                <th className="py-2 pr-3">Impr.</th>
                <th className="py-2 pr-3">Clicks</th>
                <th className="py-2 pr-3">CTR</th>
                <th className="py-2 pr-3">CVR</th>
                <th className="py-2 pr-3">CPC</th>
                <th className="py-2 pr-3">CPA</th>
                <th className="py-2 pr-3">Spend</th>
                <th className="py-2">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222222] font-mono tabular-nums">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3 font-sans font-medium text-white">{r.creative_name}</td>
                  <td className="py-2 pr-3 text-[#888888]">{r.data_source}</td>
                  <td className="py-2 pr-3 text-white">{r.metrics.impressions.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-white">{r.metrics.clicks.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-white">{r.metrics.ctr}%</td>
                  <td className="py-2 pr-3 text-white">{r.metrics.conversion_rate}%</td>
                  <td className="py-2 pr-3 text-white">${r.metrics.cpc}</td>
                  <td className="py-2 pr-3 text-white">${r.metrics.cpa}</td>
                  <td className="py-2 pr-3 text-white">${r.metrics.spend}</td>
                  <td className="py-2 font-bold text-[#B6FF00]">{r.metrics.roas}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
