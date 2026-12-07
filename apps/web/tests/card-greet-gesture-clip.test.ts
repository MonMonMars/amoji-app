/**
 * PERMANENT LOCK — card greet / voice preview must NEVER play audible
 * insurance / gesture "robot" clips. Owner regression many times
 * (robot+female double, then robot-only forever).
 *
 * After #431 removed insurance the cards went fully silent when gTTS/Edge
 * failed. The device voice is now allowed as the TERMINAL hop only (it runs
 * after both network tiers rejected, so it cannot overlap them); audible
 * insurance clips stay banned.
 *
 * CI MUST FAIL if audible insurance is reintroduced, or if synthSpeak can run
 * on card greet / preview while another tier is still in flight.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const voice = readFileSync(join(__dirname, '../lib/voice.ts'), 'utf8');
const clip = readFileSync(join(__dirname, '../lib/play-voice-clip.ts'), 'utf8');
const gtts = readFileSync(join(__dirname, '../lib/gtts.ts'), 'utf8');

function fnBody(name: string, nextName: string): string {
  const start = voice.indexOf(`export function ${name}`);
  const end = voice.indexOf(nextName, start);
  return voice.slice(start, end === -1 ? undefined : end);
}

describe('card greet — no audible insurance (permanent)', () => {
  it('playSilentUnblock is volume 0 (never a voiced robot unlock clip)', () => {
    const start = voice.indexOf('function playSilentUnblock');
    const body = voice.slice(start, voice.indexOf('function unlockAudio', start));
    expect(body).toMatch(/a\.volume\s*=\s*0\s*;/);
    expect(body).not.toMatch(/a\.volume\s*=\s*0\.[1-9]/);
    expect(body).not.toMatch(/a\.volume\s*=\s*[1-9]/);
    expect(body).toMatch(/DO NOT reintroduce audible insurance/);
  });

  it('playVoiceGreeting never arms insurance / playGestureClipSync / greeting clipFile', () => {
    const body = fnBody('playVoiceGreeting', 'export function previewLibraryClip');
    expect(body).toMatch(/DO NOT reintroduce audible insurance/);
    expect(body).not.toContain('playGestureClipSync');
    expect(body).not.toContain('insuranceKind');
    expect(body).not.toContain('insuranceFile');
    expect(body).not.toContain('insuranceArmed');
    expect(body).not.toContain('startInsurance');
    expect(body).not.toContain('saveWithInsuranceThenMaybeSynth');
    expect(body).not.toContain('CARD_GREET_INSURANCE');
    // Device voice is the terminal hop only — not primary, and never while
    // the MP3 tier is still pending.
    expect(body).toContain('const auditionSynth');
    expect(body).toMatch(/const auditionSynth = \(tag: string\): void => \{[\s\S]*?if \(stale\(\) \|\| spokenBy\) return;/);
    expect(body).not.toContain('skip synth robot');
    expect(body).not.toMatch(/clipFile\s*\(\s*lang\s*,/);
    expect(body).not.toContain('nextGreetingKind()');
    expect(body).not.toContain('greetingText(');
    expect(body).not.toMatch(/setTimeout\([\s\S]*?stopVoiceClip\(\)[\s\S]*?,\s*220\)/);
  });

  it('playVoiceGreeting prefers gTTS/Edge; device voice only after both fail', () => {
    const body = fnBody('playVoiceGreeting', 'export function previewLibraryClip');
    expect(body).toContain('speakGtts(');
    // Helper may be declared before speakGtts; calls must still refuse while pending.
    expect(body).toMatch(/const runSynthAudition = \(tag: string\) => \{[\s\S]*?if \(spokenBy \|\| gttsPending\) return;/);
    expect(body).toContain('greeting neural retry');
    expect(body).not.toContain('skip synth robot');
    expect(body).toContain('resetEdgeHealth');
    // Synth may only be reached from the fallbacks, never the primary path.
    expect(body).not.toMatch(/const runSynthAudition = \(tag: string\) => \{[\s\S]{0,80}?synthSpeak\(/);
    expect(body).toContain('auditionSynth(tag)');
    expect(body).toMatch(/if \(gttsPending\)/);
    expect(body).toMatch(/edgeGrace = setTimeout\([\s\S]*?if \(spokenBy \|\| gttsPending\) return;[\s\S]*?runSynthAudition/);
    expect(body).toMatch(/greeting gtts failed[\s\S]*runSynthAudition\('greeting fallback'\)/);
    // Edge claimed-then-died must clear so neural retry can restore audio.
    expect(body).toMatch(/if \(spokenBy === 'edge'\) \{\s*spokenBy = null;\s*claim\.release\('edge'\);/);
    expect(body).toContain('greeting edge claim-then-die');
    expect(body).toContain('greeting gtts canceled salvage');
    expect(body).not.toMatch(/greetEdgeOpts[\s\S]*?onPlaying[\s\S]*?haltSynthQueue\(\)/);
  });

  it('previewVoiceChoice never arms insurance / playGestureClipSync', () => {
    const body = fnBody('previewVoiceChoice', 'export function previewOsVoice');
    expect(body).toMatch(/DO NOT reintroduce audible insurance/);
    expect(body).not.toContain('playGestureClipSync');
    expect(body).not.toContain('insuranceKind');
    expect(body).not.toContain('insuranceFile');
    expect(body).not.toContain('startInsurance');
    expect(body).not.toContain('saveWithInsuranceThenMaybeSynth');
    expect(body).not.toContain('CARD_GREET_INSURANCE');
    expect(body).toContain('preview neural retry');
    expect(body).not.toContain('skip synth robot');
    expect(body).toContain('const auditionSynth');
    expect(body).not.toMatch(/const runSynthAudition = \(tag: string\) => \{[\s\S]{0,80}?synthSpeak\(/);
    expect(body).not.toMatch(/clipFile\s*\(\s*locale\s*,/);
    expect(body).not.toContain('nextGreetingKind()');
    expect(body).not.toMatch(/setTimeout\([\s\S]*?stopVoiceClip\(\)[\s\S]*?,\s*220\)/);
    expect(body).toMatch(/if \(spokenBy \|\| gttsPending\) return/);
    expect(body).toContain('resetEdgeHealth');
  });

  it('voice.ts does not import playGestureClipSync (hard-disabled for greets)', () => {
    expect(voice).not.toMatch(/import\s*\{[^}]*playGestureClipSync[^}]*\}\s*from\s*['\"]\.\/play-voice-clip['\"]/);
    expect(voice).not.toContain('playGestureClipSync(');
  });

  it('play-voice-clip documents the permanent ban', () => {
    expect(clip).toContain('DO NOT reintroduce audible insurance');
    expect(clip).toContain('export function playGestureClipSync');
  });

  it('gtts neural path remains available for greets', () => {
    expect(gtts).toMatch(/export function speakGtts/);
  });

  it('gtts defaults to gesture-safe start; chat may opt into pin-before-play', () => {
    expect(gtts).toContain('startHtmlAudioOnDefaultSpeakers');
    expect(gtts).toContain('pinSinkBeforePlay');
    expect(gtts).toContain('htmlAudioStartMode');
  });

  it('card greet uses stopSpeakingForCardAudition (no stopGtts in the tap)', () => {
    const greetBody = fnBody('playVoiceGreeting', 'export function previewLibraryClip');
    const previewBody = fnBody('previewVoiceChoice', 'export function previewOsVoice');
    expect(voice).toContain('export function stopSpeakingForCardAudition');
    expect(greetBody).toContain('stopSpeakingForCardAudition()');
    expect(previewBody).toContain('stopSpeakingForCardAudition()');
    const helperStart = voice.indexOf('export function stopSpeakingForCardAudition');
    const helperEnd = voice.indexOf('export function speakThinkingFiller', helperStart);
    const helper = voice.slice(helperStart, helperEnd);
    expect(helper).not.toContain('stopGtts()');
    expect(helper).not.toContain('haltSynthQueue()');
    expect(helper).toContain('haltBrowserSynth()');
    expect(greetBody).not.toContain('primeSynthInGesture(true)');
    expect(previewBody).not.toContain('primeSynthInGesture(true)');
  });

  it('card greet uses unlockAudioForCardAudition (no forced silent unblock race)', () => {
    const greetBody = fnBody('playVoiceGreeting', 'export function previewLibraryClip');
    const previewBody = fnBody('previewVoiceChoice', 'export function previewOsVoice');
    expect(voice).toContain('export function unlockAudioForCardAudition');
    expect(greetBody).toContain('unlockAudioForCardAudition()');
    expect(previewBody).toContain('unlockAudioForCardAudition()');
    expect(greetBody).not.toMatch(/unlockAudio\(true\)[\s\S]*?stopSpeakingForCardAudition/);
  });

  it('gesture speakGtts defers HTMLAudio pause until after the gesture play()', () => {
    expect(gtts).toContain('beginGttsGestureLine');
    expect(gtts).toMatch(/opts\.gestureTap \? beginGttsGestureLine\(\) : \(stopGtts\(\), generation\)/);
    expect(gtts).toMatch(/beginGttsGestureLine[\s\S]*?queueMicrotask[\s\S]*?old\.pause\(\)/);
    expect(gtts).toMatch(/synchronous teardown left every card tap silent/);
  });

  it('gtts does not pinDefaultOutput inside onplay', () => {
    const playNext = gtts.slice(gtts.indexOf('const playNext = () => {'), gtts.indexOf('playNext();\n  });'));
    // r2026-12-07.380: iOS takes its element from the gesture-unlocked pool
    // (acquireTtsAudioElement) instead of a cold `new Audio`; Chrome still gets
    // `new Audio`. Either way the pin rule below is what this test guards.
    const create = Math.max(
      playNext.indexOf('const audio = new Audio'),
      playNext.indexOf('const audio = acquireTtsAudioElement'),
    );
    const onplay = playNext.indexOf('audio.onplay = () => {', create);
    expect(create).toBeGreaterThan(-1);
    expect(onplay).toBeGreaterThan(create);
    const onplayEnd = playNext.indexOf('};', onplay);
    expect(playNext.slice(onplay, onplayEnd)).not.toMatch(/pinDefaultOutput\(/);
    expect(playNext.slice(onplay, onplayEnd)).not.toMatch(/pinDefaultOutputAsync\(/);
    expect(playNext).toContain('startHtmlAudioOnDefaultSpeakers');
  });
});
