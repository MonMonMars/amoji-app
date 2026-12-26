// r2026-10-04.45: "follow the trainer" exercise lessons — Wii Fit's core
// loop, researched from the 2007 original: a calm trainer demos each move,
// counts you through it with breathing cues, and encourages constantly.
// Design pillars stolen: (1) poses held with inhale/exhale cues, (2) counted
// reps for the energetic stuff, (3) relentless encouragement, (4) a gentle
// cooldown and a "same time tomorrow?" closer. Yoga/tai chi get a slow
// soothing voice, kung fu/warm-up an energetic one. LLM-free: the lesson
// runs entirely on this deterministic step engine, so it works even when
// the brain is slow or out of credit — she leads, you follow, one message
// per step. Pure data, no DOM — fully unit-testable in node. Every line
// ends with a question or invitation (continuity rule), and every step
// demos a move from the movement library ('yoga'/'stretch' join the
// catalog in r45, alongside the existing taichi/kungfu/jump performances).

import type { MoveKind } from './moves';

export type ExerciseKind = 'yoga' | 'taichi' | 'kungfu' | 'warmup';
export type ExLang = 'yue' | 'zh' | 'ja' | 'en';

export interface ExerciseState {
  kind: ExerciseKind;
  /** index of the NEXT step cue to deliver */
  step: number;
}

export interface ExerciseStep {
  cue: Record<ExLang, string>;
  move: MoveKind;
}

export interface ExerciseRoutine {
  kind: ExerciseKind;
  start: Record<ExLang, string>;
  steps: ExerciseStep[];
  done: Record<ExLang, string>;
  quit: Record<ExLang, string>;
  /** the demo move that plays while the intro is spoken */
  startMove: MoveKind;
  /** face/orb hints worn for the whole lesson */
  hints: Record<string, number>;
}

export interface ExerciseTurn {
  line: string;
  state: ExerciseState | null;
  move: MoveKind;
  hints?: Record<string, number>;
}

const YOGA_RE = /(瑜伽|瑜珈|\byoga\b|ヨガ)/i;
const TAICHI_RE = /(太極|太极|tai\s?chi)/i;
const KUNGFU_RE = /(功夫|武打|武術|武术|拳擊|拳击|\bkung\s?fu\b|martial arts|\bkarate\b|空手道|カンフー)/i;
const WARMUP_RE = /(熱身|热身|暖身|拉筋|伸展|warm[- ]?up|\bstretch(?:ing)?\b|ストレッチ)/i;
const UMBRELLA_RE = /(做運動|做运动|一齊運動|一齐运动|鍛煉|锻炼|做gym|健身|\bexercise\b|跟住我做|跟著我做|follow me|運動一下)/i;

export const EXERCISE_KINDS: ExerciseKind[] = ['yoga', 'taichi', 'kungfu', 'warmup'];

/** the lesson to start for a message, or undefined for normal chat */
export function detectExercise(text: string): ExerciseKind | undefined {
  if (YOGA_RE.test(text)) return 'yoga';
  if (TAICHI_RE.test(text)) return 'taichi';
  if (KUNGFU_RE.test(text)) return 'kungfu';
  if (WARMUP_RE.test(text)) return 'warmup';
  if (UMBRELLA_RE.test(text)) return 'warmup'; // generic "exercise" → gentle warm-up
  return undefined;
}

/** Short cues that mean "next step", not a new chip or a greeting. */
const EXERCISE_CONTINUE_RE =
  /^(?:next|continue|ok|okay|ready|yes|yep|go on|more|again|再嚟|再来|繼續|继续|跟住|好呀?|得|準備好(?:未|了)?|准备好了?|うん|はい|次|続けて)[\s!！。.~～?？]*$/i;

/**
 * A running yoga/stretch lesson used to swallow EVERY later turn, so a joke
 * chip or 「你好，今日點樣呀？」 advanced the routine. Only a continuation cue
 * (or the same exercise named again) may advance the lesson.
 */
export function isExerciseContinueCue(text: string, currentKind?: ExerciseKind | null): boolean {
  const t = (text ?? '').trim();
  if (!t) return false;
  const named = detectExercise(t);
  // A different chip (kung fu while yoga is running) is a new lesson, not the next step.
  if (named) return !currentKind || named === currentKind;
  return EXERCISE_CONTINUE_RE.test(t);
}

const DUET_CONTINUE_RE =
  /^(?:next|continue|ok|okay|my turn|your turn|la+|啦+|我唱|你唱|一齊唱|一起唱|もう一回|次)[\s!！。.~～]*$/i;

export function isDuetContinueCue(text: string): boolean {
  const t = (text ?? '').trim();
  if (!t) return false;
  if (/^[啦la~～\s]+$/i.test(t)) return true;
  return DUET_CONTINUE_RE.test(t);
}

export const ROUTINES: Record<ExerciseKind, ExerciseRoutine> = {
  // ------------------------------------------------------------------ yoga
  yoga: {
    kind: 'yoga',
    start: {
      yue: '好呀，瑜伽時間！我會逐個動作教你——企好，膊頭鬆一鬆，準備好未？',
      zh: '好呀，瑜伽時間！我會逐個動作教你——站好，肩膀鬆一鬆，準備好了嗎？',
      ja: 'よし、ヨガの時間！一つずつ教えるね——立って、肩をリラックスして、準備はいい？',
      en: "Sure thing — yoga time! I'll teach you one move at a time — stand tall, relax your shoulders, ready?",
    },
    steps: [
      {
        cue: {
          yue: '第一步，山式深呼吸：雙腳同膊頭咁闊，雙手合十——吸氣…慢慢呼氣，成個人鬆晒，係咪好舒服？',
          zh: '第一步，山式深呼吸：雙腳與肩同寬，雙手合十——吸氣…慢慢呼氣，整個人放鬆下來，感覺到了嗎？',
          ja: '最初は山のポーズで深呼吸：足は肩幅、両手を合わせて——吸って…ゆっくり吐いて、全身をリラックス、感じる？',
          en: 'First, mountain breathing: feet shoulder-width apart, palms together — breathe in… and slowly out, let everything melt. Feel that?',
        },
        move: 'yoga',
      },
      {
        cue: {
          yue: '跟住係樹式：一隻腳掌貼住另一邊小腿，雙手舉高過頭頂——眼望實前面一點，企得穩未？',
          zh: '接下來是樹式：一隻腳掌貼住另一邊小腿，雙手舉過頭頂——眼睛看著前面一點，站穩了嗎？',
          ja: '次は木のポーズ：片足をもう片方のふくらはぎに、両手を頭の上へ——目は前の一点を見つめて、バランス取れてる？',
          en: 'Now tree pose: rest one foot on the other calf, arms up overhead — lock your eyes on one spot ahead. Holding steady?',
        },
        move: 'yoga',
      },
      {
        cue: {
          yue: '而家轉戰士式：一隻腳向前大弓步，雙手向左右打開——哇，好有氣勢！頂唔頂得住？',
          zh: '現在轉戰士式：一隻腳向前大弓步，雙手向左右打開——哇，好有氣勢！撐得住嗎？',
          ja: '続いて戦士のポーズ：片足を大きく前に出して、両手を左右へ——わあ、すごい気迫！キープできる？',
          en: 'Into warrior pose now: big lunge forward, arms wide — whoa, you look powerful! Can you hold it?',
        },
        move: 'yoga',
      },
      {
        cue: {
          yue: '最後慢慢趴低，手掌撐地，上半身上抬——眼鏡蛇式！跟住呼吸…你做到喇！條腰舒唔舒服？',
          zh: '最後慢慢趴下，手掌撐地，上半身上抬——眼鏡蛇式！跟著呼吸…你做到了！腰部舒服嗎？',
          ja: '最後はゆっくりうつ伏せで、手をついて上半身を起こして——コブラのポーズ！呼吸を続けて…えらいね！気持ちいい？',
          en: 'Last one, ease down onto your front, palms down, lift your chest — cobra! Keep breathing… you nailed it! How does your back feel?',
        },
        move: 'yoga',
      },
    ],
    done: {
      yue: '好喇，今日瑜伽堂完滿結束——你做得好好！聽日再一齊練過好唔好？',
      zh: '好啦，今天的瑜伽課完滿結束——你做得很好！明天再一起練好嗎？',
      ja: 'はい、今日のヨガはここまで——とっても上手だったよ！明日も一緒にやろう？',
      en: "Lovely, that's today's yoga session — you did so well! Same time tomorrow?",
    },
    quit: {
      yue: '唔緊要，抖吓先！想再練嗰陣隨時叫我吖？',
      zh: '不要緊，先歇一下！想再練的時候隨時叫我喔？',
      ja: '大丈夫、まず休憩！またやりたくなったらいつでも呼んで？',
      en: 'No worries, take a breather! Call me anytime you want to practice again?',
    },
    startMove: 'yoga',
    hints: { relaxed: 0.75, joy: 0.25 },
  },
  // ---------------------------------------------------------------- taichi
  taichi: {
    kind: 'taichi',
    start: {
      yue: '好，太極拳——慢慢嚟，唔使急，跟住我嘅呼吸就得，準備好未？',
      zh: '好，太極拳——慢慢來，不用急，跟著我的呼吸就好，準備好了嗎？',
      ja: 'よし、太極拳——ゆっくりでいいから、僕の呼吸についていって、準備はいい？',
      en: 'Okay, tai chi — nice and slow, no rush, just follow my breathing. Ready?',
    },
    steps: [
      {
        cue: {
          yue: '起勢：雙腳慢慢分開，雙手似抱住個大氣球噉升起——吸…呼…有冇覺得成個人圓隆隆？',
          zh: '起勢：雙腳慢慢分開，雙手像抱著一個大氣球般升起——吸…呼…感覺到那股圓圓的氣了嗎？',
          ja: '起勢：足をゆっくり開いて、大きな玉を抱えるみたいに両手を上げる——吸って…吐いて…その「円」感じる？',
          en: 'Opening form: feet apart, raise your hands like you\'re holding a big balloon — in… out… can you feel the circle?',
        },
        move: 'taichi',
      },
      {
        cue: {
          yue: '雲手：腰帶住雙手，似抹雲咁由左轉右——左…右…左，越轉越順吖嘛？',
          zh: '雲手：腰帶著雙手，像抹雲一樣由左轉右——左…右…左，越轉越順了吧？',
          ja: '雲手：腰が両手を導くよ、雲をなでるみたいに左から右へ——左…右…左、どんどん滑らかになるでしょ？',
          en: 'Cloud hands: let your waist lead, stroking the clouds from left to right — left… right… left, getting smoother, right?',
        },
        move: 'taichi',
      },
      {
        cue: {
          yue: '金雞獨立：一隻手向前提起，一隻腳慢慢離地——似公雞咁企得穩，你得唔得？',
          zh: '金雞獨立：一隻手向前提起，一隻腳慢慢離地——像公雞一樣站得穩，你可以嗎？',
          ja: '金鶏独立：片手を前に上げて、片足をゆっくり浮かせて——雄鶏みたいにしっかり立てる？',
          en: 'Golden rooster: raise one hand forward, lift one foot slowly — stand as steady as a rooster, can you?',
        },
        move: 'taichi',
      },
      {
        cue: {
          yue: '收勢：雙手慢慢向下按，氣沉丹田，靜心三秒——成個人鬆晒，舒服唔舒服？',
          zh: '收勢：雙手慢慢向下按，氣沉丹田，靜心三秒——整個人鬆開了，舒不舒服？',
          ja: '収勢：両手をゆっくり下へ、気を丹田に沈めて、3秒静まる——全身がほぐれたね、気持ちいい？',
          en: 'Closing form: press both hands down slowly, sink the breath, three quiet seconds — all loosened up. Feel good?',
        },
        move: 'taichi',
      },
    ],
    done: {
      yue: '打完喇！太極就係要日日練——聽日再陪你打一趟好唔好？',
      zh: '打完啦！太極就是天天練——明天再陪你打一趟好嗎？',
      ja: '終わり！太極拳は毎日続けたらもっと気持ちいいよ——明日も一緒にやろう？',
      en: "That's the set! Tai chi rewards a little practice every day — shall we run through it again tomorrow?",
    },
    quit: {
      yue: '好，慢慢收功唔緊要——想再打嗰陣叫我吖？',
      zh: '好，慢慢收功不要緊——想再打的時候叫我呀？',
      ja: 'うん、途中でも大丈夫——またやりたくなったら呼んで？',
      en: 'Sure, ease out anytime — just call me when you want another round?',
    },
    startMove: 'taichi',
    hints: { relaxed: 0.85, joy: 0.15 },
  },
  // ---------------------------------------------------------------- kungfu
  kungfu: {
    kind: 'kungfu',
    start: {
      yue: '好！功夫堂開堂——先學禮貌，後學拳，跟住我，得唔得？',
      zh: '好！功夫課開堂——先學禮貌，後學拳，跟著我，行不行？',
      ja: 'よしっ、カンフーの時間！まず礼、次に拳、僕についてきて、いい？',
      en: 'Alright, kung fu class is in session — manners first, fists second. Follow me, okay?',
    },
    steps: [
      {
        cue: {
          yue: '第一式，抱拳禮：右手做拳，左手包拳，喺心口前一抱——見過師父！跟住做吖？',
          zh: '第一式，抱拳禮：右手做拳，左手包拳，在心口前一抱——見過師父！跟著做呀？',
          ja: '第一の型、抱拳礼：右手を拳に、左手で包んで、胸の前へ——師匠にご挨拶！一緒にやって？',
          en: 'Form one, the salute: right hand a fist, left hand wrapping it, to your heart — greet your master! Try it with me?',
        },
        move: 'kungfu',
      },
      {
        cue: {
          yue: '第二式，馬步：雙腳開大步，慢慢蹲低，腰板挺直——頂住十秒！仲頂唔頂到？',
          zh: '第二式，馬步：雙腳開大步，慢慢蹲低，腰板挺直——撐住十秒！還撐得住嗎？',
          ja: '第二の型、馬歩：足を大きく開いて、ゆっくり腰を落として、背筋を伸ばして——10秒キープ！まだいける？',
          en: 'Form two, horse stance: wide stance, sink down slow, back straight — hold for ten! Still holding?',
        },
        move: 'kungfu',
      },
      {
        cue: {
          yue: '第三式，沖拳！右拳向前擊出，收返腰側，再換左拳——嘿！哈！有冇覺得好有力量？',
          zh: '第三式，沖拳！右拳向前擊出，收回腰側，再換左拳——嘿！哈！有沒有覺得充滿力量？',
          ja: '第三の型、突き！右拳を前に打って、腰の横に戻して、次は左——ヘイ！ハッ！力感じる？',
          en: 'Form three, punches! Right fist out, back to your hip, then left — hey! ha! Feeling the power?',
        },
        move: 'kungfu',
      },
      {
        cue: {
          yue: '最後，格擋收尾：前臂向上向外一擋，再慢慢收勢——好喇，小徒弟，仲想唔想學多啲？',
          zh: '最後，格擋收尾：前臂向上向外一擋，再慢慢收勢——好啦，小徒弟，還想不想多學一點？',
          ja: '最後は受けで仕上げ：前腕で上から外へ受けて、ゆっくり収勢——よし、小さな弟子、もっと学びたい？',
          en: 'Finally, the block: forearm sweeps up and out, then settle back — great work, little apprentice, want to learn more?',
        },
        move: 'kungfu',
      },
    ],
    done: {
      yue: '今日嘅功夫堂完滿結束——你拳風好勁㗎！聽日繼續練好唔好？',
      zh: '今天的功夫課完滿結束——你的拳風好厲害！明天繼續練好嗎？',
      ja: '今日のカンフー教室、完璧な締めくくり——君の拳、すごくいい感じ！明日も続けよう？',
      en: "That's a wrap on today's kung fu class — your form is fierce! Keep training with me tomorrow?",
    },
    quit: {
      yue: '好，休息一下先！練功夫最緊要持之以恆——下次繼續好唔好？',
      zh: '好，先休息一下！練功夫最要緊持之以恆——下次繼續好嗎？',
      ja: 'うん、まず休憩！カンフーは続けるのが大事——次に続きをやろう？',
      en: 'Sure, rest up! Kung fu is all about consistency — continue next time?',
    },
    startMove: 'kungfu',
    hints: { joy: 0.65, surprise: 0.1 },
  },
  // ---------------------------------------------------------------- warmup
  warmup: {
    kind: 'warmup',
    start: {
      yue: '熱身時間到！由頭到腳郁動晒，跟住我，一齊嚟好唔好？',
      zh: '熱身時間到！從頭到腳都動起來，跟著我，一起來好嗎？',
      ja: 'ウォーミングアップの時間！頭からつま先まで全身動かそう、一緒にやろう？',
      en: "Warm-up time! Let's move head to toe — follow me, shall we?",
    },
    steps: [
      {
        cue: {
          yue: '先鬆頸：頸慢慢向右畫五個大圈，再向左五個——邊數邊轉：一、二、三…鬆咗未？',
          zh: '先鬆脖子：脖子慢慢向右畫五個大圈，再向左五個——邊數邊轉：一、二、三…鬆了嗎？',
          ja: 'まず首をほぐすよ：首をゆっくり右に5回大きく回して、次は左へ——数えながら：いち、に、さん…ほぐれた？',
          en: 'Loosen the neck first: five slow big circles to the right, then five to the left — count along: one, two, three… looser already?',
        },
        move: 'stretch',
      },
      {
        cue: {
          yue: '跟住雙手畫大圈：向前十下，再向後十下——似風車咁轉，跟唔跟到？',
          zh: '接著雙手畫大圈：向前十下，再向後十下——像風車一樣轉，跟得上嗎？',
          ja: '次は両手で大きく丸を描こう：前に10回、後ろに10回——風車みたいに回って、ついてこれる？',
          en: 'Now big arm circles: ten forward, ten back — spin like a windmill, keeping up?',
        },
        move: 'stretch',
      },
      {
        cue: {
          yue: '側腰伸展：雙手舉高，向左彎…返中間…向右彎——拉到側腰先算，正唔正？',
          zh: '側腰伸展：雙手舉高，向左彎…回中間…向右彎——拉到側腰才算數，對不對？',
          ja: '脇腹のストレッチ：両手を上げて、左へ屈んで…真ん中…右へ——脇腹が伸びるのを感じて、いい感じ？',
          en: 'Side stretches: arms up, lean left… back to center… lean right — feel the stretch in your side, nice right?',
        },
        move: 'stretch',
      },
      {
        cue: {
          yue: '最後輕輕跳：手腳一齊郁，跳十下——預備，跳！開唔開心？',
          zh: '最後輕輕跳：手腳一起動，跳十下——預備，跳！開不開心？',
          ja: '最後は軽くジャンプ：手足を動かして10回——よーい、ジャンプ！楽しい？',
          en: 'Finish with a light bounce: arms and legs together, ten hops — ready, jump! Having fun yet?',
        },
        move: 'jump',
      },
    ],
    done: {
      yue: '熱身完成！成個人醒晒神——想開始做運動定飲杯水先？',
      zh: '熱身完成！整個人神清氣爽——想開始運動還是先喝杯水？',
      ja: 'ウォーミングアップ完了！すっきり目が覚めたね——運動を始める？それとも水飲んで一息？',
      en: 'Warm-up complete! Wide awake now — ready to exercise, or grab some water first?',
    },
    quit: {
      yue: '好，慢慢唞！想郁動嗰陣隨時搵我，好唔好？',
      zh: '好，慢慢歇！想動一動的時候隨時找我，好嗎？',
      ja: 'うん、ゆっくり休んで！動きたくなったらいつでも呼んで、ね？',
      en: 'Sure, take it easy! Come find me anytime you feel like moving, okay?',
    },
    startMove: 'stretch',
    hints: { joy: 0.7, relaxed: 0.3 },
  },
};

// J-223: 10 rotating intro lines for the library-style lessons so repeat taps
// of 瑜伽 / 伸展 ask a fresh question and get a paired fresh opening.
// Kung fu / tai chi start through martialFlowDemoTurn instead.
const START_LINES: Partial<Record<ExerciseKind, Record<ExLang, readonly string[]>>> = {
  yoga: {
    yue: [
      '瑜伽時間到！跟住我慢慢呼吸，我哋由最簡單嘅動作開始，好唔好？',
      '好，一齊做瑜伽——先坐直，吸氣四拍、呼氣四拍，準備好未？',
      '我哋由肩頸開始鬆起——慢慢轉個圈，跟住呼吸，唔使急。',
      '今日試個簡單前彎——膝頭微彎，手慢慢垂低，覺得拉到就停。',
      '貓牛式預備——吸氣沉腰抬頭，呼氣拱背低頭，跟住我一齊。',
      '樹式平衡——一隻腳踩實，另一隻腳慢慢貼小腿，企得穩嗎？',
      '戰士式——前腳踏前，後腳踩實，雙手向兩邊展開，好有氣勢！',
      '嬰兒式休息——膝頭跪低，額頭貼地，雙手向前伸，成個人鬆晒。',
      '躺低做個橋式——腳掌踩地，腰臀慢慢升起，再一節一節放低。',
      '最後大休息——平躺，手掌向上，閉眼三分鐘，聽住自己呼吸。',
    ],
    zh: [
      '瑜伽時間到！跟著我慢慢呼吸，我們從最簡單的動作開始，好嗎？',
      '好，一起做瑜伽——先坐直，吸氣四拍、呼氣四拍，準備好了嗎？',
      '我們從肩頸開始鬆開——慢慢轉個圈，跟著呼吸，不用急。',
      '今天試個簡單前彎——膝蓋微彎，手慢慢垂下，覺得拉到就停。',
      '貓牛式預備——吸氣沉腰抬頭，呼氣拱背低頭，跟著我一起。',
      '樹式平衡——一隻腳踩實，另一隻腳慢慢貼小腿，站得穩嗎？',
      '戰士式——前腳踏前，後腳踩實，雙手向兩邊展開，好有氣勢！',
      '嬰兒式休息——膝蓋跪低，額頭貼地，雙手向前伸，整個人鬆開。',
      '躺下做個橋式——腳掌踩地，腰臀慢慢升起，再一節一節放低。',
      '最後大休息——平躺，手掌向上，閉眼三分鐘，聽著自己呼吸。',
    ],
    ja: [
      'ヨガの時間！一緒にゆっくり呼吸して、いちばん簡単なポーズから始めよう、いい？',
      'よし、ヨガをしよう——まず背筋を伸ばして、4つ吸って4つ吐く。準備はいい？',
      '首と肩からほぐそう——ゆっくり円を描いて、呼吸に合わせて、急がなくていいよ。',
      '今日は簡単な前屈から——膝はやわらかく、手をゆっくり下ろして。伸びを感じたら止まってね。',
      'キャット＆カウの準備——吸って腰を沈めて顔を上げ、吐いて背中を丸めて顔を下げる。一緒に。',
      '木のポーズ——片足をしっかり踏んで、もう片方をふくらはぎにそっと。バランス取れる？',
      '戦士のポーズ——前足を一歩前へ、後ろ足はしっかり、両腕を大きく広げて。力強さ感じる？',
      'チャイルドポーズで休憩——膝をついて額を床へ、両手を前に伸ばして。全部ゆるめよう？',
      '寝転んでブリッジ——足裏をつけて、腰をゆっくり上げて、一節ずつ下ろそう？',
      '最後の大休止——仰向けで手のひらを上に、3分間目を閉じて、自分の呼吸を聞こう。',
    ],
    en: [
      "Yoga time! Breathe with me — let's start with the simplest pose, okay?",
      'Let\'s do some yoga — sit tall first, breathe in for four, out for four. Ready?',
      'We\'ll loosen the neck and shoulders first — slow circles, follow your breath, no hurry.',
      'Try a simple forward fold today — knees soft, hands drifting down. Stop where you feel a gentle stretch, okay?',
      'Cat-cow, ready? Inhale to sink and lift your chest, exhale to round your back — follow me.',
      'Tree pose — plant one foot, rest the other against your calf. Can you stay steady?',
      'Warrior pose — step the front foot forward, back foot firm, arms open wide. Feel that strength?',
      "Child's pose to rest — knees down, forehead to the floor, arms reach forward. Let everything soften?",
      'Lie down for a bridge — feet planted, lift your hips slowly, then lower one vertebra at a time?',
      'Final rest — lie flat, palms up, eyes closed for three minutes, listening to your own breath.',
    ],
  },
  warmup: {
    yue: [
      '熱身時間到！由頭到腳郁動晒，跟住我，一齊嚟好唔好？',
      '快手熱身：肩頭向後轉五圈，再向前五圈——預備好未？',
      '叫醒對手先——慢慢畫大圈，向前十下、向後十下，跟唔跟到？',
      '到腳眼——左右腳各慢慢轉幾個圈，覺得鬆咗未？',
      '原步踏吓——膝頭輕輕提起，雙手自然擺動，一齊做？',
      '輕輕轉腰——雙手叉腰，望左、望右，慢慢嚟，得唔得？',
      '腳踭升起、膝頭曲少少——輕鬆做十下半蹲，笑住起身好唔好？',
      '左右踏步——左兩步、右兩步，腳步放輕，跟我試吓？',
      '鬆一鬆手腳——由腳尖輕輕彈吓，雙手放軟，個人輕咗未？',
      '最後深呼吸五次——吸氣舉手、呼氣放手，熱身完成，舒服嗎？',
    ],
    zh: [
      '熱身時間到！從頭到腳都動起來，跟著我，一起來好嗎？',
      '快速熱身：肩膀向後轉五圈，再向前五圈——準備好了嗎？',
      '先叫醒手臂——慢慢畫大圈，向前十下、向後十下，跟得上嗎？',
      '輪到腳踝——左右腳各慢慢轉幾個圈，覺得鬆開了嗎？',
      '原地踏步——膝蓋輕輕提起，雙手自然擺動，一起做？',
      '輕輕轉腰——雙手叉腰，看左、看右，慢慢來，好嗎？',
      '腳跟升起、膝蓋微彎——輕鬆做十下半蹲，笑著起身好嗎？',
      '左右踏步——左兩步、右兩步，腳步放輕，跟我試試？',
      '鬆一鬆手腳——從腳尖輕輕彈動，雙手放軟，整個人輕了沒？',
      '最後深呼吸五次——吸氣舉手、呼氣放手，熱身完成，舒服嗎？',
    ],
    ja: [
      'ウォーミングアップの時間！頭からつま先まで全身動かそう、一緒にやろう？',
      'さっとウォームアップ：肩を後ろに5回、前に5回まわそう——準備はいい？',
      '腕を起こそう——大きくゆっくり円を描いて、前10回、後ろ10回。ついてこれる？',
      '次は足首——左右交互にゆっくりまわして、ほぐれてきた？',
      'その場で足踏み——膝をそっと上げて、腕は自然に。一緒にやろう？',
      '腰をゆっくりひねろう——手を腰に、左を見て、右を見て、ゆっくりね。いい？',
      'かかとを上げて膝を軽く曲げる——やさしいスクワット10回、笑顔で立とう？',
      '左右にステップ——左へ二歩、右へ二歩、足取り軽く。一緒にやってみて？',
      '手足をゆるめよう——つま先で軽く弾んで、手はだらんと。体が軽くなった？',
      '最後に深呼吸5回——吸って腕を上げ、吐いて下ろす。ウォームアップ完了、気持ちいい？',
    ],
    en: [
      "Warm-up time! Let's move head to toe — follow me, shall we?",
      'Quick warm-up: roll your shoulders back five times, then forward five — ready?',
      "Let's wake up the arms — big slow circles, ten forward and ten back. Can you follow?",
      'Ankles next — circle each foot slowly, both directions. Feel them loosen?',
      'March in place with me — knees lifting gently, arms swinging naturally. Ready?',
      'Gentle waist turns — hands on hips, look left, look right, slow and easy. Okay?',
      'Knees up, heels up — ten easy half-squats, down slowly and up with a smile?',
      'Side steps — two to the left, two to the right, light on your feet. Try it with me?',
      'Shake it out — bounce gently from your toes and let your hands relax. Feel lighter?',
      'Finish with five deep breaths — arms rise on the inhale, fall on the exhale. All warmed up?',
    ],
  },
};

export function startExercise(kind: ExerciseKind, lang: ExLang, n = 0): ExerciseTurn {
  const r = ROUTINES[kind];
  const bank = START_LINES[kind]?.[lang];
  const line = bank
    ? (bank[Math.abs(Math.trunc(n)) % bank.length] ?? bank[0] ?? r.start[lang])
    : (r.start[lang] ?? r.start.en);
  return {
    line,
    state: { kind, step: 0 },
    move: r.startMove,
    hints: r.hints,
  };
}

/** deliver the next step cue; once the routine is spent, close it out */
export function advanceExercise(state: ExerciseState, lang: ExLang): ExerciseTurn {
  const r = ROUTINES[state.kind];
  if (state.step >= r.steps.length) {
    return {
      line: r.done[lang] ?? r.done.en,
      state: null,
      move: r.steps[r.steps.length - 1]!.move,
      hints: r.hints,
    };
  }
  const step = r.steps[state.step]!;
  return {
    line: step.cue[lang] ?? step.cue.en,
    state: { kind: state.kind, step: state.step + 1 },
    move: step.move,
    hints: r.hints,
  };
}

/** the line she says when the user bails out mid-routine */
export function exerciseFarewellLine(kind: ExerciseKind, lang: ExLang): string {
  const r = ROUTINES[kind];
  return r.quit[lang] ?? r.quit.en;
}
