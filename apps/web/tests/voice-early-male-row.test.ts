import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';

const splash = readFileSync(join(__dirname, '../app/page.tsx'), 'utf8');
const row = readFileSync(join(__dirname, '../components/TtsVoiceRow.tsx'), 'utf8');

describe('early splash audio unlock + honest voice row (Mon voice queue)', () => {
  it('splash mounts EarlyAudioUnlock before chat', () => {
    expect(splash).toContain("import EarlyAudioUnlock from '../components/EarlyAudioUnlock'");
    expect(splash).toContain('<EarlyAudioUnlock />');
  });

  it('keeps the select TTS rail in one numbered grid that scrolls as its own column', () => {
    // Owner 2026-12-08: the buttons must be unboxed into a scrollable side
    // rail. The board still owns the only PAGE scroller; the rail owns its own
    // 40–44 px column (the same metrics as the chat rails), so this is a real
    // scroller now — but still not a cramped `max-h-[12rem]` inner box.
    expect(row).toContain('data-testid="tts-voice-grid"');
    expect(row).toContain('overflow-y-auto');
    expect(row).not.toContain('max-h-[12rem]');
    // Every real voice the language has is shown, with no gender sub-headings:
    // the live voices are not gendered, so a male/female split would label a
    // difference the audio does not have.
    // Still every real voice in the rail, but the row is TRIMMED to one button
    // per speaker: a duplicate Google `tl` speaker, or a speaker the device can
    // only produce once, is ABSENT rather than annotated.
    expect(row).toContain('distinctHostedButtons(lang, relayUp)');
    expect(row).toContain('planRenderedRow');
    expect(row).toContain('deviceVoices');
    expect(row).toContain('!omitted.has(button.id)');
    expect(row).toContain("data-voice-id={button.id}");
    expect(row).not.toContain("(['female', 'male'] as const)");
    expect(row).not.toContain('genderMale');
    expect(row).not.toContain('genderFemale');
  });
});
