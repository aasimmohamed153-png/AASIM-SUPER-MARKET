import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Lazy server-side Gemini client using Interactions API
let cachedAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

interface CatalogSummaryItem {
  id: string;
  name: string;
  nameTa?: string;
  categoryId: string;
  brand: string;
  price: number;
  unit: string;
  tags?: string[];
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiClient()),
    razorpayConfigured: Boolean(
      process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET &&
        process.env.RAZORPAY_KEY_ID !== 'MY_RAZORPAY_KEY_ID'
    ),
  });
});

// Pincode serviceability check (Tamil Nadu + major Indian metros)
app.post('/api/pincode/check', (req, res) => {
  const raw = String(req.body?.pincode ?? '').trim();
  if (!/^[0-9]{6}$/.test(raw)) {
    return res.status(400).json({ serviceable: false, message: 'Enter a valid 6-digit Indian pincode.' });
  }
  const prefix2 = raw.slice(0, 2);
  const prefix3 = raw.slice(0, 3);
  if (prefix3 >= '600' && prefix3 <= '603') {
    return res.json({
      serviceable: true,
      city: 'Chennai Metro',
      eta: 'Same-day delivery (2–4 hours)',
      codAvailable: true,
      expressAvailable: true,
    });
  }
  if (prefix2 >= '60' && prefix2 <= '64') {
    return res.json({
      serviceable: true,
      city: 'Tamil Nadu',
      eta: 'Same-day or next-morning chilled delivery',
      codAvailable: true,
      expressAvailable: true,
    });
  }
  if (['56', '50', '68', '69', '40', '11', '70'].includes(prefix2)) {
    return res.json({
      serviceable: true,
      city: 'Major Metro',
      eta: 'Next-day express courier (1–2 days)',
      codAvailable: true,
      expressAvailable: false,
    });
  }
  return res.json({
    serviceable: true,
    city: 'Rest of India',
    eta: 'Standard pantry shipping (3–5 days)',
    codAvailable: true,
    expressAvailable: false,
  });
});

// AI Smart Product Search via Gemini Interactions API
app.post('/api/ai/search', async (req, res) => {
  try {
    const query = String(req.body?.query ?? '').trim();
    const language = req.body?.language === 'ta' ? 'ta' : 'en';
    const catalog = (Array.isArray(req.body?.catalog) ? req.body.catalog : []) as CatalogSummaryItem[];

    if (!query || query.length > 300) {
      return res.status(400).json({ error: 'Please enter a valid search query (1–300 characters).' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini AI search requires GEMINI_API_KEY configured in server secrets.',
      });
    }

    const compactCatalog = catalog.slice(0, 60).map((p) => ({
      id: p.id,
      name: p.name,
      nameTa: p.nameTa,
      category: p.categoryId,
      brand: p.brand,
      price: p.price,
      unit: p.unit,
    }));

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the culinary merchandising engine for AASIM SUPER MARKET. Match the shopper query (which may be in English or Tamil) to the most relevant product IDs from the provided catalog JSON, suggest up to 3 relevant category slugs, and write one crisp 1-sentence recommendation in the requested language.',
      input: JSON.stringify({
        language,
        query,
        catalog: compactCatalog,
      }),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            matchedProductIds: {
              type: 'array',
              items: { type: 'string' },
            },
            suggestedCategories: {
              type: 'array',
              items: { type: 'string' },
            },
            note: { type: 'string' },
          },
          required: ['matchedProductIds', 'suggestedCategories', 'note'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(rawText);
    return res.json({
      matchedProductIds: Array.isArray(parsed.matchedProductIds) ? parsed.matchedProductIds : [],
      suggestedCategories: Array.isArray(parsed.suggestedCategories) ? parsed.suggestedCategories : [],
      note: typeof parsed.note === 'string' ? parsed.note : '',
    });
  } catch (err) {
    console.error('AI search error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to complete AI product search right now.',
    });
  }
});

// AI Shopping Concierge (multi-turn stateless replay)
app.post('/api/ai/assistant', async (req, res) => {
  try {
    const message = String(req.body?.message ?? '').trim();
    const history = (Array.isArray(req.body?.history) ? req.body.history : []).slice(-6);
    const language = req.body?.language === 'ta' ? 'ta' : 'en';
    const catalog = (Array.isArray(req.body?.catalog) ? req.body.catalog : []) as CatalogSummaryItem[];

    if (!message || message.length > 500) {
      return res.status(400).json({ error: 'Please enter a message between 1 and 500 characters.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'The AI concierge requires GEMINI_API_KEY configured in server secrets.',
      });
    }

    const compactCatalog = catalog.slice(0, 60).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.categoryId,
      price: p.price,
      unit: p.unit,
    }));

    const conversationText = history
      .map((m: { role?: string; text?: string }) => `${m.role === 'assistant' ? 'Concierge' : 'Shopper'}: ${String(m.text ?? '')}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are Aasim Concierge, the refined personal shopper for AASIM SUPER MARKET (South India's luxury digital supermarket).
Reply in ${language === 'ta' ? 'Tamil (தமிழ்)' : 'concise, warm English'}.
Always ground product recommendations strictly in the catalog provided below (include exact prices in ₹ and product IDs). Mention free delivery above ₹499 (₹29 below ₹499) only when relevant. Keep answers helpful, structured, and under 120 words.`,
      input: `Catalog:\n${JSON.stringify(compactCatalog)}\n\nConversation:\n${conversationText}\nShopper: ${message}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            recommendedProductIds: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['reply', 'recommendedProductIds'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    return res.json({
      reply: typeof parsed.reply === 'string' ? parsed.reply : 'Here are a few recommendations from our pantry.',
      recommendedProductIds: Array.isArray(parsed.recommendedProductIds) ? parsed.recommendedProductIds : [],
    });
  } catch (err) {
    console.error('AI assistant error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'AI concierge is temporarily unavailable.',
    });
  }
});

// Razorpay Payment Order Creation (honest unconfigured state if keys are missing)
app.post('/api/payments/create-order', async (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const amount = Number(req.body?.amount);

  if (!keyId || !keySecret || keyId === 'MY_RAZORPAY_KEY_ID' || keySecret === 'MY_RAZORPAY_KEY_SECRET') {
    return res.status(503).json({
      configured: false,
      error: 'Online payment gateway keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Please complete your order using Cash on Delivery.',
    });
  }

  if (!Number.isFinite(amount) || amount < 1) {
    return res.status(400).json({ error: 'Invalid order amount.' });
  }

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: 'INR',
        receipt: String(req.body?.receipt ?? `ASM-${Date.now()}`).slice(0, 40),
      }),
    });

    if (!rzpRes.ok) {
      const txt = await rzpRes.text();
      return res.status(502).json({ error: `Payment gateway rejected request: ${txt}` });
    }
    const order = await rzpRes.json();
    return res.json({ configured: true, keyId, order });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to initiate Razorpay order.',
    });
  }
});

// Razorpay HMAC-SHA256 Server-Side Verification
app.post('/api/payments/verify', (req, res) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret || keySecret === 'MY_RAZORPAY_KEY_SECRET') {
    return res.status(503).json({ verified: false, error: 'Payment gateway secret is not configured.' });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ verified: false, error: 'Missing payment verification parameters.' });
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expected = crypto.createHmac('sha256', keySecret).update(body).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(String(razorpay_signature), 'utf8');
  const isValid = expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    return res.status(400).json({ verified: false, error: 'Payment signature mismatch.' });
  }
  return res.json({ verified: true, paymentId: razorpay_payment_id });
});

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
