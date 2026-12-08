import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { AlertTriangle, Calculator, Download } from 'lucide-react';
import { api, downloadAuthenticatedBlob } from '../../services/api';
import type { PerformanceRecord, ProfitResult } from '../../types/acidmart';

export default function CalculatorAnalyticsView() {
  const [inputs, setInputs] = useState({
    selling_price: '125',
    production_cost: '34.50',
    platform_fees: '4.50',
    shipping_absorbed: '8.00',
    other_variable_costs: '3.00',
    ad_spend: '310',
    sales_count: '24',
  });
  const [profit, setProfit] = useState<ProfitResult | null>(null);
  const [records, setRecords] = useState<PerformanceRecord[]>([]);

  const spendRevCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const computeProfit = async (current = inputs) => {
    try {
      const res = await api.post<ProfitResult>('/api/calculator/profit', {
        selling_price: Number(current.selling_price || 0),
        production_cost: Number(current.production_cost || 0),
        platform_fees: Number(current.platform_fees || 0),
        shipping_absorbed: Number(current.shipping_absorbed || 0),
        other_variable_costs: Number(current.other_variable_costs || 0),
        ad_spend: Number(current.ad_spend || 0),
        sales_count: Number(current.sales_count || 0),
      });
      setProfit(res);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void computeProfit(inputs);
    void api
      .get<{ records: PerformanceRecord[] }>('/api/ab-tracker')
      .then((res) => setRecords(res.records || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!spendRevCanvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    chartRef.current = new Chart(spendRevCanvasRef.current, {
      type: 'line',
      data: {
        labels: records.length ? records.map((r) => r.recorded_date || r.creative_name) : ['No Data'],
        datasets: [
          {
            label: 'Revenue ($)',
            data: records.length ? records.map((r) => r.revenue) : [0],
            borderColor: '#B6FF00',
            backgroundColor: 'rgba(182, 255, 0, 0.14)',
            fill: true,
            tension: 0.25,
          },
          {
            label: 'Ad Spend ($)',
            data: records.length ? records.map((r) => r.spend) : [0],
            borderColor: '#FFFFFF',
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            fill: true,
            tension: 0.25,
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
  }, [records]);

  const updateInput = (k: keyof typeof inputs, v: string) => {
    const next = { ...inputs, [k]: v };
    setInputs(next);
    void computeProfit(next);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Unit Economics & CSV Reporting
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Profit Calculator & Analytics Reports</h1>
        <p className="text-sm text-[#888888] mt-1">
          Compute break-even ROAS and net profit after ad spend, inspect spend vs revenue trends, and download spreadsheet-safe CSV exports.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Profit & Ad Budget Calculator</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { k: 'selling_price', label: 'Selling Price ($)' },
              { k: 'production_cost', label: 'Production Cost ($)' },
              { k: 'platform_fees', label: 'Checkout / Payment Fees ($)' },
              { k: 'shipping_absorbed', label: 'Shipping Absorbed ($)' },
              { k: 'other_variable_costs', label: 'Packaging / Tags ($)' },
              { k: 'ad_spend', label: 'Total Ad Spend ($)' },
              { k: 'sales_count', label: 'Recorded Orders (Units)' },
            ].map((field) => (
              <div key={field.k}>
                <label className="block text-[11px] text-[#888888] mb-1">{field.label}</label>
                <input
                  type="number"
                  step="0.01"
                  value={inputs[field.k as keyof typeof inputs]}
                  onChange={(e) => updateInput(field.k as keyof typeof inputs, e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
                />
              </div>
            ))}
          </div>

          {profit && (
            <div className="space-y-3 pt-3 border-t border-[#242424]">
              <div className="grid grid-cols-2 gap-2.5 font-mono">
                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3">
                  <span className="block text-[10px] text-[#888888]">UNIT CONTRIBUTION</span>
                  <span className="text-lg font-bold text-white tabular-nums">
                    ${profit.net_contribution_per_sale_before_ads.toFixed(2)}
                  </span>
                </div>
                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3">
                  <span className="block text-[10px] text-[#888888]">BREAK-EVEN ROAS</span>
                  <span className="text-lg font-bold text-[#B6FF00] tabular-nums">
                    {profit.break_even_roas.toFixed(2)}x
                  </span>
                </div>
                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3">
                  <span className="block text-[10px] text-[#888888]">ACTUAL CAC / ORDER</span>
                  <span className="text-lg font-bold text-white tabular-nums">${profit.cac.toFixed(2)}</span>
                </div>
                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3">
                  <span className="block text-[10px] text-[#888888]">NET PROFIT AFTER ADS</span>
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      profit.net_profit_after_ads >= 0 ? 'text-[#B6FF00]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    ${profit.net_profit_after_ads.toFixed(2)}
                  </span>
                </div>
              </div>

              {profit.warnings.map((w, idx) => (
                <div key={idx} className="p-2.5 bg-[#211A0A] border border-[#594414] rounded text-xs text-[#FCD34D] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Spend vs Revenue Trend (Chart.js)</h2>
              <p className="text-xs text-[#888888]">
                Visualizes recorded manual/actual performance logs stored in SQLite.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void downloadAuthenticatedBlob('/api/analytics/export.csv', 'acidmart_analytics_report.csv')
              }
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export CSV Report
            </button>
          </div>

          <div className="h-72 relative">
            <canvas ref={spendRevCanvasRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
