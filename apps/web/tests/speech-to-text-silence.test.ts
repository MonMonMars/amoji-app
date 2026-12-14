/**
 * J-145 — the app declares peak/RMS so the Worker can refuse silence before
 * Whisper invents YouTube credits, and an empty / filtered answer never
 * becomes a fabricated line.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  STT_SILENCE_PEAK,
  transcriptFromJson,
  transcribeAudio,
} from '../lib/speech-to-text';

describe('J-145 — silence peak rides on /stt', () => {
  it('exports the same silence floor the Worker uses', () => {
    expect(STT_SILENCE_PEAK).toBe(0.006);
  });

  it('treats Worker no-speech JSON as empty text', () => {
    expect(transcriptFromJson({ error: 'no-speech', text: '' })).toBe('');
    expect(transcriptFromJson({ error: 'no-speech', text: '感谢观看' })).toBe('');
    expect(transcriptFromJson({ text: 'hello' })).toBe('hello');
  });

  it('short-circuits a near-silent peak without calling fetch', async () => {
    const fetchImpl = vi.fn();
    const result = await transcribeAudio(new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mp4' }), {
      peak: 0.0002,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('empty');
    expect(result.peak).toBe(0.0002);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends X-Amoji-Audio-Peak (and Rms) on a real upload', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ text: '你好' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const result = await transcribeAudio(new Blob([new Uint8Array([9, 9, 9])], { type: 'audio/mp4' }), {
      peak: 0.42,
      rms: 0.11,
      lang: 'yue',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.text).toBe('你好');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const headers = call[1].headers as Record<string, string>;
    expect(headers['X-Amoji-Audio-Peak']).toBe('0.42');
    expect(headers['X-Amoji-Audio-Rms']).toBe('0.11');
    expect(headers['Content-Type']).toBe('audio/mp4');
  });
});

describe('J-145 — ChatPanel wires peak + calm miss', () => {
  it('passes segment/partial peak into transcribeAudio and paints mic-miss-hint', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = path.resolve(__dirname, '..');
    const panel = fs.readFileSync(path.join(root, 'components/ChatPanel.tsx'), 'utf8');
    expect(panel).toContain('peak: partial.peak');
    expect(panel).toContain('peak: segment.peak');
    expect(panel).toContain('setMissHint(micMissHint(lang))');
    expect(panel).toContain('data-testid="mic-miss-hint"');
    expect(panel).toContain("I didn't catch that");
    // Always-on stays live — a fail would kill capture for a quiet segment.
    expect(panel).not.toMatch(/setMissHint[\s\S]{0,80}dispatchMic\(\{\s*type:\s*'fail'/);
  });
});

describe('J-150 — tap-path STT rejection is not silent', () => {
  it('paints micMissHint on the tap assessTranscript reject before turn-off', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = path.resolve(__dirname, '..');
    const panel = fs.readFileSync(path.join(root, 'components/ChatPanel.tsx'), 'utf8');
    // Tap path: assessTranscript({ text: result.text, recent: ... }) — no evidence.
    // Always-on path passes evidence: { voicedFrames... } and already painted the hint.
    const tapReject = panel.match(
      /assessTranscript\(\{\s*text:\s*result\.text,\s*recent:\s*sttRecentRef\.current\s*\}\);[\s\S]*?if\s*\(!verdict\.accept\)\s*\{([\s\S]*?)return;/,
    );
    expect(tapReject, 'tap-path reject block').toBeTruthy();
    expect(tapReject![1]).toContain('setMissHint(micMissHint(lang))');
    expect(tapReject![1]).toContain("dispatchMic({ type: 'turn-off' })");
    // Regression lock: the pre-J-150 silent path traced then turned off with no hint.
    expect(tapReject![1]).toMatch(/sttRejectedTrace[\s\S]*setMissHint\(micMissHint\(lang\)\)/);
  });
});
