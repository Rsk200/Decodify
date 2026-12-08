import { ask } from '@/ai/client';
import { save } from '@/systems/SaveManager';

export interface AiLineResult {
  text: string;
  fromAi: boolean;
}

const SESSION_PREFIX = 'decodify.ai.cache.v1:';
const BLOCKED_WORDS = ['damn', 'hell', 'shit', 'fuck', 'kill yourself', 'hate', 'stupid'];
const RATE_LIMIT_MS = 10_000;

export function sanitizeAndValidateAiLine(raw: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/^```[a-z]*\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\r?\n+/g, ' ')
    .trim();

  if (cleaned.length < 4 || cleaned.length > 120) return null;
  if (/https?:\/\/|www\./i.test(cleaned)) return null;
  if (/[`*_#[\]]/.test(cleaned)) return null;

  const lower = cleaned.toLowerCase();
  if (BLOCKED_WORDS.some((w) => lower.includes(w))) return null;

  return cleaned;
}

/**
 * Non-blocking AI Facade (`src/controllers/AiController.ts` — §15).
 *
 * Uses ONLY the starter's `src/ai/client.ts` (`ask`).
 * Guarantees:
 *  - Strict timeout (2.5 s dialogue / 1.5 s hints)
 *  - Validation: <= 120 chars, no markdown/URLs, safety filter
 *  - Memory + sessionStorage cache by context key
 *  - Rate limit: max 1 network call per 10 s
 *  - Never blocks gameplay: always returns fallback immediately or on any failure
 */
export class AiController {
  private memoryCache = new Map<string, string>();
  private lastRequestAtMs = -Infinity;
  private readonly hasCustomTransport: boolean;

  constructor(private askImpl: typeof ask = ask) {
    this.hasCustomTransport = askImpl !== ask;
  }

  private isGatewayConfigured(): boolean {
    if (this.hasCustomTransport) return true;
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
    return Boolean(
      metaEnv?.VITE_AI_BASE_URL || metaEnv?.VITE_AI_API_KEY || metaEnv?.VITE_AI_MODEL,
    );
  }

  resetRateLimitForTest(): void {
    this.lastRequestAtMs = -Infinity;
    this.memoryCache.clear();
  }

  private readCache(key: string): string | null {
    const mem = this.memoryCache.get(key);
    if (mem) return mem;
    try {
      if (typeof sessionStorage !== 'undefined') {
        const stored = sessionStorage.getItem(SESSION_PREFIX + key);
        if (stored) {
          this.memoryCache.set(key, stored);
          return stored;
        }
      }
    } catch {
      // Ignore storage restrictions.
    }
    return null;
  }

  private writeCache(key: string, value: string): void {
    this.memoryCache.set(key, value);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(SESSION_PREFIX + key, value);
      }
    } catch {
      // Ignore quota restrictions.
    }
  }

  /**
   * Async fetch with strict outer timeout, validation, cache, and fallback.
   */
  async getLine(
    contextKey: string,
    prompt: string,
    fallback: string,
    options: { timeoutMs?: number; enabled?: boolean; nowMs?: number } = {},
  ): Promise<AiLineResult> {
    const enabled = options.enabled ?? save.settings.aiDialogue;
    if (!enabled || !this.isGatewayConfigured()) return { text: fallback, fromAi: false };

    const cached = this.readCache(contextKey);
    if (cached) return { text: cached, fromAi: true };

    const now = options.nowMs ?? Date.now();
    if (now - this.lastRequestAtMs < RATE_LIMIT_MS) {
      return { text: fallback, fromAi: false };
    }
    this.lastRequestAtMs = now;

    const timeoutMs = options.timeoutMs ?? 2500;

    try {
      const raw = await Promise.race<string | null>([
        this.askImpl(prompt, {
          system:
            'You write whimsical, hopeful one-sentence lines (under 100 characters) for Decodify: The Five Guardians. Plain text only, no quotes, no markdown, no URLs.',
          temperature: 0.7,
        }),
        new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), timeoutMs);
        }),
      ]);

      const valid = sanitizeAndValidateAiLine(raw);
      if (!valid) return { text: fallback, fromAi: false };

      this.writeCache(contextKey, valid);
      return { text: valid, fromAi: true };
    } catch {
      return { text: fallback, fromAi: false };
    }
  }

  /**
   * Fire-and-forget helper (§15): returns `fallback` immediately and invokes
   * `onAiUpgrade` only if a valid AI response arrives in time.
   */
  requestUpgrade(
    contextKey: string,
    prompt: string,
    fallback: string,
    onAiUpgrade: (aiLine: string) => void,
    timeoutMs = 1500,
  ): string {
    const cached = this.readCache(contextKey);
    if (cached && save.settings.aiDialogue) {
      onAiUpgrade(cached);
      return cached;
    }
    void this.getLine(contextKey, prompt, fallback, { timeoutMs }).then((res) => {
      if (res.fromAi) onAiUpgrade(res.text);
    });
    return fallback;
  }
}

export const aiController = new AiController();
