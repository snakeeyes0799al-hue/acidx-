import { useState } from 'react';
import { Check, Download, FlaskConical, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { CreativeConcept, Product } from '../../types/acidmart';

interface CreativeTestingLabViewProps {
  products: Product[];
}

export default function CreativeTestingLabView({ products }: CreativeTestingLabViewProps) {
  const [productId, setProductId] = useState<string>(products[0] ? String(products[0].id) : '');
  const [concepts, setConcepts] = useState<CreativeConcept[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>(['A', 'C']);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const activeProduct = products.find((p) => String(p.id) === productId) || products[0];

  const generateConcepts = async (save = false) => {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api.post<{ concepts: CreativeConcept[] }>('/api/testing-lab/concepts', {
        product_id: productId ? Number(productId) : null,
        save,
      });
      setConcepts(res.concepts);
      if (save) {
        setMsg('All 5 creative variations archived to SQLite.');
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to generate 5 concepts.');
    } finally {
      setBusy(false);
    }
  };

  const toggleSelect = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const exportSelected = () => {
    const picked = concepts.filter((c) => selectedCodes.includes(c.concept_code));
    const blob = new Blob([JSON.stringify({ product: activeProduct?.name, selected: picked }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acidmart_creative_concepts_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          A–E Multi-Angle Concept Matrix
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Creative Testing Lab</h1>
        <p className="text-sm text-[#888888] mt-1">
          Generate five distinct ad angles for one garment and audit headline strength, CTA clarity, visibility, and readability side-by-side. Heuristic checks never guarantee sales.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="bg-[#151515] border border-[#242424] rounded p-5 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs text-[#888888] mb-1">Select Product</label>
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
          onClick={() => void generateConcepts(false)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
        >
          <FlaskConical className="w-4 h-4" />
          {busy ? 'Generating...' : 'Generate 5 Concepts (A–E)'}
        </button>

        {concepts.length > 0 && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void generateConcepts(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0B0B0B] border border-[#2C2C2C] text-xs text-white rounded hover:border-[#B6FF00] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#B6FF00]" /> Save All to DB
            </button>
            <button
              type="button"
              onClick={exportSelected}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0B0B0B] border border-[#2C2C2C] text-xs text-white rounded hover:border-[#B6FF00] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#B6FF00]" /> Export Selected ({selectedCodes.length})
            </button>
          </>
        )}
      </div>

      {concepts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {concepts.map((c) => {
            const isSelected = selectedCodes.includes(c.concept_code);
            return (
              <div
                key={c.concept_code}
                className={`bg-[#151515] border rounded p-5 flex flex-col justify-between transition-colors ${
                  isSelected ? 'border-[#B6FF00]' : 'border-[#242424]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#B6FF00]">
                      CONCEPT {c.concept_code} · HEURISTIC {c.heuristic_score}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSelect(c.concept_code)}
                      className={`px-2 py-1 text-[11px] font-mono rounded border cursor-pointer flex items-center gap-1 ${
                        isSelected
                          ? 'bg-[#B6FF00] text-black border-[#B6FF00] font-bold'
                          : 'bg-[#0B0B0B] text-[#888888] border-[#2C2C2C]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                      {isSelected ? 'Selected' : 'Select'}
                    </button>
                  </div>

                  <p className="text-xs font-mono uppercase text-[#888888]">{c.concept_name}</p>

                  <div className="bg-[#080808] border border-[#242424] rounded p-3 space-y-2">
                    {activeProduct?.images?.[0]?.file_path && (
                      <img
                        src={activeProduct.images[0].file_path}
                        alt={c.concept_name}
                        className="w-full h-36 object-cover rounded-sm"
                      />
                    )}
                    <p className="font-display text-sm font-bold text-white leading-snug">{c.headline}</p>
                    <p className="text-xs text-[#CCCCCC]">{c.marketing_message}</p>
                    <div className="pt-1 flex items-center justify-between">
                      <span className="px-2 py-0.5 bg-[#B6FF00] text-black font-mono text-[10px] font-bold">
                        {c.cta_text}
                      </span>
                      <span className="font-mono text-[10px] text-[#888888]">ACIDMART</span>
                    </div>
                  </div>

                  <div className="text-xs space-y-1 text-[#888888]">
                    <p>
                      <strong className="text-white">Angle:</strong> {c.angle}
                    </p>
                    <p>
                      <strong className="text-white">Layout:</strong> {c.visual_arrangement}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#242424] text-[11px] font-mono text-[#888888] space-y-1">
                  <p>Consistency: {c.checks.visual_consistency}</p>
                  <p>Visibility: {c.checks.product_visibility}</p>
                  <p>Readability: {c.checks.text_readability}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
