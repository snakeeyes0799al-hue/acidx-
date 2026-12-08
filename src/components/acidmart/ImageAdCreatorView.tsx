import { useEffect, useRef, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { api } from '../../services/api';
import type { BrandKit, Product } from '../../types/acidmart';

interface ImageAdCreatorViewProps {
  products: Product[];
  brandKit: BrandKit | null;
}

const TEMPLATES = [
  'New Product Launch',
  'Clothing Collection',
  'Hoodie Promotion',
  'T-Shirt Promotion',
  'Limited-Edition Drop',
  'Brand Awareness',
  'Product Showcase',
  'Sale Promotion',
];

const ASPECTS: Record<string, { label: string; w: number; h: number }> = {
  '1080x1920': { label: '1080 × 1920 Vertical (Reels / Story)', w: 1080, h: 1920 },
  '1080x1080': { label: '1080 × 1080 Square (Feed)', w: 1080, h: 1080 },
  '1920x1080': { label: '1920 × 1080 Landscape (YouTube)', w: 1920, h: 1080 },
  '1200x628': { label: '1200 × 628 Landscape (Link Ad)', w: 1200, h: 628 },
};

export default function ImageAdCreatorView({ products, brandKit }: ImageAdCreatorViewProps) {
  const firstProd = products[0];
  const [productId, setProductId] = useState<string>(firstProd ? String(firstProd.id) : '');
  const activeProduct = products.find((p) => String(p.id) === productId) || firstProd;
  const productImages = activeProduct?.images || [];

  const [imagePath, setImagePath] = useState<string>(productImages[0]?.file_path || '');
  const [templateName, setTemplateName] = useState(TEMPLATES[0]);
  const [aspectKey, setAspectKey] = useState<string>('1080x1080');
  const [headline, setHeadline] = useState('HEAVYWEIGHT DROP 01');
  const [supportingText, setSupportingText] = useState('480gsm French terry boxy silhouette. Engineered for daily rotation.');
  const [ctaText, setCtaText] = useState(brandKit?.default_cta || 'SHOP NOW');
  const [websiteUrl, setWebsiteUrl] = useState(brandKit?.website_url || 'https://acidmart.example.com');
  const [fontFamily, setFontFamily] = useState('Archivo');
  const [accentColor, setAccentColor] = useState(brandKit?.primary_color || '#B6FF00');
  const [bgColor, setBgColor] = useState('#000000');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [imageScale, setImageScale] = useState(86);
  const [imageYOffset, setImageYOffset] = useState(0);
  const [textPlacement, setTextPlacement] = useState<'bottom' | 'top'>('bottom');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (brandKit) {
      setAccentColor(brandKit.primary_color || '#B6FF00');
      setCtaText(brandKit.default_cta || 'SHOP NOW');
      setWebsiteUrl(brandKit.website_url || 'https://acidmart.example.com');
    }
  }, [brandKit]);

  useEffect(() => {
    if (activeProduct) {
      const nextImg = activeProduct.images?.[0]?.file_path || '';
      setImagePath(nextImg);
      setHeadline(activeProduct.name.toUpperCase());
      setSupportingText(activeProduct.description.slice(0, 96));
    }
  }, [productId]);

  const drawAdToCanvas = (targetCanvas: HTMLCanvasElement, scaleWidth?: number, scaleHeight?: number) => {
    const dim = ASPECTS[aspectKey] || ASPECTS['1080x1080'];
    const w = scaleWidth || dim.w;
    const h = scaleHeight || dim.h;
    targetCanvas.width = w;
    targetCanvas.height = h;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    // 1. Background (never modifies garment pixels)
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);

    const pad = Math.round(w * 0.055);
    const isLandscape = w > h;
    const headerH = Math.round(h * 0.08);
    const copyBandH = isLandscape ? Math.round(h * 0.36) : Math.round(h * 0.28);

    // 2. Top brand header strip
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(w * 0.022)}px "JetBrains Mono", monospace`;
    ctx.fillText(`${(brandKit?.brand_name || 'ACIDMART').toUpperCase()} // ${templateName.toUpperCase()}`, pad, Math.round(headerH * 0.65));

    // 3. Draw original garment photograph untouched (aspect preserved)
    const imgBoxTop = textPlacement === 'top' ? headerH + copyBandH : headerH;
    const imgBoxH = Math.max(120, h - headerH - copyBandH - pad * 0.5);
    const imgBoxW = w - pad * 2;

    const img = loadedImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      const ratio = Math.min(imgBoxW / img.naturalWidth, imgBoxH / img.naturalHeight) * (imageScale / 100);
      const drawW = img.naturalWidth * ratio;
      const drawH = img.naturalHeight * ratio;
      const dx = (w - drawW) / 2;
      const dy = imgBoxTop + (imgBoxH - drawH) / 2 + (imageYOffset * h) / 200;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    } else {
      ctx.strokeStyle = '#2A2A2A';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, imgBoxTop, imgBoxW, imgBoxH);
    }

    // 4. Text overlay block with guaranteed contrast backing
    const textTop = textPlacement === 'top' ? headerH : h - copyBandH - pad * 0.4;
    ctx.fillStyle = bgColor === '#000000' ? 'rgba(10,10,10,0.92)' : 'rgba(0,0,0,0.88)';
    ctx.fillRect(pad * 0.6, textTop, w - pad * 1.2, copyBandH);
    ctx.fillStyle = accentColor;
    ctx.fillRect(pad * 0.6, textTop, w - pad * 1.2, 4);

    // Headline
    ctx.fillStyle = textColor;
    const headlineSize = isLandscape ? Math.round(h * 0.068) : Math.round(w * 0.052);
    ctx.font = `800 ${headlineSize}px "${fontFamily}", sans-serif`;
    const words = (headline || 'ACIDMART DROP').split(/\s+/);
    let line1 = '';
    let line2 = '';
    for (const word of words) {
      if ((line1 + ' ' + word).trim().length <= 24) {
        line1 = (line1 + ' ' + word).trim();
      } else {
        line2 = (line2 + ' ' + word).trim();
      }
    }
    let yCur = textTop + headlineSize + Math.round(pad * 0.45);
    ctx.fillText(line1, pad, yCur);
    if (line2) {
      yCur += Math.round(headlineSize * 1.12);
      ctx.fillText(line2.slice(0, 28), pad, yCur);
    }

    // Supporting text
    ctx.fillStyle = '#CCCCCC';
    const subSize = Math.round(headlineSize * 0.46);
    ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    yCur += Math.round(subSize * 1.6);
    ctx.fillText((supportingText || '').slice(0, 68), pad, yCur);

    // CTA button + URL
    const btnW = Math.round(w * 0.28);
    const btnH = Math.round(subSize * 2.2);
    const btnY = textTop + copyBandH - btnH - Math.round(pad * 0.35);
    ctx.fillStyle = accentColor;
    ctx.fillRect(pad, btnY, btnW, btnH);
    ctx.fillStyle = '#000000';
    ctx.font = `800 ${Math.round(subSize * 0.95)}px "Archivo", sans-serif`;
    ctx.fillText((ctaText || 'SHOP NOW').toUpperCase(), pad + Math.round(btnW * 0.1), btnY + Math.round(btnH * 0.66));

    ctx.fillStyle = '#888888';
    ctx.font = `500 ${Math.round(subSize * 0.85)}px "JetBrains Mono", monospace`;
    ctx.fillText((websiteUrl || '').slice(0, 38), pad + btnW + 24, btnY + Math.round(btnH * 0.65));
  };

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgRef.current = img;
      if (canvasRef.current) drawAdToCanvas(canvasRef.current);
    };
    img.onerror = () => {
      loadedImgRef.current = null;
      if (canvasRef.current) drawAdToCanvas(canvasRef.current);
    };
    if (imagePath) {
      img.src = imagePath;
    } else if (canvasRef.current) {
      loadedImgRef.current = null;
      drawAdToCanvas(canvasRef.current);
    }
  }, [imagePath]);

  useEffect(() => {
    if (canvasRef.current) drawAdToCanvas(canvasRef.current);
  }, [
    templateName,
    aspectKey,
    headline,
    supportingText,
    ctaText,
    websiteUrl,
    fontFamily,
    accentColor,
    bgColor,
    textColor,
    imageScale,
    imageYOffset,
    textPlacement,
    brandKit,
  ]);

  const exportFile = (mime: 'image/png' | 'image/jpeg') => {
    const offscreen = document.createElement('canvas');
    drawAdToCanvas(offscreen);
    const dataUrl = offscreen.toDataURL(mime, 0.95);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `acidmart_${aspectKey}_${templateName.toLowerCase().replace(/\s+/g, '_')}.${
      mime === 'image/png' ? 'png' : 'jpg'
    }`;
    link.click();
  };

  const handleSaveToStudio = async () => {
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      const offscreen = document.createElement('canvas');
      drawAdToCanvas(offscreen);
      const dataUrl = offscreen.toDataURL('image/png');
      const res = await api.post<{ download_url: string }>('/api/image-ads/save', {
        product_id: activeProduct?.id || null,
        template_name: templateName,
        headline,
        supporting_text: supportingText,
        cta_text: ctaText,
        website_url: websiteUrl,
        aspect_ratio: aspectKey,
        font_family: fontFamily,
        primary_color: accentColor,
        background_color: bgColor,
        renderedDataUrl: dataUrl,
      });
      setStatusMsg(`Saved to SQLite & exported at ${res.download_url}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#242424] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B6FF00] mb-1">
          Visual Ad Production · Preserves Original Garment Artwork
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Image Ad Creator</h1>
        <p className="text-sm text-[#888888] mt-1">
          Customize templates, placement, fonts, and brand colors. Export pixel-accurate PNG/JPG files for Reels, Feed, and Display ads.
        </p>
      </div>

      {error && <div className="p-3 bg-[#1F1212] border border-[#5B2222] text-sm text-[#FCA5A5] rounded">{error}</div>}
      {statusMsg && <div className="p-3 bg-[#142009] border border-[#436812] text-sm text-[#B6FF00] rounded">{statusMsg}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-[#151515] border border-[#242424] rounded p-5 space-y-3 h-fit">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Product</label>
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
              <label className="block text-xs text-[#888888] mb-1">Garment Photo</label>
              <select
                value={imagePath}
                onChange={(e) => setImagePath(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                {productImages.map((img) => (
                  <option key={img.id} value={img.file_path}>
                    {img.view_type} — {img.original_filename}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">Template</label>
              <select
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border rounded"
              >
                {TEMPLATES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Export Format</label>
              <select
                value={aspectKey}
                onChange={(e) => setAspectKey(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono border rounded"
              >
                {Object.entries(ASPECTS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Headline</label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div>
            <label className="block text-xs text-[#888888] mb-1">Supporting Text</label>
            <textarea
              rows={2}
              value={supportingText}
              onChange={(e) => setSupportingText(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[#888888] mb-1">CTA Label</label>
              <input
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                className="w-full px-3 py-2 text-xs border rounded"
              />
            </div>
            <div>
              <label className="block text-xs text-[#888888] mb-1">Website URL</label>
              <input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-[#888888] mb-1">Font</label>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border rounded"
              >
                <option value="Archivo">Archivo</option>
                <option value="Plus Jakarta Sans">Plus Jakarta</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#888888] mb-1">Accent</label>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-full h-8 p-0.5 border rounded cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#888888] mb-1">Background</label>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="w-full h-8 p-0.5 border rounded cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#888888] mb-1">Text Color</label>
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-full h-8 p-0.5 border rounded cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <label className="block text-[11px] text-[#888888]">Garment Scale ({imageScale}%)</label>
              <input
                type="range"
                min={55}
                max={105}
                value={imageScale}
                onChange={(e) => setImageScale(Number(e.target.value))}
                className="w-full accent-[#B6FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#888888]">Vertical Shift ({imageYOffset})</label>
              <input
                type="range"
                min={-30}
                max={30}
                value={imageYOffset}
                onChange={(e) => setImageYOffset(Number(e.target.value))}
                className="w-full accent-[#B6FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#888888]">Text Block</label>
              <select
                value={textPlacement}
                onChange={(e) => setTextPlacement(e.target.value as 'bottom' | 'top')}
                className="w-full px-2 py-1 text-xs border rounded"
              >
                <option value="bottom">Lower Overlay</option>
                <option value="top">Upper Overlay</option>
              </select>
            </div>
          </div>

          <div className="pt-2 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => exportFile('image/png')}
              className="py-2 bg-[#B6FF00] text-black text-xs font-bold uppercase rounded hover:bg-[#c8ff3d] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> PNG
            </button>
            <button
              type="button"
              onClick={() => exportFile('image/jpeg')}
              className="py-2 bg-[#0B0B0B] border border-[#2C2C2C] text-white text-xs font-bold uppercase rounded hover:border-[#B6FF00] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> JPG
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveToStudio()}
              className="py-2 bg-[#0B0B0B] border border-[#2C2C2C] text-[#B6FF00] text-xs font-bold uppercase rounded hover:border-[#B6FF00] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </div>

        <div className="xl:col-span-7 bg-[#151515] border border-[#242424] rounded p-5 flex flex-col items-center justify-center">
          <p className="font-mono text-[11px] text-[#888888] mb-3 self-start">
            LIVE STUDIO CANVAS · {ASPECTS[aspectKey]?.w} × {ASPECTS[aspectKey]?.h} PX
          </p>
          <div className="w-full max-h-[560px] flex items-center justify-center bg-[#060606] border border-[#242424] p-4 rounded overflow-hidden">
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[520px] w-auto h-auto object-contain shadow-2xl"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
