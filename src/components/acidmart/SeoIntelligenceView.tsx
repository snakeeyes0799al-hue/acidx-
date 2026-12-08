import { useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { api, downloadAuthenticatedBlob } from '../../services/api';
import type { Product, SeoRecord } from '../../types/acidmart';

interface SeoIntelligenceViewProps {
  products: Product[];
}

export default function SeoIntelligenceView({ products }: SeoIntelligenceViewProps) {
  const [productId, setProductId] = useState<string>(products[0] ? String(products[0].id) : '');
  const [records, setRecords] = useState<SeoRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadSeo = async () => {
    try {
      setRecords(await api.get<SeoRecord[]>('/api/seo'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadSeo();
  }, []);

  const handleGenerate = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.post('/api/seo/generate', {
        product_id: productId ? Number(productId) : null,
      });
      await loadSeo();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'SEO generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const active = records[0];

  const renderGroup = (title: string, jsonStr: string) => {
    const items: Array<{ keyword: string; relevance: string }> = JSON.parse(jsonStr || '[]');
    return (
      <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3 space-y-1.5">
        <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">{title}</span>
        {items.map((k, idx) => (
          <div key={idx} className="flex items-center justify-between gap-2 text-xs">
            <span className="text-white font-mono">{k.keyword}</span>
            <span className="text-[#888888] text-[11px]">{k.relevance}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#242424] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Structured Keyword Grouping · No Fabricated Search Volume
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">SEO & Keyword Intelligence</h1>
          <p className="text-sm text-[#888888] mt-1">
            Generate SEO titles, meta descriptions, Pinterest/YouTube/Google Ads keywords, and grouped keyword blueprints. Search volume and difficulty metrics are honestly marked unavailable without a live external keyword API.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            void downloadAuthenticatedBlob('/api/seo/export.csv', 'acidmart_seo_keywords.csv')
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs font-mono text-[#B6FF00] rounded shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export Keyword Research CSV
        </button>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <div className="bg-[#151515] border border-[#242424] rounded p-5 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs text-[#888888] mb-1">Select Catalog Product</label>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-3 py-2 text-sm border rounded"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.clothing_type})
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGenerate()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
        >
          <Search className="w-4 h-4" />
          {busy ? 'Building...' : 'Generate SEO Package'}
        </button>
      </div>

      {active && (
        <div className="space-y-4">
          <div className="bg-[#211A0A] border border-[#594414] rounded p-3 text-xs font-mono text-[#FCD34D]">
            METRICS NOTICE: {active.metrics_status}
          </div>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <div>
              <span className="font-mono text-[10px] uppercase text-[#888888]">SEO Title ({active.seo_title.length}/60 chars)</span>
              <p className="text-base font-bold text-white">{active.seo_title}</p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-[#888888]">Meta Description ({active.meta_description.length}/158 chars)</span>
              <p className="text-sm text-[#CCCCCC]">{active.meta_description}</p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-[#888888]">Optimized Product Description</span>
              <p className="text-xs text-[#CCCCCC] leading-relaxed">{active.product_description}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {renderGroup('1. Primary Keywords', active.primary_keywords_json)}
            {renderGroup('2. Secondary Keywords', active.secondary_keywords_json)}
            {renderGroup('3. Long-Tail Keywords', active.long_tail_keywords_json)}
            {renderGroup('4. Brand Keywords', active.brand_keywords_json)}
            {renderGroup('5. Product-Specific Keywords', active.product_specific_keywords_json)}
            <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3 space-y-2 text-xs">
              <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">
                Pinterest / YouTube / Google Ads
              </span>
              <p className="text-[#CCCCCC]"><strong className="text-white">Pinterest:</strong> {JSON.parse(active.pinterest_keywords_json || '[]').join(', ')}</p>
              <p className="text-[#CCCCCC]"><strong className="text-white">YouTube:</strong> {JSON.parse(active.youtube_keywords_json || '[]').join(', ')}</p>
              <p className="text-[#CCCCCC]"><strong className="text-white">Google Ads:</strong> {JSON.parse(active.google_ads_keywords_json || '[]').join(', ')}</p>
              <p className="font-mono text-[#B6FF00] pt-1">{active.hashtags}</p>
            </div>
          </div>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2">
            <h3 className="text-sm font-bold text-white">Actionable On-Page Opportunities</h3>
            {(JSON.parse(active.opportunities_json || '[]') as string[]).map((opp, idx) => (
              <p key={idx} className="text-xs text-[#CCCCCC]">• {opp}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
