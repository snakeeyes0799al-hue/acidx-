import { useState, type FormEvent } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import type { CopywriterResult, Product } from '../../types/acidmart';

interface CopywriterViewProps {
  products: Product[];
}

export default function CopywriterView({ products }: CopywriterViewProps) {
  const [productId, setProductId] = useState<string>(products[0]?.id ? String(products[0].id) : '');
  const [audience, setAudience] = useState('Streetwear collectors 18–32');
  const [platform, setPlatform] = useState('Instagram');
  const [objective, setObjective] = useState('Conversions');
  const [tone, setTone] = useState('Bold Streetwear');
  const [campaignType, setCampaignType] = useState('New Drop');

  const [result, setResult] = useState<CopywriterResult | null>(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleGenerate = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const data = await api.post<CopywriterResult>('/api/copywriter/generate', {
        product_id: productId ? Number(productId) : null,
        audience,
        platform,
        objective,
        tone,
        campaign_type: campaignType,
      });
      setResult(data);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Copy generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Offline Local Rule-Based Engine · Zero API Cost
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">AI-Assisted Ad Copywriter</h1>
        <p className="text-sm text-[#888888] mt-1">
          Generates multi-platform streetwear headlines, primary copy, social captions, video & voiceover scripts synced with your Brand Kit.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}

      <form onSubmit={handleGenerate} className="bg-[#151515] border border-[#242424] rounded p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[#888888] mb-1">Product</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.clothing_type})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#888888] mb-1">Platform</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            >
              <option>Instagram</option>
              <option>TikTok</option>
              <option>Google Ads</option>
              <option>Facebook</option>
              <option>YouTube</option>
              <option>Pinterest</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#888888] mb-1">Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            >
              <option>Bold Streetwear</option>
              <option>Minimal Editorial</option>
              <option>High Urgency</option>
              <option>Technical Utility</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#888888] mb-1">Marketing Objective</label>
            <select
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            >
              <option>Conversions</option>
              <option>Drop Launch Awareness</option>
              <option>Collection Traffic</option>
              <option>Retargeting</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#888888] mb-1">Campaign Type</label>
            <select
              value={campaignType}
              onChange={(e) => setCampaignType(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            >
              <option>New Drop</option>
              <option>Limited Edition</option>
              <option>Capsule Showcase</option>
              <option>Seasonal Sale</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#888888] mb-1">Target Audience</label>
            <input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {busy ? 'Generating...' : 'Generate Copy Package'}
        </button>
      </form>

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Headlines & Primary Ad Texts</h2>
              <button
                type="button"
                onClick={() => void copyText('headlines', result.headlines.join('\n'))}
                className="text-xs font-mono text-[#B6FF00] flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'headlines' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy All
              </button>
            </div>
            <div className="space-y-2">
              {result.headlines.map((h, i) => (
                <div key={i} className="p-2.5 bg-[#0B0B0B] border border-[#242424] rounded flex items-center justify-between gap-2">
                  <span className="text-sm text-white">{h}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(`h-${i}`, h)}
                    aria-label="Copy headline"
                    className="text-xs text-[#888888] hover:text-[#B6FF00] shrink-0 cursor-pointer"
                  >
                    {copiedKey === `h-${i}` ? <Check className="w-3.5 h-3.5 text-[#B6FF00]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
            <h3 className="text-xs font-mono uppercase text-[#888888] pt-2">Primary Variations</h3>
            <div className="space-y-2">
              {result.primary_texts.map((t, i) => (
                <div key={i} className="p-2.5 bg-[#0B0B0B] border border-[#242424] rounded text-xs text-[#CCCCCC] flex justify-between gap-2">
                  <span>{t}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(`pt-${i}`, t)}
                    className="shrink-0 text-[#888888] hover:text-[#B6FF00] cursor-pointer"
                  >
                    {copiedKey === `pt-${i}` ? <Check className="w-3.5 h-3.5 text-[#B6FF00]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <h2 className="text-base font-bold text-white">Channel Captions & Google Ads</h2>
            {[
              { k: 'ig', label: 'Instagram Caption', val: result.instagram_caption },
              { k: 'fb', label: 'Facebook Caption', val: result.facebook_caption },
              { k: 'pin', label: 'Pinterest Description', val: result.pinterest_description },
              { k: 'yt', label: 'YouTube Description', val: result.youtube_description },
            ].map((item) => (
              <div key={item.k} className="p-3 bg-[#0B0B0B] border border-[#242424] rounded space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-[#B6FF00]">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(item.k, item.val)}
                    className="text-xs text-[#888888] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === item.k ? <Check className="w-3 h-3 text-[#B6FF00]" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <p className="text-xs text-[#CCCCCC] whitespace-pre-line">{item.val}</p>
              </div>
            ))}
            <div className="p-3 bg-[#0B0B0B] border border-[#242424] rounded">
              <span className="font-mono text-[11px] uppercase text-[#B6FF00] block mb-1">
                Google Ads Headlines & Descriptions
              </span>
              <p className="text-xs text-white">{result.google_ads_headlines.join(' | ')}</p>
              <p className="text-xs text-[#888888] mt-1">{result.google_ads_descriptions.join(' · ')}</p>
            </div>
          </div>

          <div className="lg:col-span-2 bg-[#151515] border border-[#242424] rounded p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Video Shot Script</h2>
                <button
                  type="button"
                  onClick={() => void copyText('script', result.video_script.join('\n'))}
                  className="text-xs font-mono text-[#B6FF00] cursor-pointer"
                >
                  {copiedKey === 'script' ? 'Copied' : 'Copy Script'}
                </button>
              </div>
              {result.video_script.map((step, i) => (
                <div key={i} className="p-2.5 bg-[#0B0B0B] border border-[#242424] rounded text-xs text-[#CCCCCC]">
                  {step}
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Voiceover Script, Slogans & Hashtags</h2>
                <button
                  type="button"
                  onClick={() => void copyText('vo', `${result.voiceover_script}\n\n${result.hashtags}`)}
                  className="text-xs font-mono text-[#B6FF00] cursor-pointer"
                >
                  {copiedKey === 'vo' ? 'Copied' : 'Copy VO'}
                </button>
              </div>
              <p className="p-3 bg-[#0B0B0B] border border-[#242424] rounded text-xs text-white leading-relaxed">
                {result.voiceover_script}
              </p>
              <p className="font-mono text-xs text-[#888888]">
                <strong className="text-white">Slogans:</strong> {result.slogans.join(' · ')}
              </p>
              <p className="font-mono text-xs text-[#B6FF00]">{result.hashtags}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
