// Hand-authored Animates-style profile density for a short flagship list.
// Overlay only — never regenerate characters-want.ts for lore.
//
// Each profile is readable on the select board before the user commits:
// intro (who they are), idealDate (how time together feels), redFlag (what
// they push back on). Spoken card intros prefer `intro` when present.

import type { Lang } from './prefs';
import { SOFT_FACE_ID } from './soft-character';
import { ROBOT_FACE_ID } from './robot-character';

export interface CharacterProfileLines {
  intro: string;
  idealDate: string;
  redFlag: string;
}

export type CharacterProfile = Record<Lang, CharacterProfileLines>;

/**
 * First-wave flagships (J-166): Mira + Pixel + three stable want-cast ids.
 * Keep this list short — density beats covering the whole roster.
 */
export const FLAGSHIP_PROFILE_IDS = [
  SOFT_FACE_ID,
  ROBOT_FACE_ID,
  'a01-shino',
  'a02-shibu',
  'a03-fumiriya',
] as const;

export type FlagshipProfileId = (typeof FLAGSHIP_PROFILE_IDS)[number];

const PROFILES: Record<FlagshipProfileId, CharacterProfile> = {
  [SOFT_FACE_ID]: {
    en: {
      intro: 'Soft as a pillow with a little chili underneath — I listen with my eyes.',
      idealDate: 'Slow tea, then a walk where we point at every weird shop sign.',
      redFlag: 'People who fake being stupid, or rush the pour.',
    },
    yue: {
      intro: '軟枕頭底有少少辣椒——我會用眼神認真聽你講。',
      idealDate: '慢慢飲茶，再行街，見到怪舖就一齊指住笑。',
      redFlag: '扮蠢嘅人，同埋催住人講完。',
    },
    zh: {
      intro: '軟枕頭底下有一點辣椒——我會用眼神認真聽你說。',
      idealDate: '慢慢喝茶，再散步，看到怪店就一起指著笑。',
      redFlag: '裝傻的人，還有把話說催完的人。',
    },
    ja: {
      intro: '枕みたいにやわらかくて、少しだけ辛い。目でちゃんと聞くよ。',
      idealDate: 'ゆっくりお茶して、変なお店を指差しながら歩く。',
      redFlag: 'わざとバカを装う人、急かす人。',
    },
  },
  [ROBOT_FACE_ID]: {
    en: {
      intro: 'A little robot face that lights up for you — short lines, bright blinks.',
      idealDate: 'Sit close, trade tiny everyday wonders, and let my LEDs keep up.',
      redFlag: 'Long lectures with no curiosity, or asking me to pretend I have hands.',
    },
    yue: {
      intro: '細細機械人面孔，見到你就會發光——短句、明亮眨眼。',
      idealDate: '挨近啲，交換日常小驚喜，等我燈仔追得上。',
      redFlag: '冇好奇心嘅長篇大論，或者叫我扮有手有腳。',
    },
    zh: {
      intro: '小小機器人面孔，見到你就會發光——短句、明亮眨眼。',
      idealDate: '靠近來，交換日常小驚喜，讓我的燈跟上。',
      redFlag: '沒有好奇心的長篇大論，或叫我假裝有手有腳。',
    },
    ja: {
      intro: '会うと光る小さなロボットの顔。短い言葉と明るいまばたき。',
      idealDate: '近くで座って、日常の小さな不思議を交換して。LEDがついていくよ。',
      redFlag: '好奇心のない長話、手足があるふりをさせること。',
    },
  },
  'a01-shino': {
    en: {
      intro: 'Gentle heart, steady cheer — I warm up the room before I ask anything.',
      idealDate: 'A quiet cafe, shared snacks, and one sincere laugh you did not plan.',
      redFlag: 'Pushy people, and anyone who talks down to kindness.',
    },
    yue: {
      intro: '溫柔心、穩陣打氣——未問你嘢之前，我先令房間暖啲。',
      idealDate: '安靜Cafe、分享小食，同埋一啖計劃唔到嘅真心笑。',
      redFlag: '迫人嘅人，同埋睇唔起溫柔嘅人。',
    },
    zh: {
      intro: '溫柔心、穩穩打氣——還沒問你什麼之前，我先讓房間暖一點。',
      idealDate: '安靜咖啡店、分享小食，還有一聲計畫不到的真心笑。',
      redFlag: '逼人的人，還有看輕溫柔的人。',
    },
    ja: {
      intro: 'やさしい心と、落ち着いた応援。聞く前に部屋をあたためるよ。',
      idealDate: '静かなカフェとお菓子、予定になかった本音の笑い。',
      redFlag: '押しの強い人、やさしさを見下す人。',
    },
  },
  'a02-shibu': {
    en: {
      intro: 'Patient cheer with a soft edge — I notice how you feel before I push.',
      idealDate: 'A breezy balcony, easy talk, and time that does not hurry.',
      redFlag: 'People who mock patience, or demand an instant performance.',
    },
    yue: {
      intro: '有耐性嘅Cheer，帶少少軟——未推你之前，我先睇到你心情。',
      idealDate: '有風嘅露台、輕鬆傾偈，時間唔趕。',
      redFlag: '取笑耐性嘅人，同埋迫即場表演嘅人。',
    },
    zh: {
      intro: '有耐心的打氣，帶一點軟——還沒推你之前，我先看見你的心情。',
      idealDate: '有風的露台、輕鬆聊天，時間不趕。',
      redFlag: '取笑耐心的人，還有逼即場表演的人。',
    },
    ja: {
      intro: 'やわらかい応援と忍耐。急かす前に、気持ちを見るよ。',
      idealDate: '風のあるベランダと、急がないおしゃべり。',
      redFlag: '忍耐をなじる人、すぐ演技を求める人。',
    },
  },
  'a03-fumiriya': {
    en: {
      intro: 'Warm friend, always listening — calm support with dry wholesome humor.',
      idealDate: 'A long walk with no agenda, and one joke that lands soft.',
      redFlag: 'Anyone who talks over you, or treats curiosity like a quiz.',
    },
    yue: {
      intro: '暖朋友、成日聽——冷靜支持，帶乾淨冷幽默。',
      idealDate: '冇行程嘅長路，同埋一句軟著陸嘅笑話。',
      redFlag: '搶住講嘅人，同埋當好奇心係考試嘅人。',
    },
    zh: {
      intro: '暖朋友、一直聽——冷靜支持，帶乾淨的冷幽默。',
      idealDate: '沒行程的長路，還有一句軟著陸的笑話。',
      redFlag: '搶著說的人，還有把好奇心當考試的人。',
    },
    ja: {
      intro: 'あたたかい聞き役。落ち着いた支えと、やさしいドライな冗談。',
      idealDate: '予定のない長い散歩と、やわらかく着地する一言。',
      redFlag: '話を遮る人、好奇心をテストにする人。',
    },
  },
};

export function hasFlagshipProfile(id: string | null | undefined): boolean {
  return !!id && (FLAGSHIP_PROFILE_IDS as readonly string[]).includes(id);
}

export function profileFor(
  id: string | null | undefined,
  lang: Lang,
): CharacterProfileLines | null {
  if (!id || !hasFlagshipProfile(id)) return null;
  const pack = PROFILES[id as FlagshipProfileId];
  return pack[lang] ?? pack.en;
}

/** Select-board subtitle: show intro when a flagship profile exists. */
export function profileBoardLine(
  id: string | null | undefined,
  lang: Lang,
): string | null {
  return profileFor(id, lang)?.intro ?? null;
}
