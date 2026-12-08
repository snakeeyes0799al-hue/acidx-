import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, BrainCircuit, CheckCircle2, Send } from 'lucide-react';
import { api } from '../../services/api';
import type { StrategistReply } from '../../types/acidmart';

interface SavedStrategistRow {
  id: number;
  question: string;
  answer_summary: string;
  recommendations_json: string;
  data_gaps_json: string;
  grounded_records_json: string;
  created_at: string;
}

const PRESET_QUESTIONS = [
  'Which product should I promote next?',
  'Which advertisement performed best?',
  'Why is my CTR low?',
  'Which creative should I test?',
  'What should I post today?',
  'Is this product profitable to advertise?',
  'How much can I afford to spend acquiring one customer?',
  'Which campaign should I improve?',
  'What should my next clothing drop look like?',
];

export default function MarketingStrategistView() {
  const [question, setQuestion] = useState(PRESET_QUESTIONS[0]);
  const [reply, setReply] = useState<StrategistReply | null>(null);
  const [history, setHistory] = useState<SavedStrategistRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const loadHistory = async () => {
    try {
      const rows = await api.get<SavedStrategistRow[]>('/api/strategist');
      setHistory(rows);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const askQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setQuestion(trimmed);
    setLoading(true);
    setErr('');
    try {
      const res = await api.post<StrategistReply>('/api/strategist/ask', { question: trimmed });
      setReply(res);
      await loadHistory();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to query ACID Marketing Strategist.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await askQuestion(question);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Local SQLite Intelligence · Strictly Grounded in Studio Records
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">ACID Marketing Strategist</h1>
        <p className="text-sm text-[#888888] mt-1">
          Ask founder marketing questions backed directly by your ACIDMART product margins, logged A/B results, campaigns, SEO, and content queue. Missing data is flagged honestly.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-4 h-4 text-[#B6FF00]" />
          <h2 className="text-base font-bold text-white">Founder Quick-Ask Prompts</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void askQuestion(q)}
              className={`px-3 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                question === q
                  ? 'bg-[#B6FF00] text-black border-[#B6FF00] font-bold'
                  : 'bg-[#101010] text-[#CCCCCC] border-[#2A2A2A] hover:border-[#B6FF00]'
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about product margins, ad winners, CTR drops, CPA ceiling, or next collection..."
            className="flex-1 px-3 py-2.5 text-sm border rounded"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-3.5 h-3.5" /> {loading ? 'Analysing DB...' : 'Ask Strategist'}
          </button>
        </form>
      </div>

      {reply && (
        <div className="bg-[#151515] border border-[#B6FF00]/40 rounded p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-3">
            <h3 className="text-base font-bold text-white">{reply.question}</h3>
            <div className="flex flex-wrap gap-2 font-mono text-[10px] text-[#888888]">
              {Object.entries(reply.grounded_counts).map(([k, v]) => (
                <span key={k} className="px-2 py-0.5 bg-[#101010] border border-[#242424] rounded tabular-nums">
                  {k.replace(/_/g, ' ')}: <strong className="text-white">{v}</strong>
                </span>
              ))}
            </div>
          </div>

          <p className="text-sm text-white leading-relaxed">{reply.answer_summary}</p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#101010] border border-[#242424] rounded p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#B6FF00]">
                <CheckCircle2 className="w-3.5 h-3.5" /> Actionable Next Moves
              </div>
              <ul className="space-y-1.5 text-xs text-[#CCCCCC] list-disc pl-4">
                {reply.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>

            <div className="bg-[#101010] border border-[#242424] rounded p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#FCD34D]">
                <AlertTriangle className="w-3.5 h-3.5" /> Transparent Data Gaps
              </div>
              {reply.data_gaps.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-[#FCD34D] list-disc pl-4">
                  {reply.data_gaps.map((gap, i) => (
                    <li key={i}>{gap}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#888888]">
                  All referenced studio modules contain saved records for this query.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
          <h2 className="text-base font-bold text-white">Recent Strategist Log ({history.length})</h2>
          <div className="space-y-2.5">
            {history.map((item) => (
              <div key={item.id} className="bg-[#101010] border border-[#242424] rounded p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#B6FF00]">{item.question}</span>
                  <span className="font-mono text-[10px] text-[#666666]">{item.created_at}</span>
                </div>
                <p className="text-[#CCCCCC]">{item.answer_summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
