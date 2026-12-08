import { useEffect, useState, type FormEvent } from 'react';
import { Download, Mail, ShieldAlert, Sparkles, UserCheck } from 'lucide-react';
import { api, downloadAuthenticatedBlob } from '../../services/api';
import type { EmailCampaign, EmailSubscriber, Product } from '../../types/acidmart';

interface EmailMarketingViewProps {
  products: Product[];
}

export default function EmailMarketingView({ products }: EmailMarketingViewProps) {
  const [subscribers, setSubscribers] = useState<EmailSubscriber[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [consentedCount, setConsentedCount] = useState(0);
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [campForm, setCampForm] = useState({
    campaign_name: '',
    template_type: 'Drop Announcement',
    featured_product_id: products[0]?.id ? String(products[0].id) : '',
    subject_line: '',
    preview_text: '',
    body_markdown: '',
    cta_text: 'SHOP THE DROP',
    cta_url: products[0]?.product_url || '',
    target_segment: 'All Consented',
    scheduled_for: '',
    status: 'Draft',
  });

  const [subForm, setSubForm] = useState({
    email: '',
    full_name: '',
    segment: 'First-Time',
    marketing_consent: true,
  });

  const loadEmail = async () => {
    try {
      const data = await api.get<{ subscribers: EmailSubscriber[]; campaigns: EmailCampaign[]; consented_count: number }>('/api/email');
      setSubscribers(data.subscribers);
      setCampaigns(data.campaigns);
      setConsentedCount(data.consented_count);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load email workspace.');
    }
  };

  useEffect(() => {
    void loadEmail();
  }, []);

  const handleGenerateCopy = async () => {
    setErr('');
    try {
      const pack = await api.post<{
        subject_lines: string[];
        subject_line: string;
        preview_text: string;
        body_markdown: string;
        cta_text: string;
        cta_url: string;
      }>('/api/email/generate', {
        template_type: campForm.template_type,
        product_id: campForm.featured_product_id ? Number(campForm.featured_product_id) : null,
        cta_text: campForm.cta_text,
      });
      setSubjectOptions(pack.subject_lines);
      setCampForm((prev) => ({
        ...prev,
        subject_line: pack.subject_line,
        preview_text: pack.preview_text,
        body_markdown: pack.body_markdown,
        cta_text: pack.cta_text,
        cta_url: pack.cta_url,
      }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Generation failed.');
    }
  };

  const handleSaveCampaign = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const saved = await api.post<EmailCampaign>('/api/email/campaigns', {
        ...campForm,
        featured_product_id: campForm.featured_product_id ? Number(campForm.featured_product_id) : null,
      });
      setMsg(`Saved campaign '${saved.campaign_name}' (${saved.consent_verified_count} eligible consented recipients).`);
      await loadEmail();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save email campaign.');
    }
  };

  const handleAddSubscriber = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/api/email/subscribers', {
        ...subForm,
        marketing_consent: subForm.marketing_consent ? 1 : 0,
      });
      setSubForm({ email: '', full_name: '', segment: 'First-Time', marketing_consent: true });
      setMsg('Subscriber preferences saved.');
      await loadEmail();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save subscriber.');
    }
  };

  const handleUnsubscribe = async (id: number, nextState: boolean) => {
    try {
      await api.patch(`/api/email/subscribers/${id}/unsubscribe`, { unsubscribed: nextState });
      await loadEmail();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to update subscription status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Strict Opt-In & Unsubscribe Enforcement · {consentedCount} Active Consented Subscriber(s)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Email Marketing Studio</h1>
          <p className="text-sm text-[#888888] mt-1">
            Build drop newsletters, generate subject lines, manage opt-in consent & unsubscribes, and export consented lists for authorised providers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void downloadAuthenticatedBlob('/api/email/export-consented.csv', 'acidmart_consented_subscribers.csv')}
          className="px-3.5 py-2 bg-[#151515] border border-[#2A2A2A] hover:border-[#B6FF00] text-xs font-mono text-white rounded flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#B6FF00]" /> Export Consented CSV
        </button>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveCampaign} className="lg:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#B6FF00]" /> Campaign Composer
            </span>
            <button type="button" onClick={handleGenerateCopy} className="px-3 py-1.5 bg-black border border-[#B6FF00] text-[#B6FF00] font-mono text-xs rounded flex items-center gap-1.5 cursor-pointer">
              <Sparkles className="w-3.5 h-3.5" /> Generate Template & Subjects
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Template</label>
              <select value={campForm.template_type} onChange={(e) => setCampForm({ ...campForm, template_type: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {['Drop Announcement', 'Restock Alert', 'Collector Lookbook', 'Feedback Check-In'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Featured Product</label>
              <select value={campForm.featured_product_id} onChange={(e) => setCampForm({ ...campForm, featured_product_id: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Target Segment</label>
              <select value={campForm.target_segment} onChange={(e) => setCampForm({ ...campForm, target_segment: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                {['All Consented', 'First-Time', 'Returning', 'High-Value', 'Interested Prospect'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {subjectOptions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {subjectOptions.map((sub, i) => (
                <button key={i} type="button" onClick={() => setCampForm({ ...campForm, subject_line: sub })} className="px-2 py-1 bg-black border border-[#2A2A2A] hover:border-[#B6FF00] text-[11px] text-[#CCCCCC] rounded cursor-pointer">
                  Use: {sub}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Subject Line</label>
              <input required value={campForm.subject_line} onChange={(e) => setCampForm({ ...campForm, subject_line: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Campaign Name</label>
              <input value={campForm.campaign_name} onChange={(e) => setCampForm({ ...campForm, campaign_name: e.target.value })} placeholder="Auto-filled if blank" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
          </div>

          <div className="text-xs">
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Email Body (Markdown)</label>
            <textarea rows={6} value={campForm.body_markdown} onChange={(e) => setCampForm({ ...campForm, body_markdown: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded p-3 text-white font-mono text-xs" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">CTA Text</label>
              <input value={campForm.cta_text} onChange={(e) => setCampForm({ ...campForm, cta_text: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Scheduled Date</label>
              <input type="date" value={campForm.scheduled_for} onChange={(e) => setCampForm({ ...campForm, scheduled_for: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Status</label>
              <select value={campForm.status} onChange={(e) => setCampForm({ ...campForm, status: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
                <option value="Draft">Draft (No Send)</option>
                <option value="Scheduled">Scheduled (Requires Consent)</option>
                <option value="Ready for Provider Export">Ready for Provider Export</option>
              </select>
            </div>
          </div>

          <button type="submit" className="w-full py-2.5 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer">
            Save Email Campaign
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleAddSubscriber} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#B6FF00]" /> Subscriber & Consent Registry
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input type="email" required value={subForm.email} onChange={(e) => setSubForm({ ...subForm, email: e.target.value })} placeholder="subscriber@domain.com" className="bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
              <input value={subForm.full_name} onChange={(e) => setSubForm({ ...subForm, full_name: e.target.value })} placeholder="Full name" className="bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#CCCCCC] cursor-pointer">
              <input type="checkbox" checked={subForm.marketing_consent} onChange={(e) => setSubForm({ ...subForm, marketing_consent: e.target.checked })} className="accent-[#B6FF00]" />
              Explicit email marketing opt-in confirmed
            </label>
            <button type="submit" className="w-full py-2 bg-black border border-[#2A2A2A] hover:border-[#B6FF00] text-xs font-mono text-white rounded cursor-pointer">
              Save Subscriber
            </button>
            <div className="max-h-48 overflow-y-auto divide-y divide-[#1E1E1E] text-xs pt-2">
              {subscribers.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-white truncate">{s.email}</div>
                    <div className="text-[10px] font-mono text-[#888888]">
                      {s.unsubscribed ? 'UNSUBSCRIBED' : s.marketing_consent ? 'CONSENTED' : 'NO CONSENT'} · {s.segment}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUnsubscribe(s.id, !s.unsubscribed)}
                    className="px-2 py-1 bg-black border border-[#2A2A2A] text-[10px] font-mono text-[#CCCCCC] rounded cursor-pointer shrink-0"
                  >
                    {s.unsubscribed ? 'Re-subscribe' : 'Unsubscribe'}
                  </button>
                </div>
              ))}
              {subscribers.length === 0 && (
                <p className="py-3 text-[#888888] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> No subscribers registered yet.
                </p>
              )}
            </div>
          </form>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Campaigns ({campaigns.length})</h3>
            {campaigns.map((c) => (
              <div key={c.id} className="bg-black border border-[#242424] rounded p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-white font-semibold">{c.subject_line}</span>
                  <span className="font-mono text-[10px] text-[#B6FF00]">{c.status}</span>
                </div>
                <div className="text-[11px] text-[#888888]">
                  Segment: {c.target_segment} · Eligible Consented: {c.consent_verified_count}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
