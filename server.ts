import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Resolve workspace root reliably in both dev (tsx server.ts) and prod (node dist-server/server.js)
const rootDir = fs.existsSync(path.join(__dirname, 'src', 'data', 'zipptoData.json'))
  ? __dirname
  : path.resolve(__dirname, '..');

// Load compact analytical context once at startup so /api/ask answers with exact verified figures
const dataPath = path.join(rootDir, 'src', 'data', 'zipptoData.json');
const rawDataset = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

const GROUNDED_CONTEXT = JSON.stringify({
  meta: rawDataset.meta,
  data_quality: {
    raw_rows: rawDataset.data_quality.raw_rows,
    unique_order_ids: rawDataset.data_quality.unique_order_ids,
    duplicate_rows_removed: rawDataset.data_quality.duplicate_rows_removed,
    exact_full_row_dups: rawDataset.data_quality.exact_full_row_dups,
    cross_format_dups: rawDataset.data_quality.cross_format_dups,
    raw_utc_rows: rawDataset.data_quality.raw_utc_rows,
    utc_flipped_night_day_all: rawDataset.data_quality.utc_flipped_night_day_all,
    utc_flipped_night_day_post_launch: rawDataset.data_quality.utc_flipped_night_day_post_launch,
    dirty_city_rows: rawDataset.data_quality.dirty_city_rows,
    test_rows_after_dedup: rawDataset.data_quality.test_rows_after_dedup,
    cancelled_non_test_removed: rawDataset.data_quality.cancelled_non_test_removed,
    refund_rows_after_dedup: rawDataset.data_quality.refund_rows_after_dedup,
    cleaned_delivered_all_weeks: rawDataset.data_quality.cleaned_delivered_all_weeks,
    cleaned_delivered_post_launch: rawDataset.data_quality.cleaned_delivered_post_launch,
    cleaned_delivered_post_night: rawDataset.data_quality.cleaned_delivered_post_night,
    cleaned_delivered_post_day: rawDataset.data_quality.cleaned_delivered_post_day,
    total_store_nights: rawDataset.data_quality.total_store_nights,
    zero_order_store_nights: rawDataset.data_quality.zero_order_store_nights,
  },
  questions: rawDataset.questions.map((q: { id: number; question: string; answer: string; detail: string }) => ({
    id: q.id,
    question: q.question,
    answer: q.answer,
    detail: q.detail,
  })),
  unit_economics: {
    night: rawDataset.unit_economics.night,
    day: rawDataset.unit_economics.day,
    by_city_night: rawDataset.unit_economics.by_city_night,
    by_city_day: rawDataset.unit_economics.by_city_day,
    breakeven_orders_per_store_night: rawDataset.unit_economics.breakeven_orders_per_store_night,
    avg_night_orders_per_store_night: rawDataset.unit_economics.avg_night_orders_per_store_night,
    avg_night_cm_pre_store: rawDataset.unit_economics.avg_night_cm_pre_store,
    promo_breakdown: rawDataset.unit_economics.promo_breakdown,
    top_stores: rawDataset.unit_economics.store_drilldown
      .filter((s: { night_enabled: boolean }) => s.night_enabled)
      .sort((a: { night_cm_per_order: number }, b: { night_cm_per_order: number }) => b.night_cm_per_order - a.night_cm_per_order)
      .slice(0, 6),
    worst_stores: rawDataset.unit_economics.store_drilldown
      .filter((s: { night_enabled: boolean }) => s.night_enabled)
      .sort((a: { night_cm_per_order: number }, b: { night_cm_per_order: number }) => a.night_cm_per_order - b.night_cm_per_order)
      .slice(0, 6),
  },
  experiment: {
    srm: rawDataset.experiment.srm,
    pre_launch_balance: rawDataset.experiment.pre_launch_balance,
    delivery_fee_check: rawDataset.experiment.delivery_fee_check,
    metrics: rawDataset.experiment.metrics,
    weekly_novelty: rawDataset.experiment.weekly_novelty,
    by_city: rawDataset.experiment.by_city,
  },
  bonus: rawDataset.bonus,
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SYSTEM_INSTRUCTION = `You are a sharp, concise senior data analyst answering questions about the Zippto Night Owl dataset (India AI Open Round 2).
Use ONLY the exact verified metrics provided in the JSON context below. Never invent, estimate, or round contradictorily. If a question asks for data outside the summary, say so clearly and provide the closest exact figure available.
Keep answers crisp (2-6 short sentences or a clean compact bullet list), cite exact numbers in INR (₹) with signs (+/−), and highlight statistical uncertainty (p-values / CIs / novelty decay) where relevant. Do not write SQL unless asked; if asked, return a clean SQL snippet using cleaned tables.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ask', async (req, res) => {
    try {
      const prompt = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!prompt) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Add it to enable live AI answers.',
        });
        return;
      }

      const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
      const historyText = history
        .filter((m: { role?: string; text?: string }) => typeof m?.text === 'string')
        .map((m: { role?: string; text?: string }) => `${m.role === 'assistant' ? 'Analyst' : 'User'}: ${m.text}`)
        .join('\n');

      const composedInput = `VERIFIED ZIPPTO DATASET SUMMARY (JSON):
${GROUNDED_CONTEXT}

${historyText ? `CONVERSATION SO FAR:\n${historyText}\n\n` : ''}USER QUESTION: ${prompt}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: composedInput,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The model returned an empty response. Please try again.' });
        return;
      }

      res.json({ answer });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error while answering question.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zippto Night Owl server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
