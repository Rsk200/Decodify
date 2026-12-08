import { describe, expect, it } from 'vitest';
import { AiController } from '@/controllers/AiController';

describe('AiController — Non-blocking AI Facade & Fallbacks (§15 & §19)', () => {
  it('returns fallback cleanly when API returns null (offline / missing key / error)', async () => {
    const ai = new AiController(async () => null);
    const res = await ai.getLine('k1', 'prompt', 'Fallback hint line.', {
      enabled: true,
      nowMs: 20_000,
    });
    expect(res).toEqual({ text: 'Fallback hint line.', fromAi: false });
  });

  it('returns fallback quickly when the model exceeds the strict timeout', async () => {
    const slowAsk = () =>
      new Promise<string | null>((resolve) => {
        setTimeout(() => resolve('Too late response'), 400);
      });
    const ai = new AiController(slowAsk);
    const res = await ai.getLine('k2', 'prompt', 'Fast local fallback.', {
      enabled: true,
      timeoutMs: 35,
      nowMs: 40_000,
    });
    expect(res).toEqual({ text: 'Fast local fallback.', fromAi: false });
  });

  it('rejects URLs, markdown, and overlong text, returning the fallback', async () => {
    const badUrl = new AiController(async () => 'Check https://example.com for hints!');
    const r1 = await badUrl.getLine('k3', 'prompt', 'Safe local line.', {
      enabled: true,
      nowMs: 60_000,
    });
    expect(r1).toEqual({ text: 'Safe local line.', fromAi: false });

    const tooLong = new AiController(async () => 'A'.repeat(160));
    const r2 = await tooLong.getLine('k4', 'prompt', 'Safe local line.', {
      enabled: true,
      nowMs: 80_000,
    });
    expect(r2).toEqual({ text: 'Safe local line.', fromAi: false });
  });

  it('caches valid lines and enforces the 1-per-10s rate limit across uncached calls', async () => {
    let calls = 0;
    const ai = new AiController(async () => {
      calls += 1;
      return 'Dash through the glowing prism shard ahead!';
    });

    const first = await ai.getLine('cache-key', 'prompt', 'Fallback.', {
      enabled: true,
      nowMs: 100_000,
    });
    expect(first).toEqual({
      text: 'Dash through the glowing prism shard ahead!',
      fromAi: true,
    });
    expect(calls).toBe(1);

    // Cached lookup succeeds immediately even 100ms later
    const cached = await ai.getLine('cache-key', 'prompt', 'Fallback.', {
      enabled: true,
      nowMs: 100_100,
    });
    expect(cached.fromAi).toBe(true);
    expect(calls).toBe(1);

    // Different uncached key within 10s rate-limit window returns fallback without network call
    const rateLimited = await ai.getLine('other-key', 'prompt', 'Rate-limited fallback.', {
      enabled: true,
      nowMs: 102_000,
    });
    expect(rateLimited).toEqual({ text: 'Rate-limited fallback.', fromAi: false });
    expect(calls).toBe(1);
  });
});
