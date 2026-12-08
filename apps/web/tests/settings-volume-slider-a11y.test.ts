// SettingsSheet volume controls — a11y contract for the slider idiom.
//
// Replaces tests/settings-volume-steps-a11y.test.ts (#168 "step aria-labels with
// percent"). The intent of that work is carried over, not dropped: each of the
// three controls still names itself (localized string, not a bare digit) and
// still announces its value as a percentage. The idiom changed from five
// pressed-state step buttons to one draggable range per level, because the
// owner read the steps as "not a scrolling bar".

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';

const sheet = readFileSync(join(__dirname, '../components/SettingsSheet.tsx'), 'utf8');

describe('SettingsSheet volume sliders', () => {
  it('renders exactly three sliders — voice, bgm, sfx — and no step buttons', () => {
    const calls = sheet.match(/<VolumeSlider\b/g) || [];
    expect(calls.length).toBe(3);
    expect(sheet).not.toContain('function VolumeSteps');
    expect(sheet).not.toContain('<VolumeSteps');
  });

  it('names each control from the string table (not a bare emoji or digit)', () => {
    expect(sheet).toContain("t(lang, 'voiceVolume')");
    expect(sheet).toContain("t(lang, 'bgmVolume')");
    expect(sheet).toContain("t(lang, 'sfxVolume')");
  });

  it('uses a native range input over the shared 20…100 contract', () => {
    expect(sheet).toContain('type="range"');
    expect(sheet).toContain('min={VOLUME_MIN}');
    expect(sheet).toContain('max={VOLUME_MAX}');
    expect(sheet).toContain('step={1}');
    expect(sheet).toContain("from '../lib/audio-levels'");
    // Values from the DOM go through the shared validator, never straight to state.
    expect(sheet).toContain('clampVolume(Number(el.value))');
  });

  it('associates a real <label> and announces the value as a percentage', () => {
    expect(sheet).toContain('htmlFor={id}');
    expect(sheet).toContain('id={id}');
    expect(sheet).toContain('aria-label={label}');
    expect(sheet).toContain('aria-valuetext={`${value}%`}');
    // Visible numeric readout, so a phone user sees the level without a screen reader.
    expect(sheet).toContain('{value}%');
  });

  it('is driven by the native range element — touch drag + arrow keys for free', () => {
    expect(sheet).toContain('onChange={(e) => onLevel(read(e.currentTarget))}');
    expect(sheet).toContain('clampVolume(Number(el.value))');
    expect(sheet).toContain('className="h-6 w-full cursor-pointer"');
  });

  it('routes every slider through the single existing application points', () => {
    expect(sheet).toContain('applyDialogueLevel(level)');
    expect(sheet).toContain('applyBgmLevel(level)');
    // t-bgmrestore (D3): the Background-music slider now also moves the ambient
    // scene bed — the one layer that used to read the SFX step by mistake — so
    // one slider owns every background sink. The SFX slider has no applier any
    // more: foley reads `sfxVol` live when it schedules a sound, and the scene
    // bed must not be dragged down with the UI dings. This rewrites the old
    // expectation (`applySfxLevel(level)`), which encoded the cross-wiring.
    expect(sheet).toContain('applyAmbientBgmLevel(level)');
    expect(sheet).not.toContain('applySfxLevel');
    expect(sheet).toContain("import { applyBgmLevel, applyDialogueLevel } from '../lib/music'");
    expect(sheet).toContain("import { applyAmbientBgmLevel } from '../lib/sfx'");
  });

  it('persists each slider on the pre-existing prefs keys', () => {
    expect(sheet).toContain('onChange({ voiceVol: level })');
    expect(sheet).toContain('onChange({ bgmVol: level })');
    expect(sheet).toContain('onChange({ sfxVol: level })');
  });
});
