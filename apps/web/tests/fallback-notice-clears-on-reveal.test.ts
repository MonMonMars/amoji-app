import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';

const canvas = readFileSync(join(__dirname, '../components/CompanionCanvas.tsx'), 'utf8');
const chat = readFileSync(join(__dirname, '../app/chat/page.tsx'), 'utf8');

describe('J-186 asset notice clears once the VRM is on stage', () => {
  it('lets CompanionCanvas dismiss the fallback notice', () => {
    expect(canvas).toContain("onNotice?: (n: { reason: 'webgl' | 'asset' } | null) => void;");
    expect(chat).toContain('onNotice={setNotice}');
  });

  it('clears the banner on the reveal frame, not by hiding a missing model', () => {
    expect(canvas).toMatch(
      /avatar\.root\.visible = true;[\s\S]{0,220}?clearTimeout\(loadWatchdog\);[\s\S]{0,220}?onNoticeRef\.current\?\.\(null\);/,
    );
  });

  it('still paints the asset notice when every candidate fails', () => {
    expect(canvas).toContain("onNoticeRef.current?.({ reason: 'asset' })");
    expect(canvas).toMatch(
      /index >= activeCandidates\.length[\s\S]{0,280}?onNoticeRef\.current\?\.\(\{ reason: 'asset' \}\)/,
    );
  });
});
