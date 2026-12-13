// J-110 (2026-12-13): every cast member shows one ordinary Japanese name.
//
// This test is the guard, not a preference. It pins:
//   • every roster id resolves to a display name (never the archived asset name)
//   • J-108's 89 reserved ids are already named (library-id / numeric-stem keys)
//   • kanji, kana and romaji are unique, and given names do not cross genders
//   • no name recreates a real public figure on the deny list below
//   • surname repetition stays at 2
//   • NAME_FORMAT can be flipped without touching the table
//
// The deny list is intentionally literal and lives here so a future agent
// cannot quietly add 木村拓哉 and still pass.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAST_JAPANESE_NAMES,
  CAST_JAPANESE_NAME_IDS,
  NAME_FORMAT,
  archivedNameFor,
  castNameFor,
  displayNameFor,
  personaFor,
  speechNameFor,
  taglineFor,
  type CastNameFormat,
} from '../lib/cast-japanese-names';
import { CAST_LIBRARY_CARDS } from '../lib/cast-library';

const here = path.dirname(fileURLToPath(import.meta.url));
const roster = JSON.parse(
  fs.readFileSync(path.resolve(here, '../lib/want-roster.json'), 'utf8'),
) as {
  characters: {
    id: string;
    libraryId: string;
    name: string;
    gender: 'female' | 'male';
    castNo?: number;
    retired?: boolean;
  }[];
};

/** Real-world names that must never be emitted, family+given with no space. */
const DENY_FULL = [
  // politicians / imperial / sensitive
  '安倍晋三', '安倍', '菅義偉', '麻生太郎', '小泉純一郎', '鳩山由紀夫', '野田佳彦',
  '岸田文雄', '石破茂', '石原慎太郎', '靖国', '明仁', '徳仁', '文仁', '悠仁',
  '美智子', '雅子', '紀子', '愛子', '佳子', '眞子', '清子', '厚子',
  // idols / actors
  '木村拓哉', '松本潤', '二宮和也', '櫻井翔', '大野智', '相葉雅紀', '新垣結衣',
  '石原さとみ', '綾瀬はるか', '長澤まさみ', '広末涼子', '沢尻エリカ', '深田恭子',
  '有村架純', '本田翼', '北川景子', '榮倉奈々', '宮崎あおい', '堀北真希',
  '戸田恵梨香', '川口春奈', '芦田愛菜', '橋本環奈', '指原莉乃', '白石麻衣',
  '生田絵梨花', '齋藤飛鳥', '小嶋陽菜', '篠田麻里子', '前田敦子', '大島優子',
  '菅田将暉', '永野芽郁', '山崎賢人', '吉沢亮', '佐藤健', '松坂桃李',
  '岡田将生', '高橋一生', '竹内涼真', '横浜流星', '新田真剣佑', '菅野美穂',
  '堺雅人', '阿部寛', '大泉洋', '香取慎吾', '草彅剛', '稲垣吾郎', '中居正広',
  '東山紀之', '堂本光一', '堂本剛', '滝沢秀明', '山下智久', '亀梨和也',
  '赤西仁', '錦戸亮', '手越祐也', '増田貴久', '加藤シゲアキ', '小山慶一郎',
  '山田涼介', '山田孝之', '山口達也', '田中樹', '渡辺翔太', '山崎賢人',
  // musicians / bands
  '宇多田ヒカル', '安室奈美恵', '浜崎あゆみ', '中島美嘉', '幸田来未', '大塚愛',
  '井上陽水', '桑田佳祐', '桜井和寿', '星野源', '米津玄師', 'あいみょん',
  '松田聖子', '工藤静香', '中森明菜', '山口百恵', '菊池桃子', '今井美樹',
  '坂井泉水', '大黒摩季', '相川七瀬', '華原朋美', '西野カナ', '青山テルマ',
  '木村カエラ', '竹内まりや', '松任谷由実',
  // athletes
  '大谷翔平', '羽生結弦', '鈴木一朗', '松井秀喜', '浅田真央', '高橋尚子',
  '内村航平', '錦織圭', '本田圭佑', '香川真司', '長友佑都', '三笘薫',
  '久保建英', '遠藤航', '吉田麻也', '杉山愛',
  // creators / fictional icons
  '宮崎駿', '新海誠', '庵野秀明', '手塚治虫', '鳥山明', '尾田栄一郎',
  '岸本斉史', '諫山創', '藤子不二雄', '青山剛昌', '高橋留美子', '村上春樹',
  '芥川龍之介', '太宰治', '夏目漱石', '初音ミク', 'ピコ太郎', 'ドラえもん',
  'アンパンマン', '竈門炭治郎', '煉獄杏寿郎', '虎杖悠仁', '五条悟', '坂田銀時',
  '江戸川コナン', '野比のび太', '孫悟空', 'ルフィ', 'ナルト', 'サトシ',
  'セーラームーン',
  // ordinary parts that would recreate a different public figure
  '井上真央', '後藤真希', '小川彩', '小林涼子', '中山美穂', '竹内結子',
  '長谷川京子', '加藤愛', '森泉', '石川小百合', '坂本冬美', '小林幸子',
  '鈴木保奈美', '石田ゆり子', '吉田羊', '佐々木希', '高橋南', '山本彩',
  '山本美月', '渡辺直美', '鈴木奈々', '宮崎葵', '吉田麻矢',
];

/** Given names that are, on their own, unmistakably one person. */
const DENY_GIVEN = [
  '拓哉', '翔平', '結弦', '環奈', '一朗', '秀喜', '尚子', '涼真', '賢人',
  '真剣佑', '将暉', '一生', '流星', '雅人', '玄師', '晋三', '義偉', '太郎',
];

const FORBIDDEN_SURNAMES = ['安倍', '菅', '麻生', '小泉', '鳩山', '野田', '岸田', '石破', '石原', '靖国'];

const norm = (s: string) => s.replace(/[\s\u3000]/g, '');
const parts = (s: string) => s.split(' ');
const surnames = () => new Set(CAST_JAPANESE_NAME_IDS.map((id) => parts(CAST_JAPANESE_NAMES[id]!.kanji)[0]!));
const givens = (gender: 'm' | 'f') =>
  CAST_JAPANESE_NAME_IDS
    .map((id) => CAST_JAPANESE_NAMES[id]!)
    .filter((n) => n.gender === gender)
    .map((n) => parts(n.kanji)[1]!);

describe('cast Japanese display names (J-110)', () => {
  it('names every roster id without destroying the archived source name', () => {
    expect(roster.characters.length).toBeGreaterThanOrEqual(96);
    for (const row of roster.characters) {
      const name = castNameFor(row.id);
      expect(name, `${row.id} has no display name`).toBeTruthy();
      expect(displayNameFor(row.id).length, row.id).toBeGreaterThan(0);
      // The front end never prints the asset-pack name.
      expect(displayNameFor(row.id), `${row.id} still shows the archive name`).not.toBe(row.name);
      // ...but the archive is still intact and still readable for reference.
      expect(row.name.length, row.id).toBeGreaterThan(0);
      expect(archivedNameFor({ id: row.id, name: row.name })).toBe(row.name);
      // Gender is copied from the roster, never guessed.
      expect(name!.gender, `${row.id} gender`).toBe(row.gender === 'male' ? 'm' : 'f');
    }
  });

  it('covers every roster id and keeps the extra reservations merge-safe (190 total)', () => {
    // 184 roster rows after J-108 (incl. retired catalog rows + 88 new cast)
    // + the two 2D faces + 3 /cast gallery-only cards + unused reservations.
    expect(CAST_JAPANESE_NAME_IDS.length).toBe(190);
    const inRoster = new Set(roster.characters.map((r) => r.id));
    const extra = CAST_JAPANESE_NAME_IDS.filter((id) => !inRoster.has(id));
    // An unused entry is harmless (the brief says so); a missing one is a bug,
    // and the first test above proves no roster row is missing.
    const FACES = new Set(['mira-face', 'pixel-face']);
    for (const id of extra) {
      const entry = CAST_JAPANESE_NAMES[id]!;
      expect(entry.libraryId || FACES.has(id), `${id} extra entry is not merge-safe`).toBeTruthy();
    }
    expect(displayNameFor('mira-face')).toBe(CAST_JAPANESE_NAMES['mira-face']!.kanji);
    expect(displayNameFor('pixel-face')).toBe(CAST_JAPANESE_NAMES['pixel-face']!.kanji);
    expect(displayNameFor('mira-face')).not.toBe('Mira');
    expect(displayNameFor('pixel-face')).not.toBe('Pixel');
  });

  it('names every /cast artwork card, including the 3 that are gallery-only', () => {
    expect(CAST_LIBRARY_CARDS.length).toBe(89);
    for (const card of CAST_LIBRARY_CARDS) {
      const shown = displayNameFor({ id: card.id, libraryId: card.id });
      expect(shown, card.id).toBeTruthy();
      expect(shown, card.id).not.toBe(card.id);
      expect(shown, card.id).not.toBe(card.name);
    }
  });

  it('survives a J-108 id-slug change through the libraryId / numeric stem', () => {
    for (const [id, name] of Object.entries(CAST_JAPANESE_NAMES)) {
      if (!name.libraryId) continue;
      const num = name.libraryId.slice(1);
      // Same library number, a different slug (what a J-108 merge may produce).
      expect(displayNameFor(`a${num}-renamed-by-j108`), name.libraryId).toBe(name.kanji);
      expect(displayNameFor({ id: `a${num}-renamed`, libraryId: name.libraryId })).toBe(name.kanji);
    }
  });

  it('has unique kanji, kana and romaji names', () => {
    const kanji = new Set<string>();
    const kana = new Set<string>();
    const romaji = new Set<string>();
    for (const [id, name] of Object.entries(CAST_JAPANESE_NAMES)) {
      const k = norm(name.kanji);
      const ka = name.kana;
      const r = name.romaji.toLowerCase();
      expect(kanji.has(k), `${id} duplicates kanji ${name.kanji}`).toBe(false);
      expect(kana.has(ka), `${id} duplicates kana ${name.kana}`).toBe(false);
      expect(romaji.has(r), `${id} duplicates romaji ${name.romaji}`).toBe(false);
      kanji.add(k);
      kana.add(ka);
      romaji.add(r);
    }
  });

  it('has unique given names per gender and never mixes them', () => {
    for (const gender of ['m', 'f'] as const) {
      const seenKanji = new Set<string>();
      const seenKana = new Set<string>();
      for (const id of CAST_JAPANESE_NAME_IDS) {
        const name = CAST_JAPANESE_NAMES[id]!;
        if (name.gender !== gender) continue;
        const [givenKanji] = [parts(name.kanji)[1]!];
        const givenKana = parts(name.kana)[1]!;
        expect(seenKanji.has(givenKanji), `${id} repeats given ${givenKanji}`).toBe(false);
        expect(seenKana.has(givenKana), `${id} repeats given kana ${givenKana}`).toBe(false);
        seenKanji.add(givenKanji);
        seenKana.add(givenKana);
      }
    }
    const male = new Set(givens('m'));
    const female = new Set(givens('f'));
    for (const g of male) expect(female.has(g), `${g} used by both genders`).toBe(false);
  });

  it('keeps one surname family to at most 2 cards', () => {
    const counts = new Map<string, number>();
    for (const id of CAST_JAPANESE_NAME_IDS) {
      const s = parts(CAST_JAPANESE_NAMES[id]!.kanji)[0]!;
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    expect(counts.size).toBeGreaterThanOrEqual(80);
    for (const [surname, count] of counts) {
      expect(count, `${surname} appears ${count} times`).toBeLessThanOrEqual(2);
    }
  });

  it('matches no famous-person or political name on the deny list', () => {
    const deny = new Set(DENY_FULL.map(norm));
    const denyGiven = new Set(DENY_GIVEN);
    for (const [id, name] of Object.entries(CAST_JAPANESE_NAMES)) {
      const full = norm(name.kanji);
      expect(deny.has(full), `${id} is the real name ${name.kanji}`).toBe(false);
      expect(parts(name.kanji).length, id).toBe(2);
      const [surname, given] = parts(name.kanji) as [string, string];
      expect(denyGiven.has(given), `${id} uses the famous given name ${given}`).toBe(false);
      expect(FORBIDDEN_SURNAMES.includes(surname), `${id} uses the political surname ${surname}`).toBe(false);
      // The kana reading must not spell a denied person either.
      expect(deny.has(norm(name.kana))).toBe(false);
    }
  });

  it('uses real, read-aloud name shapes', () => {
    for (const [id, name] of Object.entries(CAST_JAPANESE_NAMES)) {
      const [surnameKanji, givenKanji] = parts(name.kanji) as [string, string];
      const [surnameKana, givenKana] = parts(name.kana) as [string, string];
      expect(name.kanji, id).toMatch(/^[\u4e00-\u9fff々]{1,4} [\u4e00-\u9fff々]{1,4}$/u);
      expect(name.kana, id).toMatch(/^[ぁ-ん]{1,8} [ぁ-ん]{1,8}$/u);
      expect(name.romaji, id).toMatch(/^[A-Z][a-zA-Z]+ [A-Z][a-zA-Z]+$/);
      // A reading is never shorter than its kanji and never wildly longer.
      for (const [k, r] of [[surnameKanji, surnameKana], [givenKanji, givenKana]] as const) {
        expect(r.length, `${id} ${k}/${r}`).toBeGreaterThanOrEqual(k.length);
        expect(r.length, `${id} ${k}/${r}`).toBeLessThanOrEqual(k.length + 3);
      }
    }
  });

  it('falls back to the archived roster name, never to undefined', () => {
    expect(castNameFor('no-such-character')).toBeUndefined();
    expect(displayNameFor('no-such-character')).toBe('no-such-character');
    expect(displayNameFor('')).toBe('');
    expect(displayNameFor(null)).toBe('');
    // A roster row that the table somehow misses resolves to its archived name.
    expect(archivedNameFor('a01-shino')).toBe('Shino');
    expect(CAST_JAPANESE_NAMES['a01-shino']!.kanji).not.toBe('Shino');
  });

  it('renders the card label from NAME_FORMAT, all three shapes', () => {
    expect(NAME_FORMAT).toBe('kanji-full');
    const formats: CastNameFormat[] = ['kanji-full', 'kanji-given', 'romaji'];
    for (const id of CAST_JAPANESE_NAME_IDS) {
      const name = CAST_JAPANESE_NAMES[id]!;
      expect(displayNameFor(id, 'kanji-full')).toBe(name.kanji);
      expect(displayNameFor(id, 'kanji-given')).toBe(parts(name.kanji)[1]);
      expect(displayNameFor(id, 'romaji')).toBe(name.romaji);
      expect(new Set(formats.map((f) => displayNameFor(id, f))).size).toBe(3);
    }
  });

  it('uses kana for Japanese speech and romaji for English', () => {
    for (const id of CAST_JAPANESE_NAME_IDS) {
      const name = CAST_JAPANESE_NAMES[id]!;
      expect(speechNameFor(id, 'ja')).toBe(name.kana);
      expect(speechNameFor(id, 'en')).toBe(name.romaji);
      expect(speechNameFor(id, 'yue')).toBe(name.kanji);
      expect(speechNameFor(id, 'zh')).toBe(name.kanji);
    }
  });

  it('swaps the archived name out of taglines and personas', () => {
    const character = {
      id: 'a239-towadapa-simpleswimsuit',
      name: 'Towadapa Simple Swimsuit',
      tagline: { en: 'Towadapa Simple Swimsuit — simple things, calm waves' },
      persona: 'You are Towadapa Simple Swimsuit: a wholesome companion.',
    };
    expect(taglineFor(character, 'en')).toBe(`${displayNameFor(character.id)} — simple things, calm waves`);
    expect(taglineFor(character, 'en')).not.toContain('Towadapa');
    expect(personaFor(character)).toContain(displayNameFor(character.id));
    expect(personaFor(character)).not.toContain('Towadapa Simple Swimsuit');
  });
});
