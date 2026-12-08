import { useEffect, useState, type FormEvent } from 'react';
import { HelpCircle, Headphones, Plus } from 'lucide-react';
import { api } from '../../services/api';
import type { SupportTicket } from '../../types/acidmart';

interface FaqItem {
  category: string;
  question: string;
  answer: string;
}

export default function CustomerSupportView() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    customer_name: '',
    customer_email: '',
    order_number: '',
    category: 'Delivery Status',
    subject: '',
    enquiry_text: '',
    policy_notes: '',
  });

  const loadSupport = async () => {
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (categoryFilter) qs.set('category', categoryFilter);
      const data = await api.get<{ tickets: SupportTicket[]; faqs: FaqItem[] }>(`/api/support?${qs.toString()}`);
      setTickets(data.tickets);
      setFaqs(data.faqs);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load support desk.');
    }
  };

  useEffect(() => {
    void loadSupport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, categoryFilter]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const created = await api.post<SupportTicket>('/api/support', form);
      setMsg(`Logged ticket ${created.ticket_number} with policy-safe draft reply.`);
      setForm({ customer_name: '', customer_email: '', order_number: '', category: 'Delivery Status', subject: '', enquiry_text: '', policy_notes: '' });
      await loadSupport();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not log enquiry.');
    }
  };

  const patchTicket = async (id: number, patch: Record<string, unknown>) => {
    try {
      await api.patch(`/api/support/${id}`, patch);
      await loadSupport();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not update ticket.');
    }
  };

  const ratings = tickets.map((t) => t.satisfaction_rating).filter((r): r is number => typeof r === 'number' && r > 0);
  const avgCsat = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : 'N/A';

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Policy-Safe Support Desk · Never Promises Unconfirmed Refunds or Dates
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Customer Support Intelligence</h1>
        <p className="text-sm text-[#888888] mt-1">
          Log buyer enquiries, match order records, draft accurate replies grounded strictly in confirmed store data, and monitor CSAT.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Open Tickets</p>
          <p className="text-xl font-bold text-white mt-1 tabular-nums">{tickets.filter((t) => t.resolution_status !== 'Resolved').length}</p>
        </div>
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Resolved Tickets</p>
          <p className="text-xl font-bold text-[#B6FF00] mt-1 tabular-nums">{tickets.filter((t) => t.resolution_status === 'Resolved').length}</p>
        </div>
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Avg Recorded CSAT</p>
          <p className="text-xl font-bold text-white mt-1 tabular-nums">{avgCsat} / 5</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleCreate} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#B6FF00]" /> Log Customer Enquiry
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="Customer Name" className="bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
              <input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} placeholder="Customer Email" className="bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input value={form.order_number} onChange={(e) => setForm({ ...form, order_number: e.target.value })} placeholder="Order # (optional)" className="bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {['Delivery Status', 'Refund Enquiry', 'Sizing & Fit', 'Quality Issue', 'Order Change', 'General'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-xs text-white" />
            <textarea required rows={3} value={form.enquiry_text} onChange={(e) => setForm({ ...form, enquiry_text: e.target.value })} placeholder="Customer enquiry or complaint..." className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-xs text-white" />
            <input value={form.policy_notes} onChange={(e) => setForm({ ...form, policy_notes: e.target.value })} placeholder="Confirmed policy note (if applicable)" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-xs text-white" />
            <button type="submit" className="w-full py-2.5 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer">
              Create Ticket & Generate Reply Draft
            </button>
          </form>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2.5">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#B6FF00]" /> Policy-Safe FAQ Reference
            </div>
            {faqs.map((f, i) => (
              <div key={i} className="bg-black border border-[#242424] rounded p-3 text-xs">
                <p className="text-white font-semibold">{f.question}</p>
                <p className="text-[#888888] mt-1">{f.answer}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[#B6FF00]" /> Support Queue ({tickets.length})
            </h3>
            <div className="flex gap-2 text-xs">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-black border border-[#2A2A2A] rounded px-2 py-1 text-white">
                <option value="">All Statuses</option>
                {['Open', 'Investigating', 'Awaiting Customer', 'Resolved'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="bg-black border border-[#2A2A2A] rounded px-2 py-1 text-white">
                <option value="">All Categories</option>
                {['Delivery Status', 'Refund Enquiry', 'Sizing & Fit', 'Quality Issue', 'Order Change', 'General'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="bg-black border border-[#242424] rounded p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[#B6FF00]">{t.ticket_number}</span>
                    <span className="ml-2 text-white font-semibold">{t.subject}</span>
                    <span className="ml-2 text-[#888888]">· {t.customer_name} {t.order_number ? `(${t.order_number})` : ''}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={t.resolution_status} onChange={(e) => void patchTicket(t.id, { resolution_status: e.target.value })} className="bg-[#151515] border border-[#2A2A2A] rounded px-2 py-1 text-[11px] text-white">
                      {['Open', 'Investigating', 'Awaiting Customer', 'Resolved'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={t.satisfaction_rating || ''} onChange={(e) => void patchTicket(t.id, { satisfaction_rating: e.target.value ? Number(e.target.value) : null })} className="bg-[#151515] border border-[#2A2A2A] rounded px-2 py-1 text-[11px] text-white">
                      <option value="">CSAT -</option>
                      {[1, 2, 3, 4, 5].map((r) => <option key={r} value={r}>{r} / 5</option>)}
                    </select>
                  </div>
                </div>
                <p className="text-[#CCCCCC]">{t.enquiry_text}</p>
                <div className="bg-[#151515] border border-[#242424] rounded p-2.5">
                  <p className="font-mono text-[10px] uppercase text-[#888888] mb-1">Suggested Policy-Safe Draft</p>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-[#CCCCCC]">{t.suggested_response}</pre>
                </div>
              </div>
            ))}
            {tickets.length === 0 && <p className="text-xs text-[#888888]">No support tickets logged yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
