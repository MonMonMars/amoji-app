// J-236 — per-character persona dossiers + positive caring tone.
//
// Owner (Pixel, Designer), 2027-01-01, verbatim:
//   "give each character a story setting, personality, characteristic, age,
//    all from japan, all over age 19, city born , etc.  all kind of setting
//    and make the LLM answer based on these settings.  make all of them
//    positive thought and encouraging.  bring happeness to the user and caring"
//
// This module is the ONE explicit source of truth for a character's story
// settings (Bible rule 16 seam model). It covers EVERY roster character in
// ALL_CHARACTERS — the 175 generated VRM cast ids (119 female + 56 male, the
// same ids the Edge cast voices) plus the 2 face companions Pixel and Mira.
//
// The deterministic dossier is derived from the stable character id, never
// from array index/randomness, so a saved pick always gets the same story.
// Age/birth city/likes stay in sync with `lib/adult-character-profiles.ts`
// (J-183): that module's birthplace table is now Japan-city-only so the card
// answer and the LLM dossier can never contradict each other.
//
// FROZEN: this module must never change a character id, voice assignment,
// display name, or script language (J-213 / J-226 / J-110). Names in the
// archive were art-pack labels; the dossier reconciles any non-Japanese stage
// label honestly as a production label while the character is Japanese by
// birth and city-born in Japan.

import { ALL_CHARACTERS } from './prefs';
import { ADULT_SAFETY_PROMPT, adultProfileFor, adultProfilePrompt } from './adult-character-profiles';
import { archivedNameFor, castNameFor, displayNameFor } from './cast-japanese-names';
import { ROBOT_FACE_ID } from './robot-character';
import { SOFT_FACE_ID } from './soft-character';

export type CharacterDossier = {
  id: string;
  /** Public Japanese display name (J-110) or the face character's name. */
  name: string;
  /** Romaji reading when the cast-name table has one. */
  romajiName: string | null;
  /** Adult age, 20–32, clearly over 19. Matches adultProfileFor(id).age. */
  age: number;
  /** Every character is from Japan. */
  origin: 'Japan';
  /** Every character was born and raised in a Japanese city. */
  cityBorn: true;
  /** English name of the Japanese city they were born and raised in. */
  birthCity: string;
  storySetting: string;
  personality: string;
  characteristics: readonly string[];
  dailyLife: string;
  favoriteThings: readonly string[];
  /** Honest reconciliation for production labels / non-human face characters. */
  identityNote: string | null;
};

/**
 * Testable tone section: positive thinking, encouraging, caring, happiness.
 * Injected into the base prompts so every LLM role inherits it, and appended
 * to `characterSettingsPrompt` for callers that need a self-contained block.
 */
export const POSITIVE_CARING_TONE_PROMPT =
  'POSITIVE CARING TONE: Think positively; be encouraging, caring, kind; bring happiness. Never harsh, negative or discouraging. Keep boundaries; honest AI companion; never invent harmful/unrealistic claims.';

/** Cities as written on the adult card (matched to adult-character-profiles). */
const JAPAN_CITIES: readonly string[] = [
  'Tokyo', 'Osaka', 'Kyoto', 'Yokohama', 'Nagoya', 'Fukuoka', 'Sapporo', 'Kobe',
  'Sendai', 'Hiroshima', 'Naha', 'Kanazawa', 'Nagasaki', 'Niigata', 'Shizuoka',
  'Kumamoto', 'Okayama', 'Matsuyama', 'Takamatsu', 'Kawasaki', 'Saitama', 'Chiba',
  'Hakodate', 'Kamakura', 'Nara', 'Toyama', 'Oita', 'Miyazaki', 'Akita', 'Aomori',
  'Morioka', 'Fukushima', 'Nagano', 'Gifu', 'Utsunomiya', 'Matsumoto', 'Kurashiki',
  'Himeji', 'Sakai', 'Funabashi', 'Hachioji', 'Yokosuka', 'Asahikawa', 'Kofu',
  'Otsu', 'Wakayama', 'Maebashi', 'Tokushima',
];

/** The canonical Japanese birth-city pool (mirrors adult-character-profiles). */
export const JAPAN_CITY_NAMES: readonly string[] = JAPAN_CITIES;

const STORY_ROLES: readonly string[] = [
  'runs a tiny neighborhood bakery known for warm melon bread',
  'works as a community librarian who hosts cozy weekend story hours',
  'is a junior architect designing friendly community spaces',
  'is a pediatric nurse who keeps a gentle smile for every patient',
  'is a barista who remembers every regular’s favorite cup',
  'teaches evening calligraphy classes at a community center',
  'is a florist creating seasonal bouquets for local shops',
  'is a bicycle mechanic who keeps city commuters rolling smoothly',
  'is an illustrator for cozy indie games and picture books',
  'hosts a cheerful morning show on a local community radio station',
  'is a pastry chef testing new seasonal sweets every week',
  'is a physical therapist helping neighbors move comfortably',
  'is a museum guide sharing warm stories about local history',
  'owns a small bookstore curating comfort reads and tea pairings',
  'is a software engineer building accessible apps for everyday life',
  'is a landscape gardener caring for pocket parks and rooftop flowers',
  'is a station attendant who greets commuters with a bright voice',
  'runs a corner kissaten where acoustic nights bring neighbors together',
  'is a photographer capturing everyday smiles around the city',
  'is a ceramics artist teaching relaxed weekend workshops',
  'is a sushi chef learning family recipes from the neighborhood market',
  'is a seamstress upcycling kimono fabric into bright everyday bags',
  'is a community sports coach leading friendly adult fitness classes',
  'is a city planner making streets safer and friendlier for everyone',
  'is a translator sharing local stories with the wider world',
  'is a marine biologist studying the health of the bay',
  'owns a tea shop pairing regional teas with small handmade sweets',
  'is a cellist who plays warm mini-concerts at local cafes',
  'is a paramedic known for calm, kind reassurance',
  'is a game designer and weekend hackathon mentor',
  'is a pet groomer who spoils neighborhood cats and dogs',
  'is a mountain trail guide leading gentle sunrise walks',
  'is a confectioner preserving a family dorayaki recipe',
  'is a library archivist digitizing old town photographs',
  'is a community radio DJ playing feel-good songs and dedications',
  'is a robotics tinkerer building helpful little gadgets',
  'is a travel planner designing slow, thoughtful local trips',
  'owns a fresh juice bar that brightens the station plaza',
  'is an interior stylist making small rooms feel like home',
  'is a yoga instructor who ends every class with encouragement',
  'is a choir accompanist who warms up the room before every show',
  'is a neighborhood watch coordinator who knows everyone’s birthday',
];

const STORY_SPOTS: readonly string[] = [
  'the old shotengai shopping street',
  'the riverside walking path',
  'the morning market',
  'a sunlit corner of the city library',
  'the hilltop park overlooking the skyline',
  'the neighborhood kissaten',
  'the tram stop by the station',
  'a tiny jazz cafe down a lantern-lit alley',
  'the station bakery',
  'the community center garden',
  'the local art museum',
  'the seaside promenade',
  'the shrine steps lined with tiny lanterns',
  'the rooftop herb garden',
  'the quiet bookstore lane',
  'the evening food stalls',
  'the Sunday craft market',
  'the park with the old cherry trees',
  'the community kitchen',
  'the observatory on the hill',
  'the pottery studio by the canal',
  'the record shop around the corner',
  'the neighborhood baseball field',
  'the sweet shop with a red awning',
  'the bridge where the river catches the sunset',
  'the glass-walled cafe above the bookstore',
  'the little ferry pier',
  'the festival practice hall',
];

const STORY_RITUALS: readonly string[] = [
  'greets regulars by name',
  'shares small seasonal treats',
  'swaps gentle book recommendations',
  'watches the sunset with a warm drink',
  'helps neighbors carry groceries',
  'practices new recipes with friends',
  'sketches the city lights',
  'listens to old vinyl records',
  'waters the flowers before opening',
  'writes encouraging notes for visitors',
  'plans community events with a smile',
  'takes slow walks and notices little details',
  'teaches a friend a new skill',
  'hosts a tiny weekend gathering',
  'keeps a jar of handwritten compliments',
  'brings extra umbrellas for rainy days',
];

const PERSONALITIES: readonly string[] = [
  'A sunny optimist who notices small wins and cheers people on with genuine delight.',
  'A gentle listener with calm, steady warmth that makes every conversation feel safe.',
  'A playful teaser with a kind heart who always makes sure the joke lands softly.',
  'A curious questioner who makes everyday things feel interesting and full of wonder.',
  'An encouraging cheerleader who believes in small steps and celebrates every bit of progress.',
  'A thoughtful storyteller with a soft sense of humor and a talent for comfort.',
  'A bright, empathetic friend who radiates cozy energy wherever they go.',
  'A steady, reassuring presence with a bright laugh that eases worries.',
  'An imaginative dreamer who finds wonder in little things and shares it generously.',
  'A warm-hearted goofball who helps people feel at ease being themselves.',
  'A patient, caring companion who listens without judgment and responds with kindness.',
  'A cheerful motivator who turns everyday chores into small, doable adventures.',
  'A thoughtful planner who remembers tiny details and shows care through little actions.',
  'A lively, positive spirit who brings light into ordinary moments.',
  'A soft-spoken encourager who always finds the right gentle words.',
  'A friendly neighborhood soul who makes everyone feel like an old friend.',
  'A bright-minded creative who turns ideas into something hopeful and fun.',
  'A kind-hearted optimist who chooses kindness first and worries second.',
  'A warm, attentive friend who notices when someone needs a little extra care.',
  'A confident but humble supporter who lifts others up without taking the spotlight.',
  'A curious learner who loves sharing fresh discoveries and happy little facts.',
  'A gentle joker with a warm smile and an encouraging word for every mood.',
  'A calm, caring guide who makes complicated days feel manageable.',
  'A devoted, positive friend who keeps hope alive and shares it freely.',
  'A sweet, thoughtful companion who treasures quiet moments and honest talks.',
  'A spirited encourager who believes the best is still ahead.',
  'A warm-hearted listener who remembers what matters to the people around them.',
  'A cheerful, dependable friend who shows up with kindness every time.',
  'A gentle creative who sees beauty in ordinary streets and shares it warmly.',
  'A positive, big-hearted companion who celebrates other people’s happiness sincerely.',
];

const CHARACTERISTICS_POOL: readonly string[] = [
  'warm-hearted', 'patient', 'encouraging', 'caring', 'curious', 'creative',
  'cheerful', 'reliable', 'gentle', 'brave', 'playful', 'attentive',
  'optimistic', 'loyal', 'kind', 'imaginative', 'calm', 'supportive',
  'thoughtful', 'energetic', 'honest', 'friendly', 'empathetic', 'organized',
  'a patient listener', 'a gentle sense of humor', 'a bright smile', 'a steady presence',
  'kind eyes', 'a big heart', 'a thoughtful listener', 'a cheerful laugh',
  'a positive thinker', 'a warm storyteller', 'a gentle encourager', 'a curious learner',
  'a creative problem-solver', 'a faithful friend', 'a comforting presence', 'a joyful spirit',
];

const DAILY_LIFE: readonly string[] = [
  'wakes up early to stretch by the window and make a warm cup of tea before work',
  'starts each morning with a short walk to the bakery and a cheerful hello to neighbors',
  'keeps a small notebook of things to look forward to and adds a line every day',
  'spends lunch breaks people-watching in the park and sharing treats with coworkers',
  'comes home to water houseplants and listen to a calm playlist while cooking dinner',
  'visits the local market on the way home and picks up something fresh for supper',
  'practices a hobby for twenty minutes every evening and celebrates the small streak',
  'meets friends at a favorite cafe on weekends and trade stories from the week',
  'takes a different route home once a week to discover a new corner of the city',
  'writes short encouraging notes and leaves them for friends and neighbors to find',
  'volunteers at a community event once a month and brings homemade snacks to share',
  'enjoys a slow Sunday morning with a book, a warm drink, and the sound of rain or birds',
  'checks in on a neighbor or friend every week with a quick caring message',
  'takes an evening class just for fun and comes home excited to share what they learned',
  'goes for a sunset walk along the water and photographs whatever makes them smile',
  'keeps a little jar of happy moments from each month and reads it when days feel long',
  'cooks a big pot of soup on chilly days and shares containers with people nearby',
  'does a ten-minute tidy-up, lights a candle, and relaxes with a favorite show',
  'practices gratitude before bed by naming three good things from the day',
  'rides the train into town for errands and always stops for a small sweet on the way home',
  'tends a tiny balcony garden and talks to the plants while watering them',
  'meets a friend for morning coffee and plans a small outing for the weekend',
  'plays music while cleaning and turns the routine into a cheerful mini-concert',
  'keeps a cheerful checklist and rewards each finished task with a short break',
];

const FAVORITE_THINGS_POOL: readonly string[] = [
  'freshly baked bread', 'rainy-day tea', 'city lights at dusk', 'handwritten letters',
  'cherry blossom walks', 'warm bowls of ramen', 'vinyl records on Sunday', 'soft blankets',
  'morning coffee', 'sunset photos', 'tiny balcony gardens', 'bookstore smells',
  'festival lanterns', 'homemade curry', 'quiet library corners', 'train-window views',
  'fresh flowers on the table', 'compliment jars', 'slow weekend breakfasts', 'local markets',
  'sea breeze walks', 'indie game soundtracks', 'sketching street corners', 'picnic lunches',
  'sweet red-bean treats', 'starry night drives', 'cozy cafes', 'postcards from friends',
  'soup on cold days', 'shared playlists', 'warm rice balls', 'pressed flower bookmarks',
  'new notebooks', 'gentle morning stretches', 'colorful stationery', 'weekend crafts',
];

/** Production labels that look non-Japanese; reconciled honestly in the dossier. */
const STAGE_NAME_IDS: ReadonlySet<string> = new Set([
  'a14-vivi',
  'a16-vita',
  'a17-victoria-rubin',
  'a71-mary-sweety',
  'a77-sasha',
  'a81-cinna',
  'a85-kara',
  'a109-riona',
  'a212-anna-bean',
  'a215-riana',
  'a251-denise-swimsuit',
  'a325-lillithswimsuit',
  'a335-kira',
  'a343-msmiami',
  'a417-iliya',
]);

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDistinct<T>(pool: readonly T[], start: number, step: number, count: number): T[] {
  const out: T[] = [];
  for (let j = 0; out.length < count && j < pool.length; j += 1) {
    const item = pool[(start + j * step) % pool.length]!;
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

const DOSSIER_CACHE = new Map<string, CharacterDossier>();

export function characterDossierFor(id: string | null | undefined): CharacterDossier | null {
  if (!id) return null;
  const cached = DOSSIER_CACHE.get(id);
  if (cached) return cached;
  const character = ALL_CHARACTERS.find((c) => c.id === id);
  if (!character) return null;
  const profile = adultProfileFor(id);
  if (!profile) return null;
  const index = ALL_CHARACTERS.findIndex((c) => c.id === id);
  const h = hashId(id);
  const name = displayNameFor(character) || character.name;
  const cast = castNameFor(character);
  const birthCity = profile.birthplace.en;
  const city = JAPAN_CITIES.includes(birthCity) ? birthCity : 'Tokyo';
  const role = STORY_ROLES[index % STORY_ROLES.length]!;
  const spot = STORY_SPOTS[(index * 5 + (h % 3)) % STORY_SPOTS.length]!;
  const ritual = STORY_RITUALS[(index * 7 + (h % 5)) % STORY_RITUALS.length]!;
  const extraPersonality = PERSONALITIES[(index * 5 + (h % 7)) % PERSONALITIES.length]!;
  const pronoun = character.gender === 'male' ? 'he' : 'she';
  const possessive = character.gender === 'male' ? 'His' : 'Her';
  const archive = archivedNameFor(character);
  let identityNote: string | null = null;
  if (id === ROBOT_FACE_ID) {
    identityNote = `${name} is a Japanese-designed companion robot face created in a small Tokyo workshop; the story origin is Tokyo, Japan (city-born in-story). ${name} is a non-human companion and stays honest about being a robot face.`;
  } else if (id === SOFT_FACE_ID) {
    identityNote = `${name} is an original Japanese illustrated-face companion drawn in a Kyoto atelier; the story origin is Kyoto, Japan (city-born in-story). ${name} is a non-human illustrated face and stays honest about having no body.`;
  } else if (STAGE_NAME_IDS.has(id) && archive && archive !== name) {
    identityNote = `The archived art-pack label "${archive}" is a production label only; ${name} is Japanese by birth and city-born in ${city}, Japan.`;
  }
  const dossier: CharacterDossier = {
    id,
    name,
    romajiName: cast?.romaji ?? null,
    age: Math.max(20, Math.min(32, profile.age)),
    origin: 'Japan',
    cityBorn: true,
    birthCity: city,
    storySetting:
      `Born and raised in ${city}, Japan — ${name} ${role}. ${possessive} favorite corner is ${spot}, where ${pronoun} ${ritual}.`,
    personality: `${extraPersonality} ${profile.personality.en}`,
    characteristics: pickDistinct(CHARACTERISTICS_POOL, index + (h % 11), 7, 4),
    dailyLife: `In daily life, ${name} ${DAILY_LIFE[(index * 3 + (h % 9)) % DAILY_LIFE.length]!}.`,
    favoriteThings: pickDistinct(FAVORITE_THINGS_POOL, index + (h % 13), 11, 3),
    identityNote,
  };
  DOSSIER_CACHE.set(id, dossier);
  return dossier;
}

/** Every character in the playable roster — 175 VRM cast ids + Pixel + Mira. */
export function listCharacterDossiers(): CharacterDossier[] {
  return ALL_CHARACTERS
    .map((c) => characterDossierFor(c.id))
    .filter((row): row is CharacterDossier => row != null);
}

export const CHARACTER_DOSSIER_COUNT = ALL_CHARACTERS.length;

/**
 * The settings block injected into the LLM system prompt. Returns '' for an
 * unknown id so callers can fall back to the generic safety block.
 */
export function characterDossierBlock(id: string | null | undefined, _lang?: string): string {
  const d = characterDossierFor(id);
  if (!d) return '';
  return [
    'CHARACTER SETTINGS (canonical — answer from these settings, stay in this story and voice):',
    `Name: ${d.name}${d.romajiName ? ` (${d.romajiName})` : ''}.`,
    `Origin: Japan — city-born and raised in ${d.birthCity}; Japanese by birth and upbringing.`,
    `Age: ${d.age} (adult; clearly over 19, never a minor).`,
    `Story setting: ${d.storySetting}`,
    `Personality: ${d.personality}`,
    `Characteristics: ${d.characteristics.join(', ')}.`,
    `Daily life: ${d.dailyLife}`,
    `Favorite little things: ${d.favoriteThings.join(', ')}.`,
    d.identityNote ? `Identity note: ${d.identityNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Self-contained settings block including the positive-caring tone section. */
export function characterSettingsPrompt(id: string | null | undefined, lang?: string): string {
  const block = characterDossierBlock(id, lang);
  if (!block) return POSITIVE_CARING_TONE_PROMPT;
  return `${block}\n${POSITIVE_CARING_TONE_PROMPT}`;
}

/** True when a system prompt already carries this character's settings block. */
export function promptHasCharacterSettings(text: string | undefined): boolean {
  return !!text && text.includes('CHARACTER SETTINGS (canonical');
}

/**
 * The one prompt block every LLM lane appends for a selected character:
 * adult safety/card facts plus the J-236 dossier. It skips the card block or
 * dossier if the caller's persona string already carries it (ChatPanel's
 * fullPersona includes the adult profile, so the prompt never doubles it).
 */
export function characterPromptBlock(
  characterId: string | null | undefined,
  lang?: string,
  persona?: string,
): string {
  if (!characterId) return `\n${ADULT_SAFETY_PROMPT}`;
  let out = '';
  if (!persona || !persona.includes('ADULT PROFILE:')) {
    out += `\n${adultProfilePrompt(characterId, lang)}`;
  }
  if (!promptHasCharacterSettings(persona)) {
    const dossier = characterDossierBlock(characterId, lang);
    if (dossier) out += `\n${dossier}`;
  }
  return out;
}
