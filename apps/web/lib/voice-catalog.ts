// Locale → engine → voice for the four languages the app speaks (yue, zh, ja, en).
// Shipping path is Edge neural selected by locale + gender, then speechSynthesis.
// Kokoro / Piper / Melo / Bark stay in the map for later — weights are not in
// this repo, so they are not called. canto-tts-nano is the same: a Yue note
// only, skipped until a local build exists. NC licenses (Coqui CPML, Fish, F5)
// and the held GPU models are never selected.

export type VoiceLocale = 'yue' | 'zh' | 'ja' | 'en';
export type VoiceGender = 'female' | 'male';

/** Every companion speech language the app wires today. */
export const VOICE_APP_LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];
export type VoiceEngine = 'edge' | 'speech' | 'kokoro' | 'piper' | 'melotts' | 'bark' | 'canto-nano' | 'silencio2' | 'chatterbox-turbo' | 'vui-nano' | 'lure-tts';

export interface VoiceOption {
  locale: VoiceLocale;
  engine: VoiceEngine;
  gender: VoiceGender;
  /** Engine voice id, or a speechSynthesis name substring. */
  id: string;
  /** Wired into speak() today. */
  shipping: boolean;
  license: string;
  latency: 'low' | 'mid' | 'high';
  notes: string;
}

export const VOICE_CATALOG: readonly VoiceOption[] = [
  // Cantonese Edge pool — THREE ids, because they are three real Edge
  // speakers: WanLung (male) plus HiuMaan and HiuGaai (female).
  //
  // 2026-12-02 correction: HiuGaai was dropped on 2026-12-01 because
  // `tl=yue-HK` and `tl=yue` return the same Google MP3. That is a property of
  // the gTTS fallback only — the neural tier carries two different Cantonese
  // women (HiuMaan calmer / HiuGaai brighter, owner decision in #561). Dropping
  // the Edge id too left the picker with ONE female for both, which is the
  // owner's "all female voices sound the same" report. The Edge id is back;
  // the gTTS duplicate is handled by the button labels/ids, not by deleting a
  // real voice. No other zh-HK Edge voice may be added here; paid APIs were
  // declined. The `speech` rows below are the OS fallback tier, not Edge
  // voices.
  //
  // 2026-12-13 (J-127) — HiuGaai is HELD BACK, not removed: the owner heard her
  // as too old and asked to keep her in the library while only voice 1 speaks.
  // See `HELD_BACK_EDGE_VOICE_IDS` below.
  { locale: 'yue', engine: 'edge', gender: 'female', id: 'zh-HK-HiuMaanNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Cantonese female voice 1 — calmer register. The only Cantonese female used by default (owner 2026-12-13).' },
  { locale: 'yue', engine: 'edge', gender: 'female', id: 'zh-HK-HiuGaaiNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Cantonese female voice 2 — brighter register; a different Edge speaker from HiuMaan. HELD BACK by the owner 2026-12-13 (sounds too old): kept in the library, not used by default; only HiuMaan speaks.' },
  { locale: 'yue', engine: 'edge', gender: 'male', id: 'zh-HK-WanLungNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Cantonese male — the only Cantonese male (owner pool).' },
  { locale: 'yue', engine: 'speech', gender: 'female', id: 'HiuMaan', shipping: true, license: 'browser', latency: 'low', notes: 'Prefer Microsoft HiuMaan when installed.' },
  { locale: 'yue', engine: 'speech', gender: 'female', id: 'HiuGaai', shipping: true, license: 'browser', latency: 'low', notes: 'Installed OS voice name (not a picker button); kept for device fallback.' },
  { locale: 'yue', engine: 'speech', gender: 'female', id: 'Sin-ji', shipping: true, license: 'browser', latency: 'low', notes: 'Apple Cantonese female — OS fallback tier.' },
  { locale: 'yue', engine: 'speech', gender: 'female', id: '粤語', shipping: true, license: 'browser', latency: 'low', notes: 'Google 粤語（香港）name match.' },
  { locale: 'yue', engine: 'speech', gender: 'male', id: 'WanLung', shipping: true, license: 'browser', latency: 'low', notes: 'Microsoft WanLung when installed.' },
  { locale: 'yue', engine: 'speech', gender: 'male', id: 'Sin-ju', shipping: true, license: 'browser', latency: 'low', notes: 'Apple Cantonese male name — OS fallback tier (not on every iPhone).' },
  { locale: 'yue', engine: 'canto-nano', gender: 'female', id: 'canto-tts-nano', shipping: false, license: 'not bundled', latency: 'mid', notes: 'Not in repo. Yue hop after Edge zh-HK and Web Speech when a local build is added.' },
  { locale: 'yue', engine: 'canto-nano', gender: 'male', id: 'canto-tts-nano', shipping: false, license: 'not bundled', latency: 'mid', notes: 'Not in repo. Same skip as the female row.' },

  { locale: 'zh', engine: 'edge', gender: 'female', id: 'zh-CN-XiaoxiaoNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Default Mandarin female.' },
  { locale: 'zh', engine: 'edge', gender: 'female', id: 'zh-CN-XiaoyiNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Second Mandarin female — now the picker\'s third Mandarin female button, on her own relay speaker (21888 B / 3.648 s, 2026-12-07 probe).' },
  { locale: 'zh', engine: 'edge', gender: 'male', id: 'zh-CN-YunjianNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Default Mandarin male.' },
  { locale: 'zh', engine: 'edge', gender: 'male', id: 'zh-CN-YunxiNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Mandarin male peer.' },
  { locale: 'zh', engine: 'edge', gender: 'male', id: 'zh-CN-YunyangNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Mandarin male, clearer enunciation.' },
  { locale: 'zh', engine: 'edge', gender: 'male', id: 'zh-CN-YunxiaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Mandarin male, cartoon/cute. Listed for the bake-off.' },
  // r2026-11-29.314: NOT in the free read-aloud pool. Probed through the relay
  // three times: HTTP 502 every time (ja-JP-Daichi/Naoki and zh-TW-YunJhe do
  // the same). A `shipping: true` row here would let a button name a voice the
  // endpoint refuses, which falls back to the locale default and sounds like
  // "every button is the same voice". Kept for later, not selectable.
  { locale: 'zh', engine: 'edge', gender: 'male', id: 'zh-TW-YunJheNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Taiwan Mandarin male. Not served by the free read-aloud pool (502 ×3 on 2026-11-29) — not a button.' },
  { locale: 'zh', engine: 'edge', gender: 'female', id: 'zh-TW-HsiaoChenNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Taiwan Mandarin female.' },
  { locale: 'zh', engine: 'edge', gender: 'female', id: 'zh-TW-HsiaoYuNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Taiwan Mandarin female peer.' },
  { locale: 'zh', engine: 'edge', gender: 'female', id: 'zh-CN-liaoning-XiaobeiNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Liaoning female. Distinct from Xiaoxiao.' },
  { locale: 'zh', engine: 'edge', gender: 'female', id: 'zh-CN-shaanxi-XiaoniNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Shaanxi female. Distinct from Xiaoyi.' },
  { locale: 'zh', engine: 'speech', gender: 'female', id: 'Xiaoxiao', shipping: true, license: 'browser', latency: 'low', notes: 'zh-CN female.' },
  { locale: 'zh', engine: 'speech', gender: 'female', id: 'Huihui', shipping: true, license: 'browser', latency: 'low', notes: 'Windows Huihui female.' },
  { locale: 'zh', engine: 'speech', gender: 'male', id: 'Yunxi', shipping: true, license: 'browser', latency: 'low', notes: 'zh-CN male.' },
  { locale: 'zh', engine: 'speech', gender: 'male', id: 'Kangkang', shipping: true, license: 'browser', latency: 'low', notes: 'Windows Kangkang male.' },
  { locale: 'zh', engine: 'melotts', gender: 'female', id: 'melotts-zh', shipping: false, license: 'MIT', latency: 'mid', notes: 'Mandarin MeloTTS. Not bundled.' },
  { locale: 'zh', engine: 'kokoro', gender: 'female', id: 'zf_xiaobei', shipping: false, license: 'Apache-2.0', latency: 'low', notes: 'Kokoro Mandarin female. Not bundled.' },
  { locale: 'zh', engine: 'kokoro', gender: 'male', id: 'zm_yunxi', shipping: false, license: 'Apache-2.0', latency: 'low', notes: 'Kokoro Mandarin male. Not bundled.' },
  { locale: 'zh', engine: 'piper', gender: 'female', id: 'zh_CN-huayan-medium', shipping: false, license: 'MIT', latency: 'low', notes: 'Piper zh_CN. Not bundled.' },

  { locale: 'ja', engine: 'edge', gender: 'female', id: 'ja-JP-NanamiNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Default Japanese female (mid pitch button).' },
  // 2026-12-02 probe (via the voice proxy): Aoi and Mayu are NOT in the free
  // read-aloud pool. `POST` with `<voice name="ja-JP-AoiNeural">` answers
  // `upstream closed 1007: Unsupported voice ja-JP-AoiNeural` (502), and Mayu
  // the same, while Nanami and Keita answered 200 audio/mpeg in the same run.
  // They stay catalogued with `shipping: false`: a shipping id that the pool
  // refuses falls back to the locale default after the 502, so the button
  // would be a second label over Nanami's audio — the exact "many buttons, one
  // sound" bug. Japanese therefore keeps one reachable female.
  { locale: 'ja', engine: 'edge', gender: 'female', id: 'ja-JP-AoiNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Not in the free read-aloud pool (1007 Unsupported voice, 2026-12-02). Not a button.' },
  { locale: 'ja', engine: 'edge', gender: 'female', id: 'ja-JP-MayuNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Not in the free read-aloud pool (1007 Unsupported voice, 2026-12-02). Not a button.' },
  // Daichi/Naoki (male) deliberately stay non-shipping: the Japanese male row
  // keeps the one verified male (Keita) rather than guessing at a second.
  { locale: 'ja', engine: 'edge', gender: 'male', id: 'ja-JP-KeitaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Default (and only) Japanese male in the free pool.' },
  { locale: 'ja', engine: 'edge', gender: 'male', id: 'ja-JP-DaichiNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Not in the free read-aloud pool (502 ×3, 2026-11-29). Not a button.' },
  { locale: 'ja', engine: 'edge', gender: 'male', id: 'ja-JP-NaokiNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Not in the free read-aloud pool (502 ×3, 2026-11-29). Not a button.' },
  { locale: 'ja', engine: 'speech', gender: 'female', id: 'Nanami', shipping: true, license: 'browser', latency: 'low', notes: 'ja-JP female.' },
  { locale: 'ja', engine: 'speech', gender: 'female', id: 'Kyoko', shipping: true, license: 'browser', latency: 'low', notes: 'Apple Kyoko.' },
  { locale: 'ja', engine: 'speech', gender: 'male', id: 'Keita', shipping: true, license: 'browser', latency: 'low', notes: 'ja-JP male.' },
  { locale: 'ja', engine: 'speech', gender: 'male', id: 'Otoya', shipping: true, license: 'browser', latency: 'low', notes: 'Apple Otoya male.' },
  { locale: 'ja', engine: 'melotts', gender: 'female', id: 'melotts-ja', shipping: false, license: 'MIT', latency: 'mid', notes: 'Japanese MeloTTS. Not bundled.' },
  { locale: 'ja', engine: 'melotts', gender: 'male', id: 'melotts-ja', shipping: false, license: 'MIT', latency: 'mid', notes: 'Japanese MeloTTS male row — not bundled; same engine stub as female.' },
  { locale: 'ja', engine: 'piper', gender: 'female', id: 'ja_JP-natsuya-medium', shipping: false, license: 'MIT', latency: 'low', notes: 'Piper Japanese if a voice is installed. Not bundled.' },
  { locale: 'ja', engine: 'piper', gender: 'male', id: 'ja_JP-takumi-medium', shipping: false, license: 'MIT', latency: 'low', notes: 'Piper Japanese male ONNX if installed. Not bundled.' },

  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-JennyNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Default English female.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-GuyNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Default English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-AndrewNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English male peer.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-BrianNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English male peer.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-ChristopherNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-EricNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-RogerNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-SteffanNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-AndrewMultilingualNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Near-duplicate of Andrew. Not a picker button.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-US-BrianMultilingualNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Near-duplicate of Brian. Not a picker button.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-GB-RyanNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'British male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-HK-SamNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Hong Kong English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-AU-WilliamMultilingualNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Australian male. Only William; not a twin of a US voice.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-GB-ThomasNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'British male peer.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-IE-ConnorNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Irish male.' },
  // 2026-12-07 audit: the relay rejects this id — 502, `upstream closed 1006`,
  // on 4 attempts. A `shipping: true` row here would let a button name a voice
  // the endpoint refuses (and fall back to the locale default). No button names
  // it; the flag is now honest so one never can.
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-IN-PrabhatNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Indian English male. Not served by the free read-aloud pool (502 / upstream closed 1006, 4 attempts, 2026-12-07) — not a button.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-CA-LiamNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Canadian male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-NZ-MitchellNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'New Zealand male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-SG-WayneNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Singapore male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-ZA-LukeNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'South African male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-PH-JamesNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Philippine English male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-KE-ChilembaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Kenyan male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-NG-AbeoNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Nigerian male.' },
  { locale: 'en', engine: 'edge', gender: 'male', id: 'en-TZ-ElimuNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Tanzanian male.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-AriaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English female. Research default peer; Jenny stays the unwired fallback.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-AvaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English female peer.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-EmmaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English female peer.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-MichelleNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-AnaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'English female, cartoon/cute and often child-like. Listed for the bake-off.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-AvaMultilingualNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Near-duplicate of Ava. Not a picker button.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-US-EmmaMultilingualNeural', shipping: false, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Near-duplicate of Emma. Not a picker button.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-GB-SoniaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'British female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-AU-NatashaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Australian female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-GB-LibbyNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'British female peer.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-IN-NeerjaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Indian English female.' },
  // r2026-11-29.314: verified in the free pool (200 audio/mpeg ×3 through the
  // relay). Distinct expressive speaker, not a relabel of Neerja.
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-IN-NeerjaExpressiveNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Indian English female, expressive register. Distinct from Neerja.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-IE-EmilyNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Irish female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-NZ-MollyNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'New Zealand female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-HK-YanNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Hong Kong English female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-CA-ClaraNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Canadian female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-SG-LunaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Singapore female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-ZA-LeahNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'South African female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-PH-RosaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Philippine English female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-GB-MaisieNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'British female, child-like.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-KE-AsiliaNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Kenyan female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-NG-EzinneNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Nigerian female.' },
  { locale: 'en', engine: 'edge', gender: 'female', id: 'en-TZ-ImaniNeural', shipping: true, license: 'Microsoft neural (read-aloud, no key)', latency: 'low', notes: 'Tanzanian female.' },
  { locale: 'en', engine: 'speech', gender: 'female', id: 'Zira', shipping: true, license: 'browser', latency: 'low', notes: 'Windows Zira.' },
  { locale: 'en', engine: 'speech', gender: 'female', id: 'Samantha', shipping: true, license: 'browser', latency: 'low', notes: 'Apple Samantha.' },
  { locale: 'en', engine: 'speech', gender: 'female', id: 'Aria', shipping: true, license: 'browser', latency: 'low', notes: 'Microsoft Aria.' },
  { locale: 'en', engine: 'speech', gender: 'male', id: 'David', shipping: true, license: 'browser', latency: 'low', notes: 'Windows David. Male — do not use for female characters.' },
  { locale: 'en', engine: 'speech', gender: 'male', id: 'Mark', shipping: true, license: 'browser', latency: 'low', notes: 'Windows Mark.' },
  { locale: 'en', engine: 'speech', gender: 'male', id: 'Guy', shipping: true, license: 'browser', latency: 'low', notes: 'en-US Guy.' },
  { locale: 'en', engine: 'kokoro', gender: 'female', id: 'af_heart', shipping: false, license: 'Apache-2.0', latency: 'low', notes: 'Kokoro English female. Not bundled.' },
  { locale: 'en', engine: 'kokoro', gender: 'male', id: 'am_adam', shipping: false, license: 'Apache-2.0', latency: 'low', notes: 'Kokoro English male. Not bundled.' },
  { locale: 'en', engine: 'piper', gender: 'female', id: 'en_US-lessac-medium', shipping: false, license: 'MIT', latency: 'low', notes: 'Piper English female. Not bundled.' },
  { locale: 'en', engine: 'piper', gender: 'male', id: 'en_US-ryan-medium', shipping: false, license: 'MIT', latency: 'low', notes: 'Piper English male. Not bundled.' },
  { locale: 'en', engine: 'melotts', gender: 'female', id: 'melotts-en', shipping: false, license: 'MIT', latency: 'mid', notes: 'MeloTTS English. Not bundled.' },
  { locale: 'en', engine: 'bark', gender: 'female', id: 'v2/en_speaker_9', shipping: false, license: 'MIT', latency: 'high', notes: 'Optional only. Too slow for the live demo.' },
  { locale: 'en', engine: 'silencio2', gender: 'female', id: 'silencio2-en', shipping: false, license: 'CC-BY-4.0 weights / MIT core', latency: 'mid', notes: 'EN-only emotion/SFX-tag CPU sidecar (Pocket TTS FT). Not bundled. Flag NEXT_PUBLIC_AMOJI_SILENCIO2 default off. Never zh/Yue; never code-switch; never in freeVoiceHops.' },
  { locale: 'en', engine: 'silencio2', gender: 'male', id: 'silencio2-en', shipping: false, license: 'CC-BY-4.0 weights / MIT core', latency: 'mid', notes: 'EN-only emotion/SFX-tag CPU sidecar. Same skip as female row. Beside Edge only.' },

  { locale: 'en', engine: 'chatterbox-turbo', gender: 'female', id: 'chatterbox-turbo-en', shipping: false, license: 'MIT', latency: 'mid', notes: 'EN-only Chatterbox-Turbo CPU sidecar (paralinguistic tags). Not bundled. Flag NEXT_PUBLIC_AMOJI_CHATTERBOX_TURBO default off. Never zh/Yue; never code-switch; never in freeVoiceHops. A/B via /en-sfx-ab.' },
  { locale: 'en', engine: 'chatterbox-turbo', gender: 'male', id: 'chatterbox-turbo-en', shipping: false, license: 'MIT', latency: 'mid', notes: 'EN-only Chatterbox-Turbo CPU sidecar. Same skip as female row. Beside Edge only.' },
  { locale: 'en', engine: 'vui-nano', gender: 'female', id: 'vui-nano-en', shipping: false, license: 'Apache-2.0', latency: 'mid', notes: 'EN-only Vui Nano CPU sidecar (conversational tags). Not bundled. Flag NEXT_PUBLIC_AMOJI_VUI_NANO default off. Never zh/Yue; never code-switch; never in freeVoiceHops. A/B via /en-sfx-ab.' },
  { locale: 'en', engine: 'vui-nano', gender: 'male', id: 'vui-nano-en', shipping: false, license: 'Apache-2.0', latency: 'mid', notes: 'EN-only Vui Nano CPU sidecar. Same skip as female row. Beside Edge only.' },
  { locale: 'en', engine: 'lure-tts', gender: 'female', id: 'lure-tts-en', shipping: false, license: 'Apache-2.0', latency: 'mid', notes: 'EN-only Lure-TTS-0.6B optional CPU sidecar ((laugh)/(sigh) tags). Not bundled. Flag NEXT_PUBLIC_AMOJI_LURE_TTS default off. May be SKIP on DESKTOP. Never zh/Yue; never in freeVoiceHops. A/B via /en-sfx-ab.' },
  { locale: 'en', engine: 'lure-tts', gender: 'male', id: 'lure-tts-en', shipping: false, license: 'Apache-2.0', latency: 'mid', notes: 'EN-only Lure-TTS-0.6B optional sidecar. Same skip as female row. Beside Edge only.' },
];

/**
 * Non-commercial checkpoints. Kept out of VOICE_CATALOG so nothing can
 * select them. Do not ship Coqui CPML, Fish Speech, or F5-TTS.
 */
export const SKIPPED_ENGINES: readonly { engine: string; license: string; notes: string }[] = [
  { engine: 'coqui', license: 'CPML', notes: 'Non-commercial. Not shipped.' },
  { engine: 'fish-speech', license: 'CC-BY-NC', notes: 'Non-commercial. Not shipped.' },
  { engine: 'f5-tts', license: 'CC-BY-NC', notes: 'Non-commercial. Not shipped.' },
];

/**
 * Research hold. Do not host these in the free wire-now path. Kokoro and
 * MeloTTS may appear above as non-shipping stubs; the others are not even
 * selectable.
 */
export const HELD_GPU_ENGINES: readonly { engine: string; notes: string }[] = [
  { engine: 'voxcpm2', notes: 'Hold for a later GPU host. Not called.' },
  { engine: 'chatterbox', notes: 'Hold for a later GPU host. Not called. (Distinct from chatterbox-turbo test sidecar.)' },
  { engine: 'chatterbox-turbo', notes: 'EN-only CPU sidecar stub for /en-sfx-ab. Not in freeVoiceHops. No zh/Yue / no code-switch.' },
  { engine: 'cosyvoice', notes: 'Hold for a later GPU host. Not called.' },
  { engine: 'silencio2', notes: 'EN-only CPU sidecar stub for /en-sfx-ab. Tools smoke + gateway; not in freeVoiceHops. No zh/Yue / no code-switch.' },
  { engine: 'vui-nano', notes: 'EN-only CPU sidecar stub for /en-sfx-ab. Not in freeVoiceHops. No zh/Yue / no code-switch.' },
  { engine: 'lure-tts', notes: 'EN-only optional CPU sidecar stub for /en-sfx-ab (may SKIP). Not in freeVoiceHops.' },
  { engine: 'qwen3-tts', notes: 'Hold for a later GPU host. Not called.' },
  { engine: 'kokoro', notes: 'Catalog stub only. Weights are not bundled.' },
  { engine: 'melotts', notes: 'Catalog stub only. Weights are not bundled.' },
];

/** Locale → every retained option (shipping and later), in catalog order. */
export function voicesForLocale(locale: VoiceLocale): readonly VoiceOption[] {
  return VOICE_CATALOG.filter((v) => v.locale === locale);
}

export interface LocaleCatalogGenderCounts {
  locale: VoiceLocale;
  femaleShipping: number;
  maleShipping: number;
  femaleEdgeDefault: string;
  maleEdgeDefault: string;
}

/** Shipping Edge + speech rows per gender (cast + OS fallback map). */
export function localeCatalogGenderCounts(locale: VoiceLocale): LocaleCatalogGenderCounts {
  const shipping = VOICE_CATALOG.filter((v) => v.locale === locale && v.shipping);
  return {
    locale,
    femaleShipping: shipping.filter((v) => v.gender === 'female').length,
    maleShipping: shipping.filter((v) => v.gender === 'male').length,
    femaleEdgeDefault: edgeVoiceId(locale, 'female'),
    maleEdgeDefault: edgeVoiceId(locale, 'male'),
  };
}

export function catalogShippingHasBothGenders(locale: VoiceLocale): boolean {
  const row = localeCatalogGenderCounts(locale);
  return row.femaleShipping > 0 && row.maleShipping > 0;
}

/**
 * REMOVED: the Edge "bake-off" button list (58 short names).
 *
 * Every entry in it produced the same audio, because the Edge read-aloud
 * endpoint refuses this app and each tap fell through to the one Google
 * Translate voice for that language. Keeping the list around only invited the
 * UI to render 58 buttons that could not change what the user heard, so the
 * buttons now come from voice-capability.ts, which only offers voices that
 * really differ. The cast table and `edgeSampleText` below still use Edge short
 * names for the case where Microsoft ever re-opens the endpoint.
 */

const EDGE_SAMPLES: Record<VoiceLocale, string> = {
  yue: 'Hello，今日天氣幾好。我係你嘅語音助手。',
  zh: 'Hello，今天天氣不錯。我是你的語音助手。',
  ja: 'こんにちは。今日はいい天気ですね。私は音声アシスタントです。',
  en: "Hi there. Nice to meet you. I'm your voice companion.",
};

export function edgeSampleText(locale: string): string {
  if (locale === 'yue' || locale === 'zh' || locale === 'ja' || locale === 'en') return EDGE_SAMPLES[locale];
  return EDGE_SAMPLES.en;
}

export function isShippingEdgeVoice(id: string): boolean {
  return VOICE_CATALOG.some((v) => v.shipping && v.engine === 'edge' && v.id === id);
}

/**
 * HELD BACK — kept in the library, not used (owner 2026-12-13, J-127).
 *
 *   「I find out cantonese female voice 2 is sound too old, better not use it.
 *     keep it in library. we only use cantonese female voice 1 for now.」
 *
 * So the second Cantonese female (`zh-HK-HiuGaaiNeural`, the brighter
 * register) is NOT deleted and NOT renumbered: her `VOICE_CATALOG` row, her
 * library row TTS-003 and her picker id all stay exactly where they were.
 * What stops is DEFAULT USE: she is never the Cantonese chat speaker, never
 * the cast default, and a stored pin on her is dropped instead of spoken
 * (`lib/voice-picks.ts`) unless the owner selects her in Settings *after*
 * this decision, which is an explicit act and is honoured.
 *
 * WHY A LIST AND NOT `shipping: false`: `shipping: false` in this catalogue
 * means "the endpoint refuses this id" (Aoi/Mayu, YunJhe, Prabhat). HiuGaai is
 * a real, servable Edge speaker that the owner has ruled out on taste, not on
 * reachability. Marking her unservable would be a lie; deleting her is what
 * caused the #561 "all female voices sound the same" regression. The taste
 * decision lives here, separate from capability — re-enabling her is deleting
 * one string.
 *
 * Voice 1 (`zh-HK-HiuMaanNeural`) is the Cantonese female heard by default.
 * Mandarin is deliberately untouched: the owner named Cantonese only.
 */
export const HELD_BACK_EDGE_VOICE_IDS: readonly string[] = ['zh-HK-HiuGaaiNeural'];

/** True when the owner keeps this Edge speaker in the library but rules it out of default use. */
export function isHeldBackEdgeVoice(id: string | null | undefined): boolean {
  return !!id && HELD_BACK_EDGE_VOICE_IDS.includes(id);
}

/** xml:lang for an Edge short name. Multilingual en-US voices stay en-US. */
export function ssmlLangForEdgeId(id: string): string {
  const parts = id.split('-');
  if (parts[0] === 'zh' && (parts[2] === 'liaoning' || parts[2] === 'shaanxi')) {
    return `${parts[0]}-${parts[1]}-${parts[2]}`;
  }
  return parts.length >= 2 ? `${parts[0]}-${parts[1]}` : 'en-US';
}

/** Personal name of an Edge short name: en-GB-RyanNeural → ryan, zh-HK-HiuMaanNeural → hiumaan. */
function voicePersonalName(id: string): string {
  return id
    .replace(/^zh-CN-(?:liaoning|shaanxi)-/i, '')
    .replace(/^[a-z]{2}-[A-Za-z]{2}-/i, '')
    .replace(/Neural$/i, '')
    .replace(/Multilingual$/i, '')
    .replace(/Expressive$/i, '')
    .toLowerCase();
}

/** Exact personal names. Substring checks treated Ryan as Yan. */
const MALE_NAMES = new Set([
  'wanlung', 'yunxi', 'yunjian', 'yunyang', 'yunxia', 'yunjhe', 'keita',
  'daichi', 'naoki',
  'guy', 'christopher', 'eric', 'sam', 'otoya', 'ryan', 'andrew', 'brian',
  'steffan', 'roger', 'william', 'connor', 'prabhat', 'liam', 'mitchell',
  'wayne', 'luke', 'james', 'chilemba', 'abeo', 'elimu', 'thomas',
]);
const FEMALE_NAMES = new Set([
  'hiumaan', 'hiugaai', 'xiaoxiao', 'xiaoyi', 'xiaohan', 'xiaomo', 'xiaorui',
  'xiaobei', 'xiaoni', 'hsiaochen', 'hsiaoyu', 'nanami', 'mayu', 'aoi',
  'jenny', 'aria',
  'ana', 'michelle', 'sara', 'yan', 'kyoko', 'sonia', 'libby', 'natasha',
  'neerja', 'emma', 'emily', 'ava', 'molly', 'clara', 'luna', 'leah',
  'rosa', 'maisie', 'asilia', 'ezinne', 'imani',
]);

export function isMaleNeuralVoice(id: string): boolean {
  return MALE_NAMES.has(voicePersonalName(id));
}
export function isFemaleNeuralVoice(id: string): boolean {
  return FEMALE_NAMES.has(voicePersonalName(id));
}

export function edgeVoiceId(locale: string, gender: VoiceGender): string {
  const lang = (locale === 'yue' || locale === 'zh' || locale === 'ja' || locale === 'en' ? locale : 'en') as VoiceLocale;
  const hit = VOICE_CATALOG.find((v) => v.shipping && v.engine === 'edge' && v.locale === lang && v.gender === gender);
  return hit?.id ?? (gender === 'male' ? 'en-US-GuyNeural' : 'en-US-JennyNeural');
}

/** Selectable deep / mid / bright personas — same ids the gTTS pitch buttons use. */
export type EdgePitchTier = 'deep' | 'mid' | 'bright';

/**
 * Distinct Edge neural voice ids per locale × gender × pitch tier.
 * gTTS cannot do this (one speaker per `tl`); Edge can. Prefer a different
 * speaker per tier whenever the catalog has one — prosody alone was still
 * too similar after #425. Yue male (WanLung only) and every ja tier (Nanami /
 * Keita only) are the single-id bands; those lean on
 * {@link edgeProsodyForTier} extremes.
 */
const EDGE_TIER_VOICE: Record<
  VoiceLocale,
  Record<VoiceGender, Record<EdgePitchTier, string>>
> = {
  yue: {
    female: {
      // One Cantonese female after the 2026-12-01 one-voice ruling. Every tier
      // names her; the tier prosody in edgeProsodyForTier still separates them.
      deep: 'zh-HK-HiuMaanNeural',
      mid: 'zh-HK-HiuMaanNeural',
      bright: 'zh-HK-HiuMaanNeural',
    },
    male: {
      deep: 'zh-HK-WanLungNeural',
      mid: 'zh-HK-WanLungNeural',
      bright: 'zh-HK-WanLungNeural',
    },
  },
  zh: {
    female: {
      // Three different Mandarin females — deep regional, mid default, bright peer.
      deep: 'zh-CN-liaoning-XiaobeiNeural',
      mid: 'zh-CN-XiaoxiaoNeural',
      bright: 'zh-CN-XiaoyiNeural',
    },
    male: {
      deep: 'zh-CN-YunyangNeural',
      mid: 'zh-CN-YunjianNeural',
      // Yunxia = cartoon/cute → obvious bright vs news-desk Yunyang.
      bright: 'zh-CN-YunxiaNeural',
    },
  },
  ja: {
    // The free read-aloud pool has exactly Nanami + Keita (Mayu/Aoi/Daichi/
    // Naoki answer 502). A tier must never name one of those, so every ja tier
    // reuses the one real voice for its gender and leans on
    // edgeProsodyForTier() for the deep/bright gap — same policy as yue male.
    female: {
      deep: 'ja-JP-NanamiNeural',
      mid: 'ja-JP-NanamiNeural',
      bright: 'ja-JP-NanamiNeural',
    },
    male: {
      deep: 'ja-JP-KeitaNeural',
      mid: 'ja-JP-KeitaNeural',
      bright: 'ja-JP-KeitaNeural',
    },
  },
  en: {
    female: {
      // Michelle (mature) → Jenny → Ana (child-like) — maximum persona gap.
      deep: 'en-US-MichelleNeural',
      mid: 'en-US-JennyNeural',
      bright: 'en-US-AnaNeural',
    },
    male: {
      deep: 'en-US-ChristopherNeural',
      mid: 'en-US-GuyNeural',
      bright: 'en-US-BrianNeural',
    },
  },
};

/** Edge short name for a delivery gender + pitch button (falls back to mid). */
export function edgeVoiceIdForTier(
  locale: string,
  gender: VoiceGender,
  tier: EdgePitchTier | null | undefined = 'mid',
): string {
  const lang = (locale === 'yue' || locale === 'zh' || locale === 'ja' || locale === 'en'
    ? locale
    : 'en') as VoiceLocale;
  const t: EdgePitchTier = tier === 'deep' || tier === 'bright' ? tier : 'mid';
  return EDGE_TIER_VOICE[lang][gender][t];
}

/**
 * Extra SSML prosody on top of the tier voice id.
 * After #425 ±0.16/±0.12 was still too subtle (and buildEdgeSsml crushed it
 * further). These deltas are intentionally huge so deep≪mid≪bright is obvious
 * even on single-id locales (yue male).
 */
export function edgeProsodyForTier(tier: EdgePitchTier | null | undefined): {
  pitch: number;
  rate: number;
} {
  if (tier === 'deep') return { pitch: -0.36, rate: -0.28 };
  if (tier === 'bright') return { pitch: 0.40, rate: 0.30 };
  return { pitch: 0, rate: 0 };
}

/** BCP-47 prefixes for a companion language. No OS voice names. */
export function browserLangPrefixes(locale: string): readonly string[] {
  if (locale === 'yue') return ['zh-hk', 'yue'];
  if (locale === 'zh') return ['zh-cn', 'zh-hans', 'cmn'];
  if (locale === 'ja') return ['ja'];
  return ['en'];
}

/**
 * Runtime speechSynthesis fallback. Keeps voices whose lang tag matches the
 * companion language. Does not look at voice names.
 */
export function browserVoicesForLang<T extends { lang: string }>(voices: readonly T[], locale: string): T[] {
  const prefixes = browserLangPrefixes(locale);
  return voices.filter((voice) => {
    const tag = voice.lang.replace(/_/g, '-').toLowerCase();
    return prefixes.some((prefix) => tag === prefix || tag.startsWith(`${prefix}-`));
  });
}

/**
 * The synth voices a companion language is allowed to use: same-language only.
 *
 * `pickVoice()` used to fall back to the WHOLE installed list when no voice
 * matched the language (`byLang.length ? byLang : cached`). On a Hong Kong
 * device that has zh-HK but no zh-CN / ja pack, a Mandarin or Japanese line
 * was spoken by the Cantonese or an English voice — the owner's "some other
 * language happens to be at another speaker" report. An empty pool is the
 * honest answer: the utterance keeps `lang` set, so the platform's own engine
 * picks the right voice (or stays silent) instead of borrowing a foreign one.
 *
 * Documented exception: VOICE_MATRIX may still name a same-language substitute
 * (yue -> zh-TW Mei-Jia) because that is a deliberate, per-locale decision.
 */
export function synthVoicePool<T extends { lang: string }>(voices: readonly T[], locale: string): T[] {
  return browserVoicesForLang(voices, locale);
}

/** speechSynthesis name substrings, best first, for this locale and gender. */
export function synthNameList(locale: string, gender: VoiceGender): string[] {
  const lang = (locale === 'yue' || locale === 'zh' || locale === 'ja' || locale === 'en' ? locale : 'en') as VoiceLocale;
  const names = VOICE_CATALOG
    .filter((v) => v.shipping && v.engine === 'speech' && v.locale === lang && v.gender === gender)
    .map((v) => v.id);
  names.push(gender === 'female' ? 'Female' : 'Male');
  return names;
}

const BROWSER_MALE = new Set([
  ...MALE_NAMES,
  'male', 'david', 'mark', 'george', 'daniel', 'alex', 'fred', 'rishi', 'aaron',
  'oliver', 'nathan', 'kangkang', 'otoya',
  // zh-HK names. Danny is the SAPI/OneCore male voice on Windows 11 (see
  // tests/fixtures/os-voice-fixtures.ts). Left unclassified, Danny and Tracy
  // both ranked as unlabeled and array order could hand Danny to a female
  // companion. Sin-ju is the Apple Cantonese male name the owner keeps as the
  // OS fallback tier.
  'danny', 'sinju',
]);
const BROWSER_FEMALE = new Set([
  ...FEMALE_NAMES,
  'female', 'zira', 'samantha', 'hazel', 'susan', 'karen', 'victoria', 'allison',
  'fiona', 'moira', 'tessa', 'veena', 'serena', 'huihui', 'yaoyao', 'haruka',
  'sinji', 'kyoko',
  // zh-HK female on Windows 11 (SAPI ground truth); Google's 粤語 is handled
  // by the CJK table in browser-voices.ts and the generic `Female` token.
  'tracy',
]);

/** Tokens only. "America" must not count as Eric, and "Ryan" must not count as Yan. */
function voiceTokens(voiceName: string): string[] {
  const raw = voiceName.toLowerCase();
  const parts = raw.split(/[^a-z0-9]+/).filter((t) => t.length > 1);
  const glued = raw.split(/[^a-z0-9-]+/).map((chunk) => chunk.replace(/-/g, '')).filter((t) => t.length > 2);
  return [...parts, ...glued];
}

function mentions(voiceName: string, known: Set<string>): boolean {
  return voiceTokens(voiceName).some((token) => known.has(token));
}

/**
 * Gender heard in an OS voice name, or null when the name does not say.
 * "Female" is not male. "English (America)" is not Eric.
 */
export function browserVoiceGender(voiceName: string): VoiceGender | null {
  const lower = voiceName.toLowerCase();
  const femaleWord = lower.includes('female');
  const maleWord = /\bmale\b/.test(lower.replace(/female/g, ' '));
  if (femaleWord && !maleWord) return 'female';
  if (maleWord && !femaleWord) return 'male';
  const female = mentions(voiceName, BROWSER_FEMALE);
  const male = mentions(voiceName, BROWSER_MALE);
  if (female && !male) return 'female';
  if (male && !female) return 'male';
  return null;
}

/**
 * Substring match that does not treat a Female voice as Male.
 * `Male` is only the gender token, not the letters inside "female".
 */
export function voiceNameMatches(voiceName: string, needle: string): boolean {
  const name = voiceName.toLowerCase();
  const n = needle.toLowerCase();
  if (n === 'male') return browserVoiceGender(voiceName) === 'male';
  if (n === 'female') return browserVoiceGender(voiceName) === 'female';
  if (/^[a-z0-9-]+$/i.test(needle)) {
    const want = n.replace(/-/g, '');
    return voiceTokens(voiceName).includes(n) || voiceTokens(voiceName).includes(want);
  }
  return name.includes(n);
}

/** Browser voices whose names read as the opposite gender (Windows David has no "Male" in the name). */
export function synthNameConflicts(gender: VoiceGender, voiceName: string): boolean {
  const heard = browserVoiceGender(voiceName);
  return heard !== null && heard !== gender;
}

/**
 * OS voice for this gender.
 * A name that says the gender wins. A name that does not say (iPhone "Nicky",
 * "Ting-Ting", "Google US English") still plays. The opposite gender does not.
 */
export function selectBrowserVoice<T extends { name: string }>(
  voices: readonly T[],
  gender: VoiceGender,
  preferredNames: readonly string[],
  /**
   * Deterministic rotation for the no-name-match fallback.
   *
   * Owner report: "many voice buttons, but many voices are the same." When
   * every preferred name was missing, this function returned the FIRST
   * gender-matching voice — for every character and every button. Characters
   * and picker buttons therefore collapsed onto one speaker even on a device
   * that had several. The offset is a stable hash: different callers start at
   * different positions, so a device with N voices actually uses all N. The
   * default 0 keeps the old "first" behaviour for callers that want it.
   */
  offset = 0,
): T | null {
  const rank = (name: string): 0 | 1 | null => {
    const heard = browserVoiceGender(name);
    if (heard === gender) return 0;
    if (heard === null) return 1;
    return null;
  };
  const usable = voices.filter((v) => rank(v.name) !== null);
  if (!usable.length) return null;
  for (const name of preferredNames) {
    const exact = usable.find((v) => rank(v.name) === 0 && voiceNameMatches(v.name, name));
    if (exact) return exact;
  }
  const gendered = usable.filter((v) => rank(v.name) === 0);
  if (gendered.length) return gendered[Math.abs(offset) % gendered.length]!;
  for (const name of preferredNames) {
    const soft = usable.find((v) => rank(v.name) === 1 && voiceNameMatches(v.name, name));
    if (soft) return soft;
  }
  const unlabeled = usable.filter((v) => rank(v.name) === 1);
  return unlabeled[Math.abs(offset) % unlabeled.length] ?? null;
}
