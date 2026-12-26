import type { ActionGame } from './types';

type GameLang = 'yue' | 'zh' | 'ja' | 'en';

const TAG_STARTS: Record<GameLang, readonly string[]> = {
  yue: [
    '好，一齊玩捉人。你嚟捉我，準備好未？',
    '捉人啦！我跑得唔快，你試吓追到我？',
    '好嘢，你係捉人嗰個！數三聲就開始——三、二、一！',
    '我哋玩捉人，我閃左閃右，你睇準先捉過嚟！',
    '公園捉人大賽開始！我跑去長椅嗰邊，你追唔追到？',
    '捉人遊戲嚟喇，我匿埋喺轉角位，你數到十就嚟搵我！',
    '再玩一鋪捉人！今次我走快少少，你要加油呀！',
    '預備——開始！我喺你後面出現喇，捉我啦！',
    '追追追！我跳過石壆再跑返轉頭，你捉到我就贏！',
    '最後一回合捉人，我慢慢跑俾你追，捉到我就擊掌！',
  ],
  zh: [
    '好，一起玩捉人。你來抓我，準備好了嗎？',
    '捉人啦！我跑得不快，你試試追到我？',
    '好耶，你是抓人的那個！數三聲就開始——三、二、一！',
    '我們玩捉人，我閃左閃右，你看準再抓過來！',
    '公園捉人大賽開始！我跑到長椅那邊，你追得到嗎？',
    '捉人遊戲來了，我躲在轉角，你數到十就來找我！',
    '再玩一局捉人！這次我走快一點，你要加油呀！',
    '預備——開始！我出現在你後面了，抓我呀！',
    '追追追！我跳過石階再跑回來，你抓到我算你贏！',
    '最後一回合捉人，我慢慢跑給你追，抓到我就擊掌！',
  ],
  ja: [
    'よし、鬼ごっこしよう。あなたが鬼ね。準備はいい？',
    '鬼ごっこだよ！わたしはそんなに速くないから、追いつけるか試してみて？',
    'いいね、君が鬼だよ！三つ数えたらスタート——さん、に、いち！',
    '左右に逃げるから、よく見て捕まえてね！',
    '公園の鬼ごっこ大会、始まるよ！ベンチのほうへ走るね、追いつける？',
    'かくれ鬼ごっこ！角のところに隠れるから、十数えたら探しに来てね！',
    'もう一回鬼ごっこ！今度は少し速く走るよ、頑張って！',
    'よーい——スタート！後ろに現れたよ、捕まえて！',
    '追いかけっこ！段を飛び越えて戻るから、捕まえられたら勝ち！',
    '最後の鬼ごっこ、ゆっくり走るから捕まえたらハイタッチしよう！',
  ],
  en: [
    'Okay — tag game. You try to catch me. Ready?',
    'Tag! I am not very fast — think you can catch me?',
    'You are it! Count to three and we start — three, two, one!',
    'I will dodge left and right; watch closely before you reach for me!',
    'Park tag championship starts now! I am heading for the bench — can you catch up?',
    'Hide-and-seek tag: I will tuck around the corner. Count to ten and come find me!',
    'One more round of tag! I will go a little quicker this time — keep up!',
    'Ready, set — go! I am behind you, catch me if you can!',
    'Chase time! I will hop the step and double back — tag me and you win!',
    'Last round of tag: I will jog gently for you. Catch me and we high-five!',
  ],
};

const LANE_START: Record<GameLang, string> = {
  yue: '好，一齊玩三線躲避。左右閃，準備好未？',
  zh: '好，一起玩三線躲避。左右閃開，準備好了嗎？',
  ja: 'よし、3レーン回避をしよう。左右によけて、準備はいい？',
  en: 'Okay — lane dodge. Sidestep left and right. Ready?',
};

// J-223: tag start lines rotate through 10 distinct invitations per language.
// Index 0 keeps the original line older tests pin.
export function actionGameStartLine(kind: ActionGame, lang?: string, n = 0): string {
  const L: GameLang = lang === 'zh' || lang === 'ja' || lang === 'en' || lang === 'yue' ? lang : 'yue';
  if (kind === 'tag') {
    const bank = TAG_STARTS[L] ?? TAG_STARTS.yue;
    return bank[Math.abs(Math.trunc(n)) % bank.length] ?? bank[0] ?? '';
  }
  return LANE_START[L];
}
