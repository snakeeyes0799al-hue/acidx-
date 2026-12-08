import express from 'express';
import http from 'http';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import fs from 'fs';
import path from 'path';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const STUDIO_DIR = path.resolve(__dirname, 'acidmart_ad_studio');
const CLI_BRIDGE = path.resolve(STUDIO_DIR, 'database/cli_bridge.py');
const UPLOADS_DIR = path.resolve(STUDIO_DIR, 'static/uploads');
const EXPORTS_DIR = path.resolve(STUDIO_DIR, 'static/exports');
const AUDIO_DIR = path.resolve(STUDIO_DIR, 'static/audio');
const BACKUPS_DIR = path.resolve(STUDIO_DIR, 'database/backups');
const SRC_IMAGES_DIR = path.resolve(__dirname, 'src/assets/images');

for (const dir of [UPLOADS_DIR, EXPORTS_DIR, AUDIO_DIR, BACKUPS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
const SESSION_SECRET = process.env.ACIDMART_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const activeSessions = new Map<string, { exp: number }>();

function issueSessionToken(): string {
  const jti = crypto.randomBytes(12).toString('hex');
  const exp = Date.now() + SESSION_TTL_MS;
  activeSessions.set(jti, { exp });
  const payloadB64 = Buffer.from(JSON.stringify({ role: 'studio_admin', jti, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function parseAndVerifyToken(authHeader?: string): { valid: boolean; jti?: string } {
  const raw = String(authHeader || '').trim();
  if (!raw.toLowerCase().startsWith('bearer ')) return { valid: false };
  const token = raw.slice(7).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return { valid: false };
  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { valid: false };
  try {
    const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as { jti?: string; exp?: number };
    if (!data.jti || !data.exp || data.exp <= Date.now()) return { valid: false };
    const sess = activeSessions.get(data.jti);
    if (!sess || sess.exp <= Date.now()) {
      activeSessions.delete(data.jti);
      return { valid: false };
    }
    return { valid: true, jti: data.jti };
  } catch {
    return { valid: false };
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

const FONT_CANDIDATES = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
];
const SYSTEM_FONT = FONT_CANDIDATES.find((p) => fs.existsSync(p)) || '';

interface VideoJobState {
  id: string;
  status: 'rendering' | 'completed' | 'failed';
  progress: number;
  message: string;
  downloadUrl?: string;
  error?: string;
}

const videoJobs = new Map<string, VideoJobState>();

function resolveInside(baseDir: string, unsafeName: string): string {
  const baseResolved = path.resolve(baseDir);
  const fileOnly = path.basename(String(unsafeName || ''));
  if (!fileOnly || fileOnly === '.' || fileOnly === '..') {
    throw new Error('Invalid filename.');
  }
  const candidate = path.resolve(baseResolved, fileOnly);
  if (!candidate.startsWith(baseResolved + path.sep)) {
    throw new Error('Path traversal blocked.');
  }
  return candidate;
}

function resolveStudioImageInput(webPath: string): string {
  const raw = String(webPath || '').trim();
  if (raw.startsWith('/uploads/')) {
    return resolveInside(UPLOADS_DIR, raw.slice('/uploads/'.length));
  }
  if (raw.startsWith('/static/uploads/')) {
    return resolveInside(UPLOADS_DIR, raw.slice('/static/uploads/'.length));
  }
  if (raw.startsWith('/src/assets/images/')) {
    return resolveInside(SRC_IMAGES_DIR, raw.slice('/src/assets/images/'.length));
  }
  throw new Error(`Unsupported or unsafe image source: ${raw}`);
}

function validateAndDecodeImageDataUrl(dataUrl: string, originalName: string): {
  buffer: Buffer;
  ext: string;
} {
  const match = String(dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Invalid image format. Upload JPG, JPEG, PNG, or WEBP.');
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be non-empty and under 16 MB.');
  }
  const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpg && !isPng && !isWebp) {
    throw new Error('File signature does not match a valid JPG, PNG, or WEBP image.');
  }

  const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
  const baseSlug = path
    .basename(originalName || 'garment', path.extname(originalName || ''))
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'garment';

  return { buffer: buf, ext: `${baseSlug}_${crypto.randomBytes(5).toString('hex')}.${ext}` };
}

async function callPythonBridge<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const proc = spawn('python3', [CLI_BRIDGE], {
      cwd: __dirname,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    proc.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      try {
        const parsed = JSON.parse(stdout || '{}') as { ok?: boolean; data?: T; error?: string };
        if (parsed.ok) {
          resolve(parsed.data as T);
          return;
        }
        reject(new Error(parsed.error || stderr || `Bridge exited with code ${code}`));
      } catch {
        reject(new Error(stderr || stdout || `Bridge failed with exit code ${code}`));
      }
    });
    proc.stdin.write(JSON.stringify({ action, payload }));
    proc.stdin.end();
  });
}

async function extractPaletteViaFfmpeg(imageFile: string): Promise<{
  dominantColors: string[];
  layoutNote: string;
}> {
  try {
    const { stdout } = await execFileAsync(
      'ffmpeg',
      ['-v', 'error', '-i', imageFile, '-vf', 'scale=12:12', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { encoding: 'buffer', maxBuffer: 1024 * 1024 }
    );
    const counts = new Map<string, number>();
    let totalLuma = 0;
    const pixels = Math.floor(stdout.length / 3);
    for (let i = 0; i + 2 < stdout.length; i += 3) {
      const r = stdout[i];
      const g = stdout[i + 1];
      const b = stdout[i + 2];
      totalLuma += 0.299 * r + 0.587 * g + 0.114 * b;
      // Quantize to 24-step buckets to group nearby tones cleanly
      const qr = Math.min(255, Math.round(r / 24) * 24);
      const qg = Math.min(255, Math.round(g / 24) * 24);
      const qb = Math.min(255, Math.round(b / 24) * 24);
      const hex =
        '#' +
        [qr, qg, qb].map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('');
      counts.set(hex, (counts.get(hex) || 0) + 1);
    }
    const sorted = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([hex]) => hex);
    const meanLuma = pixels > 0 ? Math.round(totalLuma / pixels) : 90;
    return {
      dominantColors: sorted.length ? sorted : ['#151515', '#FFFFFF', '#B6FF00'],
      layoutNote: `Analyzed uploaded screenshot · Mean luminance ${meanLuma}/255 (${
        meanLuma < 110 ? 'Dark dramatic framing' : 'Bright editorial ground'
      }).`,
    };
  } catch {
    return {
      dominantColors: ['#151515', '#FFFFFF', '#888888'],
      layoutNote: 'Balanced visual hierarchy with upper hook headline and lower CTA anchor.',
    };
  }
}

interface SceneSpec {
  templateName?: string;
  imagePath: string;
  overlayText?: string;
  duration?: number;
  transition?: 'cut' | 'fade';
  zoom?: boolean;
  motion?: 'none' | 'pan-left' | 'pan-right' | 'zoom-in';
}

async function renderFfmpegVideoJob(
  jobId: string,
  params: {
    title: string;
    productId: number | null;
    aspectRatio: '9:16' | '1:1' | '16:9';
    scenes: SceneSpec[];
    backgroundStyle: string;
    includeAmbientAudio: boolean;
    audioLicenseConfirmed: boolean;
  }
) {
  const job = videoJobs.get(jobId);
  if (!job) return;

  const tempDir = path.join(EXPORTS_DIR, `_tmp_${jobId}`);
  fs.mkdirSync(tempDir, { recursive: true });

  try {
    if (params.includeAmbientAudio && !params.audioLicenseConfirmed) {
      throw new Error('Confirm commercial license permission before including audio.');
    }

    const sizeMap: Record<string, { w: number; h: number }> = {
      '9:16': { w: 720, h: 1280 },
      '1:1': { w: 720, h: 720 },
      '16:9': { w: 1280, h: 720 },
    };
    const { w, h } = sizeMap[params.aspectRatio] || sizeMap['9:16'];
    const bgColor = params.backgroundStyle === 'charcoal' ? '#151515' : '#000000';

    const clipFiles: string[] = [];
    const totalScenes = params.scenes.length;

    for (let i = 0; i < totalScenes; i++) {
      const scene = params.scenes[i];
      const imgPath = resolveStudioImageInput(scene.imagePath);
      if (!fs.existsSync(imgPath)) {
        throw new Error(`Image not found for scene ${i + 1}: ${scene.imagePath}`);
      }
      const dur = Math.max(1.2, Math.min(8, Number(scene.duration || 2.5)));
      const clipOut = path.join(tempDir, `clip_${i}.mp4`);
      const textFile = path.join(tempDir, `text_${i}.txt`);

      const filters: string[] = [];
      const wantsZoom = scene.zoom || scene.motion === 'zoom-in';
      const wantsPan = scene.motion === 'pan-left' || scene.motion === 'pan-right';

      if (wantsZoom || wantsPan) {
        const upW = Math.round(w * 1.12);
        const upH = Math.round(h * 1.12);
        filters.push(
          `scale=${upW}:${upH}:force_original_aspect_ratio=decrease`,
          `pad=${upW}:${upH}:(ow-iw)/2:(oh-ih)/2:color=${bgColor}`
        );
        if (scene.motion === 'pan-left') {
          filters.push(`crop=${w}:${h}:(iw-${w})*(1-t/${dur}):(ih-${h})/2`);
        } else if (scene.motion === 'pan-right') {
          filters.push(`crop=${w}:${h}:(iw-${w})*(t/${dur}):(ih-${h})/2`);
        } else {
          filters.push(`crop=${w}:${h}:(iw-${w})/2:(ih-${h})/2`);
        }
      } else {
        filters.push(
          `scale=${w}:${h}:force_original_aspect_ratio=decrease`,
          `pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=${bgColor}`
        );
      }

      if (scene.transition === 'fade') {
        const fadeOutStart = Math.max(0.2, dur - 0.3).toFixed(2);
        filters.push(`fade=t=in:st=0:d=0.25`, `fade=t=out:st=${fadeOutStart}:d=0.25`);
      }

      const overlay = String(scene.overlayText || '').trim().slice(0, 72);
      if (overlay && SYSTEM_FONT) {
        fs.writeFileSync(textFile, overlay.toUpperCase(), 'utf8');
        const boxY = Math.round(h * 0.78);
        const fontSize = params.aspectRatio === '16:9' ? 32 : 30;
        filters.push(
          `drawbox=x=36:y=${boxY - 16}:w=${w - 72}:h=${fontSize + 36}:color=black@0.78:t=fill`,
          `drawtext=fontfile=${SYSTEM_FONT}:textfile=${textFile}:expansion=none:fontcolor=#FFFFFF:fontsize=${fontSize}:x=(w-text_w)/2:y=${boxY}`
        );
      }

      filters.push('format=yuv420p');

      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-loop',
          '1',
          '-t',
          dur.toFixed(2),
          '-i',
          imgPath,
          '-vf',
          filters.join(','),
          '-r',
          '30',
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-pix_fmt',
          'yuv420p',
          clipOut,
        ],
        { timeout: 45000 }
      );
      clipFiles.push(clipOut);
      job.progress = Math.round(((i + 1) / (totalScenes + 1)) * 85);
      job.message = `Rendered scene ${i + 1} of ${totalScenes}...`;
    }

    const concatList = path.join(tempDir, 'concat.txt');
    fs.writeFileSync(
      concatList,
      clipFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8'
    );

    const outFilename = `acidmart_reel_${jobId}.mp4`;
    const outPath = path.join(EXPORTS_DIR, outFilename);

    const finalArgs = ['-y', '-f', 'concat', '-safe', '0', '-i', concatList];

    if (params.includeAmbientAudio) {
      // Synthesize subtle commercial-safe low pulse track directly with FFmpeg lavfi
      finalArgs.push(
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=110:sample_rate=44100',
        '-filter:a',
        'volume=0.06',
        '-shortest',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        outPath
      );
    } else {
      finalArgs.push('-c', 'copy', outPath);
    }

    job.progress = 92;
    job.message = 'Finalizing MP4 container...';
    await execFileAsync('ffmpeg', finalArgs, { timeout: 45000 });

    const downloadUrl = `/exports/${outFilename}`;
    await callPythonBridge('save_video_project', {
      product_id: params.productId,
      title: params.title,
      aspect_ratio: params.aspectRatio,
      scenes: params.scenes,
      audio_path: params.includeAmbientAudio ? 'synthesized_commercial_safe_pulse' : '',
      audio_license_confirmed: params.audioLicenseConfirmed,
      status: 'completed',
      output_path: downloadUrl,
      error_message: '',
    });

    job.status = 'completed';
    job.progress = 100;
    job.message = 'MP4 ready for download.';
    job.downloadUrl = downloadUrl;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Video rendering failed.';
    job.status = 'failed';
    job.error = errMsg;
    job.message = errMsg;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '24mb' }));

  // Serve safe uploaded assets & rendered exports
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/static/uploads', express.static(UPLOADS_DIR));
  app.use('/exports', express.static(EXPORTS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'ACIDMART AD STUDIO' });
  });

  app.get('/api/auth/status', async (req, res) => {
    try {
      const envPass = String(process.env.ACIDMART_ADMIN_PASSCODE || '').trim();
      const authState = await callPythonBridge<{ claimed_at?: string } | null>('auth_state');
      const mode = envPass ? 'env_passcode' : authState ? 'claimed_admin' : 'needs_setup';
      const verified = parseAndVerifyToken(req.headers.authorization);
      res.json({
        auth_required: true,
        mode,
        authenticated: verified.valid,
      });
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Unable to check studio auth status.' });
    }
  });

  app.post('/api/auth/claim', async (req, res) => {
    try {
      const envPass = String(process.env.ACIDMART_ADMIN_PASSCODE || '').trim();
      if (envPass) {
        res.status(400).json({ error: 'Admin passcode is managed by environment secret.' });
        return;
      }
      const existing = await callPythonBridge<{ id: number } | null>('auth_state');
      if (existing) {
        res.status(409).json({ error: 'Studio admin passcode has already been claimed. Sign in instead.' });
        return;
      }
      const passcode = String((req.body || {}).passcode || '');
      if (passcode.length < 6) {
        res.status(400).json({ error: 'Choose an admin passcode with at least 6 characters.' });
        return;
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
      await callPythonBridge('auth_claim', { passcode_hash: hash, passcode_salt: salt });
      const token = issueSessionToken();
      res.status(201).json({ token, mode: 'claimed_admin' });
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to claim admin passcode.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const passcode = String((req.body || {}).passcode || '');
      const envPass = String(process.env.ACIDMART_ADMIN_PASSCODE || '').trim();
      if (envPass) {
        if (!timingSafeTextEqual(passcode, envPass)) {
          res.status(401).json({ error: 'Invalid studio passcode.' });
          return;
        }
        res.json({ token: issueSessionToken(), mode: 'env_passcode' });
        return;
      }
      const authState = await callPythonBridge<{ passcode_hash: string; passcode_salt: string } | null>('auth_state');
      if (!authState) {
        res.status(409).json({ error: 'No admin passcode configured yet. Claim studio access first.' });
        return;
      }
      const computed = crypto.scryptSync(passcode, authState.passcode_salt, 64).toString('hex');
      if (!timingSafeTextEqual(computed, authState.passcode_hash)) {
        res.status(401).json({ error: 'Invalid studio passcode.' });
        return;
      }
      res.json({ token: issueSessionToken(), mode: 'claimed_admin' });
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Studio login failed.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const parsed = parseAndVerifyToken(req.headers.authorization);
    if (parsed.jti) activeSessions.delete(parsed.jti);
    res.json({ ok: true });
  });

  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path.startsWith('/auth/')) {
      next();
      return;
    }
    const verified = parseAndVerifyToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Studio session required. Unlock ACIDMART AD STUDIO.' });
      return;
    }
    next();
  });

  app.get('/api/dashboard', async (req, res) => {
    try {
      const data = await callPythonBridge('dashboard', {
        start_date: req.query.start_date || '',
        end_date: req.query.end_date || '',
      });
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Dashboard failed.' });
    }
  });

  app.get('/api/brand-kit', async (_req, res) => {
    try {
      res.json(await callPythonBridge('get_brand_kit'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load Brand Kit.' });
    }
  });

  app.put('/api/brand-kit', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_brand_kit', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update Brand Kit.' });
    }
  });

  app.post('/api/brand-kit/logo', async (req, res) => {
    try {
      const { dataUrl, filename } = req.body || {};
      const { buffer, ext } = validateAndDecodeImageDataUrl(dataUrl, filename || 'brand_logo.png');
      const dest = resolveInside(UPLOADS_DIR, ext);
      fs.writeFileSync(dest, buffer);
      const updated = await callPythonBridge('update_brand_kit', {
        logo_path: `/uploads/${ext}`,
      });
      res.json(updated);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Logo upload failed.' });
    }
  });

  app.get('/api/products', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_products'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load products.' });
    }
  });

  app.post('/api/products', async (req, res) => {
    try {
      const created = await callPythonBridge('create_product', req.body || {});
      res.status(201).json(created);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create product.' });
    }
  });

  app.put('/api/products/:id', async (req, res) => {
    try {
      const updated = await callPythonBridge('update_product', {
        ...(req.body || {}),
        id: Number(req.params.id),
      });
      res.json(updated);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update product.' });
    }
  });

  app.delete('/api/products/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('delete_product', { id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to delete product.' });
    }
  });

  app.post('/api/products/:id/images', async (req, res) => {
    try {
      const { dataUrl, filename, view_type } = req.body || {};
      const { buffer, ext } = validateAndDecodeImageDataUrl(dataUrl, filename || 'product.jpg');
      const dest = resolveInside(UPLOADS_DIR, ext);
      fs.writeFileSync(dest, buffer);
      const record = await callPythonBridge('add_product_image', {
        product_id: Number(req.params.id),
        view_type: String(view_type || 'front'),
        file_path: `/uploads/${ext}`,
        original_filename: String(filename || ext),
      });
      res.status(201).json(record);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Image upload failed.' });
    }
  });

  app.post('/api/copywriter/generate', async (req, res) => {
    try {
      res.json(await callPythonBridge('copywriter_generate', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Copy generation failed.' });
    }
  });

  app.get('/api/image-ads', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_image_creatives'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to list creatives.' });
    }
  });

  app.post('/api/image-ads/save', async (req, res) => {
    try {
      const payload = req.body || {};
      let exportedPath = '';
      if (payload.renderedDataUrl) {
        const { buffer, ext } = validateAndDecodeImageDataUrl(
          payload.renderedDataUrl,
          `acidmart_ad_${payload.aspect_ratio || '1080x1080'}.png`
        );
        const dest = resolveInside(EXPORTS_DIR, ext);
        fs.writeFileSync(dest, buffer);
        exportedPath = `/exports/${ext}`;
      }
      const saved = await callPythonBridge('save_image_creative', {
        ...payload,
        exported_path: exportedPath,
      });
      res.status(201).json({ creative: saved, download_url: exportedPath });
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save image creative.' });
    }
  });

  app.get('/api/video-ads', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_video_projects'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load video projects.' });
    }
  });

  app.post('/api/video-ads/render', (req, res) => {
    const body = req.body || {};
    const scenes = Array.isArray(body.scenes) ? (body.scenes as SceneSpec[]) : [];
    if (scenes.length === 0) {
      res.status(400).json({ error: 'Add at least one scene with a garment photograph.' });
      return;
    }
    if (body.includeAmbientAudio && !body.audioLicenseConfirmed) {
      res.status(400).json({
        error: 'You must confirm commercial license rights before rendering audio.',
      });
      return;
    }
    const jobId = crypto.randomBytes(6).toString('hex');
    videoJobs.set(jobId, {
      id: jobId,
      status: 'rendering',
      progress: 8,
      message: 'Starting FFmpeg pipeline...',
    });

    void renderFfmpegVideoJob(jobId, {
      title: String(body.title || 'ACIDMART Promo Reel'),
      productId: body.productId ? Number(body.productId) : null,
      aspectRatio: (['9:16', '1:1', '16:9'].includes(body.aspectRatio) ? body.aspectRatio : '9:16') as
        | '9:16'
        | '1:1'
        | '16:9',
      scenes,
      backgroundStyle: String(body.backgroundStyle || 'black'),
      includeAmbientAudio: Boolean(body.includeAmbientAudio),
      audioLicenseConfirmed: Boolean(body.audioLicenseConfirmed),
    });

    res.status(202).json({ jobId, status: 'rendering' });
  });

  app.get('/api/video-ads/status/:jobId', (req, res) => {
    const job = videoJobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }
    res.json(job);
  });

  app.post('/api/testing-lab/concepts', async (req, res) => {
    try {
      res.json(await callPythonBridge('testing_lab_concepts', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Concept generation failed.' });
    }
  });

  app.post('/api/hook-analyser', async (req, res) => {
    try {
      res.json(await callPythonBridge('hook_analyser', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Hook analysis failed.' });
    }
  });

  app.get('/api/cta-optimiser', async (_req, res) => {
    try {
      res.json(await callPythonBridge('cta_optimiser', {}));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'CTA load failed.' });
    }
  });

  app.post('/api/cta-optimiser', async (req, res) => {
    try {
      res.json(await callPythonBridge('cta_optimiser', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'CTA update failed.' });
    }
  });

  app.get('/api/competitor', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_competitors'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load competitor reports.' });
    }
  });

  app.post('/api/competitor', async (req, res) => {
    try {
      const { competitor_name, dataUrl, filename } = req.body || {};
      let screenshotPath = '';
      let dominantColors: string[] | undefined;
      let layoutNotesOverride: string | undefined;

      if (dataUrl) {
        const { buffer, ext } = validateAndDecodeImageDataUrl(
          dataUrl,
          filename || 'competitor.png'
        );
        const dest = resolveInside(UPLOADS_DIR, ext);
        fs.writeFileSync(dest, buffer);
        screenshotPath = `/uploads/${ext}`;
        const visual = await extractPaletteViaFfmpeg(dest);
        dominantColors = visual.dominantColors;
        layoutNotesOverride = visual.layoutNote;
      }

      const saved = await callPythonBridge('save_competitor', {
        competitor_name: competitor_name || 'Competitor Reference',
        screenshot_path: screenshotPath,
        dominant_colors: dominantColors,
        layout_notes_override: layoutNotesOverride,
      });
      res.status(201).json(saved);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Competitor analysis failed.' });
    }
  });

  app.get('/api/campaigns', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_campaigns'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load campaigns.' });
    }
  });

  app.post('/api/campaigns', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_campaign', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create campaign.' });
    }
  });

  app.patch('/api/campaigns/:id/status', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('update_campaign_status', {
          id: Number(req.params.id),
          status: req.body?.status,
        })
      );
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update campaign status.' });
    }
  });

  app.get('/api/ab-tracker', async (_req, res) => {
    try {
      res.json(await callPythonBridge('get_ab_tracker'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load A/B tracker.' });
    }
  });

  app.post('/api/ab-tracker/tests', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_ab_test', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create A/B test.' });
    }
  });

  app.post('/api/ab-tracker', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('add_performance_record', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to add metric record.' });
    }
  });

  app.post('/api/calculator/profit', async (req, res) => {
    try {
      res.json(await callPythonBridge('calculate_profit', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Calculation failed.' });
    }
  });

  app.get('/api/analytics/export.csv', async (_req, res) => {
    try {
      const out = await callPythonBridge<{ csv: string }>('export_analytics_csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="acidmart_analytics_report.csv"');
      res.send(out.csv);
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'CSV export failed.' });
    }
  });

  app.get('/api/calendar', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_calendar'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load calendar.' });
    }
  });

  app.post('/api/calendar', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_calendar', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to add calendar entry.' });
    }
  });

  app.patch('/api/calendar/:id', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('update_calendar_status', {
          id: Number(req.params.id),
          progress_status: req.body?.progress_status,
        })
      );
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update calendar entry.' });
    }
  });

  app.delete('/api/calendar/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('delete_calendar_entry', { id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to delete entry.' });
    }
  });

  app.get('/api/projects', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_projects'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load projects.' });
    }
  });

  app.post('/api/projects', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_project', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create project.' });
    }
  });

  app.post('/api/projects/:id/duplicate', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('duplicate_project', { id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to duplicate project.' });
    }
  });

  app.delete('/api/projects/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('delete_project', { id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to delete project.' });
    }
  });

  app.post('/api/database/backup', async (_req, res) => {
    try {
      const backup = await callPythonBridge<{ path: string; filename: string }>('backup_database');
      const safePath = resolveInside(BACKUPS_DIR, backup.filename);
      res.download(safePath, backup.filename);
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Database backup failed.' });
    }
  });

  // ── Phase 2 Routes ────────────────────────────────────────────────────────
  app.get('/api/audiences', async (req, res) => {
    try {
      res.json(await callPythonBridge('list_audiences', { product_id: req.query.product_id || null }));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load audiences.' });
    }
  });

  app.post('/api/audiences', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_audience', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save audience profile.' });
    }
  });

  app.delete('/api/audiences/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('delete_audience', { id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to delete audience profile.' });
    }
  });

  app.get('/api/mockups', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_mockups'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load mockups.' });
    }
  });

  app.post('/api/mockups/save', async (req, res) => {
    try {
      const body = req.body || {};
      let originalImagePath = String(body.original_image_path || '');
      let exportedPath = '';
      if (body.uploadDataUrl) {
        const { buffer, ext } = validateAndDecodeImageDataUrl(body.uploadDataUrl, body.uploadFilename || 'garment.png');
        const dest = resolveInside(UPLOADS_DIR, ext);
        fs.writeFileSync(dest, buffer);
        originalImagePath = `/uploads/${ext}`;
      }
      if (body.renderedDataUrl) {
        const { buffer, ext } = validateAndDecodeImageDataUrl(body.renderedDataUrl, 'acidmart_mockup.png');
        const dest = resolveInside(EXPORTS_DIR, ext);
        fs.writeFileSync(dest, buffer);
        exportedPath = `/exports/${ext}`;
      }
      const saved = await callPythonBridge('save_mockup', {
        ...body,
        original_image_path: originalImagePath,
        exported_path: exportedPath,
      });
      res.status(201).json({ mockup: saved, original_image_path: originalImagePath, download_url: exportedPath });
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save mockup project.' });
    }
  });

  app.get('/api/seo', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_seo'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load SEO records.' });
    }
  });

  app.post('/api/seo/generate', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('generate_seo', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'SEO generation failed.' });
    }
  });

  app.get('/api/seo/export.csv', async (_req, res) => {
    try {
      const out = await callPythonBridge<{ csv: string }>('export_seo_csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="acidmart_seo_keywords.csv"');
      res.send(out.csv);
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'SEO export failed.' });
    }
  });

  app.get('/api/retargeting', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_retargeting'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load retargeting plans.' });
    }
  });

  app.post('/api/retargeting', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_retargeting', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save retargeting plan.' });
    }
  });

  app.patch('/api/retargeting/:id/results', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('update_retargeting_results', {
          ...(req.body || {}),
          id: Number(req.params.id),
        })
      );
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update retargeting results.' });
    }
  });

  app.get('/api/trends', async (req, res) => {
    try {
      res.json(await callPythonBridge('list_trends', { category: req.query.category || 'ALL' }));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load trend research.' });
    }
  });

  app.post('/api/trends', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_trend', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save trend research.' });
    }
  });

  app.get('/api/social-content', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_social_content'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load content items.' });
    }
  });

  app.post('/api/social-content/generate', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('generate_social_content', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to generate content package.' });
    }
  });

  app.patch('/api/social-content/:id', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('update_social_content', {
          ...(req.body || {}),
          id: Number(req.params.id),
        })
      );
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update content item.' });
    }
  });

  app.get('/api/funnel', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_funnel'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load funnel analytics.' });
    }
  });

  app.post('/api/funnel', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('add_funnel', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to record funnel snapshot.' });
    }
  });

  app.get('/api/brand-checker', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_brand_audits'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load brand audits.' });
    }
  });

  app.post('/api/brand-checker/audit', async (req, res) => {
    try {
      const body = req.body || {};
      let uploadedPath = String(body.uploaded_image_path || '');
      let observedColors: string[] = [];
      let imageWidth = Number(body.image_width || 0);
      let imageHeight = Number(body.image_height || 0);

      if (body.dataUrl) {
        const { buffer, ext } = validateAndDecodeImageDataUrl(body.dataUrl, body.filename || 'creative.png');
        const dest = resolveInside(UPLOADS_DIR, ext);
        fs.writeFileSync(dest, buffer);
        uploadedPath = `/uploads/${ext}`;
        const palette = await extractPaletteViaFfmpeg(dest);
        observedColors = palette.dominantColors;
        try {
          const { stdout } = await execFileAsync('ffprobe', [
            '-v',
            'error',
            '-select_streams',
            'v:0',
            '-show_entries',
            'stream=width,height',
            '-of',
            'json',
            dest,
          ]);
          const parsed = JSON.parse(stdout || '{}') as { streams?: Array<{ width?: number; height?: number }> };
          if (parsed.streams?.[0]) {
            imageWidth = parsed.streams[0].width || imageWidth;
            imageHeight = parsed.streams[0].height || imageHeight;
          }
        } catch {
          // Non-fatal if ffprobe absent
        }
      }

      const saved = await callPythonBridge('audit_brand_creative', {
        ...body,
        uploaded_image_path: uploadedPath,
        observed_colors: observedColors,
        image_width: imageWidth,
        image_height: imageHeight,
      });
      res.status(201).json(saved);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Brand audit failed.' });
    }
  });

  app.get('/api/forecasting', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_forecasts'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load forecasts.' });
    }
  });

  app.post('/api/forecasting', async (req, res) => {
    try {
      res.json(await callPythonBridge('compute_forecast', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Forecast failed.' });
    }
  });

  app.get('/api/strategist', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_strategist'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load strategist history.' });
    }
  });

  app.post('/api/strategist/ask', async (req, res) => {
    try {
      res.json(await callPythonBridge('ask_strategist', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Strategist query failed.' });
    }
  });

  app.get('/api/launch-simulator', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_launch_sims'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load simulations.' });
    }
  });

  app.post('/api/launch-simulator/run', async (req, res) => {
    try {
      res.json(await callPythonBridge('run_launch_sim', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Launch simulation failed.' });
    }
  });

  // ── Phase 3 Routes ────────────────────────────────────────────────────────
  function isPrivateOrBlockedIp(ip: string): boolean {
    if (!net.isIP(ip)) return true;
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::' || norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) {
      return true;
    }
    const v4Match = norm.startsWith('::ffff:') ? norm.slice(7) : norm;
    const parts = v4Match.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return norm.includes(':') ? false : true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  async function safeInspectPublicUrl(rawUrl: string): Promise<{
    fetch_status: 'fetched' | 'unavailable';
    fetch_note: string;
    fetched_title?: string;
    fetched_description?: string;
    image_count?: number;
  }> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return {
        fetch_status: 'unavailable',
        fetch_note: 'URL syntax invalid; evaluated strictly from user-supplied product fields.',
      };
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return {
        fetch_status: 'unavailable',
        fetch_note: 'Only public http/https product URLs may be inspected.',
      };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return {
        fetch_status: 'unavailable',
        fetch_note: 'Private/local hostnames are restricted; evaluated from user-supplied details.',
      };
    }
    try {
      const addrs = await dns.lookup(host, { all: true });
      if (!addrs.length || addrs.some((a) => isPrivateOrBlockedIp(a.address))) {
        return {
          fetch_status: 'unavailable',
          fetch_note: 'Target resolves to a non-public address; live inspection skipped.',
        };
      }
      const resp = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(4500),
        headers: { 'User-Agent': 'AcidmartAdStudio/3.0 (StoreAudit)' },
      });
      if (!resp.ok) {
        return {
          fetch_status: 'unavailable',
          fetch_note: `Live page returned HTTP ${resp.status}; evaluated from user-supplied details and screenshot.`,
        };
      }
      const html = (await resp.text()).slice(0, 512 * 1024);
      const titleMatch = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
      const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,320})["']/i);
      const imgTags = html.match(/<img\b/gi) || [];
      return {
        fetch_status: 'fetched',
        fetch_note: `Live HTML retrieved from ${parsed.hostname} (${imgTags.length} image tags detected).`,
        fetched_title: titleMatch ? titleMatch[1].trim() : '',
        fetched_description: metaDesc ? metaDesc[1].trim() : '',
        image_count: imgTags.length,
      };
    } catch {
      return {
        fetch_status: 'unavailable',
        fetch_note: 'Could not reach live URL (offline or timed out); evaluation reflects only user-supplied info and screenshot.',
      };
    }
  }

  app.get('/api/pricing-lab', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_pricing'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load pricing scenarios.' });
    }
  });

  app.post('/api/pricing-lab/simulate', async (req, res) => {
    try {
      res.json(await callPythonBridge('simulate_pricing', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Pricing simulation failed.' });
    }
  });

  app.get('/api/autopilot', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_autopilot'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load autopilot packages.' });
    }
  });

  app.post('/api/autopilot/generate', async (req, res) => {
    try {
      res.json(await callPythonBridge('generate_autopilot', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Autopilot generation failed.' });
    }
  });

  app.post('/api/autopilot/save', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('save_autopilot', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save autopilot package.' });
    }
  });

  app.get('/api/landing-page', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_landing_audits'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load landing page audits.' });
    }
  });

  app.post('/api/landing-page/analyse', async (req, res) => {
    try {
      const body = req.body || {};
      let screenshotPath = String(body.screenshot_path || '');
      let observedColors: string[] = [];

      if (body.dataUrl) {
        const { buffer, ext } = validateAndDecodeImageDataUrl(body.dataUrl, body.filename || 'landing_page.png');
        const dest = resolveInside(UPLOADS_DIR, ext);
        fs.writeFileSync(dest, buffer);
        screenshotPath = `/uploads/${ext}`;
        const visual = await extractPaletteViaFfmpeg(dest);
        observedColors = visual.dominantColors;
      }

      let liveInfo: Record<string, unknown> = {
        fetch_status: 'not_requested',
        fetch_note: 'Evaluated from user-supplied product inputs and screenshot—live fetch was not requested.',
      };
      if (body.attempt_live_fetch && body.page_url) {
        liveInfo = await safeInspectPublicUrl(String(body.page_url));
      }

      const result = await callPythonBridge('analyse_landing_page', {
        ...body,
        ...liveInfo,
        screenshot_path: screenshotPath,
        observed_colors: observedColors,
      });
      res.status(201).json(result);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Landing page analysis failed.' });
    }
  });

  app.get('/api/fatigue', async (_req, res) => {
    try {
      res.json(await callPythonBridge('get_fatigue_report'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to analyse ad fatigue.' });
    }
  });

  app.post('/api/fatigue', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('add_fatigue_snapshot', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to log fatigue snapshot.' });
    }
  });

  app.get('/api/reviews', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_reviews'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load customer review audits.' });
    }
  });

  app.post('/api/reviews/analyse', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('analyse_reviews', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Customer review analysis failed.' });
    }
  });

  app.get('/api/influencers', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_influencers'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load influencer collaborations.' });
    }
  });

  app.post('/api/influencers', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_influencer', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create collaboration.' });
    }
  });

  app.patch('/api/influencers/:id', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('update_influencer', {
          ...(req.body || {}),
          id: Number(req.params.id),
        })
      );
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update collaboration.' });
    }
  });

  app.get('/api/attribution', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_attribution'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load attribution data.' });
    }
  });

  app.post('/api/attribution/utm', async (req, res) => {
    try {
      res.json(await callPythonBridge('build_utm', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid URL for UTM builder.' });
    }
  });

  app.post('/api/attribution', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_attribution', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save attribution record.' });
    }
  });

  app.get('/api/command-centre', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('command_centre', {
          start_date: req.query.start_date || '',
          end_date: req.query.end_date || '',
          product_id: req.query.product_id || null,
          platform: req.query.platform || '',
          campaign_id: req.query.campaign_id || null,
        })
      );
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Command Centre failed.' });
    }
  });

  // ── Phase 4 Routes ────────────────────────────────────────────────────────
  app.get('/api/database/backups', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_backups'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to list database backups.' });
    }
  });

  app.post('/api/database/restore', async (req, res) => {
    try {
      res.json(await callPythonBridge('restore_backup', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Database restore failed.' });
    }
  });

  app.get('/api/orders', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('list_orders', {
          search: req.query.search || '',
          order_status: req.query.order_status || '',
          fulfilment_status: req.query.fulfilment_status || '',
        })
      );
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load orders.' });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_order', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to record order.' });
    }
  });

  app.patch('/api/orders/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_order', { ...(req.body || {}), id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update order.' });
    }
  });

  app.post('/api/orders/import-csv', async (req, res) => {
    try {
      res.json(await callPythonBridge('import_orders_csv', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Orders CSV import failed.' });
    }
  });

  app.get('/api/customers', async (req, res) => {
    try {
      res.json(
        await callPythonBridge('list_customers', {
          search: req.query.search || '',
          segment: req.query.segment || '',
        })
      );
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load customers.' });
    }
  });

  app.get('/api/customers/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('get_customer', { id: Number(req.params.id) }));
    } catch (e) {
      res.status(404).json({ error: e instanceof Error ? e.message : 'Customer not found.' });
    }
  });

  app.post('/api/customers', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('upsert_customer', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save customer.' });
    }
  });

  app.post('/api/customers/import-csv', async (req, res) => {
    try {
      res.json(await callPythonBridge('import_customers_csv', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Customers CSV import failed.' });
    }
  });

  app.get('/api/retention', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_retention'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load retention campaigns.' });
    }
  });

  app.post('/api/retention/generate', async (req, res) => {
    try {
      res.json(await callPythonBridge('generate_retention', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to generate retention copy.' });
    }
  });

  app.post('/api/retention', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_retention', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save retention campaign.' });
    }
  });

  app.post('/api/retention/:id/approve', async (req, res) => {
    try {
      res.json(await callPythonBridge('approve_retention', { id: Number(req.params.id), confirm: (req.body || {}).confirm ?? true }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update retention approval.' });
    }
  });

  app.get('/api/email', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_email'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load email marketing data.' });
    }
  });

  app.post('/api/email/generate', async (req, res) => {
    try {
      res.json(await callPythonBridge('generate_email', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Email copy generation failed.' });
    }
  });

  app.post('/api/email/campaigns', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_email_campaign', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create email campaign.' });
    }
  });

  app.patch('/api/email/campaigns/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_email_campaign', { ...(req.body || {}), id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update email campaign.' });
    }
  });

  app.post('/api/email/subscribers', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('upsert_subscriber', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to save subscriber.' });
    }
  });

  app.patch('/api/email/subscribers/:id/unsubscribe', async (req, res) => {
    try {
      res.json(await callPythonBridge('toggle_unsubscribe', { id: Number(req.params.id), unsubscribed: (req.body || {}).unsubscribed ?? true }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update subscriber.' });
    }
  });

  app.get('/api/email/export-consented.csv', async (req, res) => {
    try {
      const out = await callPythonBridge<{ csv: string }>('export_consented_csv', { segment: req.query.segment || 'All Consented' });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="acidmart_consented_subscribers.csv"');
      res.send(out.csv);
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Export failed.' });
    }
  });

  app.get('/api/workflows', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_workflows'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load workflows.' });
    }
  });

  app.post('/api/workflows', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_workflow', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create workflow.' });
    }
  });

  app.patch('/api/workflows/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_workflow', { ...(req.body || {}), id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update workflow.' });
    }
  });

  app.post('/api/workflows/trigger', async (req, res) => {
    try {
      res.json(await callPythonBridge('run_workflow_trigger', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Workflow trigger run failed.' });
    }
  });

  app.post('/api/workflows/executions/:id/resolve', async (req, res) => {
    try {
      res.json(await callPythonBridge('resolve_workflow_exec', { ...(req.body || {}), id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to resolve workflow execution.' });
    }
  });

  app.get('/api/launches', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_launches'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load launches.' });
    }
  });

  app.post('/api/launches', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('save_launch', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to create launch plan.' });
    }
  });

  app.patch('/api/launches/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_launch', { ...(req.body || {}), id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update launch plan.' });
    }
  });

  app.get('/api/support', async (req, res) => {
    try {
      res.json(await callPythonBridge('list_support', { status: req.query.status || '', category: req.query.category || '' }));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load support desk.' });
    }
  });

  app.post('/api/support', async (req, res) => {
    try {
      res.status(201).json(await callPythonBridge('create_support', req.body || {}));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to log support enquiry.' });
    }
  });

  app.patch('/api/support/:id', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_support', { ...(req.body || {}), id: Number(req.params.id) }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update support ticket.' });
    }
  });

  app.get('/api/growth-intel', async (_req, res) => {
    try {
      res.json(await callPythonBridge('growth_intel'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to compute growth intelligence.' });
    }
  });

  app.get('/api/integrations', async (_req, res) => {
    try {
      res.json(await callPythonBridge('list_integrations'));
    } catch (e) {
      res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to load integrations.' });
    }
  });

  app.patch('/api/integrations/:provider_key', async (req, res) => {
    try {
      res.json(await callPythonBridge('update_integration', { ...(req.body || {}), provider_key: req.params.provider_key }));
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Failed to update integration.' });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ACIDMART AD STUDIO server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
