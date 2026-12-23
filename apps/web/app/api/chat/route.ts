import { NextResponse } from 'next/server';
import { createLlm, OfflineLlm, PollinationsLlm, type ChatMessage } from '../../../lib/llm';
import { guardCompanionTurn } from '../../../lib/crisis';
import { withQuestion } from '../../../lib/follow-up';
import { preferLiveReply, serverLiveContext } from '../../../lib/live-tools';
import { guardSpokenSummary, newsSourceFromWorld, newsSummaryFailedLine, searchSourceFromWorld } from '../../../lib/web-summary';
import { isProfileDeflection, plainProfileRefusal } from '../../../lib/profile-refusal';
import { commercialSongRefusalLine, guardCommercialSongReply, isCommercialSongAsk } from '../../../lib/music-copyright';
import { answerTimeAsk } from '../../../lib/world-clock';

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
  const { message, history, language, persona, memory, world, worldSpoken } = (body ?? {}) as {
    message?: unknown; history?: unknown; language?: unknown; persona?: unknown; memory?: unknown; world?: unknown; worldSpoken?: unknown;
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
  const chatOpts = { ...opts, world: worldPrompt || undefined };
  const messages: ChatMessage[] = [...safeHistory, { role: 'user', content: message }];
  // Live web facts must be summarised, never recited — same guard as the
  // browser lane (lib/client-chat.ts). Widened Rule 2 (owner 2026-12-05,
  // reaffirmed 2026-12-08): a news fact line is fetched story text, so the
  // model's reply is checked against it on EVERY news turn — not only when a
  // deterministic `worldSpoken` line happens to be missing.
  const newsSource = newsSourceFromWorld(worldPrompt);
  const liveReply = (raw: string): string => {
    const webSource = searchSourceFromWorld(worldPrompt);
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
    const result = await llm.chat(messages, chatOpts);
    return NextResponse.json({
      ...result,
      reply: liveReply(result.reply),
    });
  } catch {
    // r.27 — before going offline, try the keyless free lane: a configured
    // provider whose account ran out of credit shouldn't dead-end the chat
    try {
      const free = await new PollinationsLlm().chat(messages, chatOpts);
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
