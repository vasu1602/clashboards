import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import createApiApp from './app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const app = createApiApp();
const PORT = Number(process.env.PORT) || 3001;

// Serve built Vite frontend in standalone Node production if dist/ exists
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  const mode = process.env.COC_API_TOKEN?.trim() ? 'LIVE API' : 'DEMO MODE';
  console.log(`[CoC Tracker API] Running on http://localhost:${PORT} (${mode})`);
});
