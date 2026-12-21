/**
 * J-198 — wire-level guards for the two-stage close on the owner's iPhone path.
 *
 * The pure model/engine timing is covered by mic-utterance.test.ts and
 * mic-always-on-settle.test.ts. This file pins the ChatPanel seam: the settle
 * cut starts the real `/stt` upload, the final reuses that promise, a resume
 * cancels it, a tap finishes the open utterance (not the held session), and a
 * manual tap no longer waits for the 3D model.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const web = join(__dirname, '..');
const chat = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');

const slice = (from: string, to: string) => {
  const start = chat.indexOf(from);
  const end = chat.indexOf(to, start + 1);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return chat.slice(start, end);
};

describe('J-198 ChatPanel settle reuse', () => {
  it('onSettle fires the full final /stt early and marks the settle trace', () => {
    const block = slice('onSettle: (cut) => {', 'onSettleCancel: () => {');
    expect(block).toContain('transcribeAudio(cut.blob');
    expect(block).toContain('skipNormalize: true');
    expect(block).toContain('partialAllowed(gen)');
    expect(block).toContain("'segment:settle'");
    expect(block).toContain('settleSttRef.current = slot');
  });

  it('onSettleCancel drops the speculative request when voice resumes', () => {
    const block = slice('onSettleCancel: () => {', 'onSegment: (segment) => {');
    expect(block).toContain('slot.abort?.abort()');
    expect(block).toContain('settleSttRef.current = null');
  });

  it('onSegment awaits/reuses the matching settle promise, falling back only on failure', () => {
    const seg = slice('onSegment: (segment) => {', 'alwaysOnRef.current = built;');
    expect(seg).toContain('segment.settleKey');
    expect(seg).toContain('previousSettle.key === segment.settleKey');
    expect(seg).toContain('previousSettle.gen === segmentGenAtClose');
    expect(seg).toContain('settleSlot.promise.then((early) => (early.ok ? early : uploadFinal()))');
    expect(seg).toContain('transcribeAudio(segment.blob');
    expect(seg).toContain('skipNormalize: isAppleTouchDevice()');
    expect(seg).toContain('sttWait:${sttMs}ms');
    // Truncated `stop` clips must not keep a speculative upload alive.
    const truncated = seg.slice(seg.indexOf('if (!alwaysOnSegmentMayUpload(segment))'), seg.indexOf('if (segment.fromPlayback)'));
    expect(truncated).toContain('settleSlot?.abort?.abort()');
  });

  it('a tap while a sentence is open closes ONLY that utterance (tap-to-close)', () => {
    const mic = slice('const mic = () => {', '// ONE decision table for every path');
    const keep = mic.slice(mic.indexOf("if (tap === 'keep')"));
    expect(keep).toContain("modelWaitRef.current?.('tap')");
    expect(keep).toContain('engine?.inSpeech?.() && engine.finishNow?.()');
    expect(keep).toContain("markMicTrace('tap:finish')");
    const code = keep.replace(/\/\/.*$/gm, '');
    expect(code).not.toContain('stopAlwaysOn()');
    expect(keep).not.toContain('dropHeldCapture()');
  });

  it('a manual tap skips the model wait; an auto start still waits and is released by a tap', () => {
    const body = slice('const startAlwaysOn = async', 'const stopAlwaysOn');
    expect(body).toMatch(/if \(auto\) \{[\s\S]*waitForModelReady\(gen\)/);
    expect(body).toContain("markMicTrace('model:skipped')");
    expect(chat).toContain('modelWaitRef.current = finish');
    expect(chat).toContain("modelWaitRef.current?.('tap')");
  });

  it('PC Web Speech recognizer timing is untouched', () => {
    const listen = readFileSync(join(web, 'lib/listen.ts'), 'utf8');
    expect(listen).toContain('ENDPOINT_MS');
    // Web Speech continues to use its own endpointer constant, not the recorder settle.
    expect(listen).not.toContain('RECORDER_SETTLE_MS');
  });
});
