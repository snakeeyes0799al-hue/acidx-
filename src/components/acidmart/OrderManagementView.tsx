import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { PackageCheck, Plus, Search, Upload } from 'lucide-react';
import { api } from '../../services/api';
import type { Product, StudioOrder } from '../../types/acidmart';

interface OrderManagementViewProps {
  products: Product[];
}

export default function OrderManagementView({ products }: OrderManagementViewProps) {
  const [orders, setOrders] = useState<StudioOrder[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fulfilmentFilter, setFulfilmentFilter] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    order_number: '',
    order_date: new Date().toISOString().slice(0, 10),
    customer_name: '',
    customer_email: '',
    product_id: products[0]?.id ? String(products[0].id) : '',
    size: 'L',
    quantity: '1',
    unit_price: products[0]?.selling_price ? String(products[0].selling_price) : '125',
    discount_amount: '0',
    shipping_charged: '0',
    order_status: 'Confirmed',
    fulfilment_status: 'Unfulfilled',
    source_channel: 'Fourthwall Store',
  });

  const loadOrders = async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (statusFilter) qs.set('order_status', statusFilter);
      if (fulfilmentFilter) qs.set('fulfilment_status', fulfilmentFilter);
      setOrders(await api.get<StudioOrder[]>(`/api/orders?${qs.toString()}`));
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load orders.');
    }
  };

  useEffect(() => {
    void loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, fulfilmentFilter]);

  const handleProductChange = (pid: string) => {
    const prod = products.find((p) => String(p.id) === pid);
    setForm((prev) => ({
      ...prev,
      product_id: pid,
      unit_price: prod ? String(prod.selling_price) : prev.unit_price,
    }));
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const created = await api.post<StudioOrder>('/api/orders', {
        ...form,
        product_id: form.product_id ? Number(form.product_id) : null,
        quantity: Number(form.quantity || 1),
        unit_price: Number(form.unit_price || 0),
        discount_amount: Number(form.discount_amount || 0),
        shipping_charged: Number(form.shipping_charged || 0),
      });
      setMsg(`Order ${created.order_number} recorded and CRM purchase history synced.`);
      setForm((prev) => ({ ...prev, order_number: '', customer_name: '', customer_email: '' }));
      await loadOrders();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not record order.');
    }
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setMsg('');
    try {
      const csvText = await file.text();
      const res = await api.post<{ imported: number; duplicates_skipped: number }>('/api/orders/import-csv', {
        csv_text: csvText,
      });
      setMsg(`CSV import complete: ${res.imported} imported, ${res.duplicates_skipped} duplicate order(s) skipped.`);
      await loadOrders();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'CSV import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleStatusPatch = async (id: number, patch: Record<string, unknown>) => {
    try {
      await api.patch(`/api/orders/${id}`, patch);
      await loadOrders();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Order update failed.');
    }
  };

  const activeOrders = orders.filter((o) => o.order_status !== 'Cancelled');
  const totalRevenue = activeOrders.reduce((s, o) => s + Math.max(0, o.total_amount - o.refund_amount), 0);
  const totalProfit = activeOrders.reduce((s, o) => s + o.net_profit, 0);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Storefront Revenue · Fourthwall CSV Ready (No Unverified Live Sync)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">E-Commerce Order Management</h1>
          <p className="text-sm text-[#888888] mt-1">
            Record store orders, track fulfilment, manage refunds/cancellations, and import Fourthwall CSV exports safely without duplicates.
          </p>
        </div>
        <label className="px-3.5 py-2 bg-[#151515] border border-[#2A2A2A] hover:border-[#B6FF00] text-xs font-mono text-white rounded flex items-center gap-2 cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-[#B6FF00]" />
          Import Orders CSV
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvUpload} />
        </label>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Recorded Orders</p>
          <p className="text-xl font-bold text-white mt-1 tabular-nums">{orders.length}</p>
        </div>
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Net Order Revenue</p>
          <p className="text-xl font-bold text-[#B6FF00] mt-1 tabular-nums">${totalRevenue.toFixed(2)}</p>
        </div>
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Order Gross Profit</p>
          <p className="text-xl font-bold text-white mt-1 tabular-nums">${totalProfit.toFixed(2)}</p>
        </div>
        <div className="bg-[#151515] border border-[#242424] rounded p-4">
          <p className="font-mono text-[10px] uppercase text-[#888888]">Unfulfilled Queue</p>
          <p className="text-xl font-bold text-white mt-1 tabular-nums">
            {activeOrders.filter((o) => o.fulfilment_status === 'Unfulfilled').length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreateOrder} className="lg:col-span-4 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Plus className="w-4 h-4 text-[#B6FF00]" /> Record Customer Order
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Order # (optional)</label>
              <input value={form.order_number} onChange={(e) => setForm({ ...form, order_number: e.target.value })} placeholder="FW-2026-01" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Order Date</label>
              <input type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Customer Name</label>
              <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} required placeholder="Jordan Miles" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Customer Email</label>
              <input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} placeholder="buyer@domain.com" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Product</label>
            <select value={form.product_id} onChange={(e) => handleProductChange(e.target.value)} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} (${p.selling_price})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Size</label>
              <input value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Qty</label>
              <input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Unit $</label>
              <input type="number" step="0.01" min="0" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Discount $</label>
              <input type="number" step="0.01" min="0" value={form.discount_amount} onChange={(e) => setForm({ ...form, discount_amount: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Shipping $</label>
              <input type="number" step="0.01" min="0" value={form.shipping_charged} onChange={(e) => setForm({ ...form, shipping_charged: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer">
            Record Order & Sync CRM
          </button>
        </form>

        <div className="lg:col-span-8 bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 justify-between">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#888888] absolute left-3 top-2.5" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order #, name, email..." className="w-full bg-black border border-[#2A2A2A] rounded pl-8 pr-3 py-1.5 text-xs text-white" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-black border border-[#2A2A2A] rounded px-2.5 py-1.5 text-xs text-white">
              <option value="">All Order Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Processing">Processing</option>
              <option value="Completed">Completed</option>
              <option value="Refunded">Refunded</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <select value={fulfilmentFilter} onChange={(e) => setFulfilmentFilter(e.target.value)} className="bg-black border border-[#2A2A2A] rounded px-2.5 py-1.5 text-xs text-white">
              <option value="">All Fulfilment</option>
              <option value="Unfulfilled">Unfulfilled</option>
              <option value="Packed">Packed</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Returned">Returned</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#242424] text-[#888888] font-mono text-[10px] uppercase">
                  <th className="py-2 text-left">Order</th>
                  <th className="py-2 text-left">Customer</th>
                  <th className="py-2 text-left">Items</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2 text-right">Profit</th>
                  <th className="py-2 text-left pl-3">Status</th>
                  <th className="py-2 text-left">Fulfilment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E1E]">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 font-mono text-white">
                      <div>{o.order_number}</div>
                      <div className="text-[10px] text-[#888888]">{o.order_date}</div>
                    </td>
                    <td className="py-2.5 text-[#CCCCCC]">
                      <div>{o.customer_name}</div>
                      <div className="text-[10px] text-[#888888]">{o.customer_email || 'No email'}</div>
                    </td>
                    <td className="py-2.5 text-[#CCCCCC]">
                      {o.items.map((it, idx) => (
                        <div key={idx}>{it.quantity}x {it.product_name} ({it.size})</div>
                      ))}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-white font-semibold">
                      ${o.total_amount.toFixed(2)}
                      {o.refund_amount > 0 && <div className="text-[10px] text-[#FCA5A5]">-${o.refund_amount.toFixed(2)} ref</div>}
                    </td>
                    <td className={`py-2.5 text-right tabular-nums font-semibold ${o.net_profit >= 0 ? 'text-[#B6FF00]' : 'text-[#FCA5A5]'}`}>
                      ${o.net_profit.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3">
                      <select
                        value={o.order_status}
                        onChange={(e) => void handleStatusPatch(o.id, { order_status: e.target.value })}
                        className="bg-black border border-[#2A2A2A] rounded px-1.5 py-1 text-[11px] text-white"
                      >
                        {['Pending', 'Confirmed', 'Processing', 'Completed', 'Refunded', 'Cancelled'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={o.fulfilment_status}
                        onChange={(e) => void handleStatusPatch(o.id, { fulfilment_status: e.target.value })}
                        className="bg-black border border-[#2A2A2A] rounded px-1.5 py-1 text-[11px] text-white"
                      >
                        {['Unfulfilled', 'Packed', 'Shipped', 'Delivered', 'Returned'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#888888]">
                      <PackageCheck className="w-6 h-6 mx-auto mb-2 opacity-40" />
                      No orders recorded yet. Add a store order or import your Fourthwall CSV export.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
