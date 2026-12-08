import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, Layers, Save, Upload } from 'lucide-react';
import { api, fileToDataUrl } from '../../services/api';
import type { MockupProject, Product } from '../../types/acidmart';

interface MockupStudioViewProps {
  products: Product[];
}

const SCENES = [
  { id: 'studio', label: 'Studio Cyclorama Dark', bgA: '#111111', bgB: '#030303', floor: '#1B1B1B' },
  { id: 'urban', label: 'Urban Concrete Backdrop', bgA: '#1C1D20', bgB: '#0A0B0D', floor: '#27292D' },
  { id: 'lifestyle', label: 'Warm Editorial Loft', bgA: '#1A1714', bgB: '#090807', floor: '#28221D' },
  { id: 'minimal', label: 'Minimal Obsidian Frame', bgA: '#080808', bgB: '#000000', floor: '#0F0F0F' },
];

export default function MockupStudioView({ products }: MockupStudioViewProps) {
  const [productId, setProductId] = useState<string>(products[0] ? String(products[0].id) : '');
  const activeProd = products.find((p) => String(p.id) === productId) || products[0];

  const [title, setTitle] = useState('ACID-01 Studio Presentation');
  const [garmentType, setGarmentType] = useState('Hoodie');
  const [viewType, setViewType] = useState<'front' | 'back'>('front');
  const [sceneStyle, setSceneStyle] = useState('studio');
  const [layoutPreset, setLayoutPreset] = useState<'single-hero' | 'front-back-split' | 'minimal-card'>('single-hero');

  const [frontSrc, setFrontSrc] = useState<string>(activeProd?.images?.[0]?.file_path || '');
  const [backSrc, setBackSrc] = useState<string>(activeProd?.images?.[1]?.file_path || activeProd?.images?.[0]?.file_path || '');
  const [uploadPending, setUploadPending] = useState<{ dataUrl: string; filename: string } | null>(null);

  const [history, setHistory] = useState<MockupProject[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontImgRef = useRef<HTMLImageElement | null>(null);
  const backImgRef = useRef<HTMLImageElement | null>(null);

  const loadHistory = async () => {
    try {
      setHistory(await api.get<MockupProject[]>('/api/mockups'));
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    if (!activeProd) return;
    setGarmentType(activeProd.clothing_type || 'Hoodie');
    setTitle(`${activeProd.name} Presentation`);
    setFrontSrc(activeProd.images?.[0]?.file_path || '');
    setBackSrc(activeProd.images?.[1]?.file_path || activeProd.images?.[0]?.file_path || '');
  }, [productId]);

  const drawMockup = (canvas: HTMLCanvasElement) => {
    const w = 1080;
    const h = 1080;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scene = SCENES.find((s) => s.id === sceneStyle) || SCENES[0];
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, scene.bgA);
    grad.addColorStop(1, scene.bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle studio stage horizon (no modification of garment pixels)
    ctx.fillStyle = scene.floor;
    ctx.fillRect(0, Math.round(h * 0.72), w, Math.round(h * 0.28));

    // Top studio label + disclosure
    ctx.fillStyle = '#B6FF00';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`ACIDMART MOCKUP STUDIO // ${scene.label.toUpperCase()}`, 54, 60);

    const drawUntouchedGarment = (img: HTMLImageElement | null, bx: number, by: number, bw: number, bh: number, label: string) => {
      if (img && img.complete && img.naturalWidth > 0) {
        const ratio = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
        const dw = img.naturalWidth * ratio;
        const dh = img.naturalHeight * ratio;
        const dx = bx + (bw - dw) / 2;
        const dy = by + (bh - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        ctx.strokeStyle = '#303030';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);
      }
      ctx.fillStyle = '#888888';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(label, bx, by + bh + 28);
    };

    if (layoutPreset === 'front-back-split') {
      drawUntouchedGarment(frontImgRef.current, 60, 140, 450, 620, 'FRONT VIEW — UNALTERED ARTWORK');
      drawUntouchedGarment(backImgRef.current, 570, 140, 450, 620, 'BACK VIEW — UNALTERED ARTWORK');
    } else if (layoutPreset === 'minimal-card') {
      ctx.strokeStyle = '#2A2A2A';
      ctx.lineWidth = 3;
      ctx.strokeRect(110, 110, w - 220, h - 250);
      const chosen = viewType === 'back' ? backImgRef.current : frontImgRef.current;
      drawUntouchedGarment(chosen, 160, 150, w - 320, h - 340, `${garmentType.toUpperCase()} · ${viewType.toUpperCase()} VIEW`);
    } else {
      const chosen = viewType === 'back' ? backImgRef.current : frontImgRef.current;
      drawUntouchedGarment(chosen, 140, 120, 800, 680, `${garmentType.toUpperCase()} · ORIGINAL GARMENT PROPORTIONS PRESERVED`);
    }

    // Footer title + mandatory representation disclosure
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px "Archivo", sans-serif';
    ctx.fillText(title.toUpperCase().slice(0, 34), 54, h - 98);

    ctx.fillStyle = '#888888';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText('VISUAL REPRESENTATION ONLY — NOT ACTUAL LOCATION PHOTOGRAPHY. ORIGINAL GARMENT PRESERVED.', 54, h - 52);
  };

  useEffect(() => {
    const fImg = new Image();
    fImg.crossOrigin = 'anonymous';
    fImg.onload = () => {
      frontImgRef.current = fImg;
      if (canvasRef.current) drawMockup(canvasRef.current);
    };
    if (frontSrc) fImg.src = frontSrc;
  }, [frontSrc]);

  useEffect(() => {
    const bImg = new Image();
    bImg.crossOrigin = 'anonymous';
    bImg.onload = () => {
      backImgRef.current = bImg;
      if (canvasRef.current) drawMockup(canvasRef.current);
    };
    if (backSrc) bImg.src = backSrc;
  }, [backSrc]);

  useEffect(() => {
    if (canvasRef.current) drawMockup(canvasRef.current);
  }, [title, garmentType, viewType, sceneStyle, layoutPreset]);

  const handleUploadPhoto = async (target: 'front' | 'back', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (target === 'front') {
      setFrontSrc(dataUrl);
      setUploadPending({ dataUrl, filename: file.name });
    } else {
      setBackSrc(dataUrl);
    }
  };

  const exportMockup = (mime: 'image/png' | 'image/jpeg') => {
    if (!canvasRef.current) return;
    drawMockup(canvasRef.current);
    const link = document.createElement('a');
    link.href = canvasRef.current.toDataURL(mime, 0.95);
    link.download = `acidmart_mockup_${sceneStyle}.${mime === 'image/png' ? 'png' : 'jpg'}`;
    link.click();
  };

  const handleSave = async () => {
    setErr('');
    setMsg('');
    try {
      if (!canvasRef.current) return;
      drawMockup(canvasRef.current);
      const renderedDataUrl = canvasRef.current.toDataURL('image/png');
      const res = await api.post<{ download_url: string }>('/api/mockups/save', {
        product_id: activeProd?.id || null,
        title,
        garment_type: garmentType,
        view_type: viewType,
        original_image_path: frontSrc.startsWith('/') ? frontSrc : '',
        scene_style: sceneStyle,
        layout_preset: layoutPreset,
        background_color: SCENES.find((s) => s.id === sceneStyle)?.bgA || '#0C0C0C',
        uploadDataUrl: uploadPending?.dataUrl,
        uploadFilename: uploadPending?.filename,
        renderedDataUrl,
      });
      setUploadPending(null);
      setMsg(`Mockup composition saved (${res.download_url}).`);
      await loadHistory();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Save failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Visual Presentation Studio · Original Artwork Preserved
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">AI Product Mockup Studio</h1>
        <p className="text-sm text-[#888888] mt-1">
          Compose T-shirt and hoodie front/back visuals against lifestyle, urban, studio, or minimal backdrops. Generated scenes are labeled as visual representations, not real location shoots.
        </p>
      </div>

      {err && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{err}</div>}
      {msg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{msg}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#B6FF00]" />
            <h2 className="text-base font-bold text-white">Scene & Presentation Controls</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Catalog Product</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Garment Type</label>
              <select
                value={garmentType}
                onChange={(e) => setGarmentType(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                <option>Hoodie</option>
                <option>T-Shirt</option>
                <option>Sweatshirt</option>
                <option>Bottoms</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Presentation Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Background Scene</label>
              <select
                value={sceneStyle}
                onChange={(e) => setSceneStyle(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                {SCENES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Layout Preset</label>
              <select
                value={layoutPreset}
                onChange={(e) => setLayoutPreset(e.target.value as typeof layoutPreset)}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                <option value="single-hero">Single Hero Stage</option>
                <option value="front-back-split">Front + Back Split</option>
                <option value="minimal-card">Minimal Lookbook Frame</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <label className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs text-white rounded cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#B6FF00]" /> Upload Front View
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadPhoto('front', e)}
              />
            </label>
            <label className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0B0B0B] border border-[#2C2C2C] hover:border-[#B6FF00] text-xs text-white rounded cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#B6FF00]" /> Upload Back View
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadPhoto('back', e)}
              />
            </label>
          </div>

          {layoutPreset !== 'front-back-split' && (
            <div>
              <label className="block text-xs text-[#888888] mb-1">Active Garment View</label>
              <div className="grid grid-cols-2 gap-2">
                {(['front', 'back'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setViewType(v)}
                    className={`py-1.5 text-xs font-mono uppercase rounded border cursor-pointer ${
                      viewType === v
                        ? 'bg-[#B6FF00] text-black border-[#B6FF00] font-bold'
                        : 'bg-[#0B0B0B] text-[#888888] border-[#2A2A2A]'
                    }`}
                  >
                    {v} View
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              type="button"
              onClick={() => exportMockup('image/png')}
              className="py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> PNG
            </button>
            <button
              type="button"
              onClick={() => exportMockup('image/jpeg')}
              className="py-2 bg-[#0B0B0B] border border-[#2C2C2C] text-white text-xs font-bold uppercase rounded hover:border-[#B6FF00] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> JPG
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              className="py-2 bg-[#0B0B0B] border border-[#2C2C2C] text-[#B6FF00] text-xs font-bold uppercase rounded hover:border-[#B6FF00] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </div>

        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[#151515] border border-[#242424] rounded p-5">
            <p className="font-mono text-[11px] text-[#888888] mb-3">
              MOCKUP CANVAS (1080 × 1080) · LABELED VISUAL REPRESENTATION
            </p>
            <div className="bg-[#060606] border border-[#242424] p-4 rounded flex justify-center">
              <canvas ref={canvasRef} className="max-w-full max-h-[480px] w-auto h-auto object-contain" />
            </div>
          </div>

          {history.length > 0 && (
            <div className="bg-[#151515] border border-[#242424] rounded p-4">
              <h3 className="text-xs font-mono uppercase text-[#888888] mb-2">Saved Mockup Compositions</h3>
              <div className="divide-y divide-[#222222] text-xs">
                {history.slice(0, 4).map((m) => (
                  <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-white">{m.title} ({m.scene_style})</span>
                    {m.exported_path && (
                      <a href={m.exported_path} download className="font-mono text-[#B6FF00] hover:underline">
                        Download ↓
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
