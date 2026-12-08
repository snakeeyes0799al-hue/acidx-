import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Calendar, RefreshCw, TrendingUp } from 'lucide-react';
import { api } from '../../services/api';
import type { DashboardSummary, StudioModuleId } from '../../types/acidmart';

interface DashboardViewProps {
  onNavigate: (tab: StudioModuleId) => void;
}

export default function DashboardView({ onNavigate }: DashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const loadDashboard = async (s = startDate, e = endDate) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (s) qs.set('start_date', s);
      if (e) qs.set('end_date', e);
      const data = await api.get<DashboardSummary>(`/api/dashboard?${qs.toString()}`);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard('', '');
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !summary) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const records = summary.records || [];
    const labels = records.map((r) => `${r.recorded_date || 'Log'} · ${r.creative_name.slice(0, 18)}`);
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: labels.length ? labels : ['No records logged'],
        datasets: [
          {
            label: 'Clicks',
            data: records.length ? records.map((r) => r.clicks) : [0],
            backgroundColor: '#B6FF00',
            borderRadius: 2,
          },
          {
            label: 'Purchases',
            data: records.length ? records.map((r) => r.purchases) : [0],
            backgroundColor: '#FFFFFF',
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#CCCCCC', font: { family: 'JetBrains Mono', size: 11 } },
          },
        },
        scales: {
          x: {
            ticks: { color: '#888888', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: '#1E1E1E' },
          },
          y: {
            ticks: { color: '#888888', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: '#1E1E1E' },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [summary]);

  const kpis = summary
    ? [
        { label: 'Total Products', value: String(summary.total_products), origin: 'Catalog' },
        { label: 'Creative Projects', value: String(summary.total_projects), origin: 'Studio' },
        { label: 'Image Ads Created', value: String(summary.image_ads_generated), origin: 'Studio' },
        { label: 'Video Ads Created', value: String(summary.video_ads_generated), origin: 'FFmpeg' },
        { label: 'Campaigns Planned', value: String(summary.campaigns_created), origin: 'Planned' },
        {
          label: 'Total Impressions',
          value: summary.total_impressions.toLocaleString(),
          origin: 'Manual/Logged',
        },
        { label: 'Total Clicks', value: summary.total_clicks.toLocaleString(), origin: 'Manual/Logged' },
        { label: 'Average CTR', value: `${summary.avg_ctr.toFixed(2)}%`, origin: 'Calculated' },
        { label: 'Conversions', value: summary.total_conversions.toLocaleString(), origin: 'Manual/Logged' },
        { label: 'Blended ROAS', value: `${summary.roas.toFixed(2)}x`, origin: 'Calculated' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#242424] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Studio Overview · Data Origin Verified
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            ACIDMART Command Dashboard
          </h1>
          <p className="text-sm text-[#888888] mt-1">
            Distinguishes locally created creative assets from manually logged or estimated campaign metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-[#151515] border border-[#242424] px-3 py-1.5 rounded">
            <Calendar className="w-3.5 h-3.5 text-[#888888]" />
            <input
              type="date"
              aria-label="Start date filter"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs font-mono bg-transparent border-0 focus:outline-none text-white"
            />
            <span className="text-[#555555] text-xs">to</span>
            <input
              type="date"
              aria-label="End date filter"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs font-mono bg-transparent border-0 focus:outline-none text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(startDate, endDate)}
            className="px-3.5 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] transition-colors cursor-pointer"
          >
            Apply Filter
          </button>
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              void loadDashboard('', '');
            }}
            aria-label="Reset date filter"
            className="p-2 bg-[#151515] border border-[#242424] text-[#888888] hover:text-white rounded cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="h-24 bg-[#151515] border border-[#242424] rounded animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {kpis.map((item) => (
              <div
                key={item.label}
                className="bg-[#151515] border border-[#242424] rounded p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-wider text-[#888888] font-medium">
                    {item.label}
                  </span>
                  <span className="font-mono text-[10px] text-[#666666]">{item.origin}</span>
                </div>
                <p className="font-mono text-2xl font-bold text-white tabular-nums mt-2">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-[#151515] border border-[#242424] rounded p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-white">Creative Engagement & Purchases</h2>
                  <p className="text-xs text-[#888888]">
                    Source: Logged campaign & A/B performance entries (manual / actual imports)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('calculator-analytics')}
                  className="text-xs font-mono text-[#B6FF00] hover:underline cursor-pointer"
                >
                  Open Full Reports →
                </button>
              </div>
              <div className="h-64 relative">
                <canvas ref={canvasRef} />
              </div>
            </div>

            <div className="bg-[#151515] border border-[#242424] rounded p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#B6FF00] mb-2">
                  <TrendingUp className="w-4 h-4" />
                  <span className="font-mono text-[11px] uppercase tracking-wider">
                    Best-Performing Creative
                  </span>
                </div>
                {summary?.best_performing_creative ? (
                  <div className="space-y-3 mt-3">
                    <p className="text-lg font-bold text-white leading-snug">
                      {summary.best_performing_creative.creative_name}
                    </p>
                    <p className="font-mono text-xs text-[#888888] uppercase">
                      Data Origin: {summary.best_performing_creative.data_source}
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#242424]">
                      <div>
                        <span className="block text-[11px] text-[#888888]">CTR</span>
                        <span className="font-mono text-sm font-bold text-white tabular-nums">
                          {summary.best_performing_creative.ctr}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#888888]">ROAS</span>
                        <span className="font-mono text-sm font-bold text-[#B6FF00] tabular-nums">
                          {summary.best_performing_creative.roas}x
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#888888]">Orders</span>
                        <span className="font-mono text-sm font-bold text-white tabular-nums">
                          {summary.best_performing_creative.purchases}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#888888] mt-3">
                    No performance logs yet. Record data inside A/B Tracker to evaluate creatives.
                  </p>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-[#242424] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('image-studio')}
                  className="px-3 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
                >
                  New Image Ad
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('video-studio')}
                  className="px-3 py-2 bg-[#0B0B0B] border border-[#2C2C2C] text-white text-xs font-bold uppercase tracking-wider rounded hover:border-[#B6FF00] cursor-pointer"
                >
                  New Video Reel
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#151515] border border-[#242424] rounded p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-white">Recent Projects</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar-projects')}
                  className="text-xs font-mono text-[#888888] hover:text-white cursor-pointer"
                >
                  Manage All
                </button>
              </div>
              <div className="divide-y divide-[#222222]">
                {(summary?.recent_projects || []).map((proj) => (
                  <div key={proj.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{proj.project_name}</p>
                      <p className="text-xs text-[#888888] font-mono">
                        {proj.folder_name} · {proj.project_type}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#B6FF00] shrink-0">{proj.status}</span>
                  </div>
                ))}
                {(summary?.recent_projects || []).length === 0 && (
                  <p className="text-sm text-[#888888] py-4">No projects saved yet.</p>
                )}
              </div>
            </div>

            <div className="bg-[#151515] border border-[#242424] rounded p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-white">Recent Campaigns</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('campaigns-ab')}
                  className="text-xs font-mono text-[#888888] hover:text-white cursor-pointer"
                >
                  Planner →
                </button>
              </div>
              <div className="divide-y divide-[#222222]">
                {(summary?.recent_campaigns || []).map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{c.campaign_name}</p>
                      <p className="text-xs text-[#888888] font-mono">
                        {c.platform} · Budget ${Number(c.budget).toFixed(2)} · Origin: {c.data_origin}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-white shrink-0">{c.status}</span>
                  </div>
                ))}
                {(summary?.recent_campaigns || []).length === 0 && (
                  <p className="text-sm text-[#888888] py-4">No campaigns created yet.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
