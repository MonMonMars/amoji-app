/**
 * Settings → Voice must show the SAME real voices as the select board's row.
 *
 * Both used to render the full 58-name Edge grid. Every one of those names
 * played the same audio (Edge refuses this app), so "parity" then meant two
 * surfaces agreeing on a list of buttons that could not change the sound. The
 * parity that matters now is: same registry, same one-per-distinct-speaker
 * collapse, same single-voice explanation.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectTtsButtons } from '../lib/tts-button-registry';
import {
  ALL_LOCALES,
  engineIsOffered,
  localeHasPlayableBothGenders,
  localePlayableGenderCounts,
  showsFreeTierLimitNote,
} from '../lib/voice-capability';

const here = path.dirname(fileURLToPath(import.meta.url));
const picker = fs.readFileSync(path.resolve(here, '../components/VoicePicker.tsx'), 'utf8');
const row = fs.readFileSync(path.resolve(here, '../components/TtsVoiceRow.tsx'), 'utf8');
/** The shared rail builder the row paints (`selectAndAuditionVoice` lives here
 *  too, so the Mandarin branch consumes the same labels/numbering/tap path). */
const rail = fs.readFileSync(path.resolve(here, '../lib/voice-rail.ts'), 'utf8');

describe('Settings VoicePicker parity with select TtsVoiceRow', () => {
  it('both read the same gated registry', () => {
    expect(picker).toContain('selectTtsButtons');
    // Both render through the registry's distinctness filter, so a duplicate
    // Google `tl` speaker is withheld from each surface identically.
    expect(picker).toContain('distinctHostedButtons');
    expect(row).toContain('distinctHostedButtons');
    expect(picker).not.toContain('EDGE_VOICE_BUTTONS');
    expect(row).not.toContain('EDGE_VOICE_BUTTONS');
  });

  it('both trim the rendered row to one button per speaker — omit, not label', () => {
    // Owner decision 2026-12-05: "Delete the duplicate buttons." A duplicate
    // is absent from the grid on BOTH surfaces, so parity means the same
    // trimming call, not the same annotation.
    expect(picker).toContain('planRenderedRow');
    expect(row).toContain('planRenderedRow');
    expect(picker).toContain('rowPlan.omitted');
    expect(row).toContain('.omitted');
    expect(picker).toContain('!omittedIds.has(button.id)');
    expect(row).toContain('!omitted.has(button.id)');
  });

  it('keeps the ≈ note only for the transient mid-session shrink', () => {
    // The Settings picker is the only surface that can explain a temporary
    // shared device voice; the select row removes the button instead.
    expect(picker).toContain('rowPlan.labelled');
    expect(picker).toContain('voiceDeviceShared');
    expect(row).not.toContain('voiceDeviceShared');
  });

  it('both label each button with its actual source gender and natural tier', () => {
    expect(picker).toContain('voiceFreeFemale');
    expect(picker).toContain('voiceFreeMale');
    expect(picker).toContain('pitchTierLabelKey');
    // The rail paints `entry.full`, built once in lib/voice-rail.ts with the
    // same gender + tier facts — one builder, not two copies of the label.
    expect(rail).toContain('pitchTierLabelKey');
    expect(rail).toContain('voiceFreeFemale');
    expect(rail).toContain('voiceFreeMale');
    expect(rail).toContain('deliveryGender');
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      const buttons = selectTtsButtons(locale);
      expect(buttons.length, locale).toBeGreaterThan(0);
      expect(buttons.every((b) => b.deliveryGender === 'female'), locale).toBe(true);
      expect(buttons.every((b) => b.pitchTier === 'mid'), locale).toBe(true);
    }
  });

  it('both list every locale, using a per-language heading', () => {
    expect(picker).toContain("const LOCALES: VoiceLocale[] = ['yue', 'zh', 'ja', 'en']");
    expect(picker).toContain('selectTtsButtons(locale)');
    for (const locale of ['yue', 'zh', 'ja', 'en'] as const) {
      expect(selectTtsButtons(locale).length).toBeGreaterThan(0);
    }
  });

  it('both number their buttons `#n` and label them from the string table', () => {
    expect(picker).toContain('voiceFreeFemale');
    expect(rail).toContain('voiceFreeFemale');
    expect(picker).toContain('button.labelKey');
    // `#n` is the registry number; the rail adds a contiguous `#index` because
    // the owner references chips by the number he can count on screen.
    expect(rail).toContain('button.labelKey');
    expect(rail).toContain('index');
    expect(rail).toContain('badge');
    expect(picker).toContain('aria-label={numLabel}');
    expect(row).toContain('aria-label={showDev ? `${mark} ${entry.full}` : entry.full}');
    expect(picker).toContain('aria-pressed={selected}');
    expect(row).toContain('aria-pressed={selected}');
  });

  it('both pin by language only, with no gender slot left over', () => {
    expect(picker).toContain('saveVoicePick(button.locale, button.id)');
    // Both the tap path and the shared helper key the pin by (locale, id); the
    // helper is what the Mandarin branch imports.
    expect(row).toContain('selectAndAuditionVoice(characterId, button.locale, button.id)');
    expect(rail).toContain('saveVoicePick(locale, choiceId)');
    expect(picker).not.toContain('button.gender');
    expect(row).not.toContain('button.gender');
  });

  it('both keep the free-tier limit note hook and highlight the active voice', () => {
    expect(picker).toContain('showsFreeTierLimitNote');
    expect(row).toContain('showsFreeTierLimitNote');
    expect(picker).toContain("t(lang, 'voiceFreeTierLimit'");
    expect(row).toContain("t(lang, 'voiceFreeTierLimit'");
    expect(picker).toContain('activeVoiceChoice(locale, companionGender)');
    // The rail resolves the mark for the CHIP's own gender, so tapping the male
    // chip leaves it lit instead of lighting the female chip on a female
    // companion (voice-picks v2 pins per gender).
    expect(row).toContain('activeVoiceChoice(locale, gender)');
    expect(row).toContain('activeIdFor(button.locale, button.deliveryGender)');
    // The note explains a tier shortfall: yue is 2F/1M and ja 1F/1M, while zh
    // (two Google women + Xiaoyi on the relay) and en reach the full 3+3.
    expect(showsFreeTierLimitNote('yue')).toBe(true);
    expect(showsFreeTierLimitNote('ja')).toBe(true);
    expect(showsFreeTierLimitNote('zh')).toBe(false);
    expect(showsFreeTierLimitNote('en')).toBe(false);
  });

  it('both preview the exact voice a tap will keep', () => {
    expect(picker).toContain('previewVoiceChoice(button.locale, button.id)');
    expect(row).toContain('selectAndAuditionVoice(characterId, button.locale, button.id)');
    expect(rail).toContain('playVoiceGreeting(characterId, locale, choiceId)');
    expect(picker).not.toContain('previewEdgeVoice');
    expect(row).not.toContain('previewEdgeVoice');
  });

  it('exposes data attrs the tests can read', () => {
    expect(picker).toContain('data-voice-n={button.n}');
    expect(picker).toContain('data-voice-id={button.id}');
    expect(row).toContain('data-voice-n={button.n}');
    expect(row).toContain('data-voice-id={button.id}');
  });

  it('every locale has ≥1 playable female gTTS button and no male gTTS label', () => {
    expect(ALL_LOCALES).toEqual(['yue', 'zh', 'ja', 'en']);
    for (const locale of ALL_LOCALES) {
      // There is no male speaker behind any shipped `tl`, so the picker must
      // not claim both genders (that claim was the reported bug).
      expect(localeHasPlayableBothGenders(locale), locale).toBe(false);
      const counts = localePlayableGenderCounts(locale);
      expect(counts.female, `${locale} female playable`).toBeGreaterThanOrEqual(1);
      expect(counts.male, `${locale} male playable`).toBe(0);
      const buttons = selectTtsButtons(locale);
      expect(buttons.every((b) => b.deliveryGender === 'female'), locale).toBe(true);
      expect(buttons.every((b) => engineIsOffered(b.engine))).toBe(true);
      expect(buttons.every((b) => b.id.startsWith('gtts:'))).toBe(true);
    }
  });
});
