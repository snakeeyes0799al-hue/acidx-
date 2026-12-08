import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Eye, Upload } from 'lucide-react';
import { api, fileToDataUrl } from '../../services/api';
import type { CompetitorAnalysis } from '../../types/acidmart';

export default function CompetitorIntelView() {
  const [analyses, setAnalyses] = useState<CompetitorAnalysis[]>([]);
  const [competitorName, setCompetitorName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadReports = async () => {
    try {
      const data = await api.get<CompetitorAnalysis[]>('/api/competitor');
      setAnalyses(data);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      let dataUrl = '';
      if (selectedFile) {
        dataUrl = await fileToDataUrl(selectedFile);
      }
      const created = await api.post<CompetitorAnalysis>('/api/competitor', {
        competitor_name: competitorName.trim() || 'Streetwear Reference Ad',
        dataUrl,
        filename: selectedFile?.name || 'competitor.png',
      });
      setAnalyses((prev) => [created, ...prev]);
      setCompetitorName('');
      setSelectedFile(null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Competitor analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-3)));
  };

  const compared = analyses.filter((a) => compareIds.includes(a.id));

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Creative Breakdown · Original Inspiration Only
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Competitor Creative Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Upload competitor ad screenshots to inspect layout, palette balance, hierarchy, and CTA placement—then craft original ACIDMART concepts without copying protected designs.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleAnalyze} className="bg-[#151515] border border-[#242424] rounded p-5 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-xs text-[#888888] mb-1">Competitor / Reference Label</label>
          <input
            value={competitorName}
            onChange={(e) => setCompetitorName(e.target.value)}
            placeholder="e.g. Heavyweight Hoodie IG Ad"
            className="w-full px-3 py-2 text-sm border rounded"
          />
        </div>
        <div>
          <label className="block text-xs text-[#888888] mb-1">Ad Screenshot (JPG / PNG / WEBP)</label>
          <label className="flex items-center gap-2 px-3 py-2 bg-[#0B0B0B] border border-[#2A2A2A] rounded text-xs text-white cursor-pointer truncate">
            <Upload className="w-4 h-4 text-[#B6FF00] shrink-0" />
            <span className="truncate">{selectedFile ? selectedFile.name : 'Choose screenshot file...'}</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="py-2.5 px-4 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer flex items-center justify-center gap-2"
        >
          <Eye className="w-4 h-4" />
          {busy ? 'Analyzing...' : 'Analyze Reference'}
        </button>
      </form>

      {compared.length >= 2 && (
        <div className="bg-[#151515] border border-[#B6FF00]/60 rounded p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#B6FF00] uppercase font-mono">
            Side-by-Side Comparison ({compared.length} Selected)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {compared.map((item) => {
              const colors: string[] = JSON.parse(item.dominant_colors_json || '[]');
              return (
                <div key={item.id} className="bg-[#0B0B0B] border border-[#242424] rounded p-3 space-y-2 text-xs">
                  <p className="font-bold text-white">{item.competitor_name}</p>
                  <div className="flex gap-1">
                    {colors.map((c, idx) => (
                      <span
                        key={idx}
                        title={c}
                        className="w-5 h-5 rounded-sm border border-[#333]"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <p className="text-[#CCCCCC]">{item.layout_notes}</p>
                  <p className="text-[#888888]">CTA: {item.cta_placement}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {analyses.map((rep) => {
          const colors: string[] = JSON.parse(rep.dominant_colors_json || '[]');
          const isCompared = compareIds.includes(rep.id);
          return (
            <div key={rep.id} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{rep.competitor_name}</h3>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {colors.map((c, i) => (
                      <div key={i} className="flex items-center gap-1 bg-[#0B0B0B] px-1.5 py-0.5 rounded border border-[#242424]">
                        <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: c }} />
                        <span className="font-mono text-[10px] text-[#CCCCCC]">{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCompare(rep.id)}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    isCompared ? 'bg-[#B6FF00] text-black border-[#B6FF00] font-bold' : 'bg-[#0B0B0B] text-[#888888] border-[#2A2A2A]'
                  }`}
                >
                  {isCompared ? 'Comparing' : 'Compare'}
                </button>
              </div>

              {rep.screenshot_path && (
                <img
                  src={rep.screenshot_path}
                  alt={rep.competitor_name}
                  className="w-full max-h-52 object-contain bg-[#080808] border border-[#242424] rounded"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#CCCCCC]">
                <p><strong className="text-white">Layout:</strong> {rep.layout_notes}</p>
                <p><strong className="text-white">Typography:</strong> {rep.typography_notes}</p>
                <p><strong className="text-white">Hierarchy:</strong> {rep.visual_hierarchy}</p>
                <p><strong className="text-white">Angle:</strong> {rep.marketing_angle}</p>
              </div>

              <div className="p-3 bg-[#0B0B0B] border border-[#242424] rounded text-xs">
                <span className="block font-mono text-[10px] uppercase text-[#B6FF00] mb-1">
                  Original ACIDMART Direction (Non-Infringing)
                </span>
                <p className="text-white">{rep.acidmart_recommendation}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
