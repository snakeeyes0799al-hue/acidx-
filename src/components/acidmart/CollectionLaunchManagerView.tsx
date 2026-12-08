import { useEffect, useState, type FormEvent } from 'react';
import { CheckSquare, Plus, Rocket } from 'lucide-react';
import { api } from '../../services/api';
import type { CollectionLaunch, Product } from '../../types/acidmart';

interface CollectionLaunchManagerViewProps {
  products: Product[];
}

export default function CollectionLaunchManagerView({ products }: CollectionLaunchManagerViewProps) {
  const [launches, setLaunches] = useState<CollectionLaunch[]>([]);
  const [form, setForm] = useState({
    collection_name: '',
    product_id: products[0]?.id ? String(products[0].id) : '',
    launch_date: '',
    product_description: '',
    selling_price: products[0]?.selling_price ? String(products[0].selling_price) : '125',
    production_cost: products[0]?.production_cost ? String(products[0].production_cost) : '35',
    campaign_notes: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadLaunches = async () => {
    try {
      setLaunches(await api.get<CollectionLaunch[]>('/api/launches'));
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load launches.');
    }
  };

  useEffect(() => {
    void loadLaunches();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const created = await api.post<CollectionLaunch>('/api/launches', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
        selling_price: Number(form.selling_price || 0),
        production_cost: Number(form.production_cost || 0),
      });
      setMsg(`Created launch plan '${created.collection_name}' (Readiness: ${created.readiness_score}%).`);
      setForm({ ...form, collection_name: '', launch_date: '', product_description: '', campaign_notes: '' });
      await loadLaunches();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save launch.');
    }
  };

  const toggleChecklistTask = async (launch: CollectionLaunch, idx: number) => {
    const list: Array<{ task: string; done: boolean }> = JSON.parse(launch.checklist_json || '[]');
    if (!list[idx]) return;
    list[idx].done = !list[idx].done;
    try {
      await api.patch(`/api/launches/${launch.id}`, { checklist: list });
      await loadLaunches();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not update checklist.');
    }
  };

  const patchLaunch = async (id: number, patch: Record<string, unknown>) => {
    try {
      await api.patch(`/api/launches/${id}`, patch);
      await loadLaunches();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to update launch.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Multi-Collection Drop Orchestration · Readiness Score (0–100%)
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Product & Collection Launch Manager</h1>
        <p className="text-sm text-[#888888] mt-1">
          Coordinate pricing approval, creative sign-off, drop checklists, and post-launch results independently for every ACIDMART collection.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="text-sm font-semibold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#B6FF00]" /> New Collection / Drop Launch
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Collection Name</label>
            <input required value={form.collection_name} onChange={(e) => setForm({ ...form, collection_name: e.target.value })} placeholder="DROP 03 · Heavyweight Archival" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Anchor Product</label>
              <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Launch Date</label>
              <input type="date" value={form.launch_date} onChange={(e) => setForm({ ...form, launch_date: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Collection / Garment Summary</label>
            <textarea rows={3} value={form.product_description} onChange={(e) => setForm({ ...form, product_description: e.target.value })} placeholder="Fabric GSM, silhouette details, sizing range..." className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Campaign Prep Notes</label>
            <input value={form.campaign_notes} onChange={(e) => setForm({ ...form, campaign_notes: e.target.value })} placeholder="Reels teaser T-48h + IG carousel" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer">
            Create Launch Workspace
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          {launches.map((l) => {
            const checklist: Array<{ task: string; done: boolean }> = JSON.parse(l.checklist_json || '[]');
            return (
              <div key={l.id} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-[#B6FF00]">
                      Launch Date: {l.launch_date || 'Unscheduled'} · Status: {l.status}
                    </p>
                    <h3 className="text-lg font-bold text-white">{l.collection_name}</h3>
                    {l.product_description && <p className="text-xs text-[#CCCCCC] mt-1">{l.product_description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[10px] uppercase text-[#888888]">Readiness Score</p>
                    <p className="text-2xl font-bold text-[#B6FF00] tabular-nums">{l.readiness_score}%</p>
                  </div>
                </div>

                <div className="w-full h-2 bg-black rounded overflow-hidden border border-[#242424]">
                  <div className="h-full bg-[#B6FF00] transition-all" style={{ width: `${l.readiness_score}%` }} />
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => void patchLaunch(l.id, { pricing_approved: l.pricing_approved ? 0 : 1 })}
                    className={`px-3 py-1.5 rounded font-mono text-[11px] border cursor-pointer ${
                      l.pricing_approved ? 'bg-[#121F14] border-[#234F2C] text-[#B6FF00]' : 'bg-black border-[#2A2A2A] text-[#CCCCCC]'
                    }`}
                  >
                    {l.pricing_approved ? '✓ Pricing Approved' : 'Approve Pricing'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void patchLaunch(l.id, { creative_approved: l.creative_approved ? 0 : 1 })}
                    className={`px-3 py-1.5 rounded font-mono text-[11px] border cursor-pointer ${
                      l.creative_approved ? 'bg-[#121F14] border-[#234F2C] text-[#B6FF00]' : 'bg-black border-[#2A2A2A] text-[#CCCCCC]'
                    }`}
                  >
                    {l.creative_approved ? '✓ Creatives Approved' : 'Approve Creatives'}
                  </button>
                  <select
                    value={l.status}
                    onChange={(e) => void patchLaunch(l.id, { status: e.target.value })}
                    className="bg-black border border-[#2A2A2A] rounded px-2.5 py-1 text-xs text-white"
                  >
                    {['Planning', 'Checklist Ready', 'Pre-Launch', 'Live', 'Completed'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {checklist.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void toggleChecklistTask(l, idx)}
                      className={`p-2.5 rounded border text-left flex items-center gap-2 cursor-pointer ${
                        item.done ? 'bg-[#121F14]/60 border-[#234F2C] text-[#B6FF00]' : 'bg-black border-[#242424] text-[#CCCCCC]'
                      }`}
                    >
                      <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                      <span className={item.done ? 'line-through opacity-80' : ''}>{item.task}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#242424] text-xs">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Actual Units Sold</label>
                    <input
                      type="number"
                      defaultValue={l.actual_units}
                      onBlur={(e) => void patchLaunch(l.id, { actual_units: Number(e.target.value || 0) })}
                      className="w-full bg-black border border-[#2A2A2A] rounded px-2 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Actual Revenue ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      defaultValue={l.actual_revenue}
                      onBlur={(e) => void patchLaunch(l.id, { actual_revenue: Number(e.target.value || 0) })}
                      className="w-full bg-black border border-[#2A2A2A] rounded px-2 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Post-Launch Review</label>
                    <input
                      defaultValue={l.post_launch_notes}
                      placeholder="Key lessons..."
                      onBlur={(e) => void patchLaunch(l.id, { post_launch_notes: e.target.value })}
                      className="w-full bg-black border border-[#2A2A2A] rounded px-2 py-1.5 text-white"
                    />
                  </div>
                </div>
              </div>
            );
          })}
          {launches.length === 0 && (
            <div className="bg-[#151515] border border-[#242424] rounded p-8 text-center text-xs text-[#888888]">
              <Rocket className="w-6 h-6 mx-auto mb-2 opacity-40" />
              No collections scheduled yet. Add your next drop on the left.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
