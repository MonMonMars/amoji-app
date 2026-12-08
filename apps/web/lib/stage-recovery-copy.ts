// Copy for the stage-recovery overlay. Kept out of the component so the four
// shipped languages are asserted, not eyeballed.

export interface StageRecoveryCopy {
  /** What happened. */
  title: string;
  /** What the tap does. */
  action: string;
}

const COPY: Record<'en' | 'yue' | 'zh' | 'ja', StageRecoveryCopy> = {
  en: { title: 'The 3D view stopped', action: 'Tap to restore' },
  yue: { title: '立體畫面停咗', action: '撳一下還原' },
  zh: { title: '立体画面停了', action: '点一下还原' },
  ja: { title: '3D表示が止まりました', action: 'タップで復元' },
};

export function stageRecoveryCopy(lang: string | undefined): StageRecoveryCopy {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja') return COPY[lang];
  return COPY.en;
}
