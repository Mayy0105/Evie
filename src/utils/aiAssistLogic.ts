import { SCHEMA_LIMITS } from '../types/review';

export type AssistMode = 'all' | 'summary' | 'highlights';
export type AssistDepth = 'fast' | 'deep';

export interface ReviewAssistRequest {
  title: string;
  categoryName: string;
  subcategory: string;
  creator: string;
  year: string;
  rating: number | null;
  pointwiseTitle: string;
  existingSummary: string;
  existingReviewText: string;
  existingHighlights: string[];
  userInstruction: string;
  mode: AssistMode;
  depth: AssistDepth;
}

export interface ReviewAssistHighlight {
  text: string;
  note: string;
}

export interface ReviewAssistResult {
  summary: string;
  reviewInsight: string;
  highlights: ReviewAssistHighlight[];
}

const VALID_MODES = new Set<AssistMode>(['all', 'summary', 'highlights']);
const VALID_DEPTHS = new Set<AssistDepth>(['fast', 'deep']);
const MAX_EXISTING_HIGHLIGHTS = 15;

function cleanStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateAssistRequest(
  raw: unknown
): { ok: true; data: ReviewAssistRequest } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const record = raw as Record<string, unknown>;
  const modeRaw = typeof record.mode === 'string' ? record.mode : 'all';
  if (!VALID_MODES.has(modeRaw as AssistMode)) {
    return { ok: false, error: 'Invalid assistant mode.' };
  }

  const depthRaw = typeof record.depth === 'string' ? record.depth : 'fast';
  if (!VALID_DEPTHS.has(depthRaw as AssistDepth)) {
    return { ok: false, error: 'Invalid assistant depth.' };
  }

  const title = cleanStr(record.title, SCHEMA_LIMITS.REVIEW_TITLE_MAX);
  const categoryName = cleanStr(record.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX) || 'General';
  const subcategory = cleanStr(record.subcategory, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH);
  const creator = cleanStr(record.creator, SCHEMA_LIMITS.REVIEW_CREATOR_MAX);
  const year = cleanStr(record.year, SCHEMA_LIMITS.REVIEW_YEAR_MAX);
  const pointwiseTitle =
    cleanStr(record.pointwiseTitle, SCHEMA_LIMITS.POINTWISE_TITLE_MAX) || 'Key Highlights';
  const existingSummary = cleanStr(record.existingSummary, SCHEMA_LIMITS.REVIEW_SUMMARY_MAX);
  const existingReviewText = cleanStr(record.existingReviewText, SCHEMA_LIMITS.REVIEW_TEXT_MAX);
  const userInstruction = cleanStr(record.userInstruction, 600);

  const existingHighlights: string[] = Array.isArray(record.existingHighlights)
    ? record.existingHighlights
        .slice(0, MAX_EXISTING_HIGHLIGHTS)
        .map((item) => cleanStr(item, 180))
        .filter((item) => item.length > 0)
    : [];

  let rating: number | null = null;
  if (typeof record.rating === 'number' && Number.isFinite(record.rating)) {
    rating = Math.min(5, Math.max(0, Math.round(record.rating * 2) / 2));
  }

  if (!title && !existingReviewText && !userInstruction) {
    return {
      ok: false,
      error: 'Enter a title, rough review notes, or an instruction first.',
    };
  }

  return {
    ok: true,
    data: {
      title,
      categoryName,
      subcategory,
      creator,
      year,
      rating,
      pointwiseTitle,
      existingSummary,
      existingReviewText,
      existingHighlights,
      userInstruction,
      mode: modeRaw as AssistMode,
      depth: depthRaw as AssistDepth,
    },
  };
}

export function buildReviewAssistSystemInstruction(): string {
  return [
    'You are EVIE, an insightful, grounded editorial assistant inside a personal review journal for books, movies, manga, anime, restaurants, and custom collections.',
    'Your job is to help the user make clear sense of their thoughts, rough notes, or questions about a title—turning scattered impressions into crisp, thoughtful journal writing while respecting their personal taste and star rating.',
    'Keep tone warm, articulate, and concise—never robotic, clickbaity, or filled with clichés.',
    'Do not fabricate exact verbatim quotes if you are unsure; instead capture memorable ideas, themes, scenes, dishes, or lessons faithfully labeled.',
    'If the user provided rough notes or a specific question/direction, prioritize making sense of what they wrote rather than giving a generic Wikipedia blurb.',
    'If existing pointwise highlights are listed, avoid duplicating them and suggest fresh complementary points instead.',
    'Return valid JSON matching the requested schema.',
  ].join(' ');
}

export function buildReviewAssistPrompt(req: ReviewAssistRequest): string {
  const lines: string[] = [
    `Mode: ${req.mode}`,
    `Depth: ${req.depth}`,
    `Title: ${req.title || '(Untitled — infer from notes below)'}`,
    `Category: ${req.categoryName}${req.subcategory ? ` / ${req.subcategory}` : ''}`,
  ];

  if (req.creator) lines.push(`Author / Director / Location: ${req.creator}`);
  if (req.year) lines.push(`Year: ${req.year}`);
  if (req.rating !== null) lines.push(`User Star Rating: ${req.rating.toFixed(1)} / 5.0`);
  lines.push(`Pointwise Section Heading: ${req.pointwiseTitle}`);

  if (req.existingSummary) {
    lines.push(`Current One-line Takeaway: ${req.existingSummary}`);
  }
  if (req.existingReviewText) {
    lines.push(`User's Draft / Rough Notes:\n"""\n${req.existingReviewText}\n"""`);
  }
  if (req.existingHighlights.length > 0) {
    lines.push(
      `Already Saved Highlights (do not repeat these):\n- ${req.existingHighlights.join('\n- ')}`
    );
  }
  if (req.userInstruction) {
    lines.push(`User's Specific Request:\n"""\n${req.userInstruction}\n"""`);
  }

  if (req.mode === 'summary') {
    lines.push(
      'Task: Produce (1) a crisp one-sentence takeaway under 160 characters in "summary", and (2) a clear, cohesive 1–2 paragraph review in "reviewInsight" that organizes and makes sense of the user’s thoughts (or explains what makes this title notable in a grounded way). Return an empty array for "highlights".'
    );
  } else if (req.mode === 'highlights') {
    lines.push(
      `Task: Produce 3 to 5 distinct, high-signal pointwise items tailored to "${req.pointwiseTitle}" in "highlights" (each with a concise "text" and short clarifying "note"), avoiding any already saved highlights listed above. Return empty strings for "summary" and "reviewInsight".`
    );
  } else {
    lines.push(
      `Task: Produce (1) a crisp one-sentence takeaway under 160 characters in "summary", (2) a clear, cohesive 1–2 paragraph review in "reviewInsight" that makes sense of the user’s notes/request, and (3) 3 to 5 distinct pointwise items tailored to "${req.pointwiseTitle}" in "highlights" (each with a concise "text" and a short clarifying "note"), avoiding any already saved highlights listed above.`
    );
  }

  return lines.join('\n');
}

export function normalizeAssistResult(
  raw: unknown,
  mode: AssistMode
): ReviewAssistResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const summary =
    mode === 'highlights'
      ? ''
      : cleanStr(obj.summary, SCHEMA_LIMITS.REVIEW_SUMMARY_MAX);

  const reviewInsight =
    mode === 'highlights'
      ? ''
      : cleanStr(obj.reviewInsight, SCHEMA_LIMITS.REVIEW_TEXT_MAX);

  const rawHighlights = Array.isArray(obj.highlights) ? obj.highlights : [];
  const highlights: ReviewAssistHighlight[] =
    mode === 'summary'
      ? []
      : rawHighlights
          .slice(0, 6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const entry = item as Record<string, unknown>;
            const text = cleanStr(entry.text, SCHEMA_LIMITS.POINT_TEXT_MAX);
            const note = cleanStr(entry.note, SCHEMA_LIMITS.POINT_NOTE_MAX);
            if (!text) return null;
            return { text, note };
          })
          .filter((item): item is ReviewAssistHighlight => item !== null);

  return { summary, reviewInsight, highlights };
}
