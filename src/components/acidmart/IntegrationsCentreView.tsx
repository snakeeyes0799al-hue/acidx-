import { useEffect, useState } from 'react';
import { Database, Download, PlugZap, RotateCcw } from 'lucide-react';
import { api, downloadAuthenticatedBlob } from '../../services/api';
import type { DatabaseBackupItem, IntegrationConnection, IntegrationLog } from '../../types/acidmart';

export default function IntegrationsCentreView() {
  const [connections, setConnections] = useState<IntegrationConnection[]>([]);
  const [logs, setLogs] = useState<IntegrationLog[]>([]);
  const [backups, setBackups] = useState<DatabaseBackupItem[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = async () => {
    try {
      const [intData, backupList] = await Promise.all([
        api.get<{ connections: IntegrationConnection[]; logs: IntegrationLog[] }>('/api/integrations'),
        api.get<DatabaseBackupItem[]>('/api/database/backups'),
      ]);
      setConnections(intData.connections);
      setLogs(intData.logs);
      setBackups(backupList);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load integrations & backups.');
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveLabel = async (providerKey: string, label: string, status: string) => {
    try {
      await api.patch(`/api/integrations/${providerKey}`, { account_label: label, connection_status: status });
      setMsg(`Updated integration record for ${providerKey}. Live status stays unverified until an authorised token sync succeeds.`);
      await loadAll();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not update integration.');
    }
  };

  const handleCreateBackup = async () => {
    setErr('');
    setMsg('');
    try {
      await downloadAuthenticatedBlob('/api/database/backup', `acidmart_backup_${new Date().toISOString().slice(0, 10)}.db`, 'POST');
      setMsg('Hot SQLite backup created and downloaded.');
      await loadAll();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Backup failed.');
    }
  };

  const handleRestore = async (filename: string) => {
    setErr('');
    setMsg('');
    try {
      const res = await api.post<{ restored_from: string; safety_backup: string }>('/api/database/restore', { filename });
      setMsg(`Database restored from ${res.restored_from}. Pre-restore safety snapshot saved as ${res.safety_backup}.`);
      await loadAll();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Database restore failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Verified Connector Readiness · Database Backup & Restore
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Automation & Integration Centre</h1>
          <p className="text-sm text-[#888888] mt-1">
            Manage platform readiness, inspect CSV import history, verify error logs, and restore validated SQLite database snapshots.
          </p>
        </div>
        <button type="button" onClick={() => void handleCreateBackup()} className="px-3.5 py-2 bg-[#B6FF00] text-black font-mono text-xs font-bold rounded flex items-center gap-2 cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Create & Download Backup
        </button>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#121F14] border border-[#234F2C] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {connections.map((c) => (
          <div key={c.provider_key} className="bg-[#151515] border border-[#242424] rounded p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <PlugZap className="w-3.5 h-3.5 text-[#B6FF00]" /> {c.provider_name}
              </span>
              <span
                className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                  c.connection_status === 'connected'
                    ? 'bg-[#121F14] text-[#B6FF00]'
                    : c.connection_status === 'csv_ready'
                      ? 'bg-[#192129] text-[#93C5FD]'
                      : 'bg-black text-[#888888] border border-[#2A2A2A]'
                }`}
              >
                {c.connection_status}
              </span>
            </div>
            <p className="text-[#888888]">{c.permissions_scope}</p>
            <input
              defaultValue={c.account_label}
              placeholder="Account ID / Tag label..."
              onBlur={(e) => void handleSaveLabel(c.provider_key, e.target.value, c.account_label !== e.target.value && c.connection_status === 'disconnected' ? 'configured_unverified' : c.connection_status)}
              className="w-full bg-black border border-[#2A2A2A] rounded px-2.5 py-1.5 text-white text-xs"
            />
            <div className="font-mono text-[10px] text-[#888888]">
              Last Sync: {c.last_sync_at || 'Never'}
            </div>
            {c.last_error && <p className="text-[#FCA5A5] font-mono text-[10px]">Error: {c.last_error}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#B6FF00]" /> SQLite Backups & Recovery ({backups.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {backups.map((b) => (
              <div key={b.filename} className="bg-black border border-[#242424] rounded p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-white truncate">{b.filename}</div>
                  <div className="text-[10px] text-[#888888]">{Math.round(b.size_bytes / 1024)} KB · {b.modified_at}</div>
                </div>
                <button type="button" onClick={() => void handleRestore(b.filename)} className="px-2.5 py-1 bg-[#151515] border border-[#2A2A2A] hover:border-[#B6FF00] text-[11px] font-mono text-white rounded flex items-center gap-1 cursor-pointer shrink-0">
                  <RotateCcw className="w-3 h-3 text-[#B6FF00]" /> Restore
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Import & Sync Audit Log ({logs.length})</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {logs.map((l) => (
              <div key={l.id} className="bg-black border border-[#242424] rounded p-3 space-y-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-[#B6FF00]">{l.provider_key} · {l.action_type}</span>
                  <span className={l.status === 'success' ? 'text-[#CCCCCC]' : 'text-[#FCA5A5]'}>{l.status}</span>
                </div>
                <p className="text-[#CCCCCC]">{l.message}</p>
                <p className="text-[10px] font-mono text-[#888888]">
                  Processed: {l.records_processed} · Duplicates skipped: {l.duplicates_skipped} · {l.created_at}
                </p>
              </div>
            ))}
            {logs.length === 0 && <p className="text-xs text-[#888888]">No imports or sync logs recorded yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
