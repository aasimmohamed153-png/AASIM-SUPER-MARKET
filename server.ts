import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAiAssistant,
  handleAiSearch,
  handleHealth,
  handleNotificationsNewOrder,
  handleNotificationsStatus,
  handleNotificationsTest,
  handlePaymentsCreateOrder,
  handlePaymentsVerify,
  handlePincodeCheck,
} from './server/handlers.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Shared API routes (mirrored 1:1 by Vercel Serverless Functions in /api)
app.get('/api/health', (req, res) => handleHealth(req, res));
app.get('/api/notifications/status', (req, res) => handleNotificationsStatus(req, res));
app.post('/api/notifications/new-order', (req, res) => handleNotificationsNewOrder(req, res));
app.post('/api/notifications/test', (req, res) => handleNotificationsTest(req, res));
app.post('/api/pincode/check', (req, res) => handlePincodeCheck(req, res));
app.post('/api/ai/search', (req, res) => handleAiSearch(req, res));
app.post('/api/ai/assistant', (req, res) => handleAiAssistant(req, res));
app.post('/api/payments/create-order', (req, res) => handlePaymentsCreateOrder(req, res));
app.post('/api/payments/verify', (req, res) => handlePaymentsVerify(req, res));

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AASIM SUPER MARKET server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
