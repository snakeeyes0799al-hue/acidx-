import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import { api } from '../../services/api';
import type { GrowthIntelData } from '../../types/acidmart';

export default function BusinessGrowthIntelView() {
  const [data, setData] = useState<GrowthIntelData | null>(null);
  const [err, setErr] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    api
      .get<GrowthIntelData>('/api/growth-intel')
      .then((d) => setData(d))
      .catch((e) => setErr(e instanceof Error ? e.message : 'Unable to compute growth metrics.'));
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !data || data.top_products.length === 0) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: data.top_products.map((p) => p.product_name),
        datasets: [
          { label: 'Order Revenue ($)', data: data.top_products.map((p) => p.revenue), backgroundColor: '#B6FF00', borderRadius: 2 },
          { label: 'Gross Profit ($)', data: data.top_products.map((p) => p.profit), backgroundColor: '#FFFFFF', borderRadius: 2 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#CCCCCC', font: { family: 'JetBrains Mono', size: 11 } } } },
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

  const m = data?.actual_metrics;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Historical Store Performance vs Rule-Based Opportunities
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Business Growth Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Cross-analyses store orders, repeat purchase rate, AOV, collection performance, and ad spend without mixing forecasts into actual numbers.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {data && <p className="font-mono text-[11px] text-[#888888] bg-[#151515] border border-[#242424] rounded px-3 py-2">{data.data_transparency_note}</p>}

      {m && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#151515] border border-[#242424] rounded p-4">
              <p className="font-mono text-[10px] uppercase text-[#888888]">Recorded Order Revenue</p>
              <p className="text-xl font-bold text-[#B6FF00] mt-1 tabular-nums">${m.recorded_order_revenue.toFixed(2)}</p>
            </div>
            <div className="bg-[#151515] border border-[#242424] rounded p-4">
              <p className="font-mono text-[10px] uppercase text-[#888888]">Average Order Value</p>
              <p className="text-xl font-bold text-white mt-1 tabular-nums">${m.average_order_value.toFixed(2)}</p>
            </div>
            <div className="bg-[#151515] border border-[#242424] rounded p-4">
              <p className="font-mono text-[10px] uppercase text-[#888888]">Repeat Purchase Rate</p>
              <p className="text-xl font-bold text-white mt-1 tabular-nums">{m.repeat_purchase_rate_pct}%</p>
            </div>
            <div className="bg-[#151515] border border-[#242424] rounded p-4">
              <p className="font-mono text-[10px] uppercase text-[#888888]">Revenue Period Growth</p>
              <p className="text-xl font-bold text-white mt-1 tabular-nums">
                {m.revenue_growth_pct === null ? 'Insufficient Data' : `${m.revenue_growth_pct > 0 ? '+' : ''}${m.revenue_growth_pct}%`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5">
              <h3 className="text-sm font-semibold text-white mb-3">Actual Revenue & Profit by Product</h3>
              {data.top_products.length > 0 ? (
                <div className="h-64"><canvas ref={canvasRef} /></div>
              ) : (
                <p className="text-xs text-[#888888] py-12 text-center">Record or import store orders to chart product revenue.</p>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#B6FF00]" /> Growth Opportunities & Priorities
                </h3>
                {[...data.opportunities, ...data.marketing_priorities].map((op, i) => (
                  <div key={i} className="bg-black border border-[#242424] rounded p-2.5 text-xs text-[#CCCCCC]">{op}</div>
                ))}
              </div>
              <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#FACC15]" /> Weakness Warnings
                </h3>
                {data.weakness_warnings.length === 0 ? (
                  <p className="text-xs text-[#888888]">No critical growth blockers flagged.</p>
                ) : (
                  data.weakness_warnings.map((w, i) => (
                    <div key={i} className="bg-[#211A0A] border border-[#5B4514] rounded p-2.5 text-xs text-[#FACC15]">{w}</div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
