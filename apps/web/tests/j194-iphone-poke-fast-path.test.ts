/**
 * J-194 — iPhone poke fast path (Bible rule 51 + rule 16).
 *
 * Owner Pixel (iPhone Safari, live `.509`):
 *   「Fix the poke response speed. Should be immediately respond. It work fine
 *     on pc but too heavy for iPhone. May need to slim other things to speed
 *     up the response」
 *
 * One explicit model:
 *   · iPhone = pointerdown provisional bounds probe + VRM recoil armed
 *     synchronously + compositor CSS flinch; pointerup commits SFX (WebAudio
 *     pre-decoded buffer) and skips the whole-room React rerender.
 *   · PC = legacy pointerup raycast path byte-identical.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deviceProfileFrom } from '../lib/render-budget';
import { iphonePokeSpeedProfile } from '../lib/iphone-poke-speed';
import {
  POKE_FAST_CANCEL_MOVED_PX,
  POKE_FAST_HIT_PAD_PX,
  POKE_FAST_VISUAL_MS,
  notifyPokeBookkeeping,
  pokeFastRecoilKeyframes,
  pokeResponseMode,
  subscribePokeBookkeeping,
} from '../lib/poke-fast-path';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const iPhone = deviceProfileFrom({
  devicePixelRatio: 3,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 390,
  screenHeight: 844,
});

const pc = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1512,
  screenHeight: 982,
});

describe('J-194 poke response mode', () => {
  it('uses the instant model on iPhone Safari and leaves PC legacy', () => {
    expect(pokeResponseMode(iPhone, { appleTouch: true })).toBe('instant');
    expect(pokeResponseMode(pc, { appleTouch: false })).toBe('legacy');
    // A MacBook with a touch bar is not an Apple touch device.
    expect(pokeResponseMode(pc, { appleTouch: true })).toBe('legacy');
    expect(iphonePokeSpeedProfile(iPhone, { appleTouch: true }).fastPokeTap).toBe(true);
    expect(iphonePokeSpeedProfile(pc, { appleTouch: false }).fastPokeTap).toBe(false);
  });

  it('exposes the tap-cancel threshold, hit padding and flinch length', () => {
    expect(POKE_FAST_CANCEL_MOVED_PX).toBe(8);
    expect(POKE_FAST_HIT_PAD_PX).toBeGreaterThan(0);
    expect(POKE_FAST_VISUAL_MS).toBeGreaterThan(0);
    expect(POKE_FAST_VISUAL_MS).toBeLessThanOrEqual(320);
  });
});

describe('J-194 zero-dependency flinch keyframes', () => {
  it('answers a centre tap with a visible dip/scale and starts at identity', () => {
    const frames = pokeFastRecoilKeyframes('torso', 0);
    expect(frames).toHaveLength(4);
    expect(frames[0]!.transform).toContain('scale(1)');
    expect(frames[0]!.offset).toBe(0);
    expect(frames[3]!.offset).toBe(1);
    expect(frames[1]!.transform).toContain('scale(0.9880)');
    expect(frames[1]!.transform).toContain('translate3d(0.00px, 3.50px');
  });

  it('moves away from the finger on the pushed side', () => {
    const right = pokeFastRecoilKeyframes('torso', 1);
    const left = pokeFastRecoilKeyframes('torso', -1);
    expect(right[1]!.transform).toContain('translate3d(-10.00px');
    expect(left[1]!.transform).toContain('translate3d(10.00px');
    // A head poke lifts rather than dips.
    expect(pokeFastRecoilKeyframes('head', 0)[1]!.transform).toContain('translate3d(0.00px, -6.00px');
  });

  it('shrinks travel under reduced motion and sanitises bad input', () => {
    const normal = pokeFastRecoilKeyframes('torso', 1);
    const reduced = pokeFastRecoilKeyframes('torso', 1, true);
    expect(reduced[1]!.transform).not.toBe(normal[1]!.transform);
    expect(reduced[1]!.transform).toContain('translate3d(-3.50px');
    const nan = pokeFastRecoilKeyframes('torso', Number.NaN);
    expect(nan[1]!.transform).toContain('translate3d(0.00px');
  });
});

describe('J-194 bookkeeping channel (no whole-room rerender on tap)', () => {
  it('notifies subscribers and unsubscribes cleanly', () => {
    let hits = 0;
    const off = subscribePokeBookkeeping(() => { hits += 1; });
    notifyPokeBookkeeping();
    expect(hits).toBe(1);
    off();
    notifyPokeBookkeeping();
    expect(hits).toBe(1);
  });

  it('one throwing listener cannot block the rest of the bookkeeping', () => {
    let hits = 0;
    const offBad = subscribePokeBookkeeping(() => { throw new Error('boom'); });
    const offGood = subscribePokeBookkeeping(() => { hits += 1; });
    expect(() => notifyPokeBookkeeping()).not.toThrow();
    expect(hits).toBe(1);
    offBad();
    offGood();
  });
});

describe('J-194 CompanionCanvas wire-format', () => {
  const canvas = read('components/CompanionCanvas.tsx');

  it('arms visual recoil synchronously on pointerdown without mesh raycasting', () => {
    const downStart = canvas.indexOf('const onPointerDown');
    const upStart = canvas.indexOf('const onPointerUp');
    const down = canvas.slice(downStart, upStart);
    expect(down).toContain('fastProbeHit(e)');
    expect(down).toContain('pokeAt = downTime');
    expect(down).toContain('armFastVisual(pokeZone, fastProbePush)');
    const armVisual = canvas.slice(
      canvas.indexOf('const armFastVisual ='),
      canvas.indexOf('const cancelFastPoke ='),
    );
    expect(armVisual).toContain('stage.animate(');

    const probe = canvas.slice(
      canvas.indexOf('const fastProbeHit ='),
      canvas.indexOf('const cancelFastVisual ='),
    );
    expect(probe).toContain('pokeRigBox');
    expect(probe).toContain('intersectPlane');
    expect(probe).toContain('classifyPokeContact');
    // The whole point: no skinned-mesh traversal in the fast probe.
    expect(probe).not.toContain('intersectObject');

    // Bounds are measured once at reveal.
    expect(canvas).toContain('pokeRigBox = rigBox.isEmpty() ? null : rigBox.clone()');
  });

  it('commits the fast tap on pointerup and keeps PC raycast fallback', () => {
    const moveStart = canvas.indexOf('const onPointerMove');
    const upStart = canvas.indexOf('const onPointerUp');
    const move = canvas.slice(moveStart, upStart);
    expect(move).toContain('POKE_FAST_CANCEL_MOVED_PX');
    expect(move).toContain('cancelFastPoke()');

    const up = canvas.slice(upStart, canvas.indexOf('const onWheel', upStart));
    const fastCommit = up.indexOf('if (fastArmedPointer !== null && fastArmedPointer === e.pointerId)');
    const legacyRay = up.indexOf('const hit = rayHit(e.clientX, e.clientY);');
    expect(fastCommit).toBeGreaterThan(-1);
    expect(legacyRay).toBeGreaterThan(fastCommit);
    const commitBlock = up.slice(fastCommit, legacyRay);
    expect(commitBlock).toContain('onPokeRef.current?.(pokeZone, pokeDirection, pokeSection.id)');
    expect(commitBlock).toContain('cancelFastVisual()');
    expect(commitBlock).not.toContain('rayHit(');
    // Legacy path stays intact for desktop.
    expect(up).toContain('rayHit(e.clientX, e.clientY)');
    expect(canvas).toContain('raycaster.intersectObject(avatar.root, true)');
    expect(up).toContain('cancelFastPoke();');
  });

  it('judges the instant model through the shared pure decision', () => {
    expect(canvas).toContain('pokeResponseMode(deviceProfile, {');
    expect(canvas).toContain('const pokeInstantMode = pokeResponseMode');
    expect(canvas).toContain('pokeFastRecoilKeyframes(zone, pushRatio, reducedMotion)');
  });
});

describe('J-194 iPhone audio fast path', () => {
  it('overlay plays a pre-decoded buffer and falls back to the pooled element', () => {
    const clip = read('lib/play-voice-clip.ts');
    expect(clip).toContain('startPreloadedPokeAudio(url');
    expect(clip).toContain('acquireTtsAudioElement(url)');
    expect(clip).toContain('releaseTtsAudioElement(audio)');
    // Warm HTMLAudioElements are skipped on iPhone.
    const warm = clip.slice(
      clip.indexOf('export function warmVoiceClipOverlay'),
      clip.indexOf('export function warmVoiceClipOverlays'),
    );
    expect(warm).toContain('if (isAppleTouchDevice()) return;');
  });

  it('buffer module decodes ahead of time and starts at offset 0', () => {
    const buf = read('lib/poke-audio-buffer.ts');
    expect(buf).toContain('decodeAudioData');
    expect(buf).toContain('createBufferSource');
    expect(buf).toContain('source.start(0)');
    expect(buf).toContain('if (!file || !isAppleTouchDevice()) return;');
    const start = buf.slice(buf.indexOf('export function startPreloadedPokeAudio'));
    expect(start).toContain("ctx.state !== 'running'");
    expect(start).toContain('return null');
  });

  it('rail warm preloads decoded iPhone buffers and records apply top up', () => {
    const rail = read('lib/poke-rail-sfx.ts');
    expect(rail).toContain('preloadPokeAudio(path)');
    expect(rail).toContain('preloadPokeAudio(recordedPokeClip(gender))');
    const picker = read('components/PokeVoicePicker.tsx');
    expect(picker).toContain('preloadPokeAudio(path)');
    const page = read('app/chat/page.tsx');
    expect(page).toContain('warmPokeRailSfx(rosterGender(character.id))');
  });

  it('skips re-running the whole unlock stack once iPhone audio is unlocked', () => {
    const voice = read('lib/voice.ts');
    const unlock = voice.slice(
      voice.indexOf('function unlockAudio(force = false)'),
      voice.indexOf('export function unlockAudioForCardAudition'),
    );
    expect(unlock).toContain('isAppleTouchDevice()');
    expect(unlock).toContain("unlock.phase === 'unlocked' && !unlock.needsGesture");
  });
});

describe('J-194 page / panel bookkeeping', () => {
  it('iPhone skips the four-state room rerender; PC keeps setPokeZone', () => {
    const page = read('app/chat/page.tsx');
    expect(page).toContain('notifyPokeBookkeeping()');
    expect(page).toContain('liveIphonePokeSpeed().fastPokeTap');
    expect(page).toContain('setPokeZone(zone)');
    const seek = page.slice(page.indexOf('const handlePoke'), page.indexOf('const handleHandHold'));
    expect(seek.indexOf('playPokeBurst(')).toBeLessThan(seek.indexOf('deferChatBookkeeping('));
  });

  it('ChatPanel still owns touchIdle through the tiny channel', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain('subscribePokeBookkeeping(');
    const sub = panel.slice(panel.indexOf('subscribePokeBookkeeping('), panel.indexOf('const lastPokeRef'));
    expect(sub).toContain('touchIdle()');
    const pokeBlock = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    expect(pokeBlock).not.toContain('playPokeBurst');
  });
});
