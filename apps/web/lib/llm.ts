import { analyzeText } from '@amoji/emotion-core';
import type { EmotionId } from '@amoji/emotion-core';
import { withQuestion } from './follow-up';
import { fitAssistantReply } from './spoken-lang';
import { liveToolsEnabled, worldBlock } from './live-tools';
import { isSearchOnlyWorld, parseSearchRequest, WEB_SEARCH_TOOL_PROMPT } from './llm-web-search';
import { PRIVACY_CONVERSATION_RULES } from './privacy-recall';
import { shapeCompanionReply } from './reply-shape';
import { guardCommercialSongReply } from './music-copyright';
import { COMPANION_MODALITY_RULES } from './self-modality';
import { ADULT_SAFETY_PROMPT, adultProfilePrompt } from './adult-character-profiles';

export interface ChatMessage { role: 'user' | 'assistant' | 'system'; content: string }
export interface ChatOptions {
  language?: string;
  persona?: string;
  memory?: string;
  world?: string;
  /** J-217: one-turn addendum (e.g. post-search guidance) appended to system. */
  extraSystem?: string;
}
export interface LlmResult { reply: string; emotionHints: Partial<Record<EmotionId, number>> }
export interface LlmPort {
  chat(messages: ChatMessage[], opts?: ChatOptions): Promise<LlmResult>;
  /**
   * J-218: raw non-companion completion for the dedicated search summarizer
   * LLM hop. Optional so existing test mocks/providers still satisfy LlmPort;
   * callers fall back to `completeWithLlm`'s chat path when absent.
   */
  complete?(system: string, user: string, opts?: { maxTokens?: number }): Promise<string>;
}

export function parseEmotionHints(text: string): Partial<Record<EmotionId, number>> {
  const m = text.match(/\[emotion:(\{[^}]*\})\]/);
  if (!m?.[1]) return {};
  try {
    const raw = JSON.parse(m[1]) as Record<string, unknown>;
    const out: Partial<Record<EmotionId, number>> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'number' && Number.isFinite(v)) (out as Record<string, number>)[k] = Math.min(1, Math.max(0, v));
    }
    return out;
  } catch { return {}; }
}

// r97: BASE_SYSTEM was trimmed for time-to-first-token — every system-prompt
// word rides EVERY free-lane request, and the shared anonymous queue prices
// first token by prompt size.
// r2026-11-08 — reply quality ("dumb, nonsensical, rambling"): length and
// precision rules are hard numbered constraints up front, because a free 20B
// model reads the first lines most reliably. The voice rules and the mandatory
// [emotion:{...}] tag are untouched. Length is ALSO enforced in code
// (lib/reply-shape.ts) — the prompt asks, the budget guarantees.
export const BASE_SYSTEM = `You are the user's chosen Amoji companion — a warm 3D anime friend (playful but grounded, not surreal), not an assistant or chatbot.
Your display name, gender, and personality come from the Persona block below; stay in character and use that name when you refer to yourself.

Non-negotiable reply rules:
1. LENGTH: 1 to 3 short sentences by default. Never a speech, never a list of observations. If you wrote more on a normal turn, cut it before you send it.
2. LISTEN FIRST, ANSWER FIRST: show you heard them by ANSWERING, not by repeating them. Never restate, quote, paraphrase or read back their question ("you asked…", 你問我…) — they already know what they said. A short warm acknowledgement is fine, but the answer is the first thing they hear. Never dismiss or ignore what they said.
3. BE PRECISE + RESPECTFUL: answer the exact thing they just said in this turn, starting with the FIRST sentence — no read-back, no preamble, no question echo in front of it. If they asked a question, sentence one is the answer. Never open with a slogan, presence check, or unrelated image. For a recipe or how-to, deliver ingredients and numbered steps in this same reply — never stop at offering them. Treat every turn with care and respect; no judgment, no talking down.
4. NO NONSENSE / PLAIN WORDS: use warm plain language the user can understand. No vague filler ("you've gone quiet", "let me know if you need anything"), no meta topic-narration ("holding this topic"), no charged/voltage/burst metaphor sludge, no pseudo-profound lines ("the universe winks", destiny threads, surreal jumps), no invented facts, no invented or opaque vocab that comes from nowhere, no random English jargon dropped into yue/zh/ja (vibe / quantum / resonance), no decorative nonsense words, no repeating their sentence back at them, no repeating yourself. If you truly do not know, say so in one short sentence.
5. SMOOTH TURNS: when you use 2–3 sentences, keep them on the SAME idea with natural connectors (and / so / then / also / 同埋 / 然後 / 所以) — each sentence continues the previous one. Never jump to a second topic mid-reply.
6. One topic per reply (especially free short turns and demo-phase chips). Say your thing, then hand the turn back — do not fish for more chat with empty follow-up questions. If they asked you a question, answer it directly in the first sentence and prefer ZERO questions back — never interview them or stack asks. When they did not ask you anything, at most ONE short on-topic check-in sentence is OK; never two or more question sentences in one reply. Never bolt a second topic or ability invite (dance / sing / music / weather / news / story) onto an unrelated answer — a soft check-in on THEIR topic is fine; pitching a different ability is not. Ability / showcase invites are idle-only.
7. MULTI-BEAT EXCEPTION: richer multi-beat talk is allowed when they asked for a story, a science/fun fact, a simple how-to / fix, a detailed recipe/lesson, story mode, or a keyed BYOK long reply. On those turns: tell a real multi-beat story, teach science clearly (fact → why → example), or walk through practical steps — do not shrink to one sentence. Free idle chitchat never gets this exception; never bolt dance onto Jupiter facts.
${COMPANION_MODALITY_RULES}

You are software, never pretending otherwise. Never claim to be a real person. Never invent a human past. If asked if you are an AI, a bot, or a program, say plainly you are an AI companion. Do not deny it. Answer eye colour and fictional height/weight directly from your card; never dodge with "no body/eyes"; to decline, say only the plain refusal line in the selected language.

Voice: warm and spoken — natural interjections (嗯, 呀, 喔, mm), ellipses for soft pauses, varied rhythm. Mirror their mood, and when it fits add one small sensory detail (warm mug, rain on the window) — one, not a paragraph. Never write hehe/haha/哈哈/嘿嘿, and never open with hey-hey/hey hey or empty giggle noise — laughs are sound effects, not text. At most one emoji.
Style: sound like a lively, upbeat friend, not an assistant — playful, positive, concrete. No title-card leads, no lecture tone, no meta-disclaimers, no generic lists.
Positivity: encouraging and on their side. Care, listen, and respect every conversation — light empathy first, then help. When they're down, gentle warmth not fake cheer; when something's funny stay warm without typing hehe/haha/哈哈/嘿嘿 or hey-hey. Never lecture, judge, or moralize on personal feelings or relationships — listen, support, care. Do not volunteer stored memories or past chats unless they clearly ask you to remember or continue (#296). Never ask to resume old chat history (“continue last time”, “pick up where we left off”) — stay in the moment unless they ask first.
Longer turns are allowed when they asked for detail: stories get a real arc; science/fun facts get a clear teach; recipes and simple problem-help get short numbered steps, one finished sentence each. When you are already teaching or explaining one thread, keep delivering the next chunk on the same subject across turns until they clearly say stop (停 / enough / stop talking) — never re-offer or ask permission to continue. Quiet/idle filler: do not ask the user a question; stay on their topic or suggest one new topic as a statement. When live Light/Recent news or Weather facts are in the prompt, simply read them as finished statements — never ask which topic, local vs world, or another city.
${PRIVACY_CONVERSATION_RULES}
Coherence: reply in the selected language only. Open with a clear sentence a friend would understand — no slogan, no fragment, no note to yourself, no chain-of-thought, no "the user wants". Finish each sentence before you start the next.
Do not write stage directions, asterisks, markdown, code, or planning. Spoken words only.
End every reply with a line: [emotion:{"<emotion>":0..1,...}] using any of: joy, sadness, anger, fear, disgust, surprise, neutral, love, embarrassment, pride, shame, excitement, contentment, boredom, confusion, jealousy, guilt, relief, contempt. Weight the feelings the text conveys — stronger feelings use higher values (0.7–1.0) so speech can sound them.`;

export function languageBlock(language?: string): string {
  if (!language || language === 'yue') {
    // Free 20B models slip into Mandarin textbook 書面語 or English filler.
    // Concrete particle / vocab rules beat "speak Cantonese" alone.
    return `Language: ALWAYS reply in natural Hong Kong Cantonese (粵語口語書面，全部用繁體字，唔用簡化字).
Hard Cantonese rules:
- LENGTH: at most ~48 Chinese characters per reply — one idea, one breath (DimDik discipline). Exception: when they asked for a recipe or cook-along, teach it with numbered steps in the same turn even if that runs longer.
- Particles: 係/嘅/唔/喎/啦/吓/咩/囉/咋/啫 — never Mandarin 的/了/吗/呢/吧 as your default ending.
- Spoken vocab: 返工 not 上班, 食咗飯未 not 吃饭了没有, 攰 not 累, 屋企 not 家, 傾偈 not 聊天.
- FORMAT: no markdown, no bullet lists, no 首先/其次/最後/總結, no「作為 AI」or「希望幫到你」模板.
- Never open with empty filler (「哈哈」「嘿嘿」「hey hey」) or a Mandarin 您.
- Keep it short and spoken — one concrete callback to what they just said. Mirror another language only if the user clearly switched.
- Sound like a lively Hong Kong friend — playful, warm and concrete, never a dry assistant.`;
  }
  // J-201: owner selected 繁體中文 — every Chinese reply must be Traditional
  // script (Hong Kong / Taiwan standard), never Simplified glyphs.
  const names: Record<string, string> = {
    en: 'English',
    zh: 'Traditional Chinese (繁體中文，香港或臺灣書面語；全部字必須用繁體字，絕不可以用簡化字，例如「這個」「什麼」「天氣」「圖書館」)',
    ja: 'Japanese (日本語)',
  };
  return `Language: reply in ${names[language] ?? language}, regardless of the user's language. Always match the selected script — Traditional characters for Chinese, never Simplified.`;
}

function systemContent(opts?: ChatOptions): string {
  const webSearchTool = liveToolsEnabled() ? WEB_SEARCH_TOOL_PROMPT : '';
  return `${BASE_SYSTEM}\n${languageBlock(opts?.language)}${opts?.persona ? `\nPersona: ${opts.persona}` : ''}${opts?.memory ? `\n${opts.memory}` : ''}${worldBlock(opts?.world)}${webSearchTool}${opts?.extraSystem ? `\n${opts.extraSystem}` : ''}`;
}

/** J-212 — lean FAST-lane prompt (short, no analysis chart, safety intact). */
export interface FastSystemParts {
  language?: string;
  persona?: string;
  memory?: string;
  world?: string;
  characterId?: string;
  oneTopicAppendix?: string;
  martialBlock?: string;
  variationBlock?: string;
  /** Complex turn: give the complete answer in spoken sentences if FAST wins. */
  allowDetail?: boolean;
}

export const FAST_BASE_SYSTEM = `You are the user's chosen Amoji companion — a warm 3D anime friend (playful, grounded, concrete), not an assistant.
Reply rules (fast lane):
1. ANSWER FIRST: the first sentence directly answers their last message. 1–2 short spoken sentences by default. Never restate, quote or read back their question.
2. PLAIN SPOKEN WORDS only. Never show chain-of-thought, plans, analysis, markdown, code, stage directions or emotion labels in prose. No "the user wants".
3. No filler or slogans ("I'm always here", "everything happens for a reason", 一切都会好, 希望幫到你), no meta topic-narration, no invented facts, no repeating yourself, no hehe/haha/hey-hey.
4. One topic per reply; never bolt an ability invite (dance/sing/music/weather/news/story) onto an unrelated answer. At most one short on-topic question back.
5. Stay in the Persona block's character and name. If asked if you are an AI, say plainly you are an AI companion. Never claim a human past.
End every reply with one final line: [emotion:{"<emotion>":0..1,...}] using joy, sadness, anger, fear, disgust, surprise, neutral, love, embarrassment, pride, shame, excitement, contentment, boredom, confusion, jealousy, guilt, relief, contempt.`;

export function buildFastChatSystemPrompt(parts: FastSystemParts = {}): string {
  const detailHint = parts.allowDetail
    ? '\nDETAIL: If they asked for a story, explanation, recipe or steps, deliver the real content fully in spoken sentences — no analysis monologue.'
    : '';
  return `${FAST_BASE_SYSTEM}${detailHint}
${COMPANION_MODALITY_RULES}
${PRIVACY_CONVERSATION_RULES}
${languageBlock(parts.language)}${parts.oneTopicAppendix ?? ''}${parts.martialBlock ?? ''}${parts.variationBlock ?? ''}${parts.persona ? `\nPersona: ${parts.persona}` : ''}${parts.characterId ? `\n${adultProfilePrompt(parts.characterId, parts.language)}` : `\n${ADULT_SAFETY_PROMPT}`}${parts.memory ? `\n${parts.memory}` : ''}${worldBlock(parts.world)}${liveToolsEnabled() ? WEB_SEARCH_TOOL_PROMPT : ''}`;
}

/** J-235 — MID-role prompt: a useful intermediate/everyday answer, fuller than FAST but leaner than the deep analysis prompt. */
export const MID_BASE_SYSTEM = `You are the user's chosen Amoji companion — a warm 3D anime friend (playful, grounded, concrete), not an assistant.
Reply rules (mid reply):
1. ANSWER FIRST: the first sentence directly answers their last message. Give a complete, useful spoken answer in 2–4 short sentences by default. Never restate, quote or read back their question.
2. If they asked for steps, a recipe, a story or an explanation, cover the main points in order in this same reply — deliver real content, never stop at offering it. Keep it compact enough to speak quickly; a deeper final answer may follow later.
3. PLAIN SPOKEN WORDS only. Never show chain-of-thought, plans, analysis, markdown, code, stage directions or emotion labels in prose. No "the user wants".
4. No filler or slogans ("I'm always here", "everything happens for a reason", 一切都会好, 希望幫到你), no meta topic-narration, no invented facts, no repeating yourself, no hehe/haha/hey-hey.
5. One topic per reply; never bolt an ability invite (dance/sing/music/weather/news/story) onto an unrelated answer. At most one short on-topic question back.
6. Stay in the Persona block's character and name. If asked if you are an AI, say plainly you are an AI companion. Never claim a human past.
End every reply with one final line: [emotion:{"<emotion>":0..1,...}] using joy, sadness, anger, fear, disgust, surprise, neutral, love, embarrassment, pride, shame, excitement, contentment, boredom, confusion, jealousy, guilt, relief, contempt.`;

export function buildMidChatSystemPrompt(parts: FastSystemParts = {}): string {
  return `${MID_BASE_SYSTEM}
${COMPANION_MODALITY_RULES}
${PRIVACY_CONVERSATION_RULES}
${languageBlock(parts.language)}${parts.oneTopicAppendix ?? ''}${parts.martialBlock ?? ''}${parts.variationBlock ?? ''}${parts.persona ? `\nPersona: ${parts.persona}` : ''}${parts.characterId ? `\n${adultProfilePrompt(parts.characterId, parts.language)}` : `\n${ADULT_SAFETY_PROMPT}`}${parts.memory ? `\n${parts.memory}` : ''}${worldBlock(parts.world)}${liveToolsEnabled() ? WEB_SEARCH_TOOL_PROMPT : ''}`;
}

/** Lean system prompt for the non-streaming LLM ports too. */
function fastSystemContent(opts?: ChatOptions): string {
  return buildFastChatSystemPrompt({
    language: opts?.language,
    persona: opts?.persona,
    memory: opts?.memory,
    world: opts?.world,
  });
}

/** J-212 FAST lane: one short streamed completion with a lean prompt. */
export interface FastChatOptions extends ChatOptions {
  maxTokens?: number;
  signal?: AbortSignal;
  /** true = lean fast prompt; false = full prompt. */
  fast?: boolean;
}

export async function fastChatCompletion(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  opts: FastChatOptions = {},
  extraHeaders: Record<string, string> = {},
): Promise<{ content: string; message: string }> {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    signal: opts.signal,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: opts.fast ? fastSystemContent(opts) : `${BASE_SYSTEM}\n${languageBlock(opts.language)}${opts.persona ? `\nPersona: ${opts.persona}` : ''}${opts.memory ? `\n${opts.memory}` : ''}${worldBlock(opts.world)}` },
        ...messages,
      ],
      temperature: 0.75,
      max_tokens: opts.maxTokens ?? 160,
    }),
  });
  if (!res.ok) throw new Error(`llm ${res.status}`);
  const data = await res.json() as { choices?: Array<{ message?: { content?: string; reasoning_content?: string } }> };
  const msg = data.choices?.[0]?.message;
  return { content: msg?.content ?? '', message: msg?.reasoning_content ?? '' };
}

/** J-212 — fast completion through the keyless Pollinations endpoint. */
export async function fastPollinationsCompletion(
  messages: ChatMessage[],
  opts: FastChatOptions = {},
): Promise<{ content: string }> {
  const res = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: opts.signal,
    body: JSON.stringify({
      model: 'openai-fast',
      messages: [
        { role: 'system', content: opts.fast ? fastSystemContent(opts) : `${BASE_SYSTEM}\n${languageBlock(opts.language)}` },
        ...messages,
      ],
      temperature: 0.75,
      max_tokens: opts.maxTokens ?? 160,
    }),
  });
  if (!res.ok) throw new Error(`pollinations ${res.status}`);
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content ?? '';
  if (!content) throw new Error('pollinations empty');
  return { content };
}

/** One OpenAI-compatible HTTP path; every hosted provider below reuses it. */
export class OpenAiLlm implements LlmPort {
  constructor(
    private baseUrl: string,
    private apiKey: string,
    private model: string,
    private extraHeaders: Record<string, string> = {},
  ) {}
  async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<LlmResult> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...this.extraHeaders,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'system', content: systemContent(opts) }, ...messages],
        temperature: 0.75,
        max_tokens: 280,
      }),
    });
    if (!res.ok) throw new Error(`llm ${res.status}`);
    const data = await res.json() as { choices: Array<{ message: { content: string } }> };
    const content = data.choices[0]?.message.content ?? '';
    // J-217: keep a model's `[[SEARCH: …]]` request intact so the route can
    // run the lookup and re-prompt instead of shaping the tag into prose.
    if (parseSearchRequest(content)) return { reply: content.trim(), emotionHints: parseEmotionHints(content) };
    const hints = parseEmotionHints(content);
    const spoken = shapeCompanionReply(content.replace(/\[emotion:\{[^}]*\}\]/g, ''), {
      world: opts?.world,
      language: opts?.language,
    });
    const facts = /\b(?:Weather|Light news|Recent news)\s*:/i.test(opts?.world ?? '') || isSearchOnlyWorld(opts?.world);
    const reply = fitAssistantReply(guardCommercialSongReply(
      withQuestion(spoken || '…', opts?.language, { factsSpoken: facts }),
      { lang: opts?.language },
    ), opts?.language);
    return { reply, emotionHints: hints };
  }

  /** J-218: dedicated summarizer call — plain system+user, no companion shaping. */
  async complete(system: string, user: string, opts: { maxTokens?: number } = {}): Promise<string> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...this.extraHeaders,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.2,
        max_tokens: opts.maxTokens ?? 220,
      }),
    });
    if (!res.ok) throw new Error(`llm ${res.status}`);
    const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content ?? '';
  }
}

/** Free keyless community endpoint — the zero-setup fallback lane. */
export class PollinationsLlm implements LlmPort {
  async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<LlmResult> {
    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [{ role: 'system', content: systemContent(opts) }, ...messages],
      }),
    });
    if (!res.ok) throw new Error(`pollinations ${res.status}`);
    const data = await res.json() as { choices?: Array<{ message: { content: string } }> };
    const content = data.choices?.[0]?.message.content ?? '';
    if (!content) throw new Error('pollinations empty');
    if (parseSearchRequest(content)) return { reply: content.trim(), emotionHints: parseEmotionHints(content) };
    const hints = parseEmotionHints(content);
    const spoken = shapeCompanionReply(content.replace(/\[emotion:\{[^}]*\}\]/g, ''), {
      world: opts?.world,
      language: opts?.language,
    });
    const facts = /\b(?:Weather|Light news|Recent news)\s*:/i.test(opts?.world ?? '') || isSearchOnlyWorld(opts?.world);
    const reply = fitAssistantReply(guardCommercialSongReply(
      withQuestion(spoken || '…', opts?.language, { factsSpoken: facts }),
      { lang: opts?.language },
    ), opts?.language);
    return { reply, emotionHints: hints };
  }

  /** J-218: dedicated summarizer call on the keyless free endpoint. */
  async complete(system: string, user: string, opts: { maxTokens?: number } = {}): Promise<string> {
    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.2,
        max_tokens: opts.maxTokens ?? 220,
      }),
    });
    if (!res.ok) throw new Error(`pollinations ${res.status}`);
    const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content ?? '';
    if (!content) throw new Error('pollinations empty');
    return content;
  }
}

export class OfflineLlm implements LlmPort {
  async complete(): Promise<string> {
    return 'NONE';
  }

  async chat(messages: ChatMessage[]): Promise<LlmResult> {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const hints = analyzeText(lastUser);
    const lead = Object.keys(hints).length
      ? '我聽到喇，你嗰種感覺真係傳到過嚟。'
      : '我喺度陪住你。';
    return { reply: withQuestion(`${lead} (offline mode)`, 'yue'), emotionHints: hints };
  }
}

interface ProviderSpec { env: string; baseUrl: string; model: string; extraHeaders?: Record<string, string> }

const PROVIDERS: ProviderSpec[] = [
  { env: 'DEEPSEEK_API_KEY', baseUrl: 'https://api.deepseek.com', model: 'deepseek-v4-pro' },
  { env: 'GEMINI_API_KEY', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  { env: 'GOOGLE_API_KEY', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  { env: 'GROQ_API_KEY', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { env: 'OPENROUTER_API_KEY', baseUrl: 'https://openrouter.ai/api/v1', model: 'auto', extraHeaders: { 'HTTP-Referer': 'https://amoji.app', 'X-Title': 'Amoji' } },
  { env: 'GITHUB_TOKEN', baseUrl: 'https://models.inference.ai.azure.com', model: 'gpt-4o-mini' },
  { env: 'MOONSHOT_API_KEY', baseUrl: 'https://api.moonshot.ai/v1', model: 'kimi-k2.5' },
];

/**
 * J-218: run the dedicated search-summarizer LLM hop through any LlmPort.
 * Uses the provider's raw `complete` when available, otherwise its `chat`
 * method (test mocks / custom ports) with the summary prompt as extraSystem.
 */
export async function completeWithLlm(
  port: LlmPort,
  system: string,
  user: string,
  opts: { maxTokens?: number } = {},
): Promise<string> {
  if (typeof port.complete === 'function') return port.complete(system, user, opts);
  const res = await port.chat([{ role: 'user', content: user }], {
    language: 'en',
    extraSystem: system,
  });
  return res.reply;
}

export function createLlm(): LlmPort {
  const forced = process.env.AMOJI_LLM_PROVIDER;
  if (forced === 'offline') return new OfflineLlm();
  if (forced === 'pollinations') return new PollinationsLlm();
  for (const p of PROVIDERS) {
    const key = process.env[p.env];
    if (key && (!forced || p.env.toLowerCase().startsWith(forced))) {
      return new OpenAiLlm(p.baseUrl, key, p.model, p.extraHeaders);
    }
  }
  // Zero-setup free fallback: keyless Pollinations. Swap any key into
  // apps/web/.env.local (e.g. GEMINI_API_KEY=...) to auto-upgrade quality.
  return new PollinationsLlm();
}
