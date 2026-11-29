import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function ensureStorageReady(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

async function startServer(): Promise<void> {
  ensureStorageReady();

  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'ชื่อไฟล์ไม่ถูกต้อง' });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'ไม่พบไฟล์ภาพถ่าย' });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(filePath);
  });

  app.post('/api/uploads', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl.trim() : '';

    const imageMatch = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
      photoDataUrl,
    );
    if (!imageMatch) {
      res.status(400).json({ error: 'กรุณาแนบภาพถ่ายไฟล์ JPG, PNG หรือ WebP' });
      return;
    }

    const ext = imageMatch[1] === 'jpeg' ? 'jpg' : imageMatch[1];
    const imageBuffer = Buffer.from(imageMatch[2], 'base64');
    if (imageBuffer.length === 0 || imageBuffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'ขนาดไฟล์ภาพถ่ายต้องไม่เกิน 5 MB' });
      return;
    }

    const id = crypto.randomUUID();
    const fileName = `${id}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(filePath, imageBuffer);

    res.status(201).json({
      photoUrl: `/api/uploads/${fileName}`,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pink Parade server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
