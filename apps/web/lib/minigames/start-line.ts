import type { ActionGame } from './types';

type GameLang = 'yue' | 'zh' | 'ja' | 'en';

const START: Record<ActionGame, Record<GameLang, string>> = {
  tag: {
    yue: '好，一齊玩捉人。你嚟捉我，準備好未？',
    zh: '好，一起玩捉人遊戲。你來抓我，準備好了嗎？',
    ja: 'よし、鬼ごっこしよう。あなたが鬼ね。準備はいい？',
    en: 'Okay — tag game. You try to catch me. Ready?',
  },
  lane: {
    yue: '好，一齊玩三線躲避。左右閃，準備好未？',
    zh: '好，一起玩三線躲避。左右閃開，準備好了嗎？',
    ja: 'よし、3レーン回避をしよう。左右によけて、準備はいい？',
    en: 'Okay — lane dodge. Sidestep left and right. Ready?',
  },
};

export function actionGameStartLine(kind: ActionGame, lang?: string): string {
  const L: GameLang = lang === 'zh' || lang === 'ja' || lang === 'en' || lang === 'yue' ? lang : 'yue';
  return START[kind][L];
}
