import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Search, Upload, UserPlus, Users } from 'lucide-react';
import { api } from '../../services/api';
import type { StudioCustomer } from '../../types/acidmart';

export default function CustomerCrmView() {
  const [customers, setCustomers] = useState<StudioCustomer[]>([]);
  const [selected, setSelected] = useState<StudioCustomer | null>(null);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    customer_name: '',
    email: '',
    phone: '',
    segment: 'Interested Prospect',
    communication_pref: 'Email',
    marketing_consent: false,
    notes: '',
  });

  const loadCustomers = async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (segmentFilter) qs.set('segment', segmentFilter);
      setCustomers(await api.get<StudioCustomer[]>(`/api/customers?${qs.toString()}`));
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load customer profiles.');
    }
  };

  useEffect(() => {
    void loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, segmentFilter]);

  const openProfile = async (id: number) => {
    try {
      setSelected(await api.get<StudioCustomer>(`/api/customers/${id}`));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load customer profile.');
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const saved = await api.post<StudioCustomer>('/api/customers', {
        ...form,
        marketing_consent: form.marketing_consent ? 1 : 0,
      });
      setMsg(`Saved customer profile for ${saved.customer_name}.`);
      setForm({ customer_name: '', email: '', phone: '', segment: 'Interested Prospect', communication_pref: 'Email', marketing_consent: false, notes: '' });
      await loadCustomers();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save customer.');
    }
  };

  const handleCsvImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setMsg('');
    try {
      const csvText = await file.text();
      const res = await api.post<{ imported: number; duplicates_skipped: number }>('/api/customers/import-csv', {
        csv_text: csvText,
      });
      setMsg(`Imported ${res.imported} customer(s), skipped ${res.duplicates_skipped} duplicate(s).`);
      await loadCustomers();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'CSV import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const segments = ['First-Time', 'Returning', 'High-Value', 'Inactive', 'Interested Prospect'];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Data-Minimised Buyer Profiles · Auto-Synced from Store Orders
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Customer Relationship Management (CRM)</h1>
          <p className="text-sm text-[#888888] mt-1">
            Track verified purchase history, lifetime spending, communication consent, and buyer segments without storing unnecessary personal data.
          </p>
        </div>
        <label className="px-3.5 py-2 bg-[#151515] border border-[#2A2A2A] hover:border-[#B6FF00] text-xs font-mono text-white rounded flex items-center gap-2 cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-[#B6FF00]" />
          Import Customers CSV
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvImport} />
        </label>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {segments.map((seg) => (
          <button
            key={seg}
            type="button"
            onClick={() => setSegmentFilter(segmentFilter === seg ? '' : seg)}
            className={`p-3 rounded border text-left transition-colors cursor-pointer ${
              segmentFilter === seg ? 'bg-[#1D2412] border-[#B6FF00]' : 'bg-[#151515] border-[#242424]'
            }`}
          >
            <p className="font-mono text-[10px] uppercase text-[#888888]">{seg}</p>
            <p className="text-lg font-bold text-white mt-0.5 tabular-nums">
              {customers.filter((c) => c.segment === seg).length}
            </p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-4 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <UserPlus className="w-4 h-4 text-[#B6FF00]" /> Add / Update Customer
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Full Name</label>
            <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} required className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Contact Number</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Segment</label>
              <select value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {segments.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Channel Pref.</label>
              <select value={form.communication_pref} onChange={(e) => setForm({ ...form, communication_pref: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                <option value="Email">Email</option>
                <option value="SMS">SMS</option>
                <option value="No Marketing">No Marketing</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#CCCCCC] cursor-pointer pt-1">
            <input type="checkbox" checked={form.marketing_consent} onChange={(e) => setForm({ ...form, marketing_consent: e.target.checked })} className="accent-[#B6FF00]" />
            Verified marketing opt-in consent recorded
          </label>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer">
            Save CRM Record
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#888888] absolute left-3 top-2.5" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter CRM by customer name, email, or phone..." className="w-full bg-black border border-[#2A2A2A] rounded pl-8 pr-3 py-1.5 text-xs text-white" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#242424] text-[#888888] font-mono text-[10px] uppercase">
                    <th className="py-2 text-left">Customer</th>
                    <th className="py-2 text-left">Segment</th>
                    <th className="py-2 text-right">Orders</th>
                    <th className="py-2 text-right">Spend</th>
                    <th className="py-2 text-left pl-3">Consent</th>
                    <th className="py-2 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E1E]">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 text-white">
                        <div>{c.customer_name}</div>
                        <div className="text-[10px] text-[#888888]">{c.email || c.phone || 'No contact'}</div>
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[#B6FF00]">{c.segment}</td>
                      <td className="py-2.5 text-right tabular-nums text-white">{c.order_count}</td>
                      <td className="py-2.5 text-right tabular-nums text-white">${c.total_spend.toFixed(2)}</td>
                      <td className="py-2.5 pl-3 font-mono text-[10px] text-[#CCCCCC]">
                        {c.unsubscribed ? 'Unsubscribed' : c.marketing_consent ? 'Opted In' : 'Transactional Only'}
                      </td>
                      <td className="py-2.5 text-right">
                        <button type="button" onClick={() => void openProfile(c.id)} className="px-2.5 py-1 bg-black border border-[#2A2A2A] hover:border-[#B6FF00] text-[11px] text-white rounded cursor-pointer">
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                  {customers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#888888]">
                        <Users className="w-6 h-6 mx-auto mb-2 opacity-40" />
                        No customer records yet. Add a buyer or record an order to auto-populate CRM.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {selected && (
            <div className="bg-[#151515] border border-[#B6FF00]/40 rounded p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[#B6FF00]">{selected.segment}</p>
                  <h3 className="text-lg font-bold text-white">{selected.customer_name}</h3>
                  <p className="text-xs text-[#888888]">
                    {selected.email || 'No email'} · {selected.phone || 'No phone'} · Prefers {selected.communication_pref}
                  </p>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="text-xs font-mono text-[#888888] hover:text-white cursor-pointer">
                  Close
                </button>
              </div>
              {selected.notes && <p className="text-xs text-[#CCCCCC] bg-black border border-[#242424] rounded p-2.5">{selected.notes}</p>}
              <div className="text-xs">
                <p className="font-mono text-[10px] uppercase text-[#888888] mb-1.5">Order History ({selected.orders?.length || 0})</p>
                {(selected.orders || []).length === 0 ? (
                  <p className="text-[#888888]">No orders recorded yet for this contact.</p>
                ) : (
                  <div className="space-y-1.5">
                    {(selected.orders || []).map((o) => (
                      <div key={o.id} className="flex justify-between bg-black border border-[#242424] rounded px-3 py-2">
                        <span className="font-mono text-white">{o.order_number} · {o.order_date}</span>
                        <span className="text-[#B6FF00] tabular-nums">${o.total_amount.toFixed(2)} ({o.order_status})</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
