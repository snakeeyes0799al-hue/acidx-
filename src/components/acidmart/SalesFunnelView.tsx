import { useEffect, useRef, useState, type FormEvent } from 'react';
import Chart from 'chart.js/auto';
import { AlertTriangle, Filter, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { FunnelAnalysis, FunnelRecord, Product } from '../../types/acidmart';

interface SalesFunnelViewProps {
  products: Product[];
}

export default function SalesFunnelView({ products }: SalesFunnelViewProps) {
  const [records, setRecords] = useState<FunnelRecord[]>([]);
  const [analysis, setAnalysis] = useState<FunnelAnalysis | null>(null);
  const [form, setForm] = useState({
    campaign_name: 'DROP 01 Funnel Audit',
    product_id: products[0] ? String(products[0].id) : '',
    recorded_date: '2026-12-08',
    impressions: '12000',
    clicks: '360',
    website_visits: '330',
    product_page_views: '275',
    add_to_cart: '34',
    checkout_initiation: '19',
    purchases: '9',
    spend: '180',
    revenue: '1125',
    data_source: 'manual',
  });
  const [err, setErr] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const loadFunnel = async () => {
    try {
      const data = await api.get<{ records: FunnelRecord[]; analysis: FunnelAnalysis }>('/api/funnel');
      setRecords(data.records);
      setAnalysis(data.analysis);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadFunnel();
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !analysis) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    const s = analysis.stages;
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: [
          'Impressions',
          'Clicks',
          'Site Visits',
          'Product Views',
          'Add to Cart',
          'Checkout',
          'Purchases',
        ],
        datasets: [
          {
            label: 'Funnel Volume',
            data: [
              s.impressions,
              s.clicks,
              s.website_visits,
              s.product_page_views,
              s.add_to_cart,
              s.checkout_initiation,
              s.purchases,
            ],
            backgroundColor: '#B6FF00',
            borderRadius: 2,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            type: 'logarithmic',
            ticks: { color: '#888888', font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: '#1E1E1E' },
          },
          y: {
            ticks: { color: '#FFFFFF', font: { family: 'JetBrains Mono', size: 11 } },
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
  }, [analysis]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/funnel', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
        impressions: Number(form.impressions || 0),
        clicks: Number(form.clicks || 0),
        website_visits: Number(form.website_visits || 0),
        product_page_views: Number(form.product_page_views || 0),
        add_to_cart: Number(form.add_to_cart || 0),
        checkout_initiation: Number(form.checkout_initiation || 0),
        purchases: Number(form.purchases || 0),
        spend: Number(form.spend || 0),
        revenue: Number(form.revenue || 0),
      });
      await loadFunnel();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to log funnel data.');
    }
  };

  const r = analysis?.rates;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          7-Stage Conversion Telemetry · Manual & Logged Entries Only
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Sales Funnel Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Track impressions through purchases, expose exact drop-off bottlenecks, and review journey conversion fixes.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#B6FF00]" />
          <h2 className="text-base font-bold text-white">Log Funnel Snapshot</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          <div className="col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Campaign Label</label>
            <input
              required
              value={form.campaign_name}
              onChange={(e) => setForm({ ...form, campaign_name: e.target.value })}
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
            { k: 'impressions', label: '1. Impressions' },
            { k: 'clicks', label: '2. Clicks' },
            { k: 'website_visits', label: '3. Site Visits' },
            { k: 'product_page_views', label: '4. Product Views' },
            { k: 'add_to_cart', label: '5. Add to Cart' },
            { k: 'checkout_initiation', label: '6. Checkout' },
            { k: 'purchases', label: '7. Purchases' },
            { k: 'spend', label: 'Spend ($)' },
            { k: 'revenue', label: 'Revenue ($)' },
          ].map((f) => (
            <div key={f.k}>
              <label className="block text-[11px] text-[#888888] mb-1">{f.label}</label>
              <input
                type="number"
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
          <Plus className="w-3.5 h-3.5" /> Record Funnel Snapshot
        </button>
      </form>

      {r && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 font-mono">
            {[
              { label: 'CTR', val: `${r.ctr}%` },
              { label: 'Landing CVR', val: `${r.landing_page_cvr}%` },
              { label: 'ATC Rate', val: `${r.add_to_cart_rate}%` },
              { label: 'Checkout Comp.', val: `${r.checkout_completion_rate}%` },
              { label: 'Purchase CVR', val: `${r.purchase_conversion_rate}%` },
              { label: 'CPA', val: `$${r.cpa}` },
              { label: 'Rev / Visitor', val: `$${r.revenue_per_visitor}` },
            ].map((k) => (
              <div key={k.label} className="bg-[#151515] border border-[#242424] rounded p-3">
                <span className="block text-[10px] uppercase text-[#888888]">{k.label}</span>
                <span className="text-lg font-bold text-[#B6FF00] tabular-nums">{k.val}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5">
              <h2 className="text-base font-bold text-white mb-3">7-Stage Funnel Volume</h2>
              <div className="h-72 relative">
                <canvas ref={canvasRef} />
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Drop-Off Diagnostics</h2>
              {analysis.largest_dropoff ? (
                <div className="p-3 bg-[#211A0A] border border-[#594414] rounded text-xs text-[#FCD34D] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4" />
                    Largest Drop-Off: {analysis.largest_dropoff.stage} ({analysis.largest_dropoff.dropoff_pct}%)
                  </div>
                  <p className="text-white">{analysis.largest_dropoff.recommendation}</p>
                </div>
              ) : (
                <p className="text-xs text-[#888888]">Log at least one funnel snapshot above to identify stage drop-offs.</p>
              )}

              <div className="divide-y divide-[#222222] text-xs">
                {analysis.dropoffs.map((d) => (
                  <div key={d.stage} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-[#CCCCCC]">{d.stage}</span>
                    <span className="font-mono text-white tabular-nums">-{d.dropoff_pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {records.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-4 text-xs font-mono text-[#888888]">
          Logged snapshots stored in SQLite: {records.length} (all values sourced from user entries).
        </div>
      )}
    </div>
  );
}
