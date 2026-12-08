import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { FileSpreadsheet, MessageSquareText, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import type { CustomerReviewAnalysis, Product } from '../../types/acidmart';

interface CustomerReviewIntelViewProps {
  products: Product[];
}

export default function CustomerReviewIntelView({ products }: CustomerReviewIntelViewProps) {
  const [productId, setProductId] = useState(products[0] ? String(products[0].id) : '');
  const [reportTitle, setReportTitle] = useState('Drop 01 Customer Review Audit');
  const [rawText, setRawText] = useState('');
  const [csvText, setCsvText] = useState('');
  const [csvFilename, setCsvFilename] = useState('');
  const [report, setReport] = useState<CustomerReviewAnalysis | null>(null);
  const [history, setHistory] = useState<Array<{ id: number; report_title: string; review_count: number; source_type: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const loadHistory = async () => {
    try {
      setHistory(await api.get('/api/reviews'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleCsvUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErr('CSV file must be 2 MB or smaller.');
      return;
    }
    setCsvFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setErr('');
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr('');
    try {
      const res = await api.post<{ report: CustomerReviewAnalysis }>('/api/reviews/analyse', {
        product_id: productId ? Number(productId) : null,
        report_title: reportTitle,
        raw_text: rawText,
        csv_text: csvText,
      });
      setReport(res.report);
      await loadHistory();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to analyse reviews.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Real Buyer Feedback Only · Zero Invented Testimonials
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Customer Review Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Upload customer review CSV exports or paste genuine reviews to extract recurring praises, quality concerns, delivery pain points, and ad angles.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleSubmit} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Product</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            >
              <option value="">All Store Reviews</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Audit Title</label>
            <input
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#888888] mb-1">Upload CSV Export (Optional)</label>
            <label className="flex items-center gap-2 px-3 py-2 text-xs bg-[#101010] border border-[#2A2A2A] rounded cursor-pointer truncate">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#B6FF00] shrink-0" />
              <span className="truncate">{csvFilename || 'Upload .csv (max 2 MB)'}</span>
              <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" />
            </label>
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-[#888888] mb-1">Paste Genuine Customer Reviews (One per line)</label>
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste real Fourthwall or email customer reviews here (one review per line)..."
            className="w-full px-3 py-2 text-xs border rounded"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50"
        >
          <MessageSquareText className="w-3.5 h-3.5" /> {loading ? 'Analysing Reviews...' : 'Analyse Real Feedback'}
        </button>
      </form>

      {report && (
        <div className="space-y-5">
          <div className="p-3 bg-[#101820] border border-[#243B4A] rounded text-xs text-[#93C5FD]">
            {report.honesty_notice} ({report.review_count} review entries processed from {report.source_type}).
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4 text-xs">
              <h2 className="text-base font-bold text-white">Extracted Customer Signals (User Data)</h2>
              <div className="flex flex-wrap gap-2 font-mono">
                {report.themes.map((t) => (
                  <span key={t.theme} className="px-2 py-1 bg-[#101010] border border-[#2A2A2A] rounded text-[#B6FF00] tabular-nums">
                    {t.theme} ({t.mentions})
                  </span>
                ))}
              </div>
              <div className="space-y-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#B6FF00] mb-1">Common Positive Feedback ({report.positives.length})</p>
                  {report.positives.length ? (
                    <ul className="list-disc pl-4 space-y-1 text-[#CCCCCC]">
                      {report.positives.slice(0, 5).map((p, i) => <li key={i}>&ldquo;{p}&rdquo;</li>)}
                    </ul>
                  ) : (
                    <p className="text-[#888888]">No positive matches detected in submitted text.</p>
                  )}
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#FCA5A5] mb-1">Complaints, Quality & Delivery Flags ({report.complaints.length})</p>
                  {report.complaints.length ? (
                    <ul className="list-disc pl-4 space-y-1 text-[#FCA5A5]">
                      {report.complaints.slice(0, 5).map((c, i) => <li key={i}>&ldquo;{c}&rdquo;</li>)}
                    </ul>
                  ) : (
                    <p className="text-[#888888]">No negative/complaint keywords detected in submitted reviews.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4 text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B6FF00]" />
                <h2 className="text-base font-bold text-white">Studio Action Recommendations (Rule-Generated)</h2>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-[#888888] mb-1">Product & Sizing Improvements</p>
                <ul className="list-disc pl-4 space-y-1 text-[#CCCCCC]">
                  {report.product_improvements.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-[#888888] mb-1">Ad Angles Grounded in Feedback</p>
                <ul className="list-disc pl-4 space-y-1 text-[#B6FF00]">
                  {report.ad_angles.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-[#888888] mb-1">Suggested Product Page FAQs</p>
                <div className="space-y-2">
                  {report.faq_suggestions.map((f, i) => (
                    <div key={i} className="bg-[#101010] border border-[#242424] rounded p-2.5">
                      <p className="font-bold text-white">{f.question}</p>
                      <p className="text-[#888888] mt-0.5">{f.suggested_answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-4 text-xs font-mono text-[#888888]">
          Saved review audits: {history.length} · Latest: {history[0].report_title} ({history[0].review_count} entries)
        </div>
      )}
    </div>
  );
}
