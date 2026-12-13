import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildReviewAssistPrompt,
  buildReviewAssistSystemInstruction,
  normalizeAssistResult,
  validateAssistRequest,
} from './src/utils/aiAssistLogic.ts';
import {
  buildWishlistPickPrompt,
  buildWishlistPickSystemInstruction,
  normalizeWishlistPickResult,
  validateWishlistPickRequest,
} from './src/utils/wishlistLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FAST_MODEL = 'gemini-3.5-flash-lite';
const DEEP_MODEL = 'gemini-4-hydrogen';
const PRIMARY_TIMEOUT_MS = 10000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getUpstreamErrorResponse(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 502;

  if (
    statusCode === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key was rejected. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (statusCode === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini rate limit reached. Please wait a moment and try again, or check your quota in Settings > Secrets.',
    };
  }

  if (statusCode === 503 || rawMessage.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message:
        'Gemini is temporarily experiencing high demand. Please try again in a few seconds.',
    };
  }

  return {
    status: 502,
    message: 'Unable to reach the Gemini assistant right now. Please try again in a moment.',
  };
}

const ASSIST_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        'A crisp one-sentence editorial takeaway under 160 characters (or empty string if highlights-only mode).',
    },
    reviewInsight: {
      type: Type.STRING,
      description:
        'A clear, cohesive 1-2 paragraph review organizing and making sense of the user notes and title (or empty string if highlights-only mode).',
    },
    highlights: {
      type: Type.ARRAY,
      description:
        '3 to 5 distinct pointwise items tailored to the pointwise heading (or empty array if summary-only mode).',
      items: {
        type: Type.OBJECT,
        properties: {
          text: {
            type: Type.STRING,
            description: 'The highlight, quote takeaway, dish, or key moment.',
          },
          note: {
            type: Type.STRING,
            description: 'Short optional context or reason it stood out.',
          },
        },
        required: ['text', 'note'],
      },
    },
  },
  required: ['summary', 'reviewInsight', 'highlights'],
};

const WISHLIST_PICK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    topPick: {
      type: Type.OBJECT,
      description: 'The single strongest recommendation from the user wishlist queue.',
      properties: {
        itemId: {
          type: Type.STRING,
          description: 'Exact itemId copied verbatim from the provided Wishlist Queue.',
        },
        headline: {
          type: Type.STRING,
          description: 'Short editorial pitch line under 80 characters.',
        },
        reason: {
          type: Type.STRING,
          description: '2-3 grounded sentences explaining why this item fits the user mood, priority, and taste.',
        },
      },
      required: ['itemId', 'headline', 'reason'],
    },
    alternatives: {
      type: Type.ARRAY,
      description: 'Up to 2 distinct runner-up items from the provided Wishlist Queue.',
      items: {
        type: Type.OBJECT,
        properties: {
          itemId: {
            type: Type.STRING,
            description: 'Exact itemId copied verbatim from the provided Wishlist Queue.',
          },
          reason: {
            type: Type.STRING,
            description: 'One concise sentence explaining why this runner-up is also a strong choice.',
          },
        },
        required: ['itemId', 'reason'],
      },
    },
  },
  required: ['topPick', 'alternatives'],
};

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('503 UNAVAILABLE: Primary model timed out')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callModel(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
  systemInstruction: string,
  responseSchema: Record<string, unknown>
) {
  return ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction,
      ...(model === DEEP_MODEL
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : {}),
      responseMimeType: 'application/json',
      responseSchema,
    },
  });
}

async function generateWithFallback(
  ai: GoogleGenAI,
  prompt: string,
  depth: 'fast' | 'deep',
  systemInstruction: string,
  responseSchema: Record<string, unknown>
) {
  const primaryModel = depth === 'deep' ? DEEP_MODEL : FAST_MODEL;
  const fallbackModel = depth === 'deep' ? FAST_MODEL : DEEP_MODEL;

  try {
    return await withTimeout(
      callModel(ai, primaryModel, prompt, systemInstruction, responseSchema),
      PRIMARY_TIMEOUT_MS
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const isTransient = /\b(429|500|502|503|504)\b/.test(msg) || msg.includes('UNAVAILABLE');
    if (!isTransient) {
      throw err;
    }

    return await callModel(ai, fallbackModel, prompt, systemInstruction, responseSchema);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/review-assist', async (req: Request, res: Response) => {
    const validated = validateAssistRequest(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable the assistant.',
      });
      return;
    }

    try {
      const prompt = buildReviewAssistPrompt(validated.data);
      const response = await generateWithFallback(
        ai,
        prompt,
        validated.data.depth,
        buildReviewAssistSystemInstruction(),
        ASSIST_RESPONSE_SCHEMA
      );
      const rawText = (response.text ?? '').trim();

      let parsed: unknown = {};
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          res.status(502).json({
            error: 'Received an unexpected format from the assistant. Please try again.',
          });
          return;
        }
      }

      const result = normalizeAssistResult(parsed, validated.data.mode);
      res.json(result);
    } catch (err) {
      const mapped = getUpstreamErrorResponse(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/wishlist-pick', async (req: Request, res: Response) => {
    const validated = validateWishlistPickRequest(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable the AI Next-Pick helper.',
      });
      return;
    }

    try {
      const prompt = buildWishlistPickPrompt(validated.data);
      const response = await generateWithFallback(
        ai,
        prompt,
        validated.data.depth,
        buildWishlistPickSystemInstruction(),
        WISHLIST_PICK_SCHEMA
      );
      const rawText = (response.text ?? '').trim();

      let parsed: unknown = {};
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          res.status(502).json({
            error: 'Received an unexpected format from the assistant. Please try again.',
          });
          return;
        }
      }

      const validIds = new Set(validated.data.items.map((item) => item.id));
      const result = normalizeWishlistPickResult(parsed, validIds);
      if (!result.topPick) {
        res.status(502).json({
          error: 'EVIE could not match a recommendation to your wishlist. Please try again.',
        });
        return;
      }

      res.json(result);
    } catch (err) {
      const mapped = getUpstreamErrorResponse(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EVIE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
