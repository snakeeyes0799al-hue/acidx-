import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Copy, Database, FolderKanban, Plus, Trash2 } from 'lucide-react';
import { api, downloadAuthenticatedBlob } from '../../services/api';
import type { AdvertisingProject, CalendarEntry, Product } from '../../types/acidmart';

interface CalendarAndProjectsViewProps {
  products: Product[];
}

export default function CalendarAndProjectsView({ products }: CalendarAndProjectsViewProps) {
  const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
  const [projects, setProjects] = useState<AdvertisingProject[]>([]);
  const [selectedFolder, setSelectedFolder] = useState('ALL');
  const [openedProject, setOpenedProject] = useState<AdvertisingProject | null>(null);

  const [calForm, setCalForm] = useState({
    title: '',
    entry_type: 'Drop Launch',
    platform: 'Instagram',
    scheduled_date: '2026-12-15',
    reminder_note: '',
    progress_status: 'Planned',
  });

  const [projForm, setProjForm] = useState({
    folder_name: 'Drop 01 Launch',
    project_name: '',
    product_id: products[0] ? String(products[0].id) : '',
    project_type: 'Full Campaign',
    status: 'Draft',
    notes: '',
  });

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = async () => {
    try {
      const [c, p] = await Promise.all([
        api.get<CalendarEntry[]>('/api/calendar'),
        api.get<AdvertisingProject[]>('/api/projects'),
      ]);
      setCalendar(c);
      setProjects(p);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const addCalendar = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/calendar', calForm);
      setCalForm((prev) => ({ ...prev, title: '', reminder_note: '' }));
      await loadAll();
      setMsg('Calendar milestone added.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save milestone.');
    }
  };

  const addProject = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/projects', {
        ...projForm,
        product_id: projForm.product_id ? Number(projForm.product_id) : null,
      });
      setProjForm((prev) => ({ ...prev, project_name: '', notes: '' }));
      await loadAll();
      setMsg('Project workspace created.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create project.');
    }
  };

  const duplicateProject = async (id: number) => {
    await api.post(`/api/projects/${id}/duplicate`, {});
    await loadAll();
    setMsg('Project duplicated.');
  };

  const deleteProject = async (id: number) => {
    await api.del(`/api/projects/${id}`);
    if (openedProject?.id === id) setOpenedProject(null);
    await loadAll();
  };

  const updateCalStatus = async (id: number, progress_status: string) => {
    await api.patch(`/api/calendar/${id}`, { progress_status });
    await loadAll();
  };

  const downloadDatabaseBackup = async () => {
    setErr('');
    try {
      await downloadAuthenticatedBlob(
        '/api/database/backup',
        `acidmart_backup_${new Date().toISOString().slice(0, 10)}.db`,
        'POST'
      );
      setMsg('SQLite database backup downloaded.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not export backup.');
    }
  };

  const folders = ['ALL', ...Array.from(new Set(projects.map((p) => p.folder_name)))];
  const visibleProjects =
    selectedFolder === 'ALL' ? projects : projects.filter((p) => p.folder_name === selectedFolder);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#242424] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
            Drop Scheduling, Folders & SQLite Backup
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Campaign Calendar & Projects</h1>
          <p className="text-sm text-[#888888] mt-1">
            Organize releases across folders, track drop timelines, reopen saved projects, and download a hot SQLite backup anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void downloadDatabaseBackup()}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs font-mono text-[#B6FF00] rounded cursor-pointer shrink-0"
        >
          <Database className="w-4 h-4" /> Download SQLite Backup (.db)
        </button>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Campaign & Drop Calendar</h2>
          </div>

          <form onSubmit={addCalendar} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#0B0B0B] border border-[#242424] p-3.5 rounded">
            <input
              required
              value={calForm.title}
              onChange={(e) => setCalForm({ ...calForm, title: e.target.value })}
              placeholder="Milestone (e.g. Drop 02 Teaser)"
              className="sm:col-span-2 px-2.5 py-1.5 text-xs border rounded"
            />
            <input
              required
              type="date"
              value={calForm.scheduled_date}
              onChange={(e) => setCalForm({ ...calForm, scheduled_date: e.target.value })}
              className="px-2.5 py-1.5 text-xs font-mono border rounded"
            />
            <select
              value={calForm.platform}
              onChange={(e) => setCalForm({ ...calForm, platform: e.target.value })}
              className="px-2.5 py-1.5 text-xs border rounded"
            >
              <option>Instagram</option>
              <option>TikTok</option>
              <option>YouTube</option>
              <option>Google Ads</option>
            </select>
            <input
              value={calForm.reminder_note}
              onChange={(e) => setCalForm({ ...calForm, reminder_note: e.target.value })}
              placeholder="Reminder note..."
              className="px-2.5 py-1.5 text-xs border rounded"
            />
            <button
              type="submit"
              className="py-1.5 px-3 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Schedule
            </button>
          </form>

          <div className="divide-y divide-[#222222]">
            {calendar.map((entry) => (
              <div key={entry.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#B6FF00]">{entry.scheduled_date} · {entry.platform}</p>
                  <p className="text-sm font-medium text-white">{entry.title}</p>
                  {entry.reminder_note && <p className="text-xs text-[#888888]">{entry.reminder_note}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={entry.progress_status}
                    onChange={(e) => void updateCalStatus(entry.id, e.target.value)}
                    className="px-2 py-1 text-xs font-mono border rounded"
                  >
                    <option>Planned</option>
                    <option>Scheduled</option>
                    <option>In Production</option>
                    <option>Published</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void api.del(`/api/calendar/${entry.id}`).then(loadAll)}
                    aria-label="Delete calendar entry"
                    className="p-1.5 text-[#888888] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#B6FF00]" />
              <h2 className="text-base font-bold text-white">Advertising Projects</h2>
            </div>
            <select
              aria-label="Filter projects by folder"
              value={selectedFolder}
              onChange={(e) => setSelectedFolder(e.target.value)}
              className="px-2.5 py-1 text-xs font-mono border rounded"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  Folder: {f}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={addProject} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#0B0B0B] border border-[#242424] p-3.5 rounded">
            <input
              required
              value={projForm.project_name}
              onChange={(e) => setProjForm({ ...projForm, project_name: e.target.value })}
              placeholder="Project Name *"
              className="px-2.5 py-1.5 text-xs border rounded"
            />
            <input
              value={projForm.folder_name}
              onChange={(e) => setProjForm({ ...projForm, folder_name: e.target.value })}
              placeholder="Folder (e.g. Drop 02)"
              className="px-2.5 py-1.5 text-xs border rounded"
            />
            <input
              value={projForm.notes}
              onChange={(e) => setProjForm({ ...projForm, notes: e.target.value })}
              placeholder="Notes / deliverables..."
              className="px-2.5 py-1.5 text-xs border rounded"
            />
            <button
              type="submit"
              className="py-1.5 px-3 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Create Project
            </button>
          </form>

          <div className="divide-y divide-[#222222]">
            {visibleProjects.map((proj) => (
              <div key={proj.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase text-[#B6FF00]">{proj.folder_name} · {proj.project_type}</p>
                  <button
                    type="button"
                    onClick={() => setOpenedProject(proj)}
                    className="text-sm font-bold text-white hover:text-[#B6FF00] text-left cursor-pointer"
                  >
                    {proj.project_name}
                  </button>
                  <p className="text-xs text-[#888888] truncate">{proj.notes}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void duplicateProject(proj.id)}
                    title="Duplicate project"
                    className="p-1.5 bg-[#0B0B0B] border border-[#242424] text-[#CCCCCC] hover:text-white rounded cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteProject(proj.id)}
                    title="Delete project"
                    className="p-1.5 bg-[#0B0B0B] border border-[#242424] text-[#CCCCCC] hover:text-[#FCA5A5] rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {openedProject && (
            <div className="bg-[#0B0B0B] border border-[#B6FF00]/50 rounded p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="font-mono uppercase text-[#B6FF00]">Reopened Project Detail</span>
                <button
                  type="button"
                  onClick={() => setOpenedProject(null)}
                  className="text-[#888888] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <p className="font-bold text-white text-sm">{openedProject.project_name}</p>
              <p className="text-[#CCCCCC]">{openedProject.notes || 'No notes logged.'}</p>
              <p className="font-mono text-[11px] text-[#888888]">
                Folder: {openedProject.folder_name} · Status: {openedProject.status} · Created: {openedProject.created_at}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
