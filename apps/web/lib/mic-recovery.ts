'use client';
/**
 * Mic failure classification + recovery copy (input side only).
 *
 * WHY THIS EXISTS
 * ---------------
 * A `getUserMedia` failure used to be folded into one `'denied'` outcome and
 * then swallowed: ChatPanel set `micDismissed` and returned. The hero mic then
 * showed a crossed mic with NO message, which is indistinguishable from a dead
 * button — the owner's "the mic turned off, cannot turn on the mic button".
 *
 * On iPhone that is worse than it sounds: once the page is denied, WebKit
 * remembers "Don't allow" for that page/app and `getUserMedia` rejects with
 * `NotAllowedError` instantly, forever, without a prompt. So the ONLY honest
 * recovery is (a) a visible explanation, (b) a Settings path, and (c) a reload
 * — and every tap must re-probe instead of latching the first failure.
 *
 * NOTHING here is cached to storage. `micEnvIssue()` is re-evaluated on every
 * interaction, so a bundle that started on an insecure origin, or a user who
 * changed the permission in Settings, recovers on the next tap.
 */
import type { Lang } from './prefs';

/** Why the mic could not open. `null` means it opened. */
export type MicIssue =
  | 'no-speech-api' // browser has no SpeechRecognition at all
  | 'insecure' // not a secure context (file://, plain http://)
  | 'no-media-devices' // navigator.mediaDevices missing (old WebView / locked-down browser)
  | 'denied' // NotAllowedError — the sticky one on iOS
  | 'service-blocked' // recognizer 'service-not-allowed' — dictation/service off, NOT the site permission
  | 'service-unreachable' // recognizer 'network' — the speech service is blocked/unreachable, mic is fine
  | 'busy' // NotReadableError / AbortError — another app or a stale track holds the mic
  | 'no-device' // NotFoundError — this device has no capture hardware
  | 'constraint' // OverconstrainedError — the browser rejected OUR audio options
  | 'error'; // anything else — a transient failure, always retryable

/**
 * Platform/API state, checked on EVERY interaction (never memoised).
 * Returns `null` when capture *can* be attempted.
 */
export function micEnvIssue(): MicIssue | null {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'no-media-devices';
  // `isSecureContext` is undefined on very old browsers — only trust a literal false.
  if ((window as { isSecureContext?: boolean }).isSecureContext === false) return 'insecure';
  const md = (navigator as { mediaDevices?: { getUserMedia?: unknown } }).mediaDevices;
  if (!md || typeof md.getUserMedia !== 'function') return 'no-media-devices';
  return null;
}

/** Map a `getUserMedia` rejection onto a recoverable issue. */
export function classifyMicError(err: unknown): MicIssue {
  const name = (err as { name?: string } | null | undefined)?.name ?? '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'denied';
    case 'SecurityError':
      return 'insecure';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'no-device';
    // The device exists but rejected the audio options WE asked for. Calling
    // this "no microphone" sent the owner to check hardware for our bug.
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'constraint';
    case 'NotReadableError':
    case 'AbortError':
    case 'TrackStartError':
    case 'DeviceInUseError':
      return 'busy';
    default:
      return 'error';
  }
}

/** Map a Web Speech `onerror` code onto the same vocabulary. */
export function micIssueFromRecognitionError(reason?: string): MicIssue | null {
  if (!reason) return null;
  if (reason === 'not-allowed') return 'denied';
  // 'service-not-allowed' is the recognizer's own service being off (iPhone
  // Dictation disabled, locked-down browser), NOT the per-site mic permission
  // — telling the owner to fix the site permission sends them to a toggle
  // that is already on.
  if (reason === 'service-not-allowed') return 'service-blocked';
  if (reason === 'network') return 'service-unreachable';
  if (reason === 'audio-capture') return 'no-device';
  // A quiet stretch ending ('no-speech') or our own stop() ('aborted') is not
  // a failure.
  if (reason === 'no-speech' || reason === 'aborted') return null;
  // Anything else is a real, retryable attach failure — say so instead of
  // dropping it into a silent off.
  return 'error';
}

/** True when tapping again inside this page can plausibly work. */
export function micIssueRetryable(issue: MicIssue): boolean {
  return issue !== 'no-speech-api' && issue !== 'insecure' && issue !== 'no-media-devices';
}

/**
 * True when `Try again` cannot help because the browser has already recorded a
 * hard "no" for this page: only a reload (or changing the OS/browser setting)
 * re-arms the prompt.
 */
export function micIssueNeedsReload(issue: MicIssue): boolean {
  return issue === 'denied' || issue === 'no-media-devices';
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

export interface MicIssueCopy {
  title: string;
  body: string;
  /** label for the in-place re-probe button, or null when it cannot help */
  retry: string | null;
  /** label for the reload button, or null when a reload would not help */
  reload: string | null;
}

type CopyKey = 'no-speech-api' | 'unavailable' | 'denied' | 'service-blocked' | 'service-unreachable' | 'busy' | 'no-device' | 'constraint' | 'error';

const KEY: Record<MicIssue, CopyKey> = {
  'no-speech-api': 'no-speech-api',
  insecure: 'unavailable',
  'no-media-devices': 'unavailable',
  denied: 'denied',
  'service-blocked': 'service-blocked',
  'service-unreachable': 'service-unreachable',
  busy: 'busy',
  'no-device': 'no-device',
  constraint: 'constraint',
  error: 'error',
};

/** Per-language bodies. `{settings}` is replaced with the OS/browser path. */
const COPY: Record<CopyKey, Record<Lang, { title: string; body: string }>> = {
  'no-speech-api': {
    en: {
      title: 'Voice input is not available in this browser',
      body: 'This browser has no speech recognition, so the mic cannot listen here. On iPhone, open this page in Safari — it can. Typing works exactly the same.',
    },
    yue: {
      title: '呢個瀏覽器冇語音輸入',
      body: '呢個瀏覽器冇語音識別，所以個咪聽唔到嘢。iPhone 就用 Safari 開呢一頁——Safari 得。打字一樣得。',
    },
    zh: {
      title: '此浏览器不支持语音输入',
      body: '这个浏览器没有语音识别，麦克风无法在这里收音。在 iPhone 上请用 Safari 打开此页——它可以。打字完全一样可以。',
    },
    ja: {
      title: 'このブラウザは音声入力に対応していません',
      body: '音声認識がないため、このブラウザではマイクが使えません。iPhone は Safari でこのページを開いてください——Safari なら使えます。入力は同じように使えます。',
    },
  },
  unavailable: {
    en: {
      title: 'The microphone is not available on this page',
      body: 'Microphone access needs a secure https:// page. Typing still works, and the mic comes back on the live site.',
    },
    yue: {
      title: '呢一頁用唔到咪高峰',
      body: '咪高峰要 https:// 安全頁面先開得。打字一樣得，去正式網站就會返嚟。',
    },
    zh: {
      title: '此页面无法使用麦克风',
      body: '麦克风需要 https:// 安全页面。打字仍然可用，在正式网站上麦克风会恢复。',
    },
    ja: {
      title: 'このページではマイクを使えません',
      body: 'マイクには https:// の安全なページが必要です。入力は使え、公開サイトではマイクが戻ります。',
    },
  },
  denied: {
    en: {
      title: 'The microphone is blocked',
      body: 'Your browser remembered “Don’t allow”, so it will not ask again. Allow it here: {settings} — then reload this page.',
    },
    yue: {
      title: '咪高峰被封鎖',
      body: '瀏覽器記住咗「不允許」，唔會再問。去呢度開返：{settings}，然後重新載入呢一頁。',
    },
    zh: {
      title: '麦克风被阻止',
      body: '浏览器记住了「不允许」，不会再询问。请在这里允许：{settings}，然后重新加载此页面。',
    },
    ja: {
      title: 'マイクがブロックされています',
      body: 'ブラウザが「許可しない」を記憶しており、もう確認しません。ここで許可してください：{settings} — そのあとページを再読み込みします。',
    },
  },
  'service-blocked': {
    en: {
      title: 'Speech recognition is turned off',
      body: 'This device did not let its speech service listen. On iPhone, turn Dictation on: {settings}. On a computer, allow the microphone for this page, then tap Try again.',
    },
    yue: {
      title: '語音識別關咗',
      body: '呢部機唔俾語音服務收音。iPhone 就去開「聽寫」：{settings}。電腦就去允許呢一頁用咪高峰，再撳「再試一次」。',
    },
    zh: {
      title: '语音识别已关闭',
      body: '此设备不允许语音服务收音。在 iPhone 上请开启「听写」：{settings}。在电脑上请允许此页面使用麦克风，然后点「重试」。',
    },
    ja: {
      title: '音声認識がオフになっています',
      body: 'この端末は音声サービスにマイクを使わせていません。iPhone は「音声入力（ディクテーション）」をオンに：{settings}。パソコンはこのページのマイクを許可してから「再試行」を押してください。',
    },
  },
  'service-unreachable': {
    en: {
      title: 'The speech service could not be reached',
      body: 'Your microphone is fine — the browser’s speech recognition service did not answer. Tap Try again, switch networks (or turn off a VPN), or type. On iPhone, Safari uses Apple’s speech service and usually works.',
    },
    yue: {
      title: '連唔到語音識別服務',
      body: '個咪冇問題——係瀏覽器嘅語音識別服務冇回應。撳「再試一次」、換個網絡（或者關 VPN），或者打字。iPhone 用 Safari 會用 Apple 嘅語音服務，通常得。',
    },
    zh: {
      title: '无法连接语音识别服务',
      body: '麦克风没有问题——是浏览器的语音识别服务没有响应。请点「重试」、换一个网络（或关闭 VPN），或者打字。在 iPhone 上，Safari 使用 Apple 的语音服务，通常可用。',
    },
    ja: {
      title: '音声認識サービスに接続できません',
      body: 'マイクは正常です。ブラウザの音声認識サービスが応答していません。「再試行」を押すか、ネットワークを変える（VPN を切る）、または入力してください。iPhone の Safari は Apple の音声サービスを使うので通常は動作します。',
    },
  },
  busy: {
    en: {
      title: 'The microphone is busy',
      body: 'Another app or tab is using it. Close that first, then tap Try again.',
    },
    yue: {
      title: '咪高峰被其他程式佔用',
      body: '有另一個程式或者分頁用緊。先關咗佢，再撳「再試一次」。',
    },
    zh: {
      title: '麦克风正被占用',
      body: '另一个应用或标签页正在使用它。请先关闭，再点「重试」。',
    },
    ja: {
      title: 'マイクが使用中です',
      body: '別のアプリやタブが使っています。それを閉じてから「再試行」を押してください。',
    },
  },
  'no-device': {
    en: {
      title: 'No microphone found',
      body: 'Connect or enable a microphone (or unplug the headset), then tap Try again.',
    },
    yue: {
      title: '搵唔到咪高峰',
      body: '接上或者開返個咪高峰（或者拔走耳機），再撳「再試一次」。',
    },
    zh: {
      title: '未找到麦克风',
      body: '请连接或启用麦克风（或拔掉耳机），然后点「重试」。',
    },
    ja: {
      title: 'マイクが見つかりません',
      body: 'マイクを接続または有効にして（ヘッドセットを外して）から「再試行」を押してください。',
    },
  },
  constraint: {
    en: {
      title: 'The microphone settings were rejected',
      body: 'This device would not accept the audio options we asked for. Tap Try again — the retry uses the device default.',
    },
    yue: {
      title: '咪高峰設定被拒絕',
      body: '呢部機唔接受我哋要求嘅錄音設定。撳「再試一次」— 重試會用裝置預設。',
    },
    zh: {
      title: '麦克风设置被拒绝',
      body: '此设备不接受我们请求的录音设置。请点「重试」— 重试会使用设备默认。',
    },
    ja: {
      title: 'マイク設定が拒否されました',
      body: 'この端末は要求した録音設定を受け付けませんでした。「再試行」を押してください — 端末の既定設定で試します。',
    },
  },
  error: {
    en: {
      title: 'The microphone did not start',
      body: 'That was a temporary failure, not a block. Tap Try again.',
    },
    yue: {
      title: '咪高峰開唔到',
      body: '今次只係一時失誤，唔係被封鎖。撳「再試一次」。',
    },
    zh: {
      title: '麦克风未能启动',
      body: '这只是暂时的失败，不是被封鎖。请点「重试」。',
    },
    ja: {
      title: 'マイクが起動しませんでした',
      body: '一時的な失敗で、ブロックではありません。「再試行」を押してください。',
    },
  },
};

const LABEL: Record<Lang, {
  retry: string;
  reload: string;
  settingsApple: string;
  settingsApplePwa: string;
  settingsOther: string;
  dictationApple: string;
  dictationOther: string;
}> = {
  en: {
    retry: 'Try again',
    reload: 'Reload page',
    settingsApple: 'Settings › Safari › Microphone → Allow',
    settingsApplePwa: 'Settings › Amoji › Microphone → on',
    settingsOther: 'open your browser’s site settings for this page and allow the microphone',
    dictationApple: 'Settings › General › Keyboard › Enable Dictation',
    dictationOther: 'turn on your keyboard’s dictation / voice typing',
  },
  yue: {
    retry: '再試一次',
    reload: '重新載入',
    settingsApple: '設定 › Safari › 咪高峰 → 允許',
    settingsApplePwa: '設定 › Amoji › 咪高峰 → 開',
    settingsOther: '去瀏覽器嘅網站設定，允許呢一頁用咪高峰',
    dictationApple: '設定 › 一般 › 鍵盤 › 開啟「聽寫」',
    dictationOther: '去開鍵盤嘅「聽寫」／語音輸入',
  },
  zh: {
    retry: '重试',
    reload: '重新加载',
    settingsApple: '设置 › Safari › 麦克风 → 允许',
    settingsApplePwa: '设置 › Amoji › 麦克风 → 开',
    settingsOther: '打开浏览器的网站设置，允许此页面使用麦克风',
    dictationApple: '设置 › 通用 › 键盘 › 开启「听写」',
    dictationOther: '开启键盘的「听写」／语音输入',
  },
  ja: {
    retry: '再試行',
    reload: '再読み込み',
    settingsApple: '設定 › Safari › マイク → 許可',
    settingsApplePwa: '設定 › Amoji › マイク → オン',
    settingsOther: 'ブラウザのサイト設定でこのページのマイクを許可してください',
    dictationApple: '設定 › 一般 › キーボード › 音声入力（ディクテーション）をオン',
    dictationOther: 'キーボードの音声入力をオンにしてください',
  },
};

/** The OS/browser path a denied iPhone user must walk, or a desktop fallback. */
export function micSettingsPath(lang: Lang, apple: boolean, standalone: boolean): string {
  const l = LABEL[lang];
  if (!apple) return l.settingsOther;
  return standalone ? l.settingsApplePwa : l.settingsApple;
}

/** The path a user walks when the recognizer's own service is off (dictation). */
export function micDictationPath(lang: Lang, apple: boolean): string {
  const l = LABEL[lang];
  return apple ? l.dictationApple : l.dictationOther;
}

/**
 * User-facing copy for an issue. `apple`/`standalone` default to the live
 * device so the denial text names the real Settings path.
 */
export function micIssueCopy(
  issue: MicIssue,
  lang: Lang,
  opts?: { apple?: boolean; standalone?: boolean },
): MicIssueCopy {
  const key = KEY[issue];
  const text = COPY[key][lang] ?? COPY[key].en;
  const apple = opts?.apple ?? (typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent || ''));
  const standalone = opts?.standalone ?? isStandalonePwa();
  // A site-permission denial and a switched-off dictation service need two
  // different Settings screens — naming the mic toggle for both sent the owner
  // to a setting that was already on.
  const settings = issue === 'service-blocked'
    ? micDictationPath(lang, apple)
    : micSettingsPath(lang, apple, standalone);
  const body = text.body.replace('{settings}', settings);
  return {
    title: text.title,
    body,
    retry: micIssueRetryable(issue) ? LABEL[lang].retry : null,
    reload: micIssueNeedsReload(issue) ? LABEL[lang].reload : null,
  };
}
