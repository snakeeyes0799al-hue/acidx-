import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Calendar, CheckSquare, Rocket, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { LaunchSimulationResult, Product } from '../../types/acidmart';

interface LaunchSimulatorViewProps {
  products: Product[];
}

interface SavedSimulationRow {
  id: number;
  collection_name: string;
  product_name: string;
  product_count: number;
  selling_price: number;
  production_cost: number;
  available_sizes: string;
  expected_demand: number;
  marketing_budget: number;
  target_market: string;
  launch_date: string;
  campaign_duration_days: number;
  expected_conversion_rate: number;
  scenarios_json: string;
  assets_plan_json: string;
  disclaimer: string;
  created_at: string;
}

export default function LaunchSimulatorView({ products }: LaunchSimulatorViewProps) {
  const lead = products[0];
  const [form, setForm] = useState({
    collection_name: 'DROP 02 // HEAVYWEIGHT ARCHIVE',
    product_name: lead ? lead.name : 'ACID-01 Heavyweight Acid Hoodie',
    product_count: '3',
    selling_price: lead ? String(lead.selling_price) : '125',
    production_cost: lead ? String(lead.production_cost) : '34.5',
    available_sizes: lead ? lead.available_sizes : 'S, M, L, XL',
    expected_demand: '75',
    marketing_budget: '500',
    target_market: 'Independent streetwear collectors (US / UK / KE)',
    launch_date: '2026-12-20',
    campaign_duration_days: '14',
    expected_conversion_rate: '2.5',
  });
  const [sim, setSim] = useState<LaunchSimulationResult | null>(null);
  const [history, setHistory] = useState<SavedSimulationRow[]>([]);
  const [running, setRunning] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const loadHistory = async () => {
    try {
      const rows = await api.get<SavedSimulationRow[]>('/api/launch-simulator');
      setHistory(rows);
    } catch {
      // Ignore
    }
  };

  const runSimulation = async (savePlan: boolean) => {
    setRunning(true);
    setErr('');
    setNotice('');
    try {
      const payload = {
        ...form,
        product_count: Number(form.product_count || 1),
        selling_price: Number(form.selling_price || 0),
        production_cost: Number(form.production_cost || 0),
        expected_demand: Number(form.expected_demand || 1),
        marketing_budget: Number(form.marketing_budget || 0),
        campaign_duration_days: Number(form.campaign_duration_days || 14),
        expected_conversion_rate: Number(form.expected_conversion_rate || 2.0),
        save: savePlan,
      };
      const res = await api.post<{ simulation: LaunchSimulationResult }>('/api/launch-simulator/run', payload);
      setSim(res.simulation);
      if (savePlan) {
        setNotice(`Saved launch blueprint for ${form.collection_name}.`);
        await loadHistory();
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Launch simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void loadHistory();
    void runSimulation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runSimulation(false);
  };

  const applyCatalogProduct = (idStr: string) => {
    const found = products.find((p) => String(p.id) === idStr);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      product_name: found.name,
      selling_price: String(found.selling_price),
      production_cost: String(found.production_cost),
      available_sizes: found.available_sizes,
    }));
  };

  const restoreSaved = (row: SavedSimulationRow) => {
    setForm({
      collection_name: row.collection_name,
      product_name: row.product_name,
      product_count: String(row.product_count),
      selling_price: String(row.selling_price),
      production_cost: String(row.production_cost),
      available_sizes: row.available_sizes,
      expected_demand: String(row.expected_demand),
      marketing_budget: String(row.marketing_budget),
      target_market: row.target_market,
      launch_date: row.launch_date,
      campaign_duration_days: String(row.campaign_duration_days),
      expected_conversion_rate: String(row.expected_conversion_rate),
    });
    try {
      const scenarios = JSON.parse(row.scenarios_json) as LaunchSimulationResult['scenarios'];
      const assetsPlan = JSON.parse(row.assets_plan_json) as LaunchSimulationResult['assets_plan'];
      const unitContrib = row.selling_price - row.production_cost;
      const totalProd = row.production_cost * row.expected_demand;
      const minCover = row.selling_price > 0 ? Math.ceil((totalProd + row.marketing_budget) / row.selling_price) : 0;
      const beAds = unitContrib > 0 ? Math.ceil(row.marketing_budget / unitContrib) : 0;
      setSim({
        collection_name: row.collection_name,
        product_name: row.product_name,
        break_even_sales_for_ads: beAds,
        min_sales_cover_launch_expenses: minCover,
        unit_contribution: Number(unitContrib.toFixed(2)),
        max_affordable_cpa: Number(Math.max(0, unitContrib).toFixed(2)),
        scenarios,
        assets_plan: assetsPlan,
        disclaimer: row.disclaimer,
      });
      setNotice(`Loaded saved simulation '${row.collection_name}'.`);
    } catch {
      // Ignore parse error
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Capsule Planning & Risk Modeling · Hypothetical Scenarios Only
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">ACIDMART Launch Simulator</h1>
        <p className="text-sm text-[#888888] mt-1">
          Stress-test clothing drop financials, compute break-even units, and generate a complete launch checklist, calendar, and review template.
        </p>
      </div>

      <div className="p-3.5 bg-[#211A0A] border border-[#594414] rounded flex items-center gap-2.5 text-xs text-[#FCD34D]">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>
          {sim?.disclaimer ||
            'ACIDMART Launch Simulator models hypothetical outcomes only — does not guarantee sales or profitability.'}
        </span>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {notice && <div className="p-3 bg-[#121F14] border border-[#245B2C] text-sm text-[#B6FF00] rounded">{notice}</div>}

      <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Drop Parameters</h2>
          </div>
          <select
            defaultValue=""
            onChange={(e) => applyCatalogProduct(e.target.value)}
            className="px-3 py-1.5 text-xs border rounded"
          >
            <option value="">Prefill from Product Library...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Collection Name</label>
            <input
              required
              value={form.collection_name}
              onChange={(e) => setForm({ ...form, collection_name: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Hero Product Name</label>
            <input
              required
              value={form.product_name}
              onChange={(e) => setForm({ ...form, product_name: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Target Market</label>
            <input
              value={form.target_market}
              onChange={(e) => setForm({ ...form, target_market: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Sizes Included</label>
            <input
              value={form.available_sizes}
              onChange={(e) => setForm({ ...form, available_sizes: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">SKUs in Drop</label>
            <input
              type="number"
              min="1"
              value={form.product_count}
              onChange={(e) => setForm({ ...form, product_count: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Selling Price ($)</label>
            <input
              type="number"
              step="any"
              value={form.selling_price}
              onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Production Cost ($)</label>
            <input
              type="number"
              step="any"
              value={form.production_cost}
              onChange={(e) => setForm({ ...form, production_cost: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Expected Demand (Units)</label>
            <input
              type="number"
              min="1"
              value={form.expected_demand}
              onChange={(e) => setForm({ ...form, expected_demand: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Marketing Budget ($)</label>
            <input
              type="number"
              step="any"
              value={form.marketing_budget}
              onChange={(e) => setForm({ ...form, marketing_budget: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Launch Date</label>
            <input
              type="date"
              value={form.launch_date}
              onChange={(e) => setForm({ ...form, launch_date: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Campaign Sprint (Days)</label>
            <input
              type="number"
              min="1"
              value={form.campaign_duration_days}
              onChange={(e) => setForm({ ...form, campaign_duration_days: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Expected CVR (%)</label>
            <input
              type="number"
              step="0.1"
              value={form.expected_conversion_rate}
              onChange={(e) => setForm({ ...form, expected_conversion_rate: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono border rounded tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" /> {running ? 'Simulating...' : 'Simulate Launch Scenarios'}
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void runSimulation(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save Launch Blueprint
          </button>
        </div>
      </form>

      {sim && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
            {[
              { label: 'Unit Contribution', val: `$${sim.unit_contribution}` },
              { label: 'Max Affordable CPA', val: `$${sim.max_affordable_cpa}` },
              { label: 'Break-Even Sales (Ads)', val: `${sim.break_even_sales_for_ads} units` },
              { label: 'Min Sales Cover Full Outlay', val: `${sim.min_sales_cover_launch_expenses} units` },
            ].map((k) => (
              <div key={k.label} className="bg-[#151515] border border-[#242424] rounded p-3.5">
                <span className="block text-[10px] uppercase text-[#888888]">{k.label}</span>
                <span className="text-lg font-bold text-[#B6FF00] tabular-nums">{k.val}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[sim.scenarios.conservative, sim.scenarios.expected, sim.scenarios.optimistic].map((sc) => (
              <div key={sc.label} className="bg-[#151515] border border-[#242424] rounded p-4 space-y-2">
                <h3 className="text-sm font-bold text-white">{sc.label}</h3>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums pt-1">
                  <div>
                    <span className="block text-[10px] text-[#888888]">Projected Units</span>
                    <span className="text-white font-bold">{sc.projected_units}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#888888]">Revenue Target</span>
                    <span className="text-white font-bold">${sc.revenue_target.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#888888]">Net Profit</span>
                    <span className={sc.expected_profit >= 0 ? 'text-[#B6FF00] font-bold' : 'text-[#FCA5A5] font-bold'}>
                      ${sc.expected_profit.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#888888]">Projected ROAS</span>
                    <span className="text-white font-bold">{sc.roas}x</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#B6FF00]" />
                <h3 className="text-base font-bold text-white">Pre-Launch Readiness Checklist</h3>
              </div>
              <ul className="space-y-2 text-xs text-[#CCCCCC] list-disc pl-4">
                {sim.assets_plan.checklist.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>

              <div className="pt-2 border-t border-[#242424] space-y-2 text-xs">
                <p className="font-mono text-[11px] uppercase text-[#B6FF00]">Paid Advertising & Social Plan</p>
                <p className="text-[#CCCCCC]">{sim.assets_plan.advertising_plan}</p>
                <p className="text-[#888888]">{sim.assets_plan.social_content_plan}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {sim.assets_plan.creative_variations.map((v) => (
                    <span key={v} className="px-2 py-1 bg-[#101010] border border-[#2A2A2A] rounded text-[11px] text-white">
                      {v}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B6FF00]" />
                <h3 className="text-base font-bold text-white">Rollout Timeline & Post-Launch Review</h3>
              </div>

              <div className="divide-y divide-[#222222] text-xs">
                {sim.assets_plan.marketing_calendar.map((step) => (
                  <div key={step.phase} className="py-2 flex items-start justify-between gap-4">
                    <span className="font-mono text-[#B6FF00] shrink-0">{step.phase}</span>
                    <span className="text-[#CCCCCC] text-right">{step.action}</span>
                  </div>
                ))}
              </div>

              <div className="bg-[#101010] border border-[#242424] rounded p-3.5 text-xs space-y-1.5">
                <p className="font-mono text-[10px] uppercase text-[#888888]">Post-Launch Review Template</p>
                {Object.entries(sim.assets_plan.post_launch_review_template).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <span className="font-mono text-[#888888]">{k.replace(/_/g, ' ')}:</span>
                    <span className="text-white text-right">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Saved Drop Simulations ({history.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => restoreSaved(row)}
                className="text-left bg-[#101010] hover:border-[#B6FF00] border border-[#242424] rounded p-3.5 text-xs space-y-1 cursor-pointer transition-colors"
              >
                <p className="font-bold text-white">{row.collection_name}</p>
                <p className="text-[#CCCCCC]">{row.product_name}</p>
                <p className="font-mono text-[11px] text-[#B6FF00] tabular-nums">
                  Launch {row.launch_date} · Budget ${row.marketing_budget} · Demand {row.expected_demand}u
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
