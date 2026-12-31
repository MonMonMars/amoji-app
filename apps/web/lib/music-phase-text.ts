/**
 * Copy for the J-022 music phase control (Phase A streaming / Phase B CORS
 * files). Local to this feature, four owner languages, Traditional Chinese for
 * yue/zh via `fitUiScript`.
 */
import { fitUiScript } from './cjk-script';
import type { MusicPhase } from './music-phase';

export type MusicPhaseLang = 'en' | 'yue' | 'zh' | 'ja';

type Line = Record<MusicPhaseLang, string>;

const PHASE_LABEL: Record<MusicPhase, Line> = {
  stream: {
    en: 'Phase A · Stream',
    yue: 'Phase A · 串流',
    zh: 'Phase A · 流媒体',
    ja: 'Phase A · ストリーミング',
  },
  cors: {
    en: 'Phase B · CORS files',
    yue: 'Phase B · CORS 檔案',
    zh: 'Phase B · CORS 文件',
    ja: 'Phase B · CORS ファイル',
  },
};

const PHASE_STATUS: Record<MusicPhase, Line> = {
  stream: {
    en: 'Streaming: opens YouTube / YouTube Music / Spotify in a new tab. Cross-origin audio cannot be analysed — the character stays still (no dance / lip-sync).',
    yue: '串流：喺新分頁開 YouTube／YouTube Music／Spotify。跨網域音訊分析唔到——角色唔會跳／唔對嘴。',
    zh: '流媒体：在新标签页打开 YouTube／YouTube Music／Spotify。跨域音频无法分析——角色不会跳舞／不会对嘴。',
    ja: 'ストリーミング：YouTube／YouTube Music／Spotify を新しいタブで開きます。クロスオリジンの音声は解析できないため、キャラクターは動きません（ダンス／リップシンクなし）。',
  },
  cors: {
    en: 'CORS files: plays right here — the character can dance, lip-sync and sing.',
    yue: 'CORS 檔案：直接喺呢度播——角色可以跳舞、對嘴同唱歌。',
    zh: 'CORS 文件：在这里直接播放——角色可以跳舞、对嘴和唱歌。',
    ja: 'CORS ファイル：この場で再生——キャラクターはダンス・リップシンク・歌唱できます。',
  },
};

const PHASE_ARIA: Record<MusicPhase, Line> = {
  stream: {
    en: 'Music phase: A streaming (character stays still, no dance or lip-sync). Tap to switch to B CORS files.',
    yue: '音樂階段：A 串流（角色唔會跳／唔對嘴）。撳一下切換去 B CORS 檔案。',
    zh: '音乐阶段：A 流媒体（角色不会跳舞／不会对嘴）。点一下切换到 B CORS 文件。',
    ja: '音楽フェーズ：A ストリーミング（キャラクターは動きません）。タップで B CORS ファイルに切り替え。',
  },
  cors: {
    en: 'Music phase: B CORS files (dance, lip-sync and sing). Tap to switch to A streaming.',
    yue: '音樂階段：B CORS 檔案（可以跳舞、對嘴同唱歌）。撳一下切換去 A 串流。',
    zh: '音乐阶段：B CORS 文件（可以跳舞、对嘴和唱歌）。点一下切换到 A 流媒体。',
    ja: '音楽フェーズ：B CORS ファイル（ダンス・リップシンク・歌唱）。タップで A ストリーミングに切り替え。',
  },
};

const STREAM_PANEL_TITLE: Line = {
  en: 'Streaming search (opens in a new tab)',
  yue: '串流搜尋（喺新分頁開）',
  zh: '流媒体搜索（在新标签页打开）',
  ja: 'ストリーミング検索（新しいタブで開く）',
};

const STREAM_INPUT_ARIA: Line = {
  en: 'Song or artist to search on streaming platforms',
  yue: '喺串流平台搜尋嘅歌名或歌手',
  zh: '在流媒体平台搜索的歌曲或歌手',
  ja: 'ストリーミングで検索する曲名またはアーティスト',
};

const STREAM_PLACEHOLDER: Line = {
  en: 'Song or artist…',
  yue: '歌名或歌手…',
  zh: '歌曲或歌手…',
  ja: '曲名またはアーティスト…',
};

const STREAM_NO_QUERY: Line = {
  en: 'Type a song or artist to open a streaming search.',
  yue: '輸入歌名或歌手，就可以開串流搜尋。',
  zh: '输入歌曲或歌手，即可打开流媒体搜索。',
  ja: '曲名かアーティストを入力すると検索を開けます。',
};

const STREAM_PANEL_NOTE: Line = {
  en: 'Playback happens in YouTube / Spotify, not in this page. Cross-origin players cannot feed the analyser, so she stays still — use Phase B for dance / lip-sync / sing.',
  yue: '播放喺 YouTube／Spotify 進行，唔係喺呢一頁。跨網域播放器餵唔到分析器，所以角色唔會動——想跳舞／對嘴／唱歌請用 Phase B。',
  zh: '播放在 YouTube／Spotify 中进行，不在本页。跨域播放器无法接入分析器，所以角色不会动——要跳舞／对嘴／唱歌请用 Phase B。',
  ja: '再生は YouTube／Spotify 側で行われ、このページでは鳴りません。クロスオリジンのプレーヤーは解析器に接続できないためキャラクターは動きません。ダンス／リップシンク／歌唱は Phase B を使ってください。',
};

const STREAM_OPEN_ARIA: Line = {
  en: 'Open {provider} search for {query} in a new tab',
  yue: '喺新分頁開 {provider} 搜尋「{query}」',
  zh: '在新标签页打开 {provider} 搜索“{query}”',
  ja: '{provider} で「{query}」を新しいタブで検索',
};

const STREAM_NOTE_OPENED: Line = {
  en: 'Phase A · Streaming: opened YouTube search for “{q}”. The character stays still — no dance or lip-sync.',
  yue: 'Phase A · 串流：已開 YouTube 搜尋「{q}」。角色唔會跳／唔對嘴。',
  zh: 'Phase A · 流媒体：已打开 YouTube 搜索“{q}”。角色不会跳舞／不会对嘴。',
  ja: 'Phase A · ストリーミング：YouTube で「{q}」を開きました。キャラクターは動きません（ダンス／リップシンクなし）。',
};

const STREAM_NOTE_READY: Line = {
  en: 'Phase A · Streaming: “{q}” is ready below — tap YouTube / Spotify to open it. The character stays still (no dance or lip-sync).',
  yue: 'Phase A · 串流：「{q}」已準備好——撳下面 YouTube／Spotify 開。角色唔會跳／唔對嘴。',
  zh: 'Phase A · 流媒体：“{q}”已准备好——点下面 YouTube／Spotify 打开。角色不会跳舞／不会对嘴。',
  ja: 'Phase A · ストリーミング：「{q}」を下に用意しました。YouTube／Spotify をタップして開いてください。キャラクターは動きません。',
};

const STREAM_BLOCKED_DANCE: Line = {
  en: 'Phase A · Streaming: the character cannot dance or lip-sync to cross-origin streams. Switch to Phase B for dance / lip-sync / sing.',
  yue: 'Phase A · 串流：跨網域串流做唔到跳舞／對嘴。想跳舞、對嘴或唱歌，請切換去 Phase B。',
  zh: 'Phase A · 流媒体：跨域流媒体无法跳舞／对嘴。要跳舞、对嘴或唱歌，请切换到 Phase B。',
  ja: 'Phase A · ストリーミング：クロスオリジンの配信ではダンス／リップシンクはできません。ダンス／リップシンク／歌唱は Phase B に切り替えてください。',
};

const STREAM_ROW_ARIA: Line = {
  en: 'opens a streaming search — no dance or lip-sync',
  yue: '開串流搜尋——唔會跳／唔對嘴',
  zh: '打开流媒体搜索——不会跳舞／不会对嘴',
  ja: 'ストリーミング検索を開く — ダンス／リップシンクなし',
};

const STREAM_POPUP_BLOCKED: Line = {
  en: 'Phase A · Streaming: the new tab was blocked — tap YouTube below to open it. The character stays still (no dance or lip-sync).',
  yue: 'Phase A · 串流：新分頁被阻擋——撳下面 YouTube 開。角色唔會跳／唔對嘴。',
  zh: 'Phase A · 流媒体：新标签页被拦截——点下面 YouTube 打开。角色不会跳舞／不会对嘴。',
  ja: 'Phase A · ストリーミング：新しいタブがブロックされました。下の YouTube をタップして開いてください。キャラクターは動きません。',
};

function pick(line: Line, lang: MusicPhaseLang): string {
  return fitUiScript(line[lang] ?? line.en, lang);
}

function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

export function railPhaseLabel(lang: MusicPhaseLang, phase: MusicPhase): string {
  return pick(PHASE_LABEL[phase] ?? PHASE_LABEL.cors, lang);
}

export function railPhaseStatus(lang: MusicPhaseLang, phase: MusicPhase): string {
  return pick(PHASE_STATUS[phase] ?? PHASE_STATUS.cors, lang);
}

export function railPhaseAria(lang: MusicPhaseLang, phase: MusicPhase): string {
  return pick(PHASE_ARIA[phase] ?? PHASE_ARIA.cors, lang);
}

export function railStreamPanelTitle(lang: MusicPhaseLang): string {
  return pick(STREAM_PANEL_TITLE, lang);
}

export function railStreamInputAria(lang: MusicPhaseLang): string {
  return pick(STREAM_INPUT_ARIA, lang);
}

export function railStreamPlaceholder(lang: MusicPhaseLang): string {
  return pick(STREAM_PLACEHOLDER, lang);
}

export function railStreamNoQuery(lang: MusicPhaseLang): string {
  return pick(STREAM_NO_QUERY, lang);
}

export function railStreamPanelNote(lang: MusicPhaseLang): string {
  return pick(STREAM_PANEL_NOTE, lang);
}

export function railStreamOpenAria(lang: MusicPhaseLang, provider: string, query: string): string {
  return fill(pick(STREAM_OPEN_ARIA, lang), { provider, query });
}

export function railStreamNote(lang: MusicPhaseLang, query: string, opened: boolean): string {
  return fill(pick(opened ? STREAM_NOTE_OPENED : STREAM_NOTE_READY, lang), { q: query });
}

export function railStreamBlockedDanceNote(lang: MusicPhaseLang): string {
  return pick(STREAM_BLOCKED_DANCE, lang);
}

export function railStreamRowAria(lang: MusicPhaseLang): string {
  return pick(STREAM_ROW_ARIA, lang);
}

export function railStreamPopupBlockedNote(lang: MusicPhaseLang): string {
  return pick(STREAM_POPUP_BLOCKED, lang);
}
