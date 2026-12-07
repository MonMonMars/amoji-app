/**
 * Persisted-audio repair (2026-12-08).
 *
 * The owner's decisive report: on the SAME deployed build, a normal iPhone
 * Safari tab was SILENT while a private tab (empty localStorage) WORKED. So a
 * stored preference was holding the mute, and clearing the HTTP cache does not
 * clear localStorage.
 *
 * These tests pin the new rule:
 *   SILENCE IS AFFIRMATIVE — a stored mute holds only if the user chose mute
 *   in THIS session; every other stored flag is archaeology and is dropped.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const web = join(__dirname, '..');

const PREFS_KEY = 'amoji.prefs.v1';
const VOICE_KEY = 'amoji.voice.v1';
const MASTER_KEY = 'amoji.mute.v1';
const NEURAL_KEY = 'amoji.neural.v1';
const OS_VOICE_KEY = 'amoji.osVoice.v1';
const READY_KEY = 'amoji.chatAudio.ready.v1';
const PRIOR_MUTE_KEY = 'amoji.chatAudio.priorMasterMute.v1';
const SESSION_KEY = 'amoji.audio.session.v1';

function makeStore(map: Map<string, string>): Storage {
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() { return map.size; },
  } as Storage;
}

/** A device-shaped browser: localStorage + sessionStorage + window. */
function fakeBrowser(init: { local?: Record<string, string>; session?: Record<string, string> } = {}) {
  const g = globalThis as {
    localStorage?: Storage;
    sessionStorage?: Storage;
    window?: unknown;
  };
  const prev = { local: g.localStorage, session: g.sessionStorage, window: g.window };
  const localMap = new Map(Object.entries(init.local ?? {}));
  const sessionMap = new Map(Object.entries(init.session ?? {}));
  const ls = makeStore(localMap);
  const ss = makeStore(sessionMap);
  g.localStorage = ls;
  g.sessionStorage = ss;
  g.window = {
    localStorage: ls,
    sessionStorage: ss,
    dispatchEvent: () => true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  return {
    localMap,
    sessionMap,
    local: (k: string) => localMap.get(k) ?? null,
    session: (k: string) => sessionMap.get(k) ?? null,
    restore: () => {
      if (prev.local === undefined) delete g.localStorage; else g.localStorage = prev.local;
      if (prev.session === undefined) delete g.sessionStorage; else g.sessionStorage = prev.session;
      if (prev.window === undefined) delete g.window; else g.window = prev.window;
    },
  };
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.resetModules();
});

describe('THE SILENCE RULE — stored mute is honoured only when chosen this session', () => {
  it('a legacy mute from an old build does NOT silence her', async () => {
    const env = fakeBrowser({
      local: { [VOICE_KEY]: 'off', [MASTER_KEY]: 'on' },
      session: { [PRIOR_MUTE_KEY]: 'on', [READY_KEY]: 'no' },
    });
    try {
      const repair = await import('../lib/audio-state-repair');
      const voice = await import('../lib/voice');
      const master = await import('../lib/master-mute');

      // Before: the old flags really are a mute.
      expect(voice.voiceEnabled()).toBe(false);
      expect(master.isMasterMuted()).toBe(true);

      const report = repair.repairStoredAudioState();
      expect(report.droppedVoiceMute).toBe(true);
      expect(report.droppedMasterMute).toBe(true);
      expect(report.droppedPriorMasterMute).toBe(true);
      expect(report.droppedReadyNote).toBe(true);

      // After: she is unmuted, and the mute-carrying keys are gone.
      expect(voice.voiceEnabled()).toBe(true);
      expect(master.isMasterMuted()).toBe(false);
      expect(env.local(VOICE_KEY)).toBeNull();
      expect(env.local(MASTER_KEY)).toBeNull();
      expect(env.session(PRIOR_MUTE_KEY)).toBeNull();
      expect(env.session(READY_KEY)).toBeNull();
      expect(repair.storedMuteIsHonoured('voice')).toBe(false);
      expect(repair.storedMuteIsHonoured('master')).toBe(false);
    } finally {
      env.restore();
    }
  }, 30_000);

  it('an explicit this-session mute IS honoured and survives the repair', async () => {
    const env = fakeBrowser({
      local: { [VOICE_KEY]: 'off', [MASTER_KEY]: 'on' },
      session: { [SESSION_KEY]: JSON.stringify({ voiceOff: true, masterMute: true }) },
    });
    try {
      const repair = await import('../lib/audio-state-repair');
      const voice = await import('../lib/voice');
      const master = await import('../lib/master-mute');

      const report = repair.repairStoredAudioState();
      expect(report.droppedVoiceMute).toBe(false);
      expect(report.droppedMasterMute).toBe(false);

      expect(voice.voiceEnabled()).toBe(false);
      expect(master.isMasterMuted()).toBe(true);
      expect(env.local(VOICE_KEY)).toBe('off');
      expect(env.local(MASTER_KEY)).toBe('on');
    } finally {
      env.restore();
    }
  }, 30_000);

  it('the session choice is what flips the rule, not the stored value', async () => {
    const env = fakeBrowser({ local: { [VOICE_KEY]: 'off' } });
    try {
      const repair = await import('../lib/audio-state-repair');
      expect(repair.storedMuteIsHonoured('voice', {})).toBe(false);
      expect(repair.storedMuteIsHonoured('voice', { voiceOff: true })).toBe(true);

      repair.markVoiceChoiceThisSession(false);
      expect(repair.storedMuteIsHonoured('voice')).toBe(true);
      repair.markVoiceChoiceThisSession(true);
      expect(repair.storedMuteIsHonoured('voice')).toBe(false);
      expect(env.session(SESSION_KEY)).toBeNull();
    } finally {
      env.restore();
    }
  });
});

describe('prefs schema version + migration', () => {
  it('a legacy payload with unknown mute/ready/voice flags drops them and is versioned', async () => {
    const env = fakeBrowser({
      local: {
        [PREFS_KEY]: JSON.stringify({
          character: 'a02-shibu',
          background: 'void',
          lang: 'yue',
          kidMode: false,
          sfxVol: 80,
          bgmVol: 80,
          voiceVol: 80,
          lastFemale: 'a02-shibu',
          muted: true,
          audioReady: false,
          voice: 'nonsense',
          voiceId: 'nonsense',
        }),
        [OS_VOICE_KEY]: JSON.stringify({
          yue: { female: { name: '   ' } },
          klingon: { female: { name: 'Qapla' } },
        }),
      },
    });
    try {
      const repair = await import('../lib/audio-state-repair');
      const prefs = await import('../lib/prefs');

      const report = repair.repairStoredAudioState();
      expect(report.migratedPrefs).toBe(true);
      expect(report.droppedInvalidVoicePins).toBe(2);

      const stored = JSON.parse(env.local(PREFS_KEY) ?? '{}') as Record<string, unknown>;
      expect(stored.schemaVersion).toBe(prefs.PREFS_SCHEMA_VERSION);
      expect(stored.muted).toBeUndefined();
      expect(stored.audioReady).toBeUndefined();
      expect(stored.voice).toBeUndefined();
      expect(stored.voiceId).toBeUndefined();
      expect(stored.character).toBe('a02-shibu');
      expect(stored.voiceVol).toBe(80);

      // The nonsense voice pins are gone, so the app uses the default voice.
      expect(env.local(OS_VOICE_KEY)).toBeNull();
      const osVoice = await import('../lib/os-voice-picks');
      expect(osVoice.loadOsVoicePins()).toEqual({});
    } finally {
      env.restore();
    }
  });

  it('a nonsense voice pin is repaired to the default valid voice', async () => {
    const env = fakeBrowser({
      local: {
        [PREFS_KEY]: JSON.stringify({
          schemaVersion: 2, character: 'a02-shibu', background: 'void', lang: 'yue',
          kidMode: false, sfxVol: 80, bgmVol: 80, voiceVol: 80, lastFemale: 'a02-shibu',
        }),
        [OS_VOICE_KEY]: JSON.stringify({ yue: { female: { name: 123 } }, zh: { male: { name: '' } } }),
      },
    });
    try {
      const repair = await import('../lib/audio-state-repair');
      const osVoice = await import('../lib/os-voice-picks');
      const report = repair.repairStoredAudioState();
      expect(report.droppedInvalidVoicePins).toBe(2);
      expect(env.local(OS_VOICE_KEY)).toBeNull();
      expect(osVoice.loadOsVoicePins()).toEqual({});
    } finally {
      env.restore();
    }
  });

  it('a fresh current-version payload is untouched', async () => {
    const fresh = {
      schemaVersion: 2,
      character: 'a02-shibu',
      background: 'void',
      lang: 'yue',
      kidMode: false,
      sfxVol: 80,
      bgmVol: 80,
      voiceVol: 80,
      lastFemale: 'a02-shibu',
    };
    const raw = JSON.stringify(fresh);
    const env = fakeBrowser({ local: { [PREFS_KEY]: raw } });
    try {
      const repair = await import('../lib/audio-state-repair');
      const prefs = await import('../lib/prefs');
      const report = repair.repairStoredAudioState();
      expect(report.migratedPrefs).toBe(false);
      expect(report.droppedVoiceMute).toBe(false);
      expect(report.droppedMasterMute).toBe(false);
      expect(env.local(PREFS_KEY)).toBe(raw);
      expect(prefs.loadPrefs().character).toBe('a02-shibu');
    } finally {
      env.restore();
    }
  });

  it('savePrefs always stamps the schema version', async () => {
    const env = fakeBrowser();
    try {
      const prefs = await import('../lib/prefs');
      prefs.savePrefs({ character: 'a02-shibu', background: 'void', lang: 'yue', kidMode: false, sfxVol: 80, bgmVol: 80, voiceVol: 80 });
      const stored = JSON.parse(env.local(PREFS_KEY) ?? '{}') as Record<string, unknown>;
      expect(stored.schemaVersion).toBe(prefs.PREFS_SCHEMA_VERSION);
    } finally {
      env.restore();
    }
  });
});

describe('repair is cheap + idempotent', () => {
  it('a second boot does nothing and reports nothing', async () => {
    const env = fakeBrowser({ local: { [VOICE_KEY]: 'off', [MASTER_KEY]: 'on' } });
    try {
      const repair = await import('../lib/audio-state-repair');
      const first = repair.repairStoredAudioState();
      expect(first.droppedVoiceMute).toBe(true);
      const second = repair.repairStoredAudioState();
      expect(second).toEqual({
        droppedVoiceMute: false,
        droppedMasterMute: false,
        droppedPriorMasterMute: false,
        droppedReadyNote: false,
        droppedInvalidVoicePins: 0,
        migratedPrefs: false,
      });
    } finally {
      env.restore();
    }
  });
});

describe('reset sound settings — the one-tap escape hatch', () => {
  it('restores audio defaults and runs the unlock inside the tap', async () => {
    const env = fakeBrowser({
      local: {
        [VOICE_KEY]: 'off',
        [MASTER_KEY]: 'on',
        [NEURAL_KEY]: 'off',
        [OS_VOICE_KEY]: JSON.stringify({ yue: { female: { name: 'Sin-ji', lang: 'zh-HK' } } }),
        [PREFS_KEY]: JSON.stringify({
          schemaVersion: 2, character: 'a02-shibu', background: 'void', lang: 'yue',
          kidMode: false, sfxVol: 80, bgmVol: 80, voiceVol: 20, lastFemale: 'a02-shibu',
        }),
      },
      session: { [READY_KEY]: 'no', [PRIOR_MUTE_KEY]: 'on', [SESSION_KEY]: JSON.stringify({ voiceOff: true, masterMute: true }) },
    });
    try {
      const repair = await import('../lib/audio-state-repair');
      const voice = await import('../lib/voice');
      const master = await import('../lib/master-mute');
      const prefs = await import('../lib/prefs');
      const levels = await import('../lib/audio-levels');

      const unlock = vi.fn();
      const report = repair.resetSoundSettings({ unlock });

      expect(unlock).toHaveBeenCalledTimes(1);
      expect(report.cleared).toContain(VOICE_KEY);
      expect(report.cleared).toContain(MASTER_KEY);
      expect(report.cleared).toContain(NEURAL_KEY);
      expect(report.cleared).toContain(OS_VOICE_KEY);
      expect(report.cleared).toContain(SESSION_KEY);

      expect(env.local(VOICE_KEY)).toBeNull();
      expect(env.local(MASTER_KEY)).toBeNull();
      expect(env.local(NEURAL_KEY)).toBeNull();
      expect(env.local(OS_VOICE_KEY)).toBeNull();
      expect(env.session(SESSION_KEY)).toBeNull();
      expect(voice.voiceEnabled()).toBe(true);
      expect(master.isMasterMuted()).toBe(false);
      expect(prefs.loadPrefs().voiceVol).toBe(levels.DEFAULT_VOLUME);
    } finally {
      env.restore();
    }
  }, 30_000);

  it('is idempotent and never throws on an empty device', async () => {
    const env = fakeBrowser();
    try {
      const repair = await import('../lib/audio-state-repair');
      const unlock = vi.fn();
      expect(() => repair.resetSoundSettings({ unlock })).not.toThrow();
      expect(() => repair.resetSoundSettings({ unlock })).not.toThrow();
      expect(unlock).toHaveBeenCalledTimes(2);
    } finally {
      env.restore();
    }
  }, 30_000);
});

describe('wiring — boot repair and the settings control', () => {
  it('the repair runs once at app start (root layout)', () => {
    const layout = readFileSync(join(web, 'app/layout.tsx'), 'utf8');
    expect(layout).toContain('StoredAudioRepair');
    expect(layout).toContain('<StoredAudioRepair />');

    const boot = readFileSync(join(web, 'components/StoredAudioRepair.tsx'), 'utf8');
    expect(boot).toContain('repairStoredAudioState()');
    expect(boot).toContain('repairedThisDocument');
  });

  it('"Reset sound settings" sits in Settings → Help, two taps from chat', () => {
    const sheet = readFileSync(join(web, 'components/SettingsSheet.tsx'), 'utf8');
    const help = sheet.indexOf("t(lang, 'settingsHelp')");
    const reset = sheet.indexOf('data-testid="reset-sound-settings"');
    const badge = sheet.indexOf('<LiveRevisionBadge');
    expect(help).toBeGreaterThan(-1);
    expect(reset).toBeGreaterThan(help);
    expect(badge).toBeGreaterThan(reset);

    expect(sheet).toContain('resetSoundSettings({ unlock: primeChatStartGesture })');
    expect(sheet).toContain("markChatAudioReady('yes')");
    expect(sheet).toContain("t(lang, 'resetSoundSettings')");
    expect(sheet).toContain("t(lang, 'resetSoundHint')");
  });

  it('both mute controls record THIS session\'s choice (a real mute still works)', () => {
    const button = readFileSync(join(web, 'components/MuteButton.tsx'), 'utf8');
    expect(button).toContain('markMasterMuteChoiceThisSession');
    const sheet = readFileSync(join(web, 'components/SettingsSheet.tsx'), 'utf8');
    expect(sheet).toContain('markMasterMuteChoiceThisSession');
    expect(sheet).toContain('markVoiceChoiceThisSession');
  });

  it('the labels are plain in all four shipped languages', async () => {
    const { STRINGS } = await import('../lib/prefs');
    expect(STRINGS.resetSoundSettings).toEqual({
      en: 'Reset sound settings',
      yue: '重設聲音設定',
      zh: '重置声音设置',
      ja: 'サウンド設定をリセット',
    });
    expect(STRINGS.resetSoundHint.en.length).toBeGreaterThan(0);
    expect(STRINGS.resetSoundDone.en.length).toBeGreaterThan(0);
  });
});
