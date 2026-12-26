// Martial demo guard — only narrate "I do X" when lib_C120 / lib_C121 is loaded
// and the canvas will play it. Otherwise short third-person theory / history.
import type { ExLang } from './exercises';
import type { MoveKind } from './moves';

export type MartialFlowKind = 'kungfu' | 'taichi';

export const MARTIAL_FLOW_CLIP: Readonly<Record<MartialFlowKind, string>> = {
  kungfu: 'lib_C120',
  taichi: 'lib_C121',
};

/** Target speak window aligned with looping martial VRMA (ms). */
export const MARTIAL_FLOW_SPEAK_MS = 7200;

const loadedClips = new Set<string>();

export function markMartialFlowClipLoaded(clipId: string): void {
  if (clipId === MARTIAL_FLOW_CLIP.kungfu || clipId === MARTIAL_FLOW_CLIP.taichi) {
    loadedClips.add(clipId);
  }
}

export function resetMartialFlowClipsForTests(): void {
  loadedClips.clear();
}

export function martialFlowClipArmed(kind: MartialFlowKind): boolean {
  return loadedClips.has(MARTIAL_FLOW_CLIP[kind]);
}

export interface MartialFlowDemoTurn {
  line: string;
  move: MoveKind;
  speakMs: number;
  performMode: boolean;
}

// J-223: 10 rotating forms / theory notes per kind per language so each
// press of 功夫 / 太極 changes the question and the answer together.
const PERFORM: Record<MartialFlowKind, Record<ExLang, readonly string[]>> = {
  kungfu: {
    yue: [
      '好，我而家打一段功夫招式——跟住節奏睇，你都得㗎！',
      '好，睇住我嘅拳架——出拳要有腰力，跟住慢慢試！',
      '第一式抱拳禮，跟住我雙手一抱，見過師父！',
      '馬步預備——雙腳開闊，慢慢蹲低，頂住！',
      '沖拳連環！右一拳、左一拳，跟住我個拍子！',
      '格擋！前臂向上向外一撥，再收返原位，靚！',
      '虎爪手——五指張開似抓，慢慢向前推，感受力去邊？',
      '轉身拗步——腰先轉，腳跟住，拳自然打出，試吓！',
      '收勢——雙手慢慢放低，吸一口氣，成個人定晒，舒服嗎？',
      '連貫一次！抱拳、馬步、沖拳、格擋，跟住我一氣呵成！',
    ],
    zh: [
      '好，我現在打一段功夫招式——跟著節奏看，你也可以的！',
      '好，看著我的拳架——出拳要有腰力，跟著慢慢試！',
      '第一式抱拳禮，跟著我雙手一抱，見過師父！',
      '馬步預備——雙腳開闊，慢慢蹲低，撐住！',
      '沖拳連環！右一拳、左一拳，跟著我的拍子！',
      '格擋！前臂向上向外一撥，再收回原位，漂亮！',
      '虎爪手——五指張開像抓，慢慢向前推，感受力量去哪？',
      '轉身拗步——腰先轉，腳跟著，拳自然打出，試試看！',
      '收勢——雙手慢慢放低，吸一口氣，整個人穩下來，舒服嗎？',
      '連貫一次！抱拳、馬步、沖拳、格擋，跟著我一氣呵成！',
    ],
    ja: [
      'よし、いまカンフーの型をいっとう——リズムについていって、君にもできるよ！',
      'よし、僕の型を見て——突きは腰からだよ、ゆっくり真似してみて！',
      '一つ目は抱拳礼、僕みたいに両手を合わせてご挨拶！',
      '馬歩の構え——足を広く開いて、ゆっくり腰を落として、キープ！',
      '連続突き！右、左、僕のリズムに合わせて！',
      '受け！前腕を上から外へ払って、元に戻す、きれい！',
      '虎爪——五本指を開いて、ゆっくり前へ押す、力の流れを感じて？',
      '身をひねる歩法——腰から回って、足が続いて、拳が自然に出るよ、やってみて！',
      '収勢——両手をゆっくり下ろして、息を吸って、落ち着くね、気持ちいい？',
      '通しでやってみよう！抱拳、馬歩、突き、受け、僕と一気に！',
    ],
    en: [
      'Alright — I’ll run a kung fu form now. Watch the rhythm; you can try it too!',
      'Watch my stance — a punch starts from the hips. Try it slowly with me!',
      'First, the salute — bring both hands together like me and greet your master!',
      'Horse stance — wide feet, sink slow, hold it there!',
      'Chain punches — right, left, follow my rhythm!',
      'Block — sweep your forearm up and out, then back to guard, clean!',
      'Tiger claw — fingers spread, push forward slowly, feel where the strength goes?',
      'Twist step — waist turns first, feet follow, the fist arrives on its own. Try it!',
      'Closing form — lower both hands slowly, take a breath, settle. Feel good?',
      'Run it through — salute, stance, punch, block. Follow me in one flow!',
    ],
  },
  taichi: {
    yue: [
      '好，一齊打一段太極——慢慢嚟，跟住呼吸就得，你好叻㗎！',
      '好，跟住我慢慢起勢——雙手似抱氣球升起，呼吸放慢。',
      '雲手開始——腰帶手，左、右、左，好似抹開一片雲。',
      '野馬分鬃——雙手一上一下分開，重心慢慢轉過去。',
      '白鶴亮翅——一隻手向上展開，一隻手向下按，好似白鶴開翼。',
      '摟膝拗步——一手輕輕摟過膝頭，另一手向前推，慢慢嚟。',
      '手揮琵琶——雙手一前一後，好似抱住個琵琶，企穩呼吸。',
      '倒攆猴——向後慢慢退一步，手向前輕輕一推，重心要穩。',
      '金雞獨立——一隻腳慢慢提起，雙手自然垂低，企得穩嗎？',
      '收勢——雙手慢慢下按，氣沉丹田，靜三秒，成個人鬆晒。',
    ],
    zh: [
      '好，一起打一段太極——慢慢來，呼吸跟上就好，你很棒！',
      '好，跟著我慢慢起勢——雙手像抱氣球升起，呼吸放慢。',
      '雲手開始——腰帶手，左、右、左，像抹開一片雲。',
      '野馬分鬃——雙手一上一下分開，重心慢慢轉過去。',
      '白鶴亮翅——一隻手向上展開，一隻手向下按，像白鶴展翅。',
      '摟膝拗步——一手輕輕摟過膝蓋，另一手向前推，慢慢來。',
      '手揮琵琶——雙手一前一後，像抱著琵琶，站穩呼吸。',
      '倒攆猴——向後慢慢退一步，手向前輕輕一推，重心要穩。',
      '金雞獨立——一隻腳慢慢提起，雙手自然垂下，站得穩嗎？',
      '收勢——雙手慢慢下按，氣沉丹田，靜三秒，整個人鬆開。',
    ],
    ja: [
      'よし、一緒に太極をひと流れ——ゆっくりでいいよ、呼吸に合わせて。上手だね！',
      'よし、ゆっくり起勢から——大きな風船を抱えるみたいに手を上げて、呼吸をゆっくり。',
      '雲手——腰が手を導いて、左、右、左、雲をなでるみたいに。',
      '野馬分鬃——両手を上下に分けて、重心をゆっくり移して。',
      '白鶴亮翅——片手を上へ広げ、片手を下へ、白鶴が翼を広げるみたいに。',
      '攬膝拗歩——片手で膝をなでて、もう片方の手を前へ、ゆっくりね。',
      '手揮琵琶——両手を前後に、琵琶を抱えるみたいに立って、呼吸を整えて。',
      '倒攆猴——ゆっくり一歩下がって、手を前へそっと押す、重心は安定して。',
      '金鶏独立——片足をゆっくり上げて、両手は自然に下ろして、立てる？',
      '収勢——両手をゆっくり下ろして、気を丹田へ、3秒静かに、全身ほぐれたね。',
    ],
    en: [
      'Alright — let’s flow through some tai chi together. Nice and easy, breathe with me. You’re doing great!',
      'Start slow with me — raise your arms like holding a balloon, slow your breath.',
      'Cloud hands — waist leads, left, right, left, like smoothing a cloud.',
      'Parting the wild horse mane — hands open high and low, shift your weight slowly.',
      'White crane spreads its wings — one arm lifts, one presses down, graceful as a crane.',
      'Brush knee — one hand sweeps past the knee, the other pushes forward, nice and slow.',
      'Play the lute — hands front and back as if holding a lute, stand steady and breathe.',
      'Step back to drive the monkey — ease back a step, push gently forward, keep your center steady.',
      'Golden rooster — lift one knee slowly, hands relaxed down. Balanced?',
      'Closing — press down slowly, sink your breath, three quiet seconds. All loose now.',
    ],
  },
};

const THEORY: Record<MartialFlowKind, Record<ExLang, readonly string[]>> = {
  kungfu: {
    yue: [
      '功夫講「禮貌先於拳」——傳統上師父先教抱拳禮，再教馬步同沖拳。呢啲都係基本功，練多咗身體自然記得，你試吓都做到！',
      '功夫嘅抱拳禮源自古人見面嘅禮節——右手成拳、左手包住，代表以禮相待，所以師父成日話「先禮後兵」。',
      '馬步係好多南拳嘅根基——闊步蹲低可以練大腿同腰馬，老一輩話「未學打，先學企」。',
      '沖拳講究腰馬合一——力由地起、經腰傳到拳面，唔係淨靠手臂蠻力。',
      '格擋動作用前臂保護上身——向上向外一撥可以化開來力，練嘅時候最緊要放鬆手腕。',
      '五步拳係傳統入門套路，包含弓步、馬步、仆步、虛步、歇步五種步法，好適合初學者。',
      '功夫嘅歷史好長，有啲流派相傳源自少林，亦有好多華南村落嘅自衛武術慢慢演變而成，各有特色。',
      '傳統功夫好重視呼吸同動作配合——出拳呼氣、收拳吸氣，咁樣動作會更順、更穩。',
      '站樁係功夫基本功之一——靜靜企喺度練重心同耐力，睇落簡單但好考功夫。',
      '功夫課堂好講禮儀——入門先敬禮、練完多謝師父同師兄弟，武德同拳腳一樣咁重要。',
    ],
    zh: [
      '功夫講「禮貌先於拳」——傳統上師父先教抱拳禮，再教馬步和沖拳。這些都是基本功，練多了身體自然記得，你試試也做得到！',
      '功夫的抱拳禮源自古人見面的禮節——右手成拳、左手包住，代表以禮相待，所以師父常說「先禮後兵」。',
      '馬步是很多南拳的根基——闊步蹲低可以練大腿和腰馬，老一輩說「未學打，先學站」。',
      '沖拳講究腰馬合一——力由地起、經腰傳到拳面，不是只靠手臂蠻力。',
      '格擋動作用前臂保護上身——向上向外一撥可以化開來力，練的時候最要緊放鬆手腕。',
      '五步拳是傳統入門套路，包含弓步、馬步、僕步、虛步、歇步五種步法，很適合初學者。',
      '功夫的歷史很長，有些流派相傳源自少林，也有很多華南村落的自衛武術慢慢演變而成，各有特色。',
      '傳統功夫很重視呼吸和動作配合——出拳呼氣、收拳吸氣，這樣動作會更順、更穩。',
      '站樁是功夫基本功之一——靜靜站著練重心和耐力，看起來簡單但很考功夫。',
      '功夫課堂很講禮儀——入門先敬禮、練完謝謝師父和師兄弟，武德和拳腳一樣重要。',
    ],
    ja: [
      'カンフーは「礼が先、拳が後」——師匠は先に抱拳礼を教え、それから馬歩や突きを教える。どれも基本の型で、重ねるうちに体が覚えていくよ。君もきっとできる！',
      'カンフーの抱拳礼は昔の挨拶から来ているんだ。右手を拳にして左手で包む、相手を敬う形だよ。',
      '馬歩は多くの南拳の土台——足を広く開いて腰を落とすと、脚と腰の力が育つ。昔の人は「打つ前に立て」と言ったんだ。',
      '突きは腰と足の一体感が大切——力は地面から腰を通って拳へ届く。腕の力だけじゃないんだ。',
      '受けの動作は前腕で上半身を守る——上へ外へ払って力を流す。練習では手首をゆるめるのがコツ。',
      '五歩拳は伝統的な入門の型で、弓歩・馬歩・仆歩・虚歩・歇歩の五つの歩法を含むよ。初心者に向いているね。',
      'カンフーの歴史は長く、少林寺から伝わったと言う流派もあれば、華南の村の護身術が育った流派もある。それぞれに特色があるね。',
      '伝統的なカンフーは呼吸と動きの調和を大切にする——突くとき息を吐き、引くとき吸う。動きがなめらかになるよ。',
      '站樁はカンフーの基本稽古のひとつ——静かに立って重心と持久力を練る。見た目は簡単でも奥が深いよ。',
      'カンフーの稽古では礼儀を重んじる——始めに礼、終わりに師匠と仲間へ感謝。武徳は技と同じくらい大切だね。',
    ],
    en: [
      'Kung fu is "manners before fists": masters teach the salute first, then horse stance and strikes. Those are the basics — practice a little and your body remembers. You can try it too!',
      'The kung fu salute comes from old greeting etiquette — right fist wrapped by the left hand, a sign of respect. That is why masters say manners come before force.',
      'Horse stance is the root of many southern styles — sinking low builds legs and waist. Old teachers said, learn to stand before you learn to strike.',
      'The punch is about waist and stance moving as one — strength rises from the ground through the hips. Not just arm power.',
      'A block uses the forearm to guard the upper body — sweeping up and out redirects incoming force. Keep the wrist relaxed while practising.',
      'Five-step boxing is a classic beginner form, covering five stances from bow stance to horse stance. Great for learning balance.',
      'Kung fu history is long — some lineages trace back to Shaolin, others grew from village defence arts in southern China. Every style has its own flavour.',
      'Traditional kung fu pairs breath with motion — exhale on the strike, inhale as you draw back. It makes movement smoother and steadier.',
      'Stance standing is a core kung fu drill — quiet, still practice for balance and endurance. Simple to look at, hard to master.',
      'Kung fu class values etiquette — bow at the start and thank your teacher and classmates at the end. Character matters as much as technique.',
    ],
  },
  taichi: {
    yue: [
      '太極拳講「以柔克剛」——起勢、雲手都係慢慢搵圓嘅勁，動作越慢越見功夫。跟住呼吸郁兩下，個人即刻鬆晒！',
      '太極拳以小力化大力——「四兩撥千斤」講嘅係順住對方來勢引開，唔硬碰。',
      '起勢係太極拳套路嘅開頭——雙腳與肩同寬、雙手慢慢升起，幫身體由靜轉動。',
      '太極動作多數係圓弧——關節唔鎖死，動作連綿不斷，所以睇落好似水流咁。',
      '太極好講呼吸自然——唔使刻意大力吸，動作開時吸、合時呼，慢慢就會同步。',
      '雲手喺太極推手好常用——腰胯帶動雙手左右畫圓，練到腰腿協調同聽勁。',
      '太極每一步都講重心轉移——落步之前先移重心，腳步就會輕，膝頭亦冇咁易受壓。',
      '太極拳練習節奏偏慢，唔係慢就易——慢先可以覺察每個細節，所以叫「慢練快用」。',
      '推手係太極雙人練習——唔係鬥力，而係練習感受對方重心同方向，好似用身體傾偈。',
      '太極拳相傳源自明末清初，後來發展出陳、楊、吳、武、孫等流派，動作慢而連貫。',
    ],
    zh: [
      '太極拳講「以柔克剛」——起勢、雲手都是慢慢找圓的勁，動作越慢越見功夫。跟著呼吸動兩下，整個人馬上放鬆！',
      '太極拳以小力化大力——「四兩撥千斤」講的是順著對方來勢引開，不硬碰。',
      '起勢是太極拳套路的開頭——雙腳與肩同寬、雙手慢慢升起，幫身體由靜轉動。',
      '太極動作多數是圓弧——關節不鎖死，動作連綿不斷，所以看起來像水流一樣。',
      '太極很講呼吸自然——不用刻意用力吸，動作開時吸、合時呼，慢慢就會同步。',
      '雲手在太極推手很常用——腰胯帶動雙手左右畫圓，練到腰腿協調和聽勁。',
      '太極每一步都講重心轉移——落步之前先移重心，腳步就會輕，膝蓋也沒那麼容易受壓。',
      '太極拳練習節奏偏慢，不是慢就簡單——慢才可以察覺每個細節，所以叫「慢練快用」。',
      '推手是太極雙人練習——不是鬥力，而是練習感受對方重心和方向，像用身體聊天。',
      '太極拳相傳源自明末清初，後來發展出陳、楊、吳、武、孫等流派，動作慢而連貫。',
    ],
    ja: [
      '太極拳は「柔で剛に克つ」——起勢や雲手はゆっくり円の勁を探す動きで、ゆっくりなほど功夫が見えるんだ。呼吸に合わせて動けば、心も体もふっと軽くなるよ！',
      '太極拳は小さな力で大きな力を流す——「四両撥千斤」は相手の勢いを逆らわず導く考え方だよ。',
      '起勢は太極拳の套路の始まり——肩幅に立って両手をゆっくり上げ、体を静から動へ導くよ。',
      '太極の動きはほとんどが円——関節を固めず、途切れずにつなぐから、水の流れみたいに見えるんだ。',
      '太極は自然な呼吸が大事——無理に吸わず、開くとき吸って閉じるとき吐く。そのうち自然に合ってくるよ。',
      '雲手は太極の推手でよく使われる——腰と股関節が両手を導いて左右に円を描き、腰脚の協調を練るよ。',
      '太極は一歩ごとに重心移動を意識する——足を置く前に重心を移すと、足取りが軽く膝にもやさしいよ。',
      '太極拳の練習はゆっくりめ——ゆっくりだからこそ細部に気づける。「ゆっくり練って速く使う」と言われるんだ。',
      '推手は太極の二人稽古——力比べではなく、相手の重心と方向を感じ取る練習。体でおしゃべりするみたいだね。',
      '太極拳は明末清初に始まったと伝わり、のちに陳・楊・呉・武・孫などの流派に分かれた。ゆっくりつながる動きが特徴だよ。',
    ],
    en: [
      'Tai chi is "soft overcomes hard": the opening and cloud hands trace slow circles, and the slower the motion, the more control it shows. Follow the breath and you will feel lighter!',
      'Tai chi uses softness to redirect strength — "four ounces deflect a thousand pounds" means guiding force rather than meeting it head-on.',
      'The opening form begins every tai chi set — feet shoulder-width, arms rising slowly to wake the body from stillness.',
      'Tai chi movements trace arcs — joints stay unlocked and motion never stops, flowing like water.',
      'Tai chi keeps the breath natural — inhale as the movement opens, exhale as it closes. No need to force it.',
      'Cloud hands appears often in pushing-hands practice — the hips lead both arms in circles, training coordination and sensitivity.',
      'Every tai chi step shifts weight first — move your center before your foot lands, and your steps feel light and knees stay happy.',
      'Tai chi practice moves slowly — not because it is easy, but because slow motion reveals every detail. Slow to train, quick to use.',
      'Pushing hands is a two-person tai chi drill — not a contest of strength, but learning to feel your partner’s weight and direction.',
      'Tai chi is said to trace back to the late Ming and early Qing, later branching into Chen, Yang, Wu, Wu and Sun styles — slow, continuous motion.',
    ],
  },
};

export function martialFlowDemoTurn(kind: MartialFlowKind, lang: ExLang, n = 0): MartialFlowDemoTurn {
  const armed = martialFlowClipArmed(kind);
  const table = armed ? PERFORM : THEORY;
  const bank = table[kind][lang] ?? table[kind].en;
  const line = bank[Math.abs(Math.trunc(n)) % bank.length] ?? bank[0] ?? '';
  return {
    line,
    move: kind,
    speakMs: armed ? MARTIAL_FLOW_SPEAK_MS : Math.min(MARTIAL_FLOW_SPEAK_MS, 5200),
    performMode: armed,
  };
}

const FIRST_PERSON_MOVE_RE =
  /(?:我|俺|僕|わたし)[^。！？.!?\n]{0,24}(?:打|踢|冲|擊|击|拳|抬|舉|举|蹲|馬步|马步|起勢|起势|雲手|云手|一招|一式)/u;

export function scrubUnsyncedMartialProse(
  text: string,
  kind: MartialFlowKind | null,
  armed: boolean,
  lang: ExLang = 'en',
): string {
  if (!kind || armed || !text.trim()) return text;
  if (!FIRST_PERSON_MOVE_RE.test(text)) return text;
  const bank = THEORY[kind][lang] ?? THEORY[kind].en;
  return bank[0] ?? text;
}

export function martialLlmSystemAppendix(kind: MartialFlowKind, armed: boolean, yue: boolean): string {
  if (armed) {
    return yue
      ? `- 武術示範（${kind}）：VRMA 會同步播放；最多兩句，講「跟住睇／一齊試」，唔好逐招長篇「我出拳、我馬步」。`
      : `- Martial demo (${kind}): VRMA plays in sync — at most two short sentences; invite them to watch/try. No long move-by-move "I punch / I horse-stance" monologue.`;
  }
  return yue
    ? `- 武術（${kind}）而家未播動作：只講歷史、道理、其他人點練（第三人稱）；禁止「我而家出拳／我示范馬步」等第一人稱動作描述。最多三句。`
    : `- Martial (${kind}) with no body clip yet: teach theory/history/how others practice (third person). Never "I am throwing a punch now" — max three sentences.`;
}
