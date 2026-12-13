import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PORTRAIT_CENTER_SCALE, arcPose, compactCardBox, portraitCardBox, portraitTop } from '../components/ArcFan';
import { BIGHEAD_IDS, bigheadPath } from '../lib/bighead';
import { RETIRED_CAST_IDS } from '../lib/castNo';
import { CHARACTERS, LANGS, STRINGS } from '../lib/prefs';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => fs.readFileSync(path.resolve(here, rel), 'utf8');

describe('selection layout', () => {
  const board = read('../components/SelectionBoard.tsx');
  const row = read('../components/HScrollRow.tsx');
  const css = read('../app/globals.css');
  const chat = read('../app/chat/page.tsx');

  it('centers the selection controls and the scroll track', () => {
    expect(board).toContain('mx-auto');
    expect(board).toContain('max-w-7xl');
    expect(board).toContain('items-center');
    expect(board).toContain('text-center');
    expect(board).toContain('justify-center');
    expect(row).toContain('justify-center');
    expect(row).toContain('min-w-full');
    expect(row).toContain('w-max');
    expect(row).toContain('flex-nowrap');
    expect(row).toContain('overflow-x-auto');
  });

  it('puts a shaded START label at the bottom of the board', () => {
    expect(STRINGS.confirmCta).toEqual({ en: 'START', yue: 'START', zh: 'START', ja: 'START' });
    expect(board).toContain("t(lang, 'confirmCta')");
    expect(board).not.toContain('{ name: character.name }');
    expect(board).toContain('ImportantButton');
    expect(board).toContain('variant="primary"');
    expect(board).toContain("t(lang, 'changeCta')");
    const start = board.indexOf('variant="primary"');
    const characters = board.indexOf('chooseCharacter');
    expect(start).toBeGreaterThan(characters);
  });

  it('keeps select on 2D cards and leaves the model load to chat', () => {
    expect(board).not.toContain('CompanionCanvas');
    expect(board).not.toContain('ModelPreview');
    expect(board).not.toContain('requestModelThumb');
    expect(board).toContain('ModelThumb');
    expect(board).toContain('SceneBackdrop');
    expect(board).toContain("router.push('/chat')");
    expect(board).not.toContain("'/gate/audio?next=/chat'");
    const flush = board.indexOf('flushLivePrefs()');
    const push = board.indexOf("router.push('/chat')");
    expect(flush).toBeGreaterThan(-1);
    expect(flush).toBeLessThan(push);
    expect(board).toContain('savePrefs(next)');
    expect(chat).toContain('CompanionCanvas');
    expect(read('../app/select/page.tsx')).not.toContain('CompanionCanvas');
    expect(read('../app/change/page.tsx')).not.toContain('CompanionCanvas');
  });

  it('grows the bighead fan into the stage the model used to fill', () => {
    const fan = read('../components/ArcFan.tsx');
    expect(fan).toContain('portraitCardBox');
    expect(fan).toContain('stageWidth');
    expect(fan).toContain('overflow-visible');
    expect(fan).toContain('box.height >= 96');
    expect(fan).toContain('box.width >= 96');
    expect(fan).toContain('showArrows');
    expect(fan).toContain("aria-label={t(lang, 'scrollLeft')}");
    expect(fan).toContain('orientationchange');
    expect(fan).toContain('role="group"');
    expect(fan).toContain('landscapeMax');
    expect(fan).toContain('PORTRAIT_CENTER_SCALE');
    expect(fan).not.toContain('h-[8.4rem]');
    expect(fan).not.toContain('sm:h-[11rem]');
    expect(board).toContain('flex-1');
    expect(board).toContain('text-base font-semibold');
    expect(board).toContain('sm:text-lg');
    expect(board).toContain('break-words');
    expect(board).not.toContain('truncate text-sm font-semibold');
    const roomy = portraitCardBox(480);
    const oldDesktop = { width: 123, height: 176 };
    const previousFan = { width: 289, height: 413 };
    expect(roomy.height).toBeGreaterThan(oldDesktop.height * 1.6);
    expect(roomy.width).toBeGreaterThan(oldDesktop.width * 1.6);
    expect(roomy.height).toBeGreaterThan(previousFan.height);
    expect(roomy.width).toBeGreaterThan(previousFan.width);
    expect(roomy.step).toBeGreaterThan(roomy.width * 0.45);
    expect(roomy.step).toBeLessThan(roomy.width);
    const phone = portraitCardBox(280);
    expect(phone.height).toBeGreaterThan(241);
    expect(phone.height).toBeLessThan(280);
    // t738: iPhone ~390 — without a width cap, tall stages made cards wider than the viewport.
    const iphone = portraitCardBox(700, 390);
    expect(iphone.width).toBeLessThanOrEqual(Math.round(390 * 0.72));
    expect(iphone.width).toBeLessThanOrEqual(390);
    expect(iphone.height).toBeLessThanOrEqual(Math.round(iphone.width / 0.88) + 1);
    // Landscape: leave slack for PORTRAIT_CENTER_SCALE + portraitTop (no top trim).
    const iphoneLand = portraitCardBox(390, 844);
    expect(iphoneLand.height).toBeLessThanOrEqual(Math.round(390 * 0.78));
    expect(iphoneLand.height).toBeGreaterThanOrEqual(120);
    expect(iphoneLand.width / iphoneLand.height).toBeCloseTo(0.88, 1);
    expect(portraitCardBox(900).height).toBeGreaterThan(520);
    expect(portraitCardBox(900).height).toBeLessThanOrEqual(640);
    const fitted = portraitCardBox(456);
    const overflow = (PORTRAIT_CENTER_SCALE - 1) / 2;
    expect(portraitTop(456, fitted.height)).toBeGreaterThanOrEqual(Math.ceil(fitted.height * overflow));
    expect(portraitTop(456, fitted.height) + fitted.height * (1 + overflow)).toBeLessThanOrEqual(456 + 1);
  });

  it('fans character and scene cards around a larger center portrait', () => {
    expect(board).toContain('ArcFan');
    expect(board).toContain('image={c.image}');
    expect(board).toContain('bighead={bigheadPath(c.id)}');
    expect(board).toContain('crop="face"');
    expect(board).not.toContain('requestModelThumb');
    expect(board).not.toContain('url={c.model}');
    const center = arcPose(0, 76);
    const left = arcPose(-2, 76);
    const right = arcPose(2, 76);
    expect(center.scale).toBeGreaterThan(left.scale);
    expect(center.z).toBeGreaterThan(left.z);
    expect(center.x).toBe(0);
    expect(left.rot).toBeLessThan(0);
    expect(right.rot).toBeGreaterThan(0);
    expect(left.x).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(0);
    expect(Math.abs(left.y)).toBeGreaterThan(0);
  });

  it('uses packed bighead stills and falls back when an id has none', () => {
    const dir = path.resolve(here, '../public/thumbs/bighead');
    const files = fs.readdirSync(dir).filter((name) => name.endsWith('_bighead.png'));
    expect(files).toHaveLength(BIGHEAD_IDS.length);
    for (const id of BIGHEAD_IDS) {
      expect(bigheadPath(id)).toBe(`/thumbs/bighead/${id}_bighead.png`);
      expect(files).toContain(`${id}_bighead.png`);
      // Retired ids keep their card file on purpose (nothing was deleted when
      // the owner removed characters 31 and 37 on 2026-12-13 — J-106).
      expect(
        CHARACTERS.some((c) => c.id === id) || RETIRED_CAST_IDS.includes(id),
        id,
      ).toBe(true);
    }
    // 39–46 (a112…a122) now have packed VRM bigheads; leftover roster still falls back.
    expect(read('../components/ModelThumb.tsx')).toContain('onError');
  });


  it('holds select+/change scene until prefsReady (no DEFAULT backdrop flash)', () => {
    const board = read('../components/SelectionBoard.tsx');
    expect(board).toContain("style={{ background: prefsReady ? background.css : '#0a0a0f' }}");
    expect(board).toContain('{prefsReady && (');
    expect(board).toContain('data-testid="selection-hero"');
    // Must not paint SceneBackdrop before prefs sync.
    const heroIdx = board.indexOf('data-testid="selection-hero"');
    const gateIdx = board.lastIndexOf('{prefsReady && (', heroIdx);
    expect(gateIdx).toBeGreaterThan(-1);
    expect(gateIdx).toBeLessThan(heroIdx);
  });

  it('holds MuteButton until prefsReady (no DEFAULT_PREFS lang aria flash)', () => {
    const board = read('../components/SelectionBoard.tsx');
    expect(board).toContain('data-testid="selection-mute"');
    expect(board).toContain('{prefsReady && (');
    const muteIdx = board.indexOf('data-testid="selection-mute"');
    const gateIdx = board.lastIndexOf('{prefsReady && (', muteIdx);
    expect(gateIdx).toBeGreaterThan(-1);
    expect(muteIdx).toBeGreaterThan(gateIdx);
    expect(board).toContain('<MuteButton lang={lang}');
  });

  it('holds chat SceneBackdrop until bootReady (no DEFAULT scene flash)', () => {
    const chat = read('../app/chat/page.tsx');
    expect(chat).toContain("style={{ background: bootReady ? background.css : '#0a0a0f' }}");
    expect(chat).toContain('{bootReady && <SceneBackdrop background={background} />}');
    expect(chat).not.toMatch(/\n\s*<SceneBackdrop background=\{background\} \/>\s*\n\s*\{bootReady && \(/);
  });

  it('holds chat boot until localStorage sync (no DEFAULT flash)', () => {
    const chat = read('../app/chat/page.tsx');
    expect(chat).toContain('prefsReady');
    expect(chat).toContain('const bootReady = prefsReady');
    expect(chat).toContain('{bootReady && (');
    expect(chat).toContain('{bootReady && <ChatPanel');
    expect(chat).toContain("bootReady ? '' : 'opacity-0'");
    expect(chat).not.toContain('IdlePickRails');
    expect(chat).toContain('onAutoIdle');
  });

  it('the selection board never filters the cast by kidSafe (adult-only)', () => {
    // r2026-11-08 — the kidSafe filter existed only for Kid Mode, which is
    // retired. The board must now show the whole roster and every scene, both
    // on /select and on the /change draft, so no pick silently disappears.
    expect(board).toContain("mode: 'start' | 'change'");
    expect(board).not.toContain('kidSafe');
    expect(board).not.toContain('KID_CHARACTER');
    expect(board).not.toContain('const scenes = live.kidMode');
    expect(board).toContain('const scenes = BACKGROUNDS;');
    expect(board).not.toContain('{live.kidMode && <span');
    expect(board).not.toContain("kidMode={!!live.kidMode}");
    expect(board).not.toContain('onKidMode=');
  });

  it('keeps the old IdlePickRails grid out of chat; the room uses numbered rails', () => {
    expect(board).not.toContain("import IdlePickRails from './IdlePickRails'");
    expect(board).not.toContain('<IdlePickRails');
    expect(chat).not.toContain('IdlePickRails');
    expect(chat).toContain('resolveChatAutoIdle');
    // Owner 2026-11-30: the trigger is two narrow in-room rails, not a grid or
    // a sheet over the character.
    expect(chat).toContain('<ChatIdlePokeRails');
    const rails = read('../components/IdlePickRails.tsx');
    expect(rails).toContain('idle-rail-grid');
  });

  it('puts mode + cast-gender filter at the top of the selection board', () => {
    const board = read('../components/SelectionBoard.tsx');
    expect(board).toContain("import SelectTopBars");
    expect(board).toContain('<SelectTopBars');
    expect(board).not.toContain('onKidMode');
    expect(board).not.toContain('setKidMode');
    expect(board).toContain('onCastGender={applyCastGender}');
    expect(board).toContain('castGender');
    const top = board.indexOf('<SelectTopBars');
    expect(top).toBeGreaterThan(-1);
    const bars = read('../components/SelectTopBars.tsx');
    expect(bars).toContain('select-mode-chat');
    expect(bars).toContain('select-mode-story');
    expect(bars).not.toContain('select-mode-kid');
    expect(bars).not.toContain('kidMode');
    expect(bars).toContain('select-cast-gender-all');
    expect(bars).toContain('select-cast-gender-male');
    expect(bars).toContain('select-cast-gender-female');
    expect(bars).toContain('settingsMode');
    expect(bars).not.toContain('yourGender');
    expect(bars).not.toContain('select-gender-${g}');
    expect(bars).not.toContain("router.push('/story')");
  });

  it('select top bars keep Chat/Story mode chips without kid control', () => {
    const bars = read('../components/SelectTopBars.tsx');
    expect(bars).toContain('select-mode-chat');
    expect(bars).toContain('select-mode-story');
    expect(bars).not.toContain('select-mode-kid');
    expect(bars).not.toContain('prefsReady');
    expect(bars).toContain('role="group"');
    expect(bars).toContain("aria-label={t(lang, 'settingsMode')}");
    expect(bars).toContain("aria-label={t(lang, 'chooseCharacter')}");
    expect(bars).not.toContain('loadProfile');
    expect(bars).not.toContain('genderReady');
  });

  it('keeps language cards in the character style, smaller than scenes', () => {
    expect(LANGS.map((l) => l.id)).toEqual(['yue', 'zh', 'ja', 'en']);
    for (const lang of LANGS) {
      expect(lang.glyph.length).toBeGreaterThan(0);
      expect(lang.mark.length).toBeGreaterThan(0);
      expect(lang.accent.startsWith('#')).toBe(true);
    }
    expect(board).not.toContain('HScrollRow');
    expect(board).not.toContain('rounded-full px-3');
    expect(board).toContain("ariaLabel={t(lang, 'chooseLanguage')}");
    expect(board).toContain('size="compact"');
    expect(board.split('size="portrait"').length - 1).toBe(1);
    expect(board).toContain('size="scene"');
    // Mon: one scroll container for the whole board, so the character stage
    // has a definite height (no flex-1 against the page scroller).
    expect(board.match(/relative mx-auto[^"]*h-\[clamp\(/g)).toHaveLength(1);
    expect(board).not.toMatch(/relative mx-auto[^"]*flex-1/);
    expect(board).toContain('<LangCardFace');
    expect(board).toContain('compact');
    expect(board).toContain('pick({ lang: id })');
    const characters = board.indexOf("ariaLabel={t(lang, 'chooseCharacter')}");
    const scenes = board.indexOf("ariaLabel={t(lang, 'chooseBackground')}");
    const languages = board.indexOf("ariaLabel={t(lang, 'chooseLanguage')}");
    const voices = board.indexOf('<TtsVoiceRow');
    const reactions = board.indexOf('<EmotionClipRow');
    const start = board.indexOf('variant="primary"');
    expect(characters).toBeGreaterThan(-1);
    expect(characters).toBeLessThan(scenes);
    expect(scenes).toBeLessThan(languages);
    expect(languages).toBeLessThan(voices);
    expect(voices).toBeLessThan(reactions);
    expect(reactions).toBeLessThan(start);
    expect(board).toContain('gender={character.gender}');
    expect(board).not.toContain('CompanionCanvas');
    const reactionsFile = read('../components/EmotionClipRow.tsx');
    expect(reactionsFile).toContain('CMA_REACTION_GALLERY');
    expect(reactionsFile).toContain('data-testid="emotion-clip-row"');
    expect(reactionsFile).not.toContain('CompanionCanvas');
    expect(reactionsFile).not.toContain('speakEdge');
    const fan = read('../components/ArcFan.tsx');
    expect(fan).toContain('h-[3.4rem] w-[5.2rem]');
    expect(fan).toContain('sm:h-[3.8rem] sm:w-[6rem]');
    expect(fan).toContain('h-[4.4rem]');
    const langCard = compactCardBox();
    const halfCharacter = portraitCardBox(320).height / 2;
    expect(langCard.height).toBeLessThanOrEqual(halfCharacter);
    expect(langCard.height).toBeLessThan(3.4 * 16);
    expect(langCard.width).toBeGreaterThan(langCard.height);
    expect(portraitCardBox(480).height).toBeGreaterThan(langCard.height * 2);
    const selectors = read('../components/selectors.tsx');
    expect(selectors).toContain('export function LangCardFace');
    expect(selectors).toContain('ui-card');
    expect(selectors).toContain('fx-press');
    expect(selectors).toContain('rounded-2xl');
    expect(selectors).toContain('aspect-[6/8.4]');
    expect(selectors).not.toContain('rounded-full px-4');
    const row = read('../components/TtsVoiceRow.tsx');
    // TtsVoiceRow is the unboxed right-side voice rail (owner 2026-12-08). It
    // still renders the engine-audited distinct buttons from the raw registry.
    expect(row).toContain('distinctHostedButtons');
    expect(row).toContain('companionGender');
    expect(row).toContain('button.n');
    expect(row).toContain('distinctHostedButtons(lang, relayUp)');
    expect(row).toContain('selectAndAuditionVoice');
    expect(row).toContain('text-[11px]');
    expect(row).toContain('rounded-lg');
    expect(row).toContain('VOICE_RAIL_WIDTH');
    expect(row).not.toContain('ArcFan');
    // The rail sits in a reserved gutter instead of shrinking the cards away.
    expect(board).toContain('VOICE_RAIL_GUTTER');
    expect(board).toContain('playVoiceGreeting');
    expect(board).not.toContain('stopSpeaking');
    expect(board).not.toContain('CompanionCanvas');
  });

  it('gives selection controls a press flash and a short route transition', () => {
    expect(board).toContain('ImportantButton');
    expect(css).toContain('.important-btn:active');
    expect(css).toContain(".important-btn[data-pressed='true']");
    expect(board).toContain('fx-select-in');
    expect(board).toContain('fx-select-out');
    expect(css).toContain('@keyframes fx-ripple');
    expect(css).toContain('@keyframes fx-select-in');
    expect(css).toContain('@keyframes fx-select-out');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain('.fx-select .fx-press:active');
    expect(css).toContain('scale(0.98)');
    expect(chat).toContain('fx-select-in');
    expect(chat).toContain('fx-select-out');
  });
  it('keeps the minigame picker inside the viewport on phones', () => {
    const picker = read('../components/MiniGamePicker.tsx');
    expect(picker).toContain('max-w-[100vw]');
    expect(picker).toContain('overflow-x-hidden');
    expect(picker).toContain('max-w-full');
  });

});
