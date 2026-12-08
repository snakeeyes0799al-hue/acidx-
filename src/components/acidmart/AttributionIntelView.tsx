import { useEffect, useState, type FormEvent } from 'react';
import { Copy, Link2, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { AttributionRecord, Product } from '../../types/acidmart';

interface AttributionIntelViewProps {
  products: Product[];
}

interface AttributionSummary {
  totals: {
    website_visits: number;
    product_views: number;
    add_to_carts: number;
    purchases: number;
    revenue: number;
    ad_spend: number;
    roas: number;
    cpa: number;
    visit_to_purchase_pct: number;
  };
  honesty_notice: string;
}

export default function AttributionIntelView({ products }: AttributionIntelViewProps) {
  const lead = products[0];
  const [form, setForm] = useState({
    base_url: lead ? lead.product_url : 'https://acidmart.example.com/products/acid-01-boxy-hoodie',
    utm_source: 'instagram',
    utm_medium: 'paid_social',
    utm_campaign: 'drop_01',
    utm_content: 'concept_c_reel',
    utm_term: 'boxy_hoodie',
    platform: 'Instagram',
    campaign_name: 'DROP 01 Hoodie Reels',
    creative_name: 'Concept C · Bold Hook',
    product_id: lead ? String(lead.id) : '',
    website_visits: '280',
    product_views: '220',
    add_to_carts: '31',
    purchases: '11',
    revenue: '1375',
    ad_spend: '210',
    data_source: 'manual',
    integration_provider: 'none',
    recorded_date: '2026-12-08',
  });
  const [builtUrl, setBuiltUrl] = useState('');
  const [records, setRecords] = useState<AttributionRecord[]>([]);
  const [summary, setSummary] = useState<AttributionSummary | null>(null);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const loadAttribution = async () => {
    try {
      const res = await api.get<{ records: AttributionRecord[]; summary: AttributionSummary }>('/api/attribution');
      setRecords(res.records);
      setSummary(res.summary);
    } catch {
      // Ignore
    }
  };

  const refreshUtm = async () => {
    try {
      const res = await api.post<{ tracking_url: string }>('/api/attribution/utm', {
        base_url: form.base_url,
        utm_source: form.utm_source,
        utm_medium: form.utm_medium,
        utm_campaign: form.utm_campaign,
        utm_content: form.utm_content,
        utm_term: form.utm_term,
      });
      setBuiltUrl(res.tracking_url);
      setErr('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Invalid tracking URL.');
    }
  };

  useEffect(() => {
    void loadAttribution();
  }, []);

  useEffect(() => {
    void refreshUtm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.base_url, form.utm_source, form.utm_medium, form.utm_campaign, form.utm_content, form.utm_term]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setNotice('');
    try {
      await api.post('/api/attribution', {
        ...form,
        tracking_url: builtUrl,
        product_id: form.product_id ? Number(form.product_id) : null,
        website_visits: Number(form.website_visits || 0),
        product_views: Number(form.product_views || 0),
        add_to_carts: Number(form.add_to_carts || 0),
        purchases: Number(form.purchases || 0),
        revenue: Number(form.revenue || 0),
        ad_spend: Number(form.ad_spend || 0),
      });
      setNotice('Recorded campaign attribution entry cleanly.');
      await loadAttribution();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save attribution record.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          UTM Builder & Source Attribution · Manual, Imported & Authorized Connectors
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Campaign Attribution Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Generate clean UTM tracking links and attribute traffic, add-to-carts, purchases, and revenue by platform, creative, and product without fabricating tracking telemetry.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {notice && <div className="p-3 bg-[#121F14] border border-[#245B2C] text-sm text-[#B6FF00] rounded">{notice}</div>}

      <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[#B6FF00]" />
          <h2 className="text-base font-bold text-white">UTM Link Builder & Attribution Log</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2">
            <label className="block text-[11px] text-[#888888] mb-1">Destination Product URL</label>
            <input
              required
              type="url"
              value={form.base_url}
              onChange={(e) => setForm({ ...form, base_url: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs font-mono border rounded"
            />
          </div>
          {[
            { k: 'utm_source', label: 'utm_source' },
            { k: 'utm_medium', label: 'utm_medium' },
            { k: 'utm_campaign', label: 'utm_campaign' },
            { k: 'utm_content', label: 'utm_content' },
          ].map((u) => (
            <div key={u.k}>
              <label className="block text-[11px] text-[#888888] mb-1">{u.label}</label>
              <input
                value={form[u.k as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [u.k]: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono border rounded"
              />
            </div>
          ))}
        </div>

        {builtUrl && (
          <div className="p-3 bg-[#101010] border border-[#242424] rounded flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-[#B6FF00] truncate">{builtUrl}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(builtUrl);
                setNotice('UTM tracking link copied to clipboard.');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1E1E1E] text-xs text-white rounded shrink-0 cursor-pointer"
            >
              <Copy className="w-3 h-3" /> Copy Link
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Platform</label>
            <select
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs border rounded"
            >
              {['Instagram', 'TikTok', 'Facebook', 'Google Ads', 'YouTube', 'Pinterest'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Data Source</label>
            <select
              value={form.data_source}
              onChange={(e) => setForm({ ...form, data_source: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs font-mono border rounded"
            >
              <option value="manual">Manual Entry</option>
              <option value="imported">Imported CSV</option>
              <option value="automatic">Authorised API Sync</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Connector Readiness</label>
            <select
              value={form.integration_provider}
              onChange={(e) => setForm({ ...form, integration_provider: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs font-mono border rounded"
            >
              <option value="none">None Connected</option>
              <option value="ga4">GA4 (Config Required)</option>
              <option value="meta_pixel">Meta Pixel (Config Required)</option>
              <option value="google_ads">Google Ads (Config Required)</option>
            </select>
          </div>
          {[
            { k: 'website_visits', label: 'Visits' },
            { k: 'product_views', label: 'Product Views' },
            { k: 'add_to_carts', label: 'Add to Carts' },
            { k: 'purchases', label: 'Purchases' },
            { k: 'revenue', label: 'Revenue ($)' },
            { k: 'ad_spend', label: 'Ad Spend ($)' },
          ].map((m) => (
            <div key={m.k}>
              <label className="block text-[11px] text-[#888888] mb-1">{m.label}</label>
              <input
                type="number"
                step="any"
                value={form[m.k as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [m.k]: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono border rounded tabular-nums"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Log Attribution Snapshot
        </button>
      </form>

      {summary && (
        <>
          <div className="p-3 bg-[#101820] border border-[#243B4A] rounded text-xs text-[#93C5FD]">
            {summary.honesty_notice}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 font-mono">
            {[
              { label: 'Visits', val: summary.totals.website_visits },
              { label: 'Prod. Views', val: summary.totals.product_views },
              { label: 'Add to Carts', val: summary.totals.add_to_carts },
              { label: 'Purchases', val: summary.totals.purchases },
              { label: 'Visit -> Buy', val: `${summary.totals.visit_to_purchase_pct}%` },
              { label: 'Spend', val: `$${summary.totals.ad_spend}` },
              { label: 'Revenue', val: `$${summary.totals.revenue}` },
              { label: 'Calc ROAS', val: `${summary.totals.roas}x` },
            ].map((k) => (
              <div key={k.label} className="bg-[#151515] border border-[#242424] rounded p-3">
                <span className="block text-[10px] uppercase text-[#888888]">{k.label}</span>
                <span className="text-base font-bold text-[#B6FF00] tabular-nums">{k.val}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {records.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 overflow-x-auto">
          <h2 className="text-base font-bold text-white mb-3">Attributed Activity Log ({records.length})</h2>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#242424] font-mono text-[10px] uppercase text-[#888888]">
                <th className="py-2 pr-3">Platform / Campaign</th>
                <th className="py-2 px-2">UTM Campaign</th>
                <th className="py-2 px-2">Source</th>
                <th className="py-2 px-2 text-right">Visits</th>
                <th className="py-2 px-2 text-right">Purchases</th>
                <th className="py-2 px-2 text-right">Spend</th>
                <th className="py-2 pl-2 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222222] font-mono tabular-nums">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3 font-sans text-white">{r.platform} · {r.campaign_name}</td>
                  <td className="py-2 px-2 text-[#888888]">{r.utm_campaign}</td>
                  <td className="py-2 px-2 text-[#B6FF00]">{r.data_source}</td>
                  <td className="py-2 px-2 text-right text-[#CCCCCC]">{r.website_visits}</td>
                  <td className="py-2 px-2 text-right text-white">{r.purchases}</td>
                  <td className="py-2 px-2 text-right text-[#CCCCCC]">${r.ad_spend.toFixed(2)}</td>
                  <td className="py-2 pl-2 text-right text-[#B6FF00]">${r.revenue.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
