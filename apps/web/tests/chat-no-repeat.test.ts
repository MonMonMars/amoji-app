// J-136 — end-to-end proof at the reply seam (not just the helper).
//
// Owner 2026-12-13, verbatim:
//   「Better not repeat same answer, even I have same question, or will be very boring.
//    同我講個小秘密 → 我有個小秘密：我鍾意聽雨聲，覺得好舒服。
//    講多個小秘密畀我聽 → (the same rain secret) 另外 我仲鍾意看日落 覺得好美麗」
//
// The path is the LLM, so these tests stub the free lane's HTTP racers and
// assert what `clientChat` does with what the model returns:
//   · the same question twice never commits the same text;
//   · "another" never re-tells the earlier answer (no 「另外」+ repeat);
//   · a second repeat falls back to an honest line, never a blank bubble;
//   · failed turns (connection failure) stay stable and are not varied.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clientChat, resetRacerCooldowns } from '../lib/client-chat';
import { brainFailureLine } from '../lib/reply-failure';
import { repeatRefusalLine } from '../lib/reply-variation';

const POLL = 'https://text.pollinations.ai';
const OVH = 'https://oai.endpoints.kepler.ai.cloud.ovh.net';

const RAIN = '我有個小秘密：我鍾意聽雨聲，覺得好舒服。';
const SUNSET = '我仲鍾意看日落，覺得好美麗。';
const PLANT = '我偷偷話你知，我成日同盆栽講早晨。';

/** One SSE body carrying `text`, shaped like a real OpenAI chunk. */
function sse(text: string): Response {
  const chunk = { choices: [{ index: 0, delta: { role: 'assistant', content: text } }] };
  const body = `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

const systemOf = (body: string): string => {
  try {
    const parsed = JSON.parse(body) as { messages?: Array<{ role?: string; content?: string }> };
    return parsed.messages?.[0]?.content ?? '';
  } catch { return ''; }
};

/** Answer the two HTTP hosts that carry the reply; every other racer loses. */
function stubAnswer(answerFor: (system: string) => string) {
  const calls: Array<{ url: string; body: string }> = [];
  const fetchStub = vi.fn(async (input: unknown, init?: { body?: unknown }) => {
    const url = String(input);
    const body = String(init?.body ?? '');
    calls.push({ url, body });
    if (url.startsWith(POLL) || url.startsWith(OVH)) return sse(answerFor(systemOf(body)));
    throw new Error(`unstubbed host: ${url}`);
  });
  vi.stubGlobal('fetch', fetchStub);
  return calls;
}

/** A one-answer history followed by the new user turn. */
const turn = (text: string, earlier: string[] = [], prevAsk = text) => [
  ...earlier.flatMap((reply) => [
    { role: 'user' as const, content: prevAsk },
    { role: 'assistant' as const, content: reply },
  ]),
  { role: 'user' as const, content: text },
];

describe('the same question twice cannot return the same reply', () => {
  beforeEach(() => { resetRacerCooldowns(); });
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('a repeated question gets a different answer (proactive block + retry)', async () => {
    const calls = stubAnswer((system) => (system.includes('RETRY:') ? PLANT : RAIN));
    const first = await clientChat([{ role: 'user', content: '同我講個小秘密' }], { language: 'yue' });
    expect(first.reply).toContain('雨聲');
    resetRacerCooldowns();
    const second = await clientChat(turn('同我講個小秘密', [first.reply]), { language: 'yue' });

    expect(second.reply).not.toBe(first.reply);
    expect(second.reply).not.toContain('雨聲');
    expect(second.reply.trim().length).toBeGreaterThan(0);
    // The corrective retry quoted the earlier answer and said RETRY.
    expect(calls.some((c) => systemOf(c.body).includes('RETRY:') && systemOf(c.body).includes('雨聲'))).toBe(true);
  });

  it('varies even when a DIFFERENT question draws the same lazy answer', async () => {
    stubAnswer((system) => (system.includes('RETRY:') ? PLANT : RAIN));
    const first = await clientChat([{ role: 'user', content: '講個小秘密' }], { language: 'yue' });
    resetRacerCooldowns();
    const second = await clientChat(
      turn('今日想做啲咩好？', [first.reply], '講個小秘密'),
      { language: 'yue' },
    );
    expect(second.reply).not.toContain('雨聲');
  });

  it('strips an additive re-say even when the same question was asked again', async () => {
    // The model ignores the instruction on every attempt and returns
    // "old secret + 另外 + new tail". The deterministic guard — not the
    // prompt — must remove the old secret from what is committed.
    stubAnswer((system) =>
      system.includes('You already gave') ? `${RAIN}另外，${SUNSET}` : RAIN,
    );
    const first = await clientChat([{ role: 'user', content: '同我講個小秘密' }], { language: 'yue' });
    resetRacerCooldowns();
    const second = await clientChat(turn('同我講個小秘密', [first.reply]), { language: 'yue' });

    expect(second.reply).toContain('日落');
    expect(second.reply).not.toContain('雨聲');
    expect(second.reply).not.toContain(first.reply);
    expect(second.reply).not.toContain('另外');
  });
});

describe('"another" must add unseen content, never re-tell', () => {
  beforeEach(() => { resetRacerCooldowns(); });
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('strips the 「另外」+ repeated secret and keeps the new one', async () => {
    const calls = stubAnswer((system) => (system.includes('RETRY:') ? SUNSET : `${RAIN}另外，${SUNSET}`));
    const first = await clientChat([{ role: 'user', content: '同我講個小秘密' }], { language: 'yue' });
    resetRacerCooldowns();
    const second = await clientChat(turn('講多個小秘密畀我聽', [first.reply]), { language: 'yue' });

    expect(second.reply).toContain('日落');
    expect(second.reply).not.toContain('雨聲');
    expect(second.reply).not.toContain('另外');
    // The first attempt was already told to add something new.
    expect(calls.some((c) => systemOf(c.body).includes('ANOTHER'))).toBe(true);
  });

  it('falls back to the honest line when the model repeats twice — never blank', async () => {
    stubAnswer(() => RAIN);
    const first = await clientChat([{ role: 'user', content: '同我講個小秘密' }], { language: 'yue' });
    resetRacerCooldowns();
    const second = await clientChat(turn('講多個小秘密畀我聽', [first.reply]), { language: 'yue' });

    expect(second.reply).not.toContain('雨聲');
    expect(second.reply.trim().length).toBeGreaterThan(0);
    expect(second.reply).toBe(repeatRefusalLine('yue'));
  });
});

describe('three asks in one conversation keep producing unseen content', () => {
  beforeEach(() => { resetRacerCooldowns(); });
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('turn 1 rain, turn 2 sunset, turn 3 plant — no line repeats', async () => {
    // The model is told what it already said (the variation block quotes it);
    // this stub simply obeys, so the test proves the prompt carries the memory.
    stubAnswer((system) => {
      const rain = system.includes('雨聲');
      const sunset = system.includes('日落');
      if (rain && sunset) return PLANT;
      if (rain) return SUNSET;
      return RAIN;
    });

    const one = await clientChat([{ role: 'user', content: '同我講個小秘密' }], { language: 'yue' });
    resetRacerCooldowns();
    const two = await clientChat(turn('同我講個小秘密', [one.reply]), { language: 'yue' });
    resetRacerCooldowns();
    const three = await clientChat([
      { role: 'user', content: '同我講個小秘密' },
      { role: 'assistant', content: one.reply },
      { role: 'user', content: '同我講個小秘密' },
      { role: 'assistant', content: two.reply },
      { role: 'user', content: '講多個小秘密畀我聽' },
    ], { language: 'yue' });

    const all = [one.reply, two.reply, three.reply];
    expect(new Set(all).size).toBe(3);
    expect(two.reply).not.toContain(one.reply);
    expect(three.reply).not.toContain(one.reply);
    expect(three.reply).not.toContain(two.reply);
    expect(three.reply).toContain('盆栽');
  });
});

describe('stable lines stay stable', () => {
  beforeEach(() => { resetRacerCooldowns(); });
  afterEach(() => { vi.unstubAllGlobals(); resetRacerCooldowns(); });

  it('a connection-failure line is repeated honestly, not varied', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const first = await clientChat([{ role: 'user', content: '同我講個小秘密' }], { language: 'yue' });
    const second = await clientChat(turn('同我講個小秘密', [first.reply]), { language: 'yue' });
    expect(first.failed).toBeDefined();
    expect(second.reply).toBe(first.reply);
    expect(second.reply).toBe(brainFailureLine('yue'));
  });

  it('a short greeting answer is not forced to change', async () => {
    const greeting = '早晨，今日過得幾好嗎？'; // 9 normalised chars — under the guard
    stubAnswer(() => greeting);
    const first = await clientChat([{ role: 'user', content: 'hello' }], { language: 'yue' });
    expect(first.reply).toBe(greeting);
    resetRacerCooldowns();
    const second = await clientChat(turn('hello', [first.reply]), { language: 'yue' });
    expect(second.reply).toBe(greeting);
  });
});
