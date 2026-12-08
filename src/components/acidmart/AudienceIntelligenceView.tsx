import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { api } from '../../services/api';
import type { AudienceProfile, Product } from '../../types/acidmart';

interface AudienceIntelligenceViewProps {
  products: Product[];
}

export default function AudienceIntelligenceView({ products }: AudienceIntelligenceViewProps) {
  const [profiles, setProfiles] = useState<AudienceProfile[]>([]);
  const [filterPid, setFilterPid] = useState<string>('ALL');
  const [form, setForm] = useState({
    product_id: products[0] ? String(products[0].id) : '',
    persona_name: '',
    age_range: '18-28',
    geographic_market: 'London, Berlin, New York',
    fashion_interests: 'Boxy heavyweight hoodies, minimalist monochrome streetwear',
    shopping_preferences: 'Early drop access, mobile Apple Pay / Express checkout',
    motivations: 'Independent design identity, durable fabric weight',
    pain_points: 'Thin boxy blanks that shrink after two washes',
  });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadProfiles = async () => {
    try {
      const qs = filterPid !== 'ALL' ? `?product_id=${filterPid}` : '';
      const rows = await api.get<AudienceProfile[]>(`/api/audiences${qs}`);
      setProfiles(rows);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadProfiles();
  }, [filterPid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/api/audiences', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
      });
      setForm((prev) => ({ ...prev, persona_name: '' }));
      setMsg('Audience persona saved with tailored messaging & content recommendations.');
      await loadProfiles();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create persona.');
    }
  };

  const handleDelete = async (id: number) => {
    await api.del(`/api/audiences/${id}`);
    await loadProfiles();
  };

  const productName = (pid: number | null) =>
    products.find((p) => p.id === pid)?.name || 'All Catalog';

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          User Inputs vs Rule-Based Advertising Suggestions
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Audience Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Build multiple customer personas per garment. Saved profile attributes reflect your exact inputs, clearly separated from generated ad-angle suggestions.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Create Customer Persona</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Matched Product</label>
              <select
                value={form.product_id}
                onChange={(e) => setForm({ ...form, product_id: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Age Range</label>
              <input
                value={form.age_range}
                onChange={(e) => setForm({ ...form, age_range: e.target.value })}
                className="w-full px-2.5 py-2 text-xs font-mono border rounded"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Persona Name *</label>
            <input
              required
              value={form.persona_name}
              onChange={(e) => setForm({ ...form, persona_name: e.target.value })}
              placeholder="e.g. Late-Night Skate Creative"
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Geographic Markets</label>
            <input
              value={form.geographic_market}
              onChange={(e) => setForm({ ...form, geographic_market: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Fashion Interests</label>
            <input
              value={form.fashion_interests}
              onChange={(e) => setForm({ ...form, fashion_interests: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Shopping Preferences</label>
            <input
              value={form.shopping_preferences}
              onChange={(e) => setForm({ ...form, shopping_preferences: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Customer Motivations</label>
            <textarea
              rows={2}
              value={form.motivations}
              onChange={(e) => setForm({ ...form, motivations: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Customer Pain Points</label>
            <textarea
              rows={2}
              value={form.pain_points}
              onChange={(e) => setForm({ ...form, pain_points: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Save Persona & Suggest Angles
          </button>
        </form>

        <div className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between bg-[#151515] border border-[#242424] rounded px-4 py-3">
            <span className="text-xs font-mono text-[#888888]">
              SAVED AUDIENCE PERSONAS ({profiles.length})
            </span>
            <select
              aria-label="Filter personas by product"
              value={filterPid}
              onChange={(e) => setFilterPid(e.target.value)}
              className="px-2.5 py-1 text-xs border rounded"
            >
              <option value="ALL">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {profiles.map((prof) => {
            const messages: string[] = JSON.parse(prof.recommended_messages_json || '[]');
            const formats: string[] = JSON.parse(prof.recommended_formats_json || '[]');
            return (
              <div key={prof.id} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-[#B6FF00]">
                      Product Match: {productName(prof.product_id)} · Ages {prof.age_range}
                    </p>
                    <h3 className="text-lg font-bold text-white">{prof.persona_name}</h3>
                    <p className="text-xs text-[#888888]">{prof.geographic_market}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(prof.id)}
                    aria-label="Delete persona"
                    className="p-1.5 text-[#888888] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3 text-xs space-y-1">
                  <span className="block font-mono text-[10px] uppercase text-[#888888]">
                    User-Provided Profile Data
                  </span>
                  <p className="text-[#CCCCCC]"><strong className="text-white">Interests:</strong> {prof.fashion_interests}</p>
                  <p className="text-[#CCCCCC]"><strong className="text-white">Shopping:</strong> {prof.shopping_preferences}</p>
                  <p className="text-[#CCCCCC]"><strong className="text-white">Motivations:</strong> {prof.motivations}</p>
                  <p className="text-[#CCCCCC]"><strong className="text-white">Pain Points:</strong> {prof.pain_points}</p>
                </div>

                <div className="bg-[#0B0B0B] border border-[#242424] rounded p-3 text-xs space-y-1.5">
                  <span className="block font-mono text-[10px] uppercase text-[#B6FF00]">
                    Rule-Based Advertising & Format Suggestions (Assumptions)
                  </span>
                  {messages.map((m, idx) => (
                    <p key={idx} className="text-white">• {m}</p>
                  ))}
                  <p className="font-mono text-[11px] text-[#888888] pt-1">
                    Recommended Formats: {formats.join(' | ')}
                  </p>
                </div>
              </div>
            );
          })}
          {profiles.length === 0 && (
            <div className="bg-[#151515] border border-[#242424] rounded p-8 text-center text-sm text-[#888888]">
              No personas saved for this filter yet. Create one on the left to attach multiple audience segments per product.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
