// Poke voice uses the pinned chat voice (speak + voicePickFor). Optional zone
// SFX queues under Voice replies. No parallel feedUtterance / history.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));

function read(rel: string): string {
  return readFileSync(path.join(here, rel), 'utf8');
}

describe('poke pinned voice — no history double', () => {
  it('ChatPanel poke effect only calls playPokeBurst with lang', () => {
    const page = read('../app/chat/page.tsx');
    expect(page).toContain("playPokeBurst(character.id, prefs.lang, zone || 'torso', nextCount");
    const panel = read('../components/ChatPanel.tsx');
    const pokeBlock = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    expect(pokeBlock).not.toContain('playPokeBurst');
    expect(pokeBlock).not.toContain('feedUtterance');
    expect(pokeBlock).not.toContain('notifySpeaking');
    expect(pokeBlock).not.toMatch(/\bspeak\s*\(/);
    expect(pokeBlock).not.toMatch(/\bsayLocal\s*\(/);
    expect(pokeBlock).not.toMatch(/pokeReactionLine|pokeSectionPlaceholderLine/);
    expect(pokeBlock).not.toContain('setHistory');
  });

  it('hand-hold is poke SFX only — no speech path in the grab itself', () => {
    const page = read('../app/chat/page.tsx');
    expect(page).toContain("playPokeBurst(character.id, prefs.lang, 'hand'");
    expect(page).toContain('allowSpeech: false');
    const panel = read('../components/ChatPanel.tsx');
    const handBlock = panel.slice(
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
      panel.indexOf('const lastHandDragRef = useRef(handDragCount)'),
    );
    expect(handBlock).not.toContain('playPokeBurst');
    expect(handBlock).not.toMatch(/\bsayLocal\s*\(/);
    expect(handBlock).not.toMatch(/\bspeak\s*\(/);
    expect(handBlock).not.toContain('handHoldShyLine');
    expect(handBlock).not.toContain('HAND_HOLD_SHY');
    expect(handBlock).not.toContain('handHoldDragCountRef');
    expect(handBlock).not.toContain('handHoldShySpokeRef');
    expect(handBlock).not.toContain('pickCharacterInteraction');
    expect(handBlock).not.toMatch(/localStorage|sessionStorage/);
  });

  it('a hand DRAG speaks the shy line — owner 2026-12-07 reversal', () => {
    const panel = read('../components/ChatPanel.tsx');
    const dragBlock = panel.slice(
      panel.indexOf('const lastHandDragRef = useRef(handDragCount)'),
      panel.indexOf('// Quiet-period BODY motion'),
    );
    // Owner: "if drag the hand, say something showing the character is shy,
    // very shy". The 2026-12-06 SFX-only decision covered the grab/poke; a
    // deliberate drag now has its own escalating spoken reaction.
    expect(dragBlock).toContain('advanceShyHandDrag');
    expect(dragBlock).toContain('shyHandDragLine');
    expect(dragBlock).toContain('applyContentMood');
    expect(dragBlock).toMatch(/\bspeak\s*\(/);
    expect(dragBlock).toContain('mustBeHeard: true');
    // A deliberate gesture is NOT a poke: it must never join the 1-in-5 run.
    expect(dragBlock).not.toContain('shouldSpeakPokeResponse');
    expect(dragBlock).not.toContain('playPokeBurst');
  });

  it('a quick tap that lands on the hand stays SFX-only too', () => {
    const panel = read('../components/ChatPanel.tsx');
    const pokeBlock = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    // Owner 2026-12-06: a body poke is now cadence-gated for SPEECH only, but
    // the hand grab stays permanently SFX-only — it must never join the run.
    const page = read('../app/chat/page.tsx');
    expect(page).toContain("zone !== 'hand' && shouldSpeakPokeResponse(Date.now())");
    expect(page).toMatch(/allowSpeech:\s*speaks/);
    expect(pokeBlock).not.toContain('playPokeBurst');
  });

  it('the removed shy-hand-hold exports cannot be revived', () => {
    const lines = read('../lib/interaction-lines.ts');
    expect(lines).not.toContain('handHoldShyLine');
    expect(lines).not.toContain('HAND_HOLD_SHY');
    expect(lines).not.toContain('HAND_HOLD_SHY_SPEAK_AFTER');
    expect(lines).not.toContain('你點解攞住我隻手');

    const panel = read('../components/ChatPanel.tsx');
    expect(panel).not.toContain('handHoldShyLine');
    expect(panel).not.toContain('HAND_HOLD_SHY');
    expect(panel).not.toContain('handHoldDragCountRef');
  });

  it('playPokeBurst speaks with voice pin; SFX is optional under voice', () => {
    const voice = read('../lib/voice.ts');
    const burst = voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
    expect(burst).toContain('voiceOutputAllowed');
    expect(burst).toContain('pokeSpeechLine');
    expect(burst).toMatch(/\bspeak\s*\(/);
    expect(burst).toContain('recordedPokeClip');
    expect(burst).toContain('playPokeSfxPriority');
    expect(burst).not.toContain('feedUtterance');
  });

  it('a hand grab stays SFX-only even when she is idle', () => {
    const panel = read('../components/ChatPanel.tsx');
    const handBlock = panel.slice(
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
      panel.indexOf('// Body idle loop while quiet'),
    );
    expect(read('../app/chat/page.tsx')).toContain('allowSpeech: false');
    expect(handBlock).not.toContain('playPokeBurst');
  });
});