import { describe, expect, it } from 'vitest';
import { resolveChatAutoIdle } from '../lib/chat-auto-idle';
import { idleClipById } from '../lib/idle-clips';
import {
  clipBpmForTag,
  motionTagFor,
  resolvePerfMotion,
} from '../lib/performance-motion';
import { clipFreesFeet } from '../lib/vrm/plant-feet';

/**
 * Shapeweld C156–C160 shipped as catalogue rows but had NO reference in any
 * routing file, so nothing could ever select them. These pin that each one is
 * reachable through a real path (genre ask / shy mood) without moving the
 * first choices the older tests already assert (soft ballad → C112, disco →
 * C116, generic dance → C61).
 */
const DANCE_ASK = (userText: string) =>
  resolveChatAutoIdle({ userText, assistantText: '好呀！' });

describe('Shapeweld C156–C159 song→dance router', () => {
  it('each genre ask gets its own tag, and the clip leads its preferred chain', () => {
    const cases = [
      { style: 'latin samba', tag: 'C156', clip: 'lib_C156' },
      { style: 'mid-tempo wave', tag: 'C157', clip: 'lib_C157' },
      { style: 'breakbeat street', tag: 'C158', clip: 'lib_C158' },
      { style: 'hype breakdance', tag: 'C159', clip: 'lib_C159' },
    ] as const;
    for (const c of cases) {
      expect(motionTagFor(c.style, 'dance')).toBe(c.tag);
      const profile = resolvePerfMotion({ id: `dance-${c.tag}`, kind: 'dance', style: c.style });
      expect(profile.tag).toBe(c.tag);
      expect(profile.preferredClipIds[0]).toBe(c.clip);
      // Wired end-to-end: the leading candidate really is a playable clip id.
      expect(idleClipById(profile.preferredClipIds[0]!)).toBeTruthy();
    }
  });

  it('clip-id cues route the Shapeweld bodies too', () => {
    expect(motionTagFor('chill', 'dance', 'dance-shapeweld-samba')).toBe('C156');
    expect(motionTagFor('chill', 'dance', 'shapeweld-wave-dance')).toBe('C157');
    expect(motionTagFor('chill', 'dance', 'uprock-battle')).toBe('C158');
    expect(motionTagFor('chill', 'dance', 'shapeweld-breakdance')).toBe('C159');
    // Footwork keeps the older C125 body: only bare "breakdance" moved.
    expect(motionTagFor('chill', 'dance', 'breakdance-footwork-1')).toBe('C125');
    expect(motionTagFor('chill', 'dance', 'salsa-night')).toBe('C62');
  });

  it('BPM values are honest: samba is fast, breakdance fastest', () => {
    expect(clipBpmForTag('C156')).toBe(120);
    expect(clipBpmForTag('C157')).toBe(104);
    expect(clipBpmForTag('C158')).toBe(112);
    expect(clipBpmForTag('C159')).toBe(132);
    // Not the ~100 Dance VRMA default, and breakdance > samba > wave.
    expect(clipBpmForTag('C156')).toBeGreaterThan(100);
    expect(clipBpmForTag('C159')).toBeGreaterThan(clipBpmForTag('C156'));
    expect(clipBpmForTag('C156')).toBeGreaterThan(clipBpmForTag('C157'));
  });
});

describe('Shapeweld dance clips are reachable from chat keywords', () => {
  it('samba / uprock / breakdance / wave asks each play their clip', () => {
    expect(DANCE_ASK('跳舞，森巴')).toBe('lib_C156');
    expect(DANCE_ASK('dance uprock for me')).toBe('lib_C158');
    expect(DANCE_ASK('dance breakdance')).toBe('lib_C159');
    expect(DANCE_ASK('dance wave')).toBe('lib_C157');
  });

  it('a plain dance ask keeps the old generic first choice', () => {
    const plain = DANCE_ASK('跳舞吧');
    expect(['lib_C61', 'lib_C03', 'lib_C113', 'lib_C114', 'lib_C118', 'lib_C125']).toContain(plain);
    expect(plain).not.toBe('lib_C160');
  });
});

describe('Shapeweld C160 Bashful is an idle, not a dance', () => {
  it('shy / embarrassed wording picks the bashful stand', () => {
    expect(resolveChatAutoIdle({ assistantText: "I'm a little shy and embarrassed." })).toBe('lib_C160');
    expect(resolveChatAutoIdle({ assistantText: '我有点害羞。' })).toBe('lib_C160');
    // 怕醜 must not be eaten by the /怕/ (afraid) branch.
    expect(resolveChatAutoIdle({ assistantText: '講到呢啲我有啲怕醜。' })).toBe('lib_C160');
  });

  it('is never selected by a song→dance/music ask', () => {
    for (const style of ['latin samba', 'mid-tempo wave', 'breakbeat street', 'hype breakdance', 'upbeat dance', 'soft ballad']) {
      const profile = resolvePerfMotion({ id: 'dance-z', kind: 'dance', style });
      expect(profile.preferredClipIds).not.toContain('lib_C160');
    }
    expect(DANCE_ASK('dance breakdance')).not.toBe('lib_C160');
  });
});

describe('Shapeweld foot planting', () => {
  it('dance bodies free the hips/legs, bashful stays planted', () => {
    for (const id of ['lib_C156', 'lib_C157', 'lib_C158', 'lib_C159']) {
      expect(clipFreesFeet(id)).toBe(true);
    }
    // A quiet bashful stand must keep both soles on the floor.
    expect(clipFreesFeet('lib_C160')).toBe(false);
  });
});

describe('the older asserted first choices are unchanged', () => {
  it('soft ballad still leads C112 / lib_C112', () => {
    const p = resolvePerfMotion({ id: 'sing-f-choir', kind: 'song', style: 'soft ballad' });
    expect(p.tag).toBe('C112');
    expect(p.preferredClipIds[0]).toBe('lib_C112');
  });

  it('upbeat / disco / generic dance keep their tags', () => {
    const upbeat = resolvePerfMotion({ id: 'dance-silent-dance-floor', kind: 'dance', style: 'upbeat dance' });
    expect(upbeat.tag).toBe('C114');
    expect(upbeat.preferredClipIds[0]).toBe('lib_C03');

    const disco = resolvePerfMotion({ id: 'dance-8bit-disco', kind: 'dance', style: 'upbeat dance' });
    expect(disco.tag).toBe('C116');
    expect(disco.preferredClipIds[0]).toBe('lib_C116');

    const generic = resolvePerfMotion({ id: 'dance-happy-loop', kind: 'dance', style: 'mystery groove' });
    expect(generic.tag).toBe('C61');
    expect(generic.preferredClipIds[0]).toBe('lib_C61');
  });

  it('chill and soft-ballad song paths still exist unchanged', () => {
    expect(motionTagFor('chill', 'dance')).toBe('C112');
    expect(motionTagFor('soft ballad', 'song')).toBe('C112');
  });
});
