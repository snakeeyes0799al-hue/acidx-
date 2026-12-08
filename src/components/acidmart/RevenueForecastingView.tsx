import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { AlertCircle, Calculator, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { ForecastResult, Product } from '../../types/acidmart';

interface RevenueForecastingViewProps {
  products: Product[];
}

interface SavedForecastRow {
  id: number;
  forecast_name: string;
  selling_price: number;
  production_cost: number;
  ad_budget: number;
  scenarios_json: string;
  disclaimer: string;
  created_at: string;
}

export default function RevenueForecastingView({ products }: RevenueForecastingViewProps) {
  const leadProduct = products[0];
  const [form, setForm] = useState({
    forecast_name: leadProduct ? `${leadProduct.name} Drop Forecast` : 'Capsule Drop Forecast',
    product_id: leadProduct ? String(leadProduct.id) : '',
    selling_price: leadProduct ? String(leadProduct.selling_price) : '125',
    production_cost: leadProduct ? String(leadProduct.production_cost) : '34.5',
    platform_fees: '5.5',
    shipping_costs: '9.0',
    other_variable_expenses: '2.0',
    ad_budget: '450',
    estimated_clicks: '650',
    estimated_conversion_rate: '2.8',
    expected_sales: '0',
  });
  const [result, setResult] = useState<ForecastResult | null>(null);
  const [history, setHistory] = useState<SavedForecastRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const loadHistory = async () => {
    try {
      const rows = await api.get<SavedForecastRow[]>('/api/forecasting');
      setHistory(rows);
    } catch {
      // Ignore
    }
  };

  const runCalculation = async (saveSnapshot: boolean) => {
    setErr('');
    setNotice('');
    if (saveSnapshot) setSaving(true);
    try {
      const payload = {
        forecast_name: form.forecast_name,
        product_id: form.product_id ? Number(form.product_id) : null,
        selling_price: Number(form.selling_price || 0),
        production_cost: Number(form.production_cost || 0),
        platform_fees: Number(form.platform_fees || 0),
        shipping_costs: Number(form.shipping_costs || 0),
        other_variable_expenses: Number(form.other_variable_expenses || 0),
        ad_budget: Number(form.ad_budget || 0),
        estimated_clicks: Number(form.estimated_clicks || 0),
        estimated_conversion_rate: Number(form.estimated_conversion_rate || 0),
        expected_sales: Number(form.expected_sales || 0),
        save: saveSnapshot,
      };
      const res = await api.post<{ forecast: ForecastResult; saved?: SavedForecastRow }>(
        '/api/forecasting',
        payload
      );
      setResult(res.forecast);
      if (saveSnapshot) {
        setNotice('Forecast scenario saved to SQLite history.');
        await loadHistory();
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Forecast calculation failed.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    void runCalculation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form.selling_price,
    form.production_cost,
    form.platform_fees,
    form.shipping_costs,
    form.other_variable_expenses,
    form.ad_budget,
    form.estimated_clicks,
    form.estimated_conversion_rate,
    form.expected_sales,
  ]);

  useEffect(() => {
    if (!canvasRef.current || !result) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    const list = [
      result.scenarios.conservative,
      result.scenarios.base,
      result.scenarios.optimistic,
    ];
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: list.map((s) => s.label),
        datasets: [
          {
            label: 'Revenue ($)',
            data: list.map((s) => s.revenue_projection),
            backgroundColor: '#FFFFFF',
            borderRadius: 2,
          },
          {
            label: 'Contribution Margin ($)',
            data: list.map((s) => s.contribution_margin),
            backgroundColor: '#888888',
            borderRadius: 2,
          },
          {
            label: 'Expected Profit ($)',
            data: list.map((s) => s.expected_profit),
            backgroundColor: '#B6FF00',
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
          x: { ticks: { color: '#FFFFFF', font: { family: 'JetBrains Mono', size: 11 } }, grid: { color: '#1E1E1E' } },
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
  }, [result]);

  const applyProductPreset = (pid: string) => {
    const found = products.find((p) => String(p.id) === pid);
    if (!found) {
      setForm((prev) => ({ ...prev, product_id: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      product_id: pid,
      forecast_name: `${found.name} Drop Forecast`,
      selling_price: String(found.selling_price),
      production_cost: String(found.production_cost),
    }));
  };

  const scenariosList = result
    ? [result.scenarios.conservative, result.scenarios.base, result.scenarios.optimistic]
    : [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Scenario Modeling · Conservative / Base / Optimistic
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Revenue Forecasting Engine</h1>
        <p className="text-sm text-[#888888] mt-1">
          Model unit economics, break-even thresholds, affordable CPA, and ad-spend scenarios before committing budget.
        </p>
      </div>

      <div className="p-3.5 bg-[#211A0A] border border-[#594414] rounded flex items-center gap-2.5 text-xs text-[#FCD34D]">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>
          {result?.disclaimer ||
            'Hypothetical financial projection based on user assumptions — not a guaranteed outcome.'}
        </span>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {notice && <div className="p-3 bg-[#121F14] border border-[#245B2C] text-sm text-[#B6FF00] rounded">{notice}</div>}

      <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Adjustable Financial Assumptions</h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void runCalculation(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Forecast Snapshot'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Load Catalog Garment</label>
            <select
              value={form.product_id}
              onChange={(e) => applyProductPreset(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              <option value="">Custom Product Inputs</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (${p.selling_price})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Forecast Scenario Title</label>
            <input
              value={form.forecast_name}
              onChange={(e) => setForm({ ...form, forecast_name: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Override Expected Sales (0 = Auto)</label>
            <input
              type="number"
              min="0"
              value={form.expected_sales}
              onChange={(e) => setForm({ ...form, expected_sales: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { k: 'selling_price', label: 'Selling Price ($)' },
            { k: 'production_cost', label: 'Unit Cost ($)' },
            { k: 'platform_fees', label: 'Fees ($/unit)' },
            { k: 'shipping_costs', label: 'Shipping ($/unit)' },
            { k: 'other_variable_expenses', label: 'Other Var ($)' },
            { k: 'ad_budget', label: 'Ad Budget ($)' },
            { k: 'estimated_clicks', label: 'Est. Clicks' },
            { k: 'estimated_conversion_rate', label: 'Est. CVR (%)' },
          ].map((field) => (
            <div key={field.k}>
              <label className="block text-[11px] text-[#888888] mb-1">{field.label}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={form[field.k as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [field.k]: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono border rounded tabular-nums"
              />
            </div>
          ))}
        </div>
      </div>

      {result && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
            {[
              { label: 'Unit Contribution', val: `$${result.unit_contribution}` },
              { label: 'Max Affordable CPA', val: `$${result.max_affordable_cpa}` },
              { label: 'Base Projected Sales', val: String(result.scenarios.base.projected_sales) },
              {
                label: 'Base Net Profit',
                val: `$${result.scenarios.base.expected_profit}`,
                highlight: result.scenarios.base.expected_profit >= 0,
              },
              { label: 'Break-Even Units', val: String(result.scenarios.base.break_even_sales) },
              { label: 'Break-Even CVR', val: `${result.scenarios.base.break_even_cvr_pct}%` },
            ].map((k) => (
              <div key={k.label} className="bg-[#151515] border border-[#242424] rounded p-3.5">
                <span className="block text-[10px] uppercase text-[#888888]">{k.label}</span>
                <span
                  className={`text-lg font-bold tabular-nums ${
                    k.highlight === false ? 'text-[#FCA5A5]' : 'text-[#B6FF00]'
                  }`}
                >
                  {k.val}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#151515] border border-[#242424] rounded p-5">
              <h2 className="text-base font-bold text-white mb-3">Scenario Comparison Chart</h2>
              <div className="h-72 relative">
                <canvas ref={canvasRef} />
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 overflow-x-auto">
              <h2 className="text-base font-bold text-white mb-3">3-Scenario Breakdown</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#242424] font-mono text-[10px] uppercase text-[#888888]">
                    <th className="py-2 pr-3">Scenario</th>
                    <th className="py-2 px-2 text-right">Clicks</th>
                    <th className="py-2 px-2 text-right">Units</th>
                    <th className="py-2 px-2 text-right">Revenue</th>
                    <th className="py-2 px-2 text-right">Var Costs</th>
                    <th className="py-2 px-2 text-right">Contrib.</th>
                    <th className="py-2 px-2 text-right">Profit</th>
                    <th className="py-2 pl-2 text-right">ROAS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222222] font-mono tabular-nums">
                  {scenariosList.map((s) => (
                    <tr key={s.label} className="hover:bg-[#1A1A1A]">
                      <td className="py-2.5 pr-3 font-sans font-semibold text-white">{s.label}</td>
                      <td className="py-2.5 px-2 text-right text-[#CCCCCC]">{s.projected_clicks}</td>
                      <td className="py-2.5 px-2 text-right text-white">{s.projected_sales}</td>
                      <td className="py-2.5 px-2 text-right text-white">${s.revenue_projection.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right text-[#888888]">${s.variable_costs.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right text-[#CCCCCC]">${s.contribution_margin.toFixed(2)}</td>
                      <td
                        className={`py-2.5 px-2 text-right font-bold ${
                          s.expected_profit >= 0 ? 'text-[#B6FF00]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        ${s.expected_profit.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-white">{s.roas}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Saved Forecast Archive ({history.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.map((h) => {
              let baseProfit = 0;
              let baseRoas = 0;
              try {
                const sc = JSON.parse(h.scenarios_json || '{}') as ForecastResult['scenarios'];
                baseProfit = sc.base?.expected_profit ?? 0;
                baseRoas = sc.base?.roas ?? 0;
              } catch {
                // Ignore
              }
              return (
                <div key={h.id} className="bg-[#101010] border border-[#242424] rounded p-3.5 text-xs space-y-1">
                  <p className="font-bold text-white">{h.forecast_name}</p>
                  <p className="font-mono text-[#888888] tabular-nums">
                    Price ${h.selling_price} · Cost ${h.production_cost} · Budget ${h.ad_budget}
                  </p>
                  <p className="font-mono text-[#B6FF00] tabular-nums">
                    Base Profit: ${baseProfit.toFixed(2)} · ROAS: {baseRoas}x
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
