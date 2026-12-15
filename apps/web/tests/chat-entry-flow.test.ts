import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildOpenCheerLine,
  openPhaseTopicAsk,
} from '../lib/open-phase';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

describe('chat entry open order', () => {
  it('composes one short persona intro (no name stack, no topic ask)', () => {
    // J-157: enter cheer is the intro alone — stacking made startup too long.
    const line = buildOpenCheerLine('en', {
      nameHello: 'Good evening, Alex',
      personaIntro: "Hi, I'm Nova! I like stars.",
      topicAsk: openPhaseTopicAsk('en'),
    });
    expect(line.toLowerCase()).not.toContain('alex');
    expect(line).toMatch(/nova|stars/i);
    expect(line).not.toMatch(/\?/);
    expect(line.toLowerCase()).not.toMatch(/talk about/);
  });

  it('ChatPanel does not bolt openPhaseTopicAsk onto enter cheer', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).not.toMatch(/openPhaseTopicAsk/);
  });

  it('ChatPanel uses persona intro and one-ability reminders, not open-phase weather fetch', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain('voiceOpening');
    expect(chat).toContain('buildOpenCheerLine');
    expect(chat).toContain('nextSkillOffer');
    expect(chat).toContain('pickShowcaseOffer');
    expect(chat).not.toMatch(/openPhaseWeatherAsk\(lang\)/);
    expect(chat).not.toMatch(/openPhaseNewsAsk\(lang\)/);
    expect(chat).toContain('userUndecided');
  });
});
