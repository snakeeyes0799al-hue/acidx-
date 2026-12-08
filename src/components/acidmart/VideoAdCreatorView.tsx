import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Film, Play, Plus, Square, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import type { Product, VideoProject } from '../../types/acidmart';

interface VideoAdCreatorViewProps {
  products: Product[];
}

interface SceneDraft {
  id: string;
  templateName: string;
  imagePath: string;
  overlayText: string;
  duration: number;
  transition: 'fade' | 'cut';
  motion: 'zoom-in' | 'pan-left' | 'pan-right' | 'none';
}

const SCENE_TEMPLATES = [
  '1. Opening Hook',
  '2. Product Reveal',
  '3. Product Details',
  '4. Lifestyle Presentation',
  '5. Brand Identity',
  '6. Call-to-Action Ending',
];

export default function VideoAdCreatorView({ products }: VideoAdCreatorViewProps) {
  const allProductImages = products.flatMap((p) =>
    p.images.map((img) => ({
      productName: p.name,
      productId: p.id,
      viewType: img.view_type,
      filePath: img.file_path,
    }))
  );

  const defaultImg1 = allProductImages[0]?.filePath || '/src/assets/images/acidmart_heavy_hoodie_1796720397515.jpg';
  const defaultImg2 = allProductImages[1]?.filePath || '/src/assets/images/acidmart_streetwear_model_1796720399582.jpg';
  const defaultImg3 = allProductImages[2]?.filePath || '/src/assets/images/acidmart_graphic_tee_1796720398867.jpg';

  const [title, setTitle] = useState('ACID-01 Drop Launch Reel');
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0] ? String(products[0].id) : '');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [backgroundStyle, setBackgroundStyle] = useState<'black' | 'charcoal'>('black');
  const [includeAmbientAudio, setIncludeAmbientAudio] = useState(false);
  const [audioLicenseConfirmed, setAudioLicenseConfirmed] = useState(false);

  const [scenes, setScenes] = useState<SceneDraft[]>([
    {
      id: 's1',
      templateName: '1. Opening Hook',
      imagePath: defaultImg1,
      overlayText: '480GSM HEAVYWEIGHT DROP',
      duration: 2.2,
      transition: 'fade',
      motion: 'zoom-in',
    },
    {
      id: 's2',
      templateName: '2. Product Reveal',
      imagePath: defaultImg2,
      overlayText: 'BUILT FOR THE STREET',
      duration: 2.5,
      transition: 'fade',
      motion: 'pan-right',
    },
    {
      id: 's3',
      templateName: '6. Call-to-Action Ending',
      imagePath: defaultImg3,
      overlayText: 'ACIDMART · SHOP NOW',
      duration: 2.2,
      transition: 'fade',
      motion: 'none',
    },
  ]);

  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);

  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [renderedUrl, setRenderedUrl] = useState('');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<VideoProject[]>([]);

  const loadHistory = async () => {
    try {
      const items = await api.get<VideoProject[]>('/api/video-ads');
      setHistory(items);
    } catch {
      // Ignore initial history failure
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    if (!previewPlaying || scenes.length === 0) return;
    const activeScene = scenes[previewIndex % scenes.length];
    const timer = setTimeout(() => {
      setPreviewIndex((prev) => (prev + 1) % scenes.length);
    }, Math.max(800, (activeScene?.duration || 2) * 1000));
    return () => clearTimeout(timer);
  }, [previewPlaying, previewIndex, scenes]);

  const updateScene = (id: string, patch: Partial<SceneDraft>) => {
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    const copy = [...scenes];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setScenes(copy);
  };

  const addScene = () => {
    const nextTmpl = SCENE_TEMPLATES[scenes.length % SCENE_TEMPLATES.length];
    setScenes((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}`,
        templateName: nextTmpl,
        imagePath: allProductImages[prev.length % Math.max(1, allProductImages.length)]?.filePath || defaultImg1,
        overlayText: 'LIMITED CAPSULE RELEASE',
        duration: 2.5,
        transition: 'fade',
        motion: 'zoom-in',
      },
    ]);
  };

  const handleRenderMp4 = async () => {
    setError('');
    setRenderedUrl('');
    if (includeAmbientAudio && !audioLicenseConfirmed) {
      setError('Confirm commercial license rights before rendering audio into the MP4.');
      return;
    }
    setRendering(true);
    setProgress(5);
    setStatusMessage('Submitting FFmpeg job...');

    try {
      const start = await api.post<{ jobId: string }>('/api/video-ads/render', {
        title,
        productId: selectedProductId ? Number(selectedProductId) : null,
        aspectRatio,
        backgroundStyle,
        includeAmbientAudio,
        audioLicenseConfirmed,
        scenes: scenes.map((s) => ({
          templateName: s.templateName,
          imagePath: s.imagePath,
          overlayText: s.overlayText,
          duration: s.duration,
          transition: s.transition,
          zoom: s.motion === 'zoom-in',
          motion: s.motion,
        })),
      });

      const poll = async (): Promise<void> => {
        const job = await api.get<{
          status: 'rendering' | 'completed' | 'failed';
          progress: number;
          message: string;
          downloadUrl?: string;
          error?: string;
        }>(`/api/video-ads/status/${start.jobId}`);

        setProgress(job.progress || 10);
        setStatusMessage(job.message || 'Rendering...');

        if (job.status === 'completed') {
          setRendering(false);
          setRenderedUrl(job.downloadUrl || '');
          await loadHistory();
          return;
        }
        if (job.status === 'failed') {
          setRendering(false);
          setError(job.error || 'FFmpeg render failed.');
          return;
        }
        await new Promise((r) => setTimeout(r, 800));
        await poll();
      };

      await poll();
    } catch (err) {
      setRendering(false);
      setError(err instanceof Error ? err.message : 'Video render failed.');
    }
  };

  const currentPreviewScene = scenes[previewIndex % Math.max(1, scenes.length)];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          FFmpeg Motion Engine · Commercial Audio Gate
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Video Ad Creator</h1>
        <p className="text-sm text-[#888888] mt-1">
          Sequence garment photos across 6 scene templates with motion, overlays, transitions, and real MP4 export.
        </p>
      </div>

      {error && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[#151515] border border-[#242424] rounded p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Reel Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Format</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as '9:16' | '1:1' | '16:9')}
                className="w-full px-3 py-2 text-xs font-mono border rounded"
              >
                <option value="9:16">9:16 Vertical Reel</option>
                <option value="1:1">1:1 Square Feed</option>
                <option value="16:9">16:9 Horizontal YouTube</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Backdrop</label>
              <select
                value={backgroundStyle}
                onChange={(e) => setBackgroundStyle(e.target.value as 'black' | 'charcoal')}
                className="w-full px-3 py-2 text-xs border rounded"
              >
                <option value="black">Pure Black (#000000)</option>
                <option value="charcoal">Studio Charcoal (#151515)</option>
              </select>
            </div>
          </div>

          <div className="bg-[#151515] border border-[#242424] rounded p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Timeline Scenes ({scenes.length})</h2>
              <button
                type="button"
                onClick={addScene}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B0B0B] border border-[#2E2E2E] hover:border-[#B6FF00] text-xs font-medium text-white rounded cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#B6FF00]" /> Add Scene
              </button>
            </div>

            <div className="space-y-3">
              {scenes.map((scene, idx) => (
                <div key={scene.id} className="bg-[#0B0B0B] border border-[#242424] rounded p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#B6FF00]">SCENE {idx + 1}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveScene(idx, -1)}
                        aria-label="Move scene up"
                        className="p-1 text-[#888888] hover:text-white cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveScene(idx, 1)}
                        aria-label="Move scene down"
                        className="p-1 text-[#888888] hover:text-white cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setScenes((p) => p.filter((x) => x.id !== scene.id))}
                          aria-label="Remove scene"
                          className="p-1 text-[#888888] hover:text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={scene.templateName}
                      onChange={(e) => updateScene(scene.id, { templateName: e.target.value })}
                      className="px-2.5 py-1.5 text-xs border rounded"
                    >
                      {SCENE_TEMPLATES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <select
                      value={scene.imagePath}
                      onChange={(e) => updateScene(scene.id, { imagePath: e.target.value })}
                      className="px-2.5 py-1.5 text-xs border rounded"
                    >
                      {allProductImages.map((img, i) => (
                        <option key={`${img.filePath}-${i}`} value={img.filePath}>
                          {img.productName} ({img.viewType})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      value={scene.overlayText}
                      onChange={(e) => updateScene(scene.id, { overlayText: e.target.value })}
                      placeholder="On-screen overlay text"
                      className="sm:col-span-2 px-2.5 py-1.5 text-xs border rounded"
                    />
                    <select
                      value={scene.motion}
                      onChange={(e) =>
                        updateScene(scene.id, {
                          motion: e.target.value as SceneDraft['motion'],
                        })
                      }
                      className="px-2 py-1.5 text-xs border rounded"
                    >
                      <option value="zoom-in">Zoom Effect</option>
                      <option value="pan-left">Pan Left</option>
                      <option value="pan-right">Pan Right</option>
                      <option value="none">Static Cut</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        min="1.5"
                        max="8"
                        value={scene.duration}
                        onChange={(e) => updateScene(scene.id, { duration: Number(e.target.value) })}
                        className="w-full px-2 py-1.5 text-xs font-mono border rounded tabular-nums"
                      />
                      <span className="text-[11px] font-mono text-[#888888]">s</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#242424] space-y-2">
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAmbientAudio}
                  onChange={(e) => setIncludeAmbientAudio(e.target.checked)}
                  className="accent-[#B6FF00]"
                />
                Attach subtle synthesized commercial-safe bass pulse audio
              </label>

              {includeAmbientAudio && (
                <label className="flex items-start gap-2 text-xs text-[#B6FF00] bg-[#142009] border border-[#436812] p-2.5 rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={audioLicenseConfirmed}
                    onChange={(e) => setAudioLicenseConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#B6FF00]"
                  />
                  <span>
                    I confirm only licensed, commercially cleared audio is enabled for ACIDMART advertising use.
                  </span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={rendering}
                  onClick={() => void handleRenderMp4()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d] disabled:opacity-50 cursor-pointer"
                >
                  <Film className="w-4 h-4" />
                  {rendering ? 'Rendering MP4...' : 'Render & Export MP4'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewPlaying((p) => !p);
                    setPreviewIndex(0);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B0B0B] border border-[#2C2C2C] text-xs text-white rounded hover:border-[#B6FF00] cursor-pointer"
                >
                  {previewPlaying ? <Square className="w-3.5 h-3.5 text-[#B6FF00]" /> : <Play className="w-3.5 h-3.5 text-[#B6FF00]" />}
                  {previewPlaying ? 'Stop Timeline Preview' : 'Play Timeline Preview'}
                </button>

                <select
                  aria-label="Linked product"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="px-2.5 py-2 text-xs border rounded ml-auto"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      Link: {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {rendering && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between font-mono text-xs text-[#CCCCCC]">
                    <span>{statusMessage}</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full h-2 bg-[#0B0B0B] rounded overflow-hidden">
                    <div
                      className="h-full bg-[#B6FF00] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#151515] border border-[#242424] rounded p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[11px] uppercase text-[#B6FF00]">
                {renderedUrl ? 'Rendered MP4 Player' : 'Interactive Scene Preview'}
              </span>
              <span className="font-mono text-[11px] text-[#888888]">{aspectRatio}</span>
            </div>

            {renderedUrl ? (
              <div className="space-y-3">
                <video
                  src={renderedUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full max-h-[430px] bg-black border border-[#242424] rounded"
                />
                <a
                  href={renderedUrl}
                  download
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#B6FF00] text-black text-xs font-bold uppercase tracking-wider rounded hover:bg-[#c8ff3d]"
                >
                  <Download className="w-4 h-4" /> Download Exported MP4
                </a>
              </div>
            ) : (
              <div
                className={`relative mx-auto bg-black border border-[#242424] rounded overflow-hidden flex items-center justify-center ${
                  aspectRatio === '9:16'
                    ? 'w-64 aspect-[9/16]'
                    : aspectRatio === '1:1'
                    ? 'w-72 aspect-square'
                    : 'w-full aspect-video'
                }`}
              >
                {currentPreviewScene && (
                  <>
                    <img
                      src={currentPreviewScene.imagePath}
                      alt={currentPreviewScene.templateName}
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-3 left-3 px-2 py-0.5 bg-black/80 font-mono text-[10px] text-[#B6FF00]">
                      {currentPreviewScene.templateName}
                    </div>
                    {currentPreviewScene.overlayText && (
                      <div className="absolute bottom-6 inset-x-4 bg-black/85 border-t-2 border-[#B6FF00] px-3 py-2 text-center">
                        <p className="font-display text-xs font-bold uppercase text-white">
                          {currentPreviewScene.overlayText}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div className="bg-[#151515] border border-[#242424] rounded p-5">
              <h3 className="text-sm font-bold text-white mb-2">Recent Rendered Exports</h3>
              <div className="divide-y divide-[#242424]">
                {history.slice(0, 5).map((v) => (
                  <div key={v.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-white truncate">{v.title}</p>
                      <p className="font-mono text-[10px] text-[#888888]">{v.aspect_ratio}</p>
                    </div>
                    {v.output_path && (
                      <a
                        href={v.output_path}
                        download
                        className="font-mono text-xs text-[#B6FF00] hover:underline shrink-0"
                      >
                        MP4 ↓
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
