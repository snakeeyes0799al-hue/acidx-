import { useEffect, useState, type FormEvent } from 'react';
import { Gauge, MousePointerClick, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { CtaOption, HookAnalysis } from '../../types/acidmart';

export default function HookAndCtaView() {
  const [headline, setHeadline] = useState('Stop Wearing Thin Blanks — Meet ACID-01 Heavyweight Hoodie');
  const [audience, setAudience] = useState('Streetwear collectors');
  const [hookResult, setHookResult] = useState<HookAnalysis | null>(null);
  const [hookErr, setHookErr] = useState('');

  const [ctaOptions, setCtaOptions] = useState<CtaOption[]>([]);
  const [savedCtas, setSavedCtas] = useState<Array<{ id: number; cta_text: string; platform: string; heuristic_clarity: number }>>([]);
  const [customCta, setCustomCta] = useState('');
  const [ctaPlatform, setCtaPlatform] = useState('Instagram');

  const loadCtas = async () => {
    try {
      const data = await api.get<{ options: CtaOption[]; saved: typeof savedCtas }>('/api/cta-optimiser');
      setCtaOptions(data.options);
      setSavedCtas(data.saved);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadCtas();
  }, []);

  const handleAnalyzeHook = async (e: FormEvent) => {
    e.preventDefault();
    setHookErr('');
    try {
      const res = await api.post<HookAnalysis>('/api/hook-analyser', { headline, audience });
      setHookResult(res);
    } catch (error) {
      setHookErr(error instanceof Error ? error.message : 'Analysis failed.');
    }
  };

  const handleSaveCustomCta = async (e: FormEvent) => {
    e.preventDefault();
    if (!customCta.trim()) return;
    const upper = customCta.trim().toUpperCase();
    const res = await api.post<{ options: CtaOption[]; saved: typeof savedCtas }>('/api/cta-optimiser', {
      save_cta: true,
      cta_text: upper,
      platform: ctaPlatform,
      heuristic_clarity: 88,
      custom_ctas: [upper],
    });
    setCtaOptions(res.options);
    setSavedCtas(res.saved);
    setCustomCta('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Heuristic Copy Scoring & CTA Testing
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Hook Analyser & CTA Optimiser</h1>
        <p className="text-sm text-[#888888] mt-1">
          Evaluate headlines on 7 copywriting criteria and benchmark standard or custom calls to action.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Hook Analyser (/100)</h2>
          </div>

          <form onSubmit={handleAnalyzeHook} className="space-y-3">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Headline to Evaluate</label>
              <textarea
                rows={2}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Target Audience</label>
              <input
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
            >
              Evaluate Hook
            </button>
          </form>

          {hookErr && <p className="text-xs text-[#FCA5A5]">{hookErr}</p>}

          {hookResult && (
            <div className="space-y-3 pt-2 border-t border-[#242424]">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-3xl font-bold text-[#B6FF00] tabular-nums">
                  {hookResult.total_score}/100
                </span>
                <span className="font-mono text-[11px] text-[#888888]">
                  {hookResult.disclaimer}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(hookResult.criteria).map(([k, v]) => (
                  <div key={k} className="bg-[#0B0B0B] border border-[#242424] rounded p-2">
                    <span className="block text-[10px] uppercase font-mono text-[#888888]">
                      {k.replace('_', ' ')}
                    </span>
                    <span className="font-mono text-sm font-bold text-white tabular-nums">
                      {v.score}/{v.max}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-white">Score Rationale:</p>
                {hookResult.explanations.map((ex, i) => (
                  <p key={i} className="text-xs text-[#CCCCCC]">
                    • {ex}
                  </p>
                ))}
              </div>

              <div className="space-y-1.5 pt-2">
                <p className="text-xs font-bold text-[#B6FF00]">Suggested Alternatives:</p>
                {hookResult.improved_alternatives.map((alt, i) => (
                  <div key={i} className="p-2 bg-[#0B0B0B] border border-[#242424] rounded text-xs text-white">
                    {alt}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MousePointerClick className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">CTA Optimiser</h2>
          </div>

          <form onSubmit={handleSaveCustomCta} className="flex flex-wrap gap-2">
            <input
              value={customCta}
              onChange={(e) => setCustomCta(e.target.value)}
              placeholder="Create custom CTA (e.g. LOCK YOUR SIZE)"
              className="flex-1 min-w-[180px] px-3 py-2 text-xs border rounded"
            />
            <select
              value={ctaPlatform}
              onChange={(e) => setCtaPlatform(e.target.value)}
              className="px-2.5 py-2 text-xs border rounded"
            >
              <option>Instagram</option>
              <option>TikTok</option>
              <option>Google Ads</option>
              <option>Facebook</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add & Save
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242424] font-mono text-[11px] uppercase text-[#888888]">
                  <th className="py-2 pr-3">CTA</th>
                  <th className="py-2 pr-3">Clarity</th>
                  <th className="py-2 pr-3">Urgency</th>
                  <th className="py-2 pr-3">Brand Fit</th>
                  <th className="py-2">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222222]">
                {ctaOptions.map((o) => (
                  <tr key={o.cta_text}>
                    <td className="py-2 pr-3 font-mono font-bold text-white">{o.cta_text}</td>
                    <td className="py-2 pr-3 font-mono text-[#B6FF00] tabular-nums">{o.heuristic_clarity}</td>
                    <td className="py-2 pr-3 font-mono text-white tabular-nums">{o.urgency_index}</td>
                    <td className="py-2 pr-3 font-mono text-white tabular-nums">{o.brand_fit}</td>
                    <td className="py-2 text-[#888888]">{o.best_stage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {savedCtas.length > 0 && (
            <div className="pt-3 border-t border-[#242424]">
              <h3 className="text-xs font-mono uppercase text-[#888888] mb-2">Saved CTA Comparisons</h3>
              <div className="space-y-1.5">
                {savedCtas.map((s) => (
                  <div key={s.id} className="flex justify-between text-xs bg-[#0B0B0B] border border-[#242424] px-3 py-1.5 rounded">
                    <span className="font-mono text-white">{s.cta_text}</span>
                    <span className="font-mono text-[#888888]">{s.platform}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
