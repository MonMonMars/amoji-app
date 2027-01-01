import { NextResponse } from 'next/server';
import { completeWithLlm, createLlm, OfflineLlm, PollinationsLlm, type ChatMessage, type LlmPort } from '../../../lib/llm';
import {
  SEARCH_SUMMARIZE_POLICY,
  createSearchSummarizer,
  summarizeWorldSearchFacts,
  type SearchSummarizerPort,
} from '../../../lib/search-summarize';
import { guardCompanionTurn } from '../../../lib/crisis';
import { withQuestion } from '../../../lib/follow-up';
import { liveToolsEnabled, preferLiveReply, serverLiveContext } from '../../../lib/live-tools';
import {
  isSearchOnlyWorld,
  mergeSearchWorld,
  parseSearchRequest,
  resolveLlmWebSearch,
  stripSearchDirectives,
  webSearchRefusal,
  worldHasSearchMiss,
  WEB_SEARCH_STRICT_APPENDIX,
  WEB_SEARCH_UNAVAILABLE_RULE,
} from '../../../lib/llm-web-search';
import { guardSpokenSummary, newsSourceFromWorld, newsSummaryFailedLine, searchSourceFromWorld } from '../../../lib/web-summary';
import { isProfileDeflection, plainProfileRefusal } from '../../../lib/profile-refusal';
import { commercialSongRefusalLine, guardCommercialSongReply, isCommercialSongAsk } from '../../../lib/music-copyright';
import { answerTimeAsk } from '../../../lib/world-clock';

/** J-218: dedicated summarizer LLM hop — separate model call from the answer. */
function searchSummarizerFor(model: LlmPort): SearchSummarizerPort {
  return createSearchSummarizer((system, user) =>
    completeWithLlm(model, system, user, { maxTokens: SEARCH_SUMMARIZE_POLICY.summarizerMaxTokens }),
  );
}

function requestIp(req: Request): string | undefined {
  const xf = req.headers.get('x-forwarded-for');
  if (xf) {
    const first = xf.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip') ?? undefined;
}

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  const { message, history, language, persona, memory, world, worldSpoken, characterId } = (body ?? {}) as {
    message?: unknown; history?: unknown; language?: unknown; persona?: unknown; memory?: unknown; world?: unknown; worldSpoken?: unknown; characterId?: unknown;
  };
  if (typeof message !== 'string' || !message.trim()) return NextResponse.json({ error: 'message required' }, { status: 400 });
  // Crisis guard — before history is trimmed, before live tools, before any
  // model. A direct API caller must not be able to reach an LLM with a
  // self-harm message either.
  const crisis = guardCompanionTurn(message, typeof language === 'string' ? language : undefined);
  if (crisis.blocked) {
    return NextResponse.json({ reply: crisis.reply, emotionHints: { sadness: 0.35 }, crisis: true });
  }
  // J-198 / Bible rule 49: refuse a named commercial song/artist ask at the
  // server boundary too, before any slow live lookup or model call.
  if (isCommercialSongAsk(message)) {
    return NextResponse.json({
      reply: commercialSongRefusalLine(undefined, typeof language === 'string' ? language : undefined),
      emotionHints: { joy: 0.22, contentment: 0.2 },
    });
  }
  const safeHistory: ChatMessage[] = Array.isArray(history)
    ? history.filter((m): m is ChatMessage => m && typeof m === 'object' && typeof (m as ChatMessage).content === 'string').slice(-20)
    : [];
  const opts = {
    language: typeof language === 'string' ? language : undefined,
    persona: typeof persona === 'string' ? persona : undefined,
    memory: typeof memory === 'string' ? memory : undefined,
    characterId: typeof characterId === 'string' ? characterId : undefined,
  };
  // J-207: local and named-city time are deterministic (Intl only). Answer
  // before any live fetch or model call so a time ask can never fall into the
  // web-summary failure lane.
  const timeLine = answerTimeAsk(message, opts.language);
  if (timeLine) return NextResponse.json({ reply: timeLine, emotionHints: { contentment: 0.4 } });
  // The browser lane usually fetches live facts itself (it can ask for
  // geolocation). Direct API callers, and a browser fetch that came back
  // empty, get the same step here from the server.
  let worldPrompt = typeof world === 'string' ? world.trim().slice(0, 1200) : '';
  let spoken = typeof worldSpoken === 'string' ? worldSpoken.trim().slice(0, 1200) : '';
  if (!worldPrompt) {
    const priorUser = [...safeHistory].reverse().find((m) => m.role === 'user')?.content;
    try {
      const live = await serverLiveContext(message, { lang: opts.language, priorUser, clientIp: requestIp(req) });
      worldPrompt = live.prompt;
      if (!spoken) spoken = live.spoken;
    } catch { /* chat still answers without live facts */ }
  }
  if (isSearchOnlyWorld(worldPrompt)) spoken = '';
  const messages: ChatMessage[] = [...safeHistory, { role: 'user', content: message }];
  // J-217: let the model request one live data lookup with `[[SEARCH: query]]`,
  // run the same browser-safe lookup chain on the server (plus optional Brave
  // key), inject the facts, and answer again. The tag never reaches the client.
  let searchUsed = false;
  const runModel = async (model: LlmPort) => {
    const summarize = searchSummarizerFor(model);
    // J-218: a data question's raw `Web:` facts (from serverLiveContext /
    // gatherLiveContext) are filtered + summarized by the dedicated LLM hop
    // before the answer model ever sees them.
    if (isSearchOnlyWorld(worldPrompt) || /^\s*Web\s*:/im.test(worldPrompt)) {
      const prepared = await summarizeWorldSearchFacts(worldPrompt, {
        question: message,
        language: opts.language,
        summarize,
      });
      if (prepared.summarized && prepared.world) {
        worldPrompt = prepared.world;
        if (isSearchOnlyWorld(worldPrompt)) spoken = '';
      }
    }
    const ask = (extraSystem?: string) => model.chat(messages, {
      ...opts,
      world: worldPrompt || undefined,
      ...(extraSystem ? { extraSystem } : {}),
    });
    let result = await ask();
    const request = liveToolsEnabled() ? parseSearchRequest(result.reply) : null;
    if (request && !searchUsed) {
      searchUsed = true;
      const outcome = await resolveLlmWebSearch(request.query, {
        lang: opts.language,
        braveKey: process.env.BRAVE_SEARCH_API_KEY || undefined,
        rssKey: process.env.RSS2JSON_API_KEY || process.env.NEXT_PUBLIC_RSS2JSON_API_KEY || undefined,
        summarize,
        question: message,
      });
      worldPrompt = mergeSearchWorld(worldPrompt, outcome.worldAddition);
      if (isSearchOnlyWorld(worldPrompt)) spoken = '';
      result = await ask(
        outcome.found
          ? 'Live web results fetched just now. Answer from them in your own words; never say you cannot search.'
          : WEB_SEARCH_UNAVAILABLE_RULE,
      );
      if (webSearchRefusal(result.reply)) {
        try {
          result = await ask(WEB_SEARCH_STRICT_APPENDIX);
        } catch { /* keep the previous answer */ }
      }
    }
    return { ...result, reply: stripSearchDirectives(result.reply) };
  };
  // Live web facts must be summarised, never recited — same guard as the
  // browser lane (lib/client-chat.ts). Widened Rule 2 (owner 2026-12-05,
  // reaffirmed 2026-12-08): a news fact line is fetched story text, so the
  // model's reply is checked against it on EVERY news turn — not only when a
  // deterministic `worldSpoken` line happens to be missing.
  const newsSource = newsSourceFromWorld(worldPrompt);
  const liveReply = (raw: string): string => {
    const webSource = worldHasSearchMiss(worldPrompt) ? '' : searchSourceFromWorld(worldPrompt);
    const guarded = guardSpokenSummary(
      preferLiveReply(raw, worldPrompt, spoken, opts.language),
      webSource || newsSource,
      opts.language,
      newsSource ? newsSummaryFailedLine(opts.language) : undefined,
    ).reply;
    const ruled = guardCommercialSongReply(guarded, { lang: opts.language });
    return isProfileDeflection(ruled, message) ? plainProfileRefusal(opts.language) : ruled;
  };
  const llm = createLlm();
  try {
    const result = await runModel(llm);
    return NextResponse.json({
      ...result,
      reply: liveReply(result.reply),
    });
  } catch {
    // r.27 — before going offline, try the keyless free lane: a configured
    // provider whose account ran out of credit shouldn't dead-end the chat
    try {
      const free = await runModel(new PollinationsLlm());
      return NextResponse.json({
        ...free,
        reply: liveReply(free.reply),
      });
    } catch {
      // Rule 2: when a story WAS fetched, the honest "couldn't summarise" line
      // replaces the feed text. Weather lines are deterministic facts and stay.
      if (newsSource) {
        return NextResponse.json({ reply: newsSummaryFailedLine(opts.language), emotionHints: {} });
      }
      if (spoken) return NextResponse.json({ reply: withQuestion(spoken, opts.language), emotionHints: {} });
      const fallback = await new OfflineLlm().chat([{ role: 'user', content: message }]);
      return NextResponse.json(fallback);
    }
  }
}
