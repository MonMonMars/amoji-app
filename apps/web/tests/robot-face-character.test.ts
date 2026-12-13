import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ALL_CHARACTERS,
  CHARACTERS,
  DEFAULT_PREFS,
  characterById,
  loadPrefs,
} from '../lib/prefs';
import {
  ROBOT_FACE_BADGE,
  ROBOT_FACE_CHARACTER,
  ROBOT_FACE_ID,
  ROBOT_FACE_PORTRAIT,
  characterRender,
  vrmCandidatesForCharacter,
} from '../lib/robot-character';
import { selectionBadge } from '../lib/cast-adjust';
import { characterVoiceGender } from '../lib/voice-gender';
import { resolveEdgeVoice } from '../lib/edge-tts';
import { castNo } from '../lib/castNo';
import { buildOwnerResourceIndex, characterVrmPath } from '../lib/owner-resource-manifest';
import { faceHintsFromEmotion } from '../lib/face-emotion';
import { EXPRESSION_STATES } from '../lib/robot-face';
import { SOFT_FACE_ID } from '../lib/soft-character';

const HERE = import.meta.dirname;
const read = (p: string) => readFileSync(join(HERE, '..', p), 'utf8');
const PREFS_KEY = 'amoji.prefs.v1';

function withPrefs(stored: Record<string, unknown>) {
  const g = globalThis as { localStorage?: Storage };
  const prev = g.localStorage;
  const map = new Map<string, string>([[PREFS_KEY, JSON.stringify(stored)]]);
  g.localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  return {
    load: () => loadPrefs(),
    restore: () => { g.localStorage = prev; },
  };
}

describe('robot-face character definition', () => {
  it('the render discriminator defaults every existing cast member to VRM', () => {
    for (const c of CHARACTERS) expect(characterRender(c), c.id).toBe('vrm');
    expect(characterRender(undefined)).toBe('vrm');
    expect(characterRender(null)).toBe('vrm');
    expect(characterRender({ render: 'vrm' })).toBe('vrm');
  });

  it('the robot face is the one face2d entry, with no VRM and a local portrait', () => {
    expect(characterRender(ROBOT_FACE_CHARACTER)).toBe('face2d');
    expect(ROBOT_FACE_CHARACTER.model).toBeUndefined();
    expect(ROBOT_FACE_CHARACTER.image).toBe(ROBOT_FACE_PORTRAIT);
    // Local asset only — never a hotlink for the card/thumb.
    expect(ROBOT_FACE_PORTRAIT.startsWith('/')).toBe(true);
    expect(ROBOT_FACE_PORTRAIT).not.toMatch(/^https?:/);
    for (const l of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(ROBOT_FACE_CHARACTER.tagline[l].length).toBeGreaterThan(0);
    }
    expect(ROBOT_FACE_CHARACTER.persona.length).toBeGreaterThan(40);
    expect(ROBOT_FACE_CHARACTER.accent).toMatch(/^#[0-9a-f]{6}$/i);
    // Male delivery: WanLung is the only Cantonese male in the Edge pool and
    // Sam the matching Hong Kong English male. A regression back to a female
    // neural id is exactly #406/#410/#413, so pin both here.
    expect(ROBOT_FACE_CHARACTER.gender).toBe('male');
    expect(ROBOT_FACE_CHARACTER.voiceHint?.en).toBe('en-HK-SamNeural');
    expect(ROBOT_FACE_CHARACTER.voiceHint?.yue).toBe('zh-HK-WanLungNeural');
    expect(characterVoiceGender(ROBOT_FACE_ID)).toBe('male');
  });

  it('resolves a real male Edge voice for the robot face, never a female one', () => {
    // Regression guard for #406/#410/#413: a male character must not resolve
    // to a female neural id. resolveEdgeVoice is the single choke point.
    for (const gender of ['male'] as const) {
      const yue = resolveEdgeVoice({ lang: 'yue', gender, character: ROBOT_FACE_ID });
      const en = resolveEdgeVoice({ lang: 'en', gender, character: ROBOT_FACE_ID });
      expect(yue.name).toMatch(/WanLung/);
      expect(en.name).toMatch(/Sam/);
    }
    // WanLung ships no express-as styles, so the emotional-style layer must be
    // skipped for it rather than sending a style the socket would reject.
    const styled = resolveEdgeVoice({ lang: 'yue', gender: 'male', character: ROBOT_FACE_ID, emotion: 'joy' } as never);
    expect(styled.name).toMatch(/WanLung/);
  });

  it('is pickable without touching the generated want roster', () => {
    // The generated list must stay byte-for-byte the VRM roster: voice,
    // credits, thumb-bake and personality tables iterate it.
    expect(CHARACTERS.some((c) => c.id === ROBOT_FACE_ID)).toBe(false);
    expect(ALL_CHARACTERS.slice(0, CHARACTERS.length)).toEqual(CHARACTERS);
    // The two non-VRM faces are appended after the generated roster.
    expect(ALL_CHARACTERS[ALL_CHARACTERS.length - 2].id).toBe(ROBOT_FACE_ID);
    expect(ALL_CHARACTERS[ALL_CHARACTERS.length - 1].id).toBe(SOFT_FACE_ID);
    expect(new Set(ALL_CHARACTERS.map((c) => c.id)).size).toBe(ALL_CHARACTERS.length);
    expect(ALL_CHARACTERS.length).toBe(CHARACTERS.length + 2);
  });

  it('gets a hand-maintained badge because castNo is generated', () => {
    // castNo.ts is generated from want-roster.json; a non-VRM card must not be
    // hand-inserted there. selectionBadge() owns the hand-maintained number.
    expect(castNo(ROBOT_FACE_ID)).toBe(0);
    expect(selectionBadge(ROBOT_FACE_ID)).toBe(ROBOT_FACE_BADGE);
    expect(ROBOT_FACE_BADGE).toBe(190);
    const numbers = ALL_CHARACTERS.map((c) => selectionBadge(c.id));
    expect(new Set(numbers).size).toBe(ALL_CHARACTERS.length);
  });

  it('resolves a saved robot-face pick through prefs', () => {
    const h = withPrefs({ character: ROBOT_FACE_ID, background: 'void', lang: 'yue', kidMode: false });
    const p = h.load();
    expect(p.character).toBe(ROBOT_FACE_ID);
    expect(characterById(p.character).id).toBe(ROBOT_FACE_ID);
    expect(characterById(p.character).render).toBe('face2d');
    expect(characterById('nobody').id).toBe(DEFAULT_PREFS.character);
    h.restore();
  });
});

describe('face2d never enters the VRM fallback', () => {
  it('builds an empty VRM candidate chain for a face2d character', () => {
    expect(vrmCandidatesForCharacter(ROBOT_FACE_CHARACTER)).toEqual([]);
    // An ordinary character keeps the documented seed-san fallback.
    expect(vrmCandidatesForCharacter({ model: 'want/a01-shino.vrm' })).toEqual([
      'want/a01-shino.vrm',
      'seed-san.vrm',
    ]);
    expect(vrmCandidatesForCharacter(undefined)).toEqual(['seed-san.vrm']);
  });

  it('the chat stage routes face2d to FaceCompanion before CompanionCanvas', () => {
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('characterRender(canvasCharacter)');
    expect(chat).toContain('<FaceCompanion');
    // Chrome that only makes sense on a body is hidden for the face.
    expect(chat).toContain('!faceOnly && (');
  });

  it('CompanionCanvas checks the discriminator before WebGL and the VRM chain', () => {
    const canvas = read('components/CompanionCanvas.tsx');
    const guard = canvas.indexOf("characterRender(ownCharacter) === 'face2d'");
    expect(guard).toBeGreaterThan(-1);
    // The guard runs before the renderer is constructed and before the chain.
    expect(guard).toBeLessThan(canvas.indexOf('new THREE.WebGLRenderer'));
    expect(guard).toBeLessThan(canvas.indexOf('vrmCandidatesForCharacter(ownCharacter)'));
    // No literal seed-san fallback survives inside the candidate expression.
    expect(canvas).not.toContain("[ownModel, 'seed-san.vrm']");
    expect(canvas).toContain('vrmCandidatesForCharacter(ownCharacter)');
  });

  it('the face canvas keeps a real accessible name', () => {
    const face = read('components/FaceCompanion.tsx');
    expect(face).toContain('role="img"');
    expect(face).toContain('aria-label={name}');
    expect(face).toContain('displayNameFor(characterById(seedKey))');
    expect(face).not.toContain('characterById(seedKey).name');
  });
});

describe('model-assuming paths tolerate a character without a model', () => {
  it('owner-resource-manifest never emits models/undefined', () => {
    expect(characterVrmPath(undefined)).toBe('');
    expect(characterVrmPath('want/a01-shino.vrm')).toBe('models/want/a01-shino.vrm');
    expect(characterVrmPath('https://example.test/a.vrm')).toBe('https://example.test/a.vrm');
    expect(() => buildOwnerResourceIndex()).not.toThrow();
    expect(buildOwnerResourceIndex().every((e) => !e.pathOrUrl.includes('undefined'))).toBe(true);
  });
});

describe('2D face expression names match the SDK', () => {
  it('never addresses the face with a VRM preset name', () => {
    const face = read('components/FaceCompanion.tsx');
    // @amoji/robot-face states: transient robot states + the emotion catalog.
    const states = new Set<string>(EXPRESSION_STATES);
    const literals = [...face.matchAll(/setExpression\(\s*'([^']+)'/g)].map((m) => m[1]!);
    // The MOVE_FACE table maps a body-only move to a face expression.
    const table = face.slice(face.indexOf('const MOVE_FACE'), face.indexOf('/** How long'));
    const mapped = [...table.matchAll(/'([a-z]+)'/g)].map((m) => m[1]!);
    expect(literals.length).toBeGreaterThan(0);
    expect(mapped.length).toBeGreaterThan(0);
    for (const s of [...literals, ...mapped]) {
      expect(states.has(s), `${s} is not a robot-face expression state`).toBe(true);
    }
    // `surprised` is the VRM preset; the catalog emotion is `surprise` and a
    // wrong name silently resolves to neutral instead of failing loudly.
    expect(literals).not.toContain('surprised');
    expect(literals).toContain('surprise');
  });
});

describe('2D face emotion mapping', () => {
  it('turns engine face channels into SDK expression hints', () => {
    expect(faceHintsFromEmotion(null)).toEqual({});
    const joy = faceHintsFromEmotion({ mouthSmile: 1, cheekRaise: 0.5 });
    expect(joy.joy).toBeCloseTo(1);
    expect(joy.love).toBeCloseTo(0.6);
    const surprise = faceHintsFromEmotion({ eyeWide: 1, browOuterUp: 0.5 });
    expect(surprise.surprise).toBeCloseTo(1);
    const calm = faceHintsFromEmotion({ mouthSmile: 0.02 });
    expect(calm).toEqual({});
  });
});
