/**
 * J-145 — the app declares peak/RMS so the Worker can refuse silence before
 * Whisper invents YouTube credits, and an empty / filtered answer never
 * becomes a fabricated line.
 *
 * J-151 — quiet-but-real peaks get a linear gain factor before upload.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  STT_GAIN_APPLY_BELOW,
  STT_GAIN_TARGET_PEAK,
  STT_SILENCE_PEAK,
  encodeMonoPcm16Wav,
  sttPeakGainFactor,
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
    // J-160: phone smoke must see which PCM backend owned the bytes.
    expect(panel).toContain('pcm:${segment.pcm}');
    expect(panel).toContain('paintMissHint()');
    expect(panel).toContain('shouldPaintMicMissHint');
    expect(panel).toContain('data-testid="mic-miss-hint"');
    expect(panel).toContain("from '../lib/mic-miss-hint'");
    // Always-on stays live — a fail would kill capture for a quiet segment.
    expect(panel).not.toMatch(/paintMissHint[\s\S]{0,80}dispatchMic\(\{\s*type:\s*'fail'/);
    // J-161/J-175: false barge (her echo) restores the cut line; empty STT after
    // a real barge asks to continue later (owner 2026-12-19), not duck/resume.
    expect(panel).toMatch(/segment\.fromPlayback[\s\S]*?speakAnswerResume/);
    expect(panel).toMatch(/segment:empty[\s\S]*?continueLaterLine/);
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
    // J-164 may pass `lang` into assessTranscript; keep the tap-path reject pin.
    const tapReject = panel.match(
      /assessTranscript\(\{\s*text:\s*result\.text,\s*recent:\s*sttRecentRef\.current(?:,\s*lang)?\s*\}\);[\s\S]*?if\s*\(!verdict\.accept\)\s*\{([\s\S]*?)return;/,
    );
    expect(tapReject, 'tap-path reject block').toBeTruthy();
    expect(tapReject![1]).toContain('paintMissHint()');
    expect(tapReject![1]).toContain("dispatchMic({ type: 'turn-off' })");
    // Regression lock: the pre-J-150 silent path traced then turned off with no hint.
    expect(tapReject![1]).toMatch(/sttRejectedTrace[\s\S]*paintMissHint\(\)/);
  });
});

describe('J-151 — peak-normalise quiet capture before /stt', () => {
  it('gains owner-quiet peak 0.012 up toward −3 dBFS, leaves silence and loud alone', () => {
    const factor = sttPeakGainFactor(0.012);
    expect(factor).not.toBeNull();
    expect(factor!).toBeCloseTo(STT_GAIN_TARGET_PEAK / 0.012, 5);
    expect(0.012 * factor!).toBeCloseTo(STT_GAIN_TARGET_PEAK, 5);
    // True silence must stay short-circuited — never amplify noise into a Whisper call.
    expect(sttPeakGainFactor(0.0002)).toBeNull();
    expect(sttPeakGainFactor(STT_SILENCE_PEAK - 1e-6)).toBeNull();
    // Already-loud speech (−6 dBFS ≈ 0.5) must not be re-gained.
    expect(sttPeakGainFactor(0.5)).toBeNull();
    expect(sttPeakGainFactor(STT_GAIN_APPLY_BELOW)).toBeNull();
  });

  it('encodes mono PCM16 WAV the worker can peak-read', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 0]);
    const blob = encodeMonoPcm16Wav(samples, 16_000);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + samples.length * 2);
  });

  it('transcribeAudio still short-circuits silence and leaves loud uploads unchanged', async () => {
    const silentFetch = vi.fn();
    const silent = await transcribeAudio(new Blob([new Uint8Array([1])], { type: 'audio/mp4' }), {
      peak: 0.0002,
      fetchImpl: silentFetch as unknown as typeof fetch,
    });
    expect(silent.ok).toBe(false);
    expect(silentFetch).not.toHaveBeenCalled();

    const loudFetch = vi.fn(async () =>
      new Response(JSON.stringify({ text: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const loud = await transcribeAudio(new Blob([new Uint8Array([9, 9, 9])], { type: 'audio/mp4' }), {
      peak: 0.42,
      rms: 0.11,
      fetchImpl: loudFetch as unknown as typeof fetch,
    });
    expect(loud.ok).toBe(true);
    const call = loudFetch.mock.calls[0] as unknown as [string, RequestInit];
    const headers = call[1].headers as Record<string, string>;
    expect(headers['X-Amoji-Audio-Peak']).toBe('0.42');
    expect(headers['Content-Type']).toBe('audio/mp4');
  });

  it('wires peakNormalizeBlob into transcribeAudio (source lock)', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = path.resolve(__dirname, '..');
    const src = fs.readFileSync(path.join(root, 'lib/speech-to-text.ts'), 'utf8');
    expect(src).toContain('peakNormalizeBlob');
    expect(src).toContain('skipNormalize');
    expect(src).toContain('sttPeakGainFactor');
    expect(src).toContain('STT_GAIN_TARGET_PEAK');
    // Do not raise the endpointer silence floor as a substitute for gain.
    expect(src).not.toMatch(/MIC_SILENCE_RMS\s*=/);
  });
});
