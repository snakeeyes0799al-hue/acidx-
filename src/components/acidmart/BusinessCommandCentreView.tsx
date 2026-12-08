import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { AlertTriangle, Command, ShieldAlert } from 'lucide-react';
import { api } from '../../services/api';
import type { Campaign, CommandCentreData, Product, StudioModuleId } from '../../types/acidmart';

interface BusinessCommandCentreViewProps {
  products: Product[];
  onNavigate: (tab: StudioModuleId) => void;
}

export default function BusinessCommandCentreView({
  products,
  onNavigate,
}: BusinessCommandCentreViewProps) {
  const [data, setData] = useState<CommandCentreData | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [filters, setFilters] = useState({
    start_date: '',
    end_date: '',
    product_id: '',
    platform: '',
    campaign_id: '',
  });
  const [err, setErr] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const loadCommandCentre = async () => {
    try {
      const qs = new URLSearchParams();
      if (filters.start_date) qs.set('start_date', filters.start_date);
      if (filters.end_date) qs.set('end_date', filters.end_date);
      if (filters.product_id) qs.set('product_id', filters.product_id);
      if (filters.platform) qs.set('platform', filters.platform);
      if (filters.campaign_id) qs.set('campaign_id', filters.campaign_id);
      const [cmd, campList] = await Promise.all([
        api.get<CommandCentreData>(`/api/command-centre?${qs.toString()}`),
        api.get<Campaign[]>('/api/campaigns'),
      ]);
      setData(cmd);
      setCampaigns(campList);
      setErr('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load Business Command Centre.');
    }
  };

  useEffect(() => {
    void loadCommandCentre();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.start_date, filters.end_date, filters.product_id, filters.platform, filters.campaign_id]);

  useEffect(() => {
    if (!canvasRef.current || !data || data.best_creatives.length === 0) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: data.best_creatives.map((c) => c.creative_name),
        datasets: [
          {
            label: 'Recorded Revenue ($)',
            data: data.best_creatives.map((c) => c.revenue),
            backgroundColor: '#B6FF00',
            borderRadius: 2,
          },
          {
            label: 'Recorded Spend ($)',
            data: data.best_creatives.map((c) => c.spend),
            backgroundColor: '#FFFFFF',
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#CCCCCC', font: { family: 'JetBrains Mono', size: 11 } } },
        },
        scales: {
          x: { ticks: { color: '#CCCCCC', font: { family: 'JetBrains Mono', size: 10 } }, grid: { color: '#1E1E1E' } },
          y: { ticks: { color: '#888888', font: { family: 'JetBrains Mono', size: 10 } }, grid: { color: '#1E1E1E' } },
        },
      },
    });
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Executive Cross-Module Operations · Calculated Exclusively from Stored Records
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">ACIDMART Business Command Centre</h1>
        <p className="text-sm text-[#888888] mt-1">
          Monitor recorded revenue, ad spend, estimated profit, pricing alerts, creative fatigue flags, influencer deals, and launch tasks in one unified desk.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <div className="bg-[#151515] border border-[#242424] rounded p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">From Date</label>
          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="w-full px-2.5 py-1.5 font-mono border rounded"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">To Date</label>
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="w-full px-2.5 py-1.5 font-mono border rounded"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Product</label>
          <select
            value={filters.product_id}
            onChange={(e) => setFilters({ ...filters, product_id: e.target.value })}
            className="w-full px-2.5 py-1.5 border rounded"
          >
            <option value="">All Products</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Platform</label>
          <select
            value={filters.platform}
            onChange={(e) => setFilters({ ...filters, platform: e.target.value })}
            className="w-full px-2.5 py-1.5 border rounded"
          >
            <option value="">All Platforms</option>
            {['Instagram', 'TikTok', 'Facebook', 'YouTube', 'Google Ads', 'Pinterest'].map((pl) => (
              <option key={pl} value={pl}>{pl}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Campaign</label>
          <select
            value={filters.campaign_id}
            onChange={(e) => setFilters({ ...filters, campaign_id: e.target.value })}
            className="w-full px-2.5 py-1.5 border rounded"
          >
            <option value="">All Campaigns</option>
            {campaigns.map((c) => <option key={c.id} value={c.id}>{c.campaign_name}</option>)}
          </select>
        </div>
      </div>

      {data && (
        <>
          <div className="p-3 bg-[#101820] border border-[#243B4A] rounded text-xs text-[#93C5FD]">
            {data.data_transparency_note}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 font-mono">
            {[
              { label: 'Products', val: data.kpis.total_products },
              { label: 'Creative Assets', val: data.kpis.total_creative_assets },
              { label: 'Active Campaigns', val: data.kpis.campaigns_in_progress },
              { label: 'Ad Expenditure', val: `$${data.kpis.total_ad_expenditure.toFixed(2)}` },
              { label: 'Recorded Revenue', val: `$${data.kpis.total_recorded_revenue.toFixed(2)}` },
              { label: 'Est. Recorded Profit', val: `$${data.kpis.total_recorded_profit.toFixed(2)}`, ok: data.kpis.total_recorded_profit >= 0 },
              { label: 'Blended ROAS', val: `${data.kpis.roas}x` },
            ].map((k) => (
              <div key={k.label} className="bg-[#151515] border border-[#242424] rounded p-3.5">
                <span className="block text-[10px] uppercase text-[#888888]">{k.label}</span>
                <span className={`text-lg font-bold tabular-nums ${k.ok === false ? 'text-[#FCA5A5]' : 'text-[#B6FF00]'}`}>
                  {k.val}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.health_indicators.map((h) => (
              <div key={h.indicator} className="bg-[#151515] border border-[#242424] rounded p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[#888888]">{h.indicator}</span>
                  <span className={`font-mono text-[10px] uppercase ${h.status === 'warn' ? 'text-[#FCA5A5]' : 'text-[#B6FF00]'}`}>
                    {h.status}
                  </span>
                </div>
                <p className="font-mono text-base font-bold text-white tabular-nums">{h.value}</p>
                <p className="text-[#888888]">{h.detail}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5">
              <div className="flex items-center gap-2 mb-3">
                <Command className="w-4 h-4 text-[#B6FF00]" />
                <h2 className="text-base font-bold text-white">Best-Performing Creatives (Recorded Spend vs Revenue)</h2>
              </div>
              <div className="h-64 relative">
                {data.best_creatives.length > 0 ? (
                  <canvas ref={canvasRef} />
                ) : (
                  <p className="text-xs text-[#888888]">No performance rows match the active filter.</p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#FCA5A5]" /> Active Risk & Warning Signals
                </h2>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[#888888]">Pricing Warnings</span>
                  <button type="button" onClick={() => onNavigate('pricing-lab')} className="text-[#B6FF00] font-mono text-[10px] cursor-pointer">
                    Open Pricing Lab →
                  </button>
                </div>
                {data.pricing_warnings.length ? (
                  data.pricing_warnings.map((pw, idx) => (
                    <div key={idx} className="p-2.5 bg-[#231414] border border-[#7F1D1D] rounded text-[#FCA5A5]">
                      <strong>{pw.source}:</strong> {pw.warning}
                    </div>
                  ))
                ) : (
                  <p className="text-[#888888]">No pricing loss warnings flagged across catalog or saved offers.</p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#242424]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[#888888]">Ad Fatigue Warnings</span>
                  <button type="button" onClick={() => onNavigate('ad-fatigue')} className="text-[#B6FF00] font-mono text-[10px] cursor-pointer">
                    Open Fatigue Detector →
                  </button>
                </div>
                {data.fatigue_warnings.length ? (
                  data.fatigue_warnings.map((fw, idx) => (
                    <div key={idx} className="p-2.5 bg-[#211A0A] border border-[#594414] rounded text-[#FCD34D] flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span><strong>{fw.creative_name}:</strong> {fw.evidence}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-[#888888]">No confirmed period-over-period creative fatigue detected.</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-white text-sm">Top Products</h3>
                <button type="button" onClick={() => onNavigate('products')} className="text-[#B6FF00] font-mono text-[10px] cursor-pointer">Catalog →</button>
              </div>
              <div className="divide-y divide-[#222222]">
                {data.best_products.map((p) => (
                  <div key={p.id} className="py-2 flex justify-between gap-2 font-mono tabular-nums">
                    <span className="font-sans text-white truncate">{p.name}</span>
                    <span className="text-[#B6FF00] shrink-0">{p.profit_margin}% · ${p.recorded_revenue}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-white text-sm">Launches & Tasks ({data.upcoming_launches.length + data.outstanding_tasks.length})</h3>
                <button type="button" onClick={() => onNavigate('calendar-projects')} className="text-[#B6FF00] font-mono text-[10px] cursor-pointer">Calendar →</button>
              </div>
              <div className="divide-y divide-[#222222]">
                {data.upcoming_launches.slice(0, 3).map((l) => (
                  <div key={`l-${l.id}`} className="py-2">
                    <p className="text-white font-medium truncate">{l.title}</p>
                    <p className="font-mono text-[10px] text-[#888888]">{l.scheduled_date} · {l.progress_status}</p>
                  </div>
                ))}
                {data.outstanding_tasks.slice(0, 3).map((t) => (
                  <div key={`t-${t.id}`} className="py-2">
                    <p className="text-[#CCCCCC] truncate">{t.platform}: {t.headline}</p>
                    <p className="font-mono text-[10px] text-[#888888]">Content Factory · {t.status}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-white text-sm">Influencers & Activity</h3>
                <button type="button" onClick={() => onNavigate('influencers')} className="text-[#B6FF00] font-mono text-[10px] cursor-pointer">Creators →</button>
              </div>
              <div className="divide-y divide-[#222222]">
                {data.recent_activity.slice(0, 6).map((act, i) => (
                  <div key={i} className="py-2">
                    <p className="text-white truncate">{act.title}</p>
                    <p className="font-mono text-[10px] text-[#888888]">{act.type} · {act.meta}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
