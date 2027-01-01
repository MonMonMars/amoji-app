/**
 * J-219 — integration invariants for the J-206..J-218 batch.
 *
 * Documents the cross-feature reconciliations that only exist after the 13
 * independently branched PRs are merged together:
 *   · one revision triad everywhere, including generated library.html;
 *   · J-214 recorded emotion bursts respect the J-213 voice lock / delivery
 *     gender instead of voicing another character after a tier/gender pick;
 *   · the ledger keeps J-206..J-218 contiguous and carries J-219.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { APP_REVISION } from '../lib/revision';
import {
  emotionClipMatchesVoice,
  pinVoiceTier,
  resetVoiceLockForTests,
  resolveVoiceLockIdentity,
  waitingClipMatchesVoice,
} from '../lib/voice-lock';
import { selectTtsButtons } from '../lib/tts-button-registry';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readRepo = (rel: string) => fs.readFileSync(path.join(REPO, rel), 'utf8');

describe('J-219 unified revision triad', () => {
  it('revision.ts, revision.txt, sw.js and library.html all agree', () => {
    // Bumped to `.557` by J-236 (character Japanese adult story settings + positive caring tone); the invariant is the triad.
    expect(APP_REVISION).toBe('r2027-01-01.557');    expect(read('public/revision.txt').trim()).toBe(APP_REVISION);
    expect(read('public/sw.js')).toContain(`var CACHE = 'amoji-${APP_REVISION}'`);
    expect(read('public/library.html')).toContain(`Generated from the product libraries · ${APP_REVISION}.`);
  });
});

describe('J-219 voice-lock × waiting/emotion clips', () => {
  beforeEach(() => resetVoiceLockForTests());

  it('default baked speaker is allowed before first sound, then gTTS pin blocks Edge-baked bursts', () => {
    const female = resolveVoiceLockIdentity('a01-shino', 'yue', null);
    expect(female.deliveryGender).toBe('female');
    expect(female.edgeVoiceId).toBe('zh-HK-HiuMaanNeural');
    // A default female companion still gets her smile/laugh/think burst once.
    expect(emotionClipMatchesVoice(female)).toBe(true);
    // Waiting clips stay stricter: canonical gTTS identities are silent until
    // Edge actually spoke the matching speaker (J-213 contract).
    expect(waitingClipMatchesVoice(female)).toBe(false);
    pinVoiceTier(female, 'gtts');
    expect(emotionClipMatchesVoice(female)).toBe(false);
    expect(waitingClipMatchesVoice(female)).toBe(false);
  });

  it('matching Edge speaker keeps bursts; a different Edge speaker cannot borrow them', () => {
    const yue = selectTtsButtons('yue');
    const hiuMaanBtn = yue.find((b) => b.edgeVoiceId === 'zh-HK-HiuMaanNeural')!;
    const hiuGaaiBtn = yue.find((b) => b.edgeVoiceId === 'zh-HK-HiuGaaiNeural')!;
    expect(hiuMaanBtn).toBeTruthy();
    expect(hiuGaaiBtn).toBeTruthy();
    const hiuMaan = resolveVoiceLockIdentity('a01-shino', 'yue', hiuMaanBtn.id);
    pinVoiceTier(hiuMaan, 'edge');
    expect(emotionClipMatchesVoice(hiuMaan)).toBe(true);
    expect(waitingClipMatchesVoice(hiuMaan)).toBe(true);

    const hiuGaai = resolveVoiceLockIdentity('a01-shino', 'yue', hiuGaaiBtn.id);
    expect(hiuGaai.edgeVoiceId).toBe('zh-HK-HiuGaaiNeural');
    pinVoiceTier(hiuGaai, 'edge');
    expect(emotionClipMatchesVoice(hiuGaai)).toBe(false);
    expect(waitingClipMatchesVoice(hiuGaai)).toBe(false);
  });

  it('male delivery uses the male baked speaker and fails closed once gTTS/OS is pinned', () => {
    const yue = selectTtsButtons('yue');
    const wanLungBtn = yue.find((b) => b.edgeVoiceId === 'zh-HK-WanLungNeural');
    const male = resolveVoiceLockIdentity('a01-shino', 'yue', wanLungBtn?.id ?? 'edge:zh-HK-WanLungNeural');
    expect(male.deliveryGender).toBe('male');
    expect(male.edgeVoiceId).toBe('zh-HK-WanLungNeural');
    expect(emotionClipMatchesVoice(male)).toBe(true);
    pinVoiceTier(male, 'synth');
    expect(emotionClipMatchesVoice(male)).toBe(false);
  });

  it('voice.ts applies the emotion gate and uses the identity delivery gender', () => {
    const src = read('lib/voice.ts');
    expect(src).toContain('emotionClipMatchesVoice(voiceIdentity)');
    expect(src).toContain('const gender = voiceIdentity.deliveryGender;');
  });
});

describe('J-219 ledger + phone smoke coverage', () => {
  it('keeps J-206..J-219 contiguous at the tail of the ledger', () => {
    const ledger = readRepo('docs/OWNER_JOB_LEDGER.md');
    const ids = [...ledger.matchAll(/^### (J-\d{3})\b/gm)].map((m) => m[1]);
    for (let n = 206; n <= 219; n += 1) {
      expect(ids, `J-${n}`).toContain(`J-${String(n).padStart(3, '0')}`);
    }
    for (let n = 206; n <= 219; n += 1) {
      const id = `J-${String(n).padStart(3, '0')}`;
      expect(ids.indexOf(id), `${id} contiguous`).toBe(ids.indexOf(`J-${String(n - 1).padStart(3, '0')}`) + 1);
    }
  });

  it('documents every J-206..J-218 phone checklist once and no duplicates', () => {
    const smoke = readRepo('docs/PHONE_SMOKE.md');
    for (let n = 206; n <= 218; n += 1) {
      if (n === 216) continue; // docs-only row; no phone checklist row was authored
      const heading = `## J-${n} `;
      expect(smoke.split(heading).length - 1, `J-${n} heading count`).toBe(1);
    }
  });
});
