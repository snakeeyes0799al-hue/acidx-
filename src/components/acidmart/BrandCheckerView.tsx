import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ShieldAlert, Upload } from 'lucide-react';
import { api, fileToDataUrl } from '../../services/api';
import type { BrandAuditRecord } from '../../types/acidmart';

export default function BrandCheckerView() {
  const [audits, setAudits] = useState<BrandAuditRecord[]>([]);
  const [creativeTitle, setCreativeTitle] = useState('DROP 01 Hero Creative');
  const [headlineText, setHeadlineText] = useState('Heavyweight Boxy Drop Live');
  const [ctaText, setCtaText] = useState('SHOP NOW');
  const [file, setFile] = useState<File | null>(null);
  const [manualConfirmations, setManualConfirmations] = useState<Record<string, 'pass' | 'fail' | ''>>({
    logo_usage: '',
    font_consistency: '',
    text_readability: '',
    product_visibility: '',
    layout_consistency: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadAudits = async () => {
    try {
      setAudits(await api.get<BrandAuditRecord[]>('/api/brand-checker'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadAudits();
  }, []);

  const handleAudit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const dataUrl = file ? await fileToDataUrl(file) : '';
      const cleanManual: Record<string, string> = {};
      for (const [k, v] of Object.entries(manualConfirmations)) {
        if (v) cleanManual[k] = v;
      }
      await api.post('/api/brand-checker/audit', {
        creative_title: creativeTitle,
        headline_text: headlineText,
        cta_text: ctaText,
        dataUrl,
        filename: file?.name || 'creative.png',
        manual_confirmations: cleanManual,
      });
      await loadAudits();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Brand audit failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    setFile(e.target.files?.[0] || null);
  };

  const latest = audits[0];
  const checks: Array<{ key: string; label: string; status: string; score: number; max: number; detail: string; fix: string }> =
    latest ? JSON.parse(latest.checks_json || '[]') : [];
  const corrections: string[] = latest ? JSON.parse(latest.corrections_json || '[]') : [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Pixel & Text Inspection + Explicit Human Confirmation Where Needed
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Brand Consistency Checker</h1>
        <p className="text-sm text-[#888888] mt-1">
          Automatically inspects uploaded image colors, resolution, headline length, and CTA alignment. Checks that require visual judgment request user confirmation instead of inventing scores.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form onSubmit={handleAudit} className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Run Brand Audit</h2>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Creative Title</label>
            <input
              required
              value={creativeTitle}
              onChange={(e) => setCreativeTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Headline Copy Used</label>
            <input
              value={headlineText}
              onChange={(e) => setHeadlineText(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">CTA Used</label>
            <input
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Upload Creative Image (Optional for Pixel Audit)</label>
            <label className="flex items-center gap-2 px-3 py-2 bg-[#0B0B0B] border border-[#2A2A2A] rounded text-xs text-white cursor-pointer">
              <Upload className="w-4 h-4 text-[#B6FF00] shrink-0" />
              <span className="truncate">{file ? file.name : 'Choose ad creative PNG/JPG/WEBP...'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFile}
              />
            </label>
          </div>

          <div className="pt-2 border-t border-[#242424] space-y-2">
            <span className="block font-mono text-[10px] uppercase text-[#888888]">
              Manual Visual Confirmations (Checks Not Readable Automatically)
            </span>
            {[
              { k: 'logo_usage', label: 'ACIDMART logo clear & unobstructed' },
              { k: 'font_consistency', label: 'Font matches Archivo / Brand Kit' },
              { k: 'text_readability', label: 'Text contrast readable on mobile' },
              { k: 'product_visibility', label: 'Garment artwork unaltered & prominent' },
              { k: 'layout_consistency', label: 'Balanced layout & margins' },
            ].map((item) => (
              <div key={item.k} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#CCCCCC]">{item.label}</span>
                <select
                  value={manualConfirmations[item.k] || ''}
                  onChange={(e) =>
                    setManualConfirmations({
                      ...manualConfirmations,
                      [item.k]: e.target.value as 'pass' | 'fail' | '',
                    })
                  }
                  className="px-2 py-1 text-[11px] font-mono border rounded"
                >
                  <option value="">Needs Check</option>
                  <option value="pass">Confirm Pass</option>
                  <option value="fail">Flag Fail</option>
                </select>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
          >
            {busy ? 'Inspecting...' : 'Score Brand Consistency'}
          </button>
        </form>

        <div className="xl:col-span-7 space-y-4">
          {latest ? (
            <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#242424] pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#888888]">Audited Creative</span>
                  <h3 className="text-lg font-bold text-white">{latest.creative_title}</h3>
                </div>
                <span className="font-mono text-3xl font-bold text-[#B6FF00] tabular-nums">
                  {latest.total_score}/100
                </span>
              </div>

              <div className="space-y-2">
                {checks.map((c) => (
                  <div key={c.key} className="bg-[#0B0B0B] border border-[#242424] rounded p-3 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-white">{c.label}</p>
                      <p className="text-[#888888] mt-0.5">{c.detail}</p>
                    </div>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded shrink-0 ${
                        c.status === 'pass'
                          ? 'text-[#B6FF00] bg-[#142009]'
                          : c.status === 'needs_confirmation'
                          ? 'text-[#FCD34D] bg-[#211A0A]'
                          : 'text-[#FCA5A5] bg-[#1F1212]'
                      }`}
                    >
                      {c.status.replace('_', ' ')} ({c.score}/{c.max})
                    </span>
                  </div>
                ))}
              </div>

              {corrections.length > 0 && (
                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3.5 text-xs space-y-1">
                  <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">
                    Recommended Corrections
                  </span>
                  {corrections.map((fix, i) => (
                    <p key={i} className="text-[#CCCCCC]">• {fix}</p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#151515] border border-[#242424] rounded p-8 text-center text-sm text-[#888888]">
              Run an audit on the left to inspect palette adherence, resolution, copy alignment, and confirmation checks.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
