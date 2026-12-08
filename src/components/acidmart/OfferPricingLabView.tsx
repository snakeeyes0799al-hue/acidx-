import { useEffect, useState } from 'react';
import { AlertTriangle, DollarSign, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { OfferPricingResult, Product } from '../../types/acidmart';

interface OfferPricingLabViewProps {
  products: Product[];
}

interface SavedPricingRow {
  id: number;
  scenario_name: string;
  proposed_selling_price: number;
  discount_pct: number;
  bundle_size: number;
  bundle_price: number;
  results_json: string;
  warnings_json: string;
  created_at: string;
}

export default function OfferPricingLabView({ products }: OfferPricingLabViewProps) {
  const lead = products[0];
  const [form, setForm] = useState({
    scenario_name: lead ? `${lead.name} Offer Test` : 'ACIDMART Offer Strategy',
    product_id: lead ? String(lead.id) : '',
    production_cost: lead ? String(lead.production_cost) : '34.5',
    current_selling_price: lead ? String(lead.selling_price) : '125',
    proposed_selling_price: lead ? String(lead.selling_price) : '125',
    platform_fees: '5.5',
    shipping_costs: '9.0',
    discount_pct: '0',
    bundle_size: '2',
    bundle_price: '220',
    ad_expenditure: '400',
  });
  const [sim, setSim] = useState<OfferPricingResult | null>(null);
  const [history, setHistory] = useState<SavedPricingRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const loadHistory = async () => {
    try {
      setHistory(await api.get<SavedPricingRow[]>('/api/pricing-lab'));
    } catch {
      // Ignore
    }
  };

  const runSimulation = async (save: boolean) => {
    setErr('');
    if (save) {
      setNotice('');
      setSaving(true);
    }
    try {
      const res = await api.post<{ simulation: OfferPricingResult }>('/api/pricing-lab/simulate', {
        scenario_name: form.scenario_name,
        product_id: form.product_id ? Number(form.product_id) : null,
        production_cost: Number(form.production_cost || 0),
        current_selling_price: Number(form.current_selling_price || 0),
        proposed_selling_price: Number(form.proposed_selling_price || 0),
        platform_fees: Number(form.platform_fees || 0),
        shipping_costs: Number(form.shipping_costs || 0),
        discount_pct: Number(form.discount_pct || 0),
        bundle_size: Number(form.bundle_size || 2),
        bundle_price: Number(form.bundle_price || 0),
        ad_expenditure: Number(form.ad_expenditure || 0),
        save,
      });
      setSim(res.simulation);
      if (save) {
        setNotice(`Saved pricing scenario '${form.scenario_name}'.`);
        await loadHistory();
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Pricing calculation failed.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    void runSimulation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form.production_cost,
    form.current_selling_price,
    form.proposed_selling_price,
    form.platform_fees,
    form.shipping_costs,
    form.discount_pct,
    form.bundle_size,
    form.bundle_price,
    form.ad_expenditure,
  ]);

  const applyCatalogProduct = (pid: string) => {
    const p = products.find((x) => String(x.id) === pid);
    if (!p) {
      setForm((prev) => ({ ...prev, product_id: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      product_id: pid,
      scenario_name: `${p.name} Offer Test`,
      production_cost: String(p.production_cost),
      current_selling_price: String(p.selling_price),
      proposed_selling_price: String(p.selling_price),
      bundle_price: String(Math.round(p.selling_price * 1.8)),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Unit Economics & Margin Guardrails · Offer Comparison
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Offer & Pricing Lab</h1>
        <p className="text-sm text-[#888888] mt-1">
          Stress-test discounts, bundles, and selling prices against production cost, Fourthwall/payment fees, shipping, and ad acquisition ceilings.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {notice && <div className="p-3 bg-[#121F14] border border-[#245B2C] text-sm text-[#B6FF00] rounded">{notice}</div>}

      <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Pricing & Bundle Inputs</h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void runSimulation(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Pricing Strategy'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Product Preset</label>
            <select
              value={form.product_id}
              onChange={(e) => applyCatalogProduct(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              <option value="">Custom Item</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (${p.selling_price})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Scenario Label</label>
            <input
              value={form.scenario_name}
              onChange={(e) => setForm({ ...form, scenario_name: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
          {[
            { k: 'production_cost', label: 'Unit Cost ($)' },
            { k: 'current_selling_price', label: 'Current Price ($)' },
            { k: 'proposed_selling_price', label: 'Proposed Price ($)' },
            { k: 'platform_fees', label: 'Fees ($)' },
            { k: 'shipping_costs', label: 'Shipping ($)' },
            { k: 'discount_pct', label: 'Discount (%)' },
            { k: 'bundle_size', label: 'Bundle Qty' },
            { k: 'bundle_price', label: 'Bundle Price ($)' },
            { k: 'ad_expenditure', label: 'Ad Spend ($)' },
          ].map((f) => (
            <div key={f.k}>
              <label className="block text-[11px] text-[#888888] mb-1">{f.label}</label>
              <input
                type="number"
                step="any"
                min="0"
                value={form[f.k as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [f.k]: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono border rounded tabular-nums"
              />
            </div>
          ))}
        </div>
      </div>

      {sim && sim.warnings.length > 0 && (
        <div className="space-y-2">
          {sim.warnings.map((w, idx) => (
            <div
              key={idx}
              className="p-3.5 bg-[#231414] border border-[#7F1D1D] rounded flex items-center gap-2.5 text-xs text-[#FCA5A5]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {sim && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 font-mono">
            {[
              { label: 'Net Price', val: `$${sim.effective_selling_price}` },
              { label: 'Gross Profit', val: `$${sim.gross_profit}` },
              { label: 'Profit / Unit', val: `$${sim.profit_per_product}`, ok: sim.profit_per_product > 0 },
              { label: 'Contrib. Margin', val: `${sim.contribution_margin_pct}%`, ok: sim.contribution_margin_pct >= 20 },
              { label: 'Break-Even Price', val: `$${sim.break_even_selling_price}` },
              { label: 'Break-Even ROAS', val: `${sim.break_even_roas}x` },
              { label: 'Max Afford. CAC', val: `$${sim.max_affordable_cac}` },
              { label: 'Bundle Profit', val: `$${sim.bundle.bundle_profit}`, ok: sim.bundle.bundle_profit > 0 },
            ].map((k) => (
              <div key={k.label} className="bg-[#151515] border border-[#242424] rounded p-3">
                <span className="block text-[10px] uppercase text-[#888888]">{k.label}</span>
                <span className={`text-base font-bold tabular-nums ${k.ok === false ? 'text-[#FCA5A5]' : 'text-[#B6FF00]'}`}>
                  {k.val}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-[#151515] border border-[#242424] rounded p-5 overflow-x-auto">
              <h2 className="text-base font-bold text-white mb-3">Pricing Strategy Comparison</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#242424] font-mono text-[10px] uppercase text-[#888888]">
                    <th className="py-2 pr-3">Strategy</th>
                    <th className="py-2 px-2 text-right">Net Price</th>
                    <th className="py-2 px-2 text-right">Discount</th>
                    <th className="py-2 px-2 text-right">Unit Profit</th>
                    <th className="py-2 px-2 text-right">Margin %</th>
                    <th className="py-2 px-2 text-right">BE ROAS</th>
                    <th className="py-2 pl-2 text-right">Max CAC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222222] font-mono tabular-nums">
                  {sim.strategies.map((s) => (
                    <tr key={s.strategy} className="hover:bg-[#1A1A1A]">
                      <td className="py-2.5 pr-3 font-sans font-semibold text-white">{s.strategy}</td>
                      <td className="py-2.5 px-2 text-right text-white">${s.effective_price.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right text-[#888888]">{s.discount_pct}%</td>
                      <td className={`py-2.5 px-2 text-right font-bold ${s.profit_per_unit > 0 ? 'text-[#B6FF00]' : 'text-[#FCA5A5]'}`}>
                        ${s.profit_per_unit.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#CCCCCC]">{s.margin_pct}%</td>
                      <td className="py-2.5 px-2 text-right text-white">{s.break_even_roas}x</td>
                      <td className="py-2.5 pl-2 text-right text-white">${s.max_cac.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-4 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 text-xs">
              <h2 className="text-base font-bold text-white">Discount & Bundle Impact</h2>
              <div className="space-y-2 font-mono tabular-nums">
                <div className="flex justify-between py-1 border-b border-[#222222]">
                  <span className="text-[#888888]">Discount Dollar Impact</span>
                  <span className="text-white">-${sim.discount_impact_dollars.toFixed(2)} / unit</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#222222]">
                  <span className="text-[#888888]">Delta vs Current Price</span>
                  <span className={sim.margin_delta_vs_current >= 0 ? 'text-[#B6FF00]' : 'text-[#FCA5A5]'}>
                    {sim.margin_delta_vs_current >= 0 ? '+' : ''}${sim.margin_delta_vs_current.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#222222]">
                  <span className="text-[#888888]">Units to Cover Ad Budget</span>
                  <span className="text-white">{sim.break_even_units_for_ad_budget} orders</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#222222]">
                  <span className="text-[#888888]">{sim.bundle.bundle_size}-Unit Bundle Cost</span>
                  <span className="text-white">${sim.bundle.bundle_cost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#888888]">Bundle Margin / BE ROAS</span>
                  <span className="text-[#B6FF00]">
                    {sim.bundle.bundle_margin_pct}% · {sim.bundle.bundle_break_even_roas}x
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Saved Pricing Scenarios ({history.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {history.map((h) => (
              <div key={h.id} className="bg-[#101010] border border-[#242424] rounded p-3.5 text-xs space-y-1">
                <p className="font-bold text-white">{h.scenario_name}</p>
                <p className="font-mono text-[#B6FF00] tabular-nums">
                  Price ${h.proposed_selling_price} · Discount {h.discount_pct}% · Bundle {h.bundle_size}x for ${h.bundle_price}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
