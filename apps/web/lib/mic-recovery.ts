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
import { fitUiScript } from './cjk-script';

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
  | 'no-recorder' // MediaRecorder missing, or it refused every audio mime
  | 'transcribe-unavailable' // recorded, but the transcription service is not reachable/deployed
  | 'heard-nothing' // the service transcribed an empty recording
  | 'silent-route' // the route delivered no speech at all — name the input device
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
  // 'audio-capture' is the recognizer saying "I could not get the capture
  // device" — on a phone that is almost always ANOTHER capture client (a
  // released-but-latched track, our own VAD, a recorder turn) still holding
  // the one audio session. It used to classify as 'no-device', telling the
  // owner "no microphone found" and sending him to hardware settings for a
  // microphone that was working. It is BUSY, and the copy says who holds it.
  if (reason === 'audio-capture') return 'busy';
  // A quiet stretch ending ('no-speech') or our own stop() ('aborted') is not
  // a failure.
  if (reason === 'no-speech' || reason === 'aborted') return null;
  // Anything else is a real, retryable attach failure — say so instead of
  // dropping it into a silent off.
  return 'error';
}

/** True when tapping again inside this page can plausibly work. */
export function micIssueRetryable(issue: MicIssue): boolean {
  return issue !== 'no-speech-api' && issue !== 'insecure' && issue !== 'no-media-devices' && issue !== 'no-recorder';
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
  /**
   * Ordered recovery steps, plain sentences. Non-empty for a permission block,
   * where the browser's own settings are the only thing that can lift it — the
   * app cannot override a block the browser already recorded.
   */
  steps: string[];
  /** label for the in-place re-probe button, or null when it cannot help */
  retry: string | null;
  /** label for the reload button, or null when a reload would not help */
  reload: string | null;
}

/**
 * Which settings screen a denial can actually be fixed on. The owner's report
 * ("Pc chrome" + "blocked / no option to allow") is a desktop-Chrome block, so
 * the copy must name Chrome's own site controls, Chrome's global mic switch,
 * and the Windows privacy toggle — not an iPhone Settings path.
 */
export type MicPlatform = 'chrome-desktop' | 'apple' | 'other';

export function micPlatform(): MicPlatform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'apple';
  // Desktop Chrome/Chromium (Edge is Chromium too and uses the same settings
  // screens); `Mobile`/`Android` are excluded so an Android phone is not sent
  // to a desktop chrome:// path.
  if (/Chrome\/|Chromium\//i.test(ua) && !/Mobile|Android|iPhone|iPad|iPod/i.test(ua)) {
    return 'chrome-desktop';
  }
  return 'other';
}

/**
 * Browser/OS recovery path for a hard desktop-Chrome block, in order.
 * `chrome://settings/content/microphone` is a literal URL in every language.
 */
const DENIED_CHROME_STEPS: Record<Lang, string[]> = {
  en: [
    'Click the mic or padlock icon at the left of the address bar → Microphone → Allow.',
    'No Allow option? Open chrome://settings/content/microphone, turn on “Sites can ask to use your microphone”, and remove this site from “Not allowed”.',
    'On Windows: Settings › Privacy & security › Microphone → turn on Microphone access and “Let desktop apps access your microphone”.',
    'Reload this page, then tap Try again.',
  ],
  yue: [
    '撳網址欄左邊個咪或者鎖頭圖示 →「咪高峰」→「允許」。',
    '冇「允許」揀？開 chrome://settings/content/microphone，開返「網站可以要求使用你嘅咪高峰」，再將呢個網站喺「不允許」度移走。',
    'Windows：設定 › 私隱與安全性 › 咪高峰 → 開「咪高峰存取」同「讓桌面應用程式存取你嘅咪高峰」。',
    '重新載入呢一頁，再撳「再試一次」。',
  ],
  zh: [
    '点地址栏左侧的麦克风或锁形图标 →「麦克风」→「允许」。',
    '没有「允许」选项？打开 chrome://settings/content/microphone，开启「网站可以请求使用你的麦克风」，并把此网站从「不允许」中移除。',
    'Windows：设置 › 隐私和安全性 › 麦克风 → 开启「麦克风访问」和「允许桌面应用访问你的麦克风」。',
    '重新加载此页面，然后点「重试」。',
  ],
  ja: [
    'アドレスバー左のマイク／鍵アイコンを押し、「マイク」→「許可」にします。',
    '「許可」がない場合は chrome://settings/content/microphone を開き、「サイトにマイクの使用を許可する」をオンにして、このサイトを「ブロック」から外します。',
    'Windows：設定 › プライバシーとセキュリティ › マイク → 「マイクへのアクセス」と「デスクトップアプリにマイクへのアクセスを許可する」をオンにします。',
    'このページを再読み込みしてから「再試行」を押します。',
  ],
};

/** Recovery steps on a non-Apple, non-Chrome browser (Firefox, Edge-branded, …). */
const DENIED_OTHER_STEPS: Record<Lang, string[]> = {
  en: [
    'Open your browser’s site settings for this page and set Microphone to Allow.',
    'Reload this page, then tap Try again.',
  ],
  yue: [
    '去瀏覽器嘅網站設定，將呢一頁嘅「咪高峰」設做「允許」。',
    '重新載入呢一頁，再撳「再試一次」。',
  ],
  zh: [
    '打开浏览器的网站设置，把此页面的「麦克风」设为「允许」。',
    '重新加载此页面，然后点「重试」。',
  ],
  ja: [
    'ブラウザのサイト設定で、このページの「マイク」を「許可」にします。',
    'このページを再読み込みしてから「再試行」を押します。',
  ],
};

/** A desktop-Chrome block gets its own title/body, not the generic browser note. */
const DENIED_CHROME: Record<Lang, { title: string; body: string }> = {
  en: {
    title: 'Chrome is blocking the microphone',
    body: 'Chrome has this site’s microphone set to Block, so it does not even ask — and this app cannot override a browser block. Only Chrome (or Windows) can undo it. Do these in order, then tap Try again.',
  },
  yue: {
    title: 'Chrome 封鎖咗個咪高峰',
    body: 'Chrome 將呢個網站嘅咪高峰設咗做「封鎖」，所以連問都唔會問——App 冇權蓋過瀏覽器嘅封鎖。只有 Chrome（或者 Windows）可以解返。照下面次序做，再撳「再試一次」。',
  },
  zh: {
    title: 'Chrome 阻止了麦克风',
    body: 'Chrome 已把此网站的麦克风设为「阻止」，所以连询问都不会出现——应用无法覆盖浏览器的封锁。只有 Chrome（或 Windows）能解除。请按顺序操作，然后点「重试」。',
  },
  ja: {
    title: 'Chrome がマイクをブロックしています',
    body: 'Chrome がこのサイトのマイクを「ブロック」に設定しているため、確認すら表示されません。アプリ側でブラウザのブロックを解除することはできません。Chrome（または Windows）でのみ解除できます。順番に操作してから「再試行」を押してください。',
  },
};

type CopyKey = 'no-speech-api' | 'no-recorder' | 'transcribe-unavailable' | 'heard-nothing' | 'silent-route' | 'unavailable' | 'denied' | 'service-blocked' | 'service-unreachable' | 'busy' | 'no-device' | 'constraint' | 'error';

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
  'no-recorder': 'no-recorder',
  'transcribe-unavailable': 'transcribe-unavailable',
  'heard-nothing': 'heard-nothing',
  'silent-route': 'silent-route',
  error: 'error',
};

/** Per-language bodies. `{settings}` is replaced with the OS/browser path. */
const COPY: Record<CopyKey, Record<Lang, { title: string; body: string }>> = {
  'no-speech-api': {
    en: {
      title: 'Voice input is not available in this browser',
      body: 'This browser has no working speech recognition and no recorder, so the mic cannot listen here. Typing works exactly the same.',
    },
    yue: {
      title: '呢個瀏覽器冇語音輸入',
      body: '呢個瀏覽器冇可用嘅語音識別，亦都錄唔到音，所以個咪聽唔到嘢。打字一樣得。',
    },
    zh: {
      title: '此浏览器不支持语音输入',
      body: '这个浏览器既没有可用的语音识别，也无法录音，麦克风无法在这里收音。打字完全一样可以。',
    },
    ja: {
      title: 'このブラウザは音声入力に対応していません',
      body: 'このブラウザには使える音声認識も録音機能もないため、マイクは使えません。入力は同じように使えます。',
    },
  },
  'no-recorder': {
    en: {
      title: 'This browser cannot record audio',
      body: 'The mic opened, but this browser has no audio recorder, so nothing could be sent to be transcribed. Typing works exactly the same.',
    },
    yue: {
      title: '呢個瀏覽器錄唔到音',
      body: '個咪開到，但係呢個瀏覽器冇錄音功能，所以錄到嘅嘢送唔去轉文字。打字一樣得。',
    },
    zh: {
      title: '此浏览器无法录音',
      body: '麦克风打开了，但这个浏览器没有录音功能，录到的内容无法送去转文字。打字完全一样可以。',
    },
    ja: {
      title: 'このブラウザは録音できません',
      body: 'マイクは開きましたが、録音機能がないため文字起こしに送れません。入力は同じように使えます。',
    },
  },
  'transcribe-unavailable': {
    en: {
      title: 'The transcription service did not answer',
      body: 'Your recording was captured, but the phone mic needs our transcription service and it is not reachable. Typing works exactly the same — and PC Chrome does not need this service at all.',
    },
    yue: {
      title: '轉文字服務冇回應',
      body: '段錄音已經收到，但 iPhone 個咪要靠轉文字服務，而家連唔到。打字一樣得——電腦 Chrome 完全唔需要呢個服務。',
    },
    zh: {
      title: '转文字服务没有响应',
      body: '录音已经收到，但 iPhone 的麦克风依赖转文字服务，目前无法连接。打字完全一样可以——电脑 Chrome 根本不需要这个服务。',
    },
    ja: {
      title: '文字起こしサービスが応答しません',
      body: '録音は取得できましたが、iPhone のマイクは文字起こしサービスが必要で、現在接続できません。入力は同じように使えます——PC の Chrome はこのサービス自体不要です。',
    },
  },
  'heard-nothing': {
    en: {
      title: "I didn't catch that",
      body: 'Nothing usable came through — hold the phone closer, speak after the orb glows, then try again. Typing works too.',
    },
    yue: {
      title: '聽唔到你講咩',
      body: '呢段冇收到可用嘅字。部電話攞近啲，等個光球亮起先講，再試一次。打字一樣得。',
    },
    zh: {
      title: '没听清',
      body: '这段没有收到可用的字。把手机拿近一点，等光球亮起再说话，然后重试。打字也一样。',
    },
    ja: {
      title: '聞き取れませんでした',
      body: '使えることばが届きませんでした。スマホを近づけ、オーブが光ってから話して、もう一度試してください。入力も使えます。',
    },
  },
  'silent-route': {
    en: {
      title: 'The microphone heard no speech',
      body: 'The whole recording was silent, so the input may be the wrong device — this phone is listening through “{device}”. Check the microphone in Settings, or tap Try again.',
    },
    yue: {
      title: '個咪聽唔到你講嘢',
      body: '整段錄音都冇收到人聲，可能收音裝置唔啱——而家用緊「{device}」。去設定檢查咪高峰，或者撳「再試一次」。',
    },
    zh: {
      title: '麦克风没有听到说话',
      body: '整段录音都没有收到人声，可能收音装置不对——目前使用「{device}」。请到设置检查麦克风，或点「重试」。',
    },
    ja: {
      title: 'マイクが音声を拾いませんでした',
      body: '録音は最後まで無音でした。入力機器が違う可能性があります（現在「{device}」）。設定でマイクを確認するか、「再試行」を押してください。',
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
      body: 'Your browser remembered “Don’t allow”, so it will not ask again — and the app cannot override a browser block. Allow it here: {settings} — then reload this page.',
    },
    yue: {
      title: '咪高峰被封鎖',
      body: '瀏覽器記住咗「不允許」，唔會再問——App 冇權蓋過瀏覽器嘅封鎖。去呢度開返：{settings}，然後重新載入呢一頁。',
    },
    zh: {
      title: '麦克风被阻止',
      body: '浏览器记住了「不允许」，不会再询问——应用无法覆盖浏览器的封锁。请在这里允许：{settings}，然后重新加载此页面。',
    },
    ja: {
      title: 'マイクがブロックされています',
      body: 'ブラウザが「許可しない」を記憶しており、もう確認しません——アプリ側でブラウザのブロックは解除できません。ここで許可してください：{settings} — そのあとページを再読み込みします。',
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
      body: 'Another app, another tab, or a voice session that did not close is still holding it. Close that first, then tap Try again.',
    },
    yue: {
      title: '咪高峰被其他程式佔用',
      body: '有另一個程式、另一個分頁，或者一個未收妥嘅語音 session 仲揸住個咪。先關咗佢，再撳「再試一次」。',
    },
    zh: {
      title: '麦克风正被占用',
      body: '另一个应用、标签页，或一个没有关闭的语音会话仍占用着它。请先关闭，再点「重试」。',
    },
    ja: {
      title: 'マイクが使用中です',
      body: '別のアプリ、別のタブ、または閉じきっていない音声セッションがまだ使用しています。それを閉じてから「再試行」を押してください。',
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
  /** Used only when the platform hides device labels (silent-route copy). */
  unknownInput: string;
}> = {
  en: {
    retry: 'Try again',
    reload: 'Reload page',
    settingsApple: 'Settings › Safari › Microphone → Allow',
    settingsApplePwa: 'Settings › Amoji › Microphone → on',
    settingsOther: 'open your browser’s site settings for this page and allow the microphone',
    dictationApple: 'Settings › General › Keyboard › Enable Dictation',
    dictationOther: 'turn on your keyboard’s dictation / voice typing',
    unknownInput: 'this phone’s default input',
  },
  yue: {
    retry: '再試一次',
    reload: '重新載入',
    settingsApple: '設定 › Safari › 咪高峰 → 允許',
    settingsApplePwa: '設定 › Amoji › 咪高峰 → 開',
    settingsOther: '去瀏覽器嘅網站設定，允許呢一頁用咪高峰',
    dictationApple: '設定 › 一般 › 鍵盤 › 開啟「聽寫」',
    dictationOther: '去開鍵盤嘅「聽寫」／語音輸入',
    unknownInput: '部電話嘅預設收音',
  },
  zh: {
    retry: '重试',
    reload: '重新加载',
    settingsApple: '设置 › Safari › 麦克风 → 允许',
    settingsApplePwa: '设置 › Amoji › 麦克风 → 开',
    settingsOther: '打开浏览器的网站设置，允许此页面使用麦克风',
    dictationApple: '设置 › 通用 › 键盘 › 开启「听写」',
    dictationOther: '开启键盘的「听写」／语音输入',
    unknownInput: '此手机的默认输入',
  },
  ja: {
    retry: '再試行',
    reload: '再読み込み',
    settingsApple: '設定 › Safari › マイク → 許可',
    settingsApplePwa: '設定 › Amoji › マイク → オン',
    settingsOther: 'ブラウザのサイト設定でこのページのマイクを許可してください',
    dictationApple: '設定 › 一般 › キーボード › 音声入力（ディクテーション）をオン',
    dictationOther: 'キーボードの音声入力をオンにしてください',
    unknownInput: 'この端末の既定入力',
  },
};

/** The OS/browser path a denied iPhone user must walk, or a desktop fallback. */
export function micSettingsPath(lang: Lang, apple: boolean, standalone: boolean): string {
  const l = LABEL[lang];
  if (!apple) return fitUiScript(l.settingsOther, lang);
  return fitUiScript(standalone ? l.settingsApplePwa : l.settingsApple, lang);
}

/** The path a user walks when the recognizer's own service is off (dictation). */
export function micDictationPath(lang: Lang, apple: boolean): string {
  const l = LABEL[lang];
  return fitUiScript(apple ? l.dictationApple : l.dictationOther, lang);
}

/**
 * User-facing copy for an issue. `apple`/`standalone` default to the live
 * device so the denial text names the real Settings path.
 */
export function micIssueCopy(
  issue: MicIssue,
  lang: Lang,
  opts?: { apple?: boolean; standalone?: boolean; platform?: MicPlatform; device?: string | null },
): MicIssueCopy {
  const key = KEY[issue];
  const text = COPY[key][lang] ?? COPY[key].en;
  const apple = opts?.apple ?? (typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent || ''));
  const standalone = opts?.standalone ?? isStandalonePwa();
  // Explicit apple:false keeps a platform test deterministic; otherwise the
  // live device decides, so a desktop-Chrome block names Chrome's own screens.
  const platform: MicPlatform =
    opts?.platform ?? (opts?.apple === true ? 'apple' : opts?.apple === false ? 'other' : micPlatform());
  // A site-permission denial and a switched-off dictation service need two
  // different Settings screens — naming the mic toggle for both sent the owner
  // to a setting that was already on.
  const settings = issue === 'service-blocked'
    ? micDictationPath(lang, apple)
    : micSettingsPath(lang, apple, standalone);
  const chromeBlock = issue === 'denied' && platform === 'chrome-desktop';
  const title = chromeBlock ? DENIED_CHROME[lang].title : text.title;
  // `{device}` is the input route the turn actually used (`iPhone咪高風`,
  // `OHR687 Acer Rose Gold Ear Ring`). When the platform hides labels we say
  // so honestly instead of leaving a hole in the sentence.
  const deviceLabel = (opts?.device ?? '').trim() || LABEL[lang].unknownInput;
  const body = chromeBlock
    ? DENIED_CHROME[lang].body
    : text.body.replace('{settings}', settings).replace('{device}', deviceLabel);
  const steps =
    issue === 'denied'
      ? platform === 'chrome-desktop'
        ? DENIED_CHROME_STEPS[lang]
        : platform === 'other'
          ? DENIED_OTHER_STEPS[lang]
          : []
      : [];
  return {
    title: fitUiScript(title, lang),
    body: fitUiScript(body, lang),
    steps: steps.map((s) => fitUiScript(s, lang)),
    retry: micIssueRetryable(issue) ? fitUiScript(LABEL[lang].retry, lang) : null,
    reload: micIssueNeedsReload(issue) ? fitUiScript(LABEL[lang].reload, lang) : null,
  };
}
