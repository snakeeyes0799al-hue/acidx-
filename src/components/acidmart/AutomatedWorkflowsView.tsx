import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Play, Power, Workflow, X } from 'lucide-react';
import { api } from '../../services/api';
import type { BusinessWorkflow, WorkflowExecution } from '../../types/acidmart';

export default function AutomatedWorkflowsView() {
  const [workflows, setWorkflows] = useState<BusinessWorkflow[]>([]);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    workflow_name: '',
    trigger_event: 'order_recorded',
    condition_min_profit: '',
    action_type: 'create_profit_warning',
    requires_approval: true,
  });

  const loadData = async () => {
    try {
      const data = await api.get<{ workflows: BusinessWorkflow[]; executions: WorkflowExecution[] }>('/api/workflows');
      setWorkflows(data.workflows);
      setExecutions(data.executions);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load workflows.');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const condition: Record<string, number> = {};
      if (form.condition_min_profit) condition.min_profit = Number(form.condition_min_profit);
      await api.post('/api/workflows', {
        workflow_name: form.workflow_name,
        trigger_event: form.trigger_event,
        condition,
        action_type: form.action_type,
        requires_approval: form.requires_approval ? 1 : 0,
        is_enabled: 1,
      });
      setForm({ ...form, workflow_name: '', condition_min_profit: '' });
      setMsg('Workflow rule created and active on live studio events.');
      await loadData();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not create workflow.');
    }
  };

  const handleToggle = async (wf: BusinessWorkflow) => {
    try {
      await api.patch(`/api/workflows/${wf.id}`, { is_enabled: wf.is_enabled ? 0 : 1 });
      await loadData();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to toggle workflow.');
    }
  };

  const handleResolve = async (id: number, decision: 'approve' | 'reject') => {
    try {
      await api.post(`/api/workflows/executions/${id}/resolve`, { decision });
      await loadData();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to resolve execution.');
    }
  };

  const handleManualTestRun = async (triggerEvent: string) => {
    setErr('');
    setMsg('');
    try {
      const stamp = new Date().toISOString().slice(0, 16);
      const runs = await api.post<WorkflowExecution[]>('/api/workflows/trigger', {
        trigger_event: triggerEvent,
        entity_ref: `manual_check:${triggerEvent}:${stamp}`,
        context: {
          product_name: 'Manual Check Piece',
          campaign_name: 'Manual Campaign Check',
          order_number: 'CHK-001',
          net_profit: 5,
          order_count: 2,
          customer_name: 'Manual Check Customer',
        },
      });
      setMsg(`Executed ${runs.length} matching workflow rule(s) with deduplication guard.`);
      await loadData();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Trigger test failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Event-Driven Automation · Deduplicated & Approval-Gated
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Automated Business Workflows</h1>
          <p className="text-sm text-[#888888] mt-1">
            Configure TRIGGER → CONDITION → ACTION rules hooked directly into Products, Orders, Campaigns, and Launches with duplicate protection.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleManualTestRun('profit_below_threshold')}
          className="px-3.5 py-2 bg-[#151515] border border-[#2A2A2A] hover:border-[#B6FF00] text-xs font-mono text-white rounded flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-[#B6FF00]" /> Run Profit Check Trigger
        </button>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <form onSubmit={handleCreate} className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
        <div className="text-sm font-semibold text-white flex items-center gap-2">
          <Workflow className="w-4 h-4 text-[#B6FF00]" /> Create Workflow Rule (TRIGGER → CONDITION → ACTION)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs items-end">
          <div>
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Rule Name</label>
            <input required value={form.workflow_name} onChange={(e) => setForm({ ...form, workflow_name: e.target.value })} placeholder="Low Margin Guard" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Trigger</label>
            <select value={form.trigger_event} onChange={(e) => setForm({ ...form, trigger_event: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
              <option value="product_created">New Product Added</option>
              <option value="campaign_completed">Campaign Completed</option>
              <option value="profit_below_threshold">Profit Below Threshold</option>
              <option value="order_recorded">New Order Recorded</option>
              <option value="launch_date_approaching">Launch Date Approaching</option>
              <option value="repeat_purchase_detected">Repeat Purchase Detected</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Condition (Min Profit $)</label>
            <input type="number" step="0.01" value={form.condition_min_profit} onChange={(e) => setForm({ ...form, condition_min_profit: e.target.value })} placeholder="Optional e.g. 15" className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white" />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-[#888888] mb-1">Action</label>
            <select value={form.action_type} onChange={(e) => setForm({ ...form, action_type: e.target.value })} className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-2 text-white">
              <option value="create_launch_checklist">Create Launch Checklist</option>
              <option value="request_performance_data">Request Performance Data</option>
              <option value="create_profit_warning">Create Margin Warning</option>
              <option value="sync_customer_crm">Sync Customer CRM</option>
              <option value="create_launch_reminder">Create Launch Reminder</option>
              <option value="queue_retention_draft">Queue Retention Offer Draft</option>
            </select>
          </div>
          <button type="submit" className="py-2 px-4 bg-[#B6FF00] text-black font-mono text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] cursor-pointer">
            Add Rule
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs text-[#CCCCCC] cursor-pointer">
          <input type="checkbox" checked={form.requires_approval} onChange={(e) => setForm({ ...form, requires_approval: e.target.checked })} className="accent-[#B6FF00]" />
          Require manual approval before executing sensitive actions
        </label>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Configured Rules ({workflows.length})</h3>
          <div className="space-y-2.5">
            {workflows.map((wf) => (
              <div key={wf.id} className="bg-black border border-[#242424] rounded p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white font-semibold">{wf.workflow_name}</span>
                  <button
                    type="button"
                    onClick={() => void handleToggle(wf)}
                    className={`px-2.5 py-1 rounded font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
                      wf.is_enabled ? 'bg-[#121F14] text-[#B6FF00] border border-[#234F2C]' : 'bg-[#151515] text-[#888888] border border-[#2A2A2A]'
                    }`}
                  >
                    <Power className="w-3 h-3" /> {wf.is_enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#CCCCCC]">
                  <span className="px-2 py-0.5 bg-[#151515] border border-[#2A2A2A] rounded">{wf.trigger_event}</span>
                  <ArrowRight className="w-3 h-3 text-[#B6FF00]" />
                  <span className="px-2 py-0.5 bg-[#151515] border border-[#2A2A2A] rounded">{wf.condition_json}</span>
                  <ArrowRight className="w-3 h-3 text-[#B6FF00]" />
                  <span className="px-2 py-0.5 bg-[#1D2412] border border-[#B6FF00]/40 text-[#B6FF00] rounded">{wf.action_type}</span>
                </div>
                {wf.requires_approval === 1 && (
                  <p className="font-mono text-[10px] text-[#FACC15]">Approval gate active</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Execution Log ({executions.length})</h3>
          <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
            {executions.map((ex) => (
              <div key={ex.id} className="bg-black border border-[#242424] rounded p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{ex.workflow_name || ex.trigger_event}</span>
                  <span
                    className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                      ex.status === 'executed'
                        ? 'bg-[#121F14] text-[#B6FF00]'
                        : ex.status === 'pending_approval'
                          ? 'bg-[#29210B] text-[#FACC15]'
                          : 'bg-[#2A1212] text-[#FCA5A5]'
                    }`}
                  >
                    {ex.status}
                  </span>
                </div>
                <p className="text-[#CCCCCC]">{ex.result_summary}</p>
                {ex.error_message && <p className="text-[#FCA5A5] font-mono text-[10px]">{ex.error_message}</p>}
                <div className="flex items-center justify-between text-[10px] font-mono text-[#888888]">
                  <span>{ex.entity_ref} · {ex.executed_at}</span>
                  {(ex.status === 'pending_approval' || ex.status === 'failed') && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void handleResolve(ex.id, 'approve')} className="px-2 py-0.5 bg-[#B6FF00] text-black rounded font-bold flex items-center gap-1 cursor-pointer">
                        <Check className="w-3 h-3" /> {ex.status === 'failed' ? 'Retry' : 'Approve'}
                      </button>
                      <button type="button" onClick={() => void handleResolve(ex.id, 'reject')} className="px-2 py-0.5 bg-[#151515] border border-[#2A2A2A] text-white rounded flex items-center gap-1 cursor-pointer">
                        <X className="w-3 h-3" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {executions.length === 0 && (
              <p className="text-xs text-[#888888]">No workflow executions yet. Add a product or record an order to fire live rules.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
