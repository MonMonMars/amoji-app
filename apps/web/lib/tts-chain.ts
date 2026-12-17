// Free wire-now order. Edge neural first, then Google Translate's MP3 endpoint
// (plain HTTPS, so it survives the networks where the Edge socket is blocked),
// then the browser's speechSynthesis (works offline once a voice is installed).
// Yue may add canto-tts-nano only when that runtime is actually present.
// Kokoro, MeloTTS, and the other GPU models are not hops. Google Cloud, Azure,
// and Polly are not hops.

export type FreeVoiceHop = 'edge' | 'gtts' | 'synth' | 'canto-nano';

export function freeVoiceHops(
  locale: string,
  opts?: {
    cantoNano?: boolean;
    edge?: boolean;
    gtts?: boolean;
    /**
     * Male delivery needs a real male speaker (Edge WanLung/Guy/… or OS synth).
     * gTTS is one speaker per `tl` — pitch-shifting it still sounds female.
     */
    preferMale?: boolean;
    /**
     * The pinned button's Google `tl` is shared with another button in this
     * language (Cantonese `yue` == `yue-HK`), so the MP3 tier cannot tell them
     * apart. Try the button's own neural id first.
     * @deprecated Use `neuralOnly`, which also refuses the duplicate instead of
     * falling back to the shared speaker (owner's third "same voice" report).
     */
    preferEdge?: boolean;
    /**
     * RULE 3: this button may not be spoken by the Google MP3 tier at all —
     * its `tl` resolves to a speaker another enabled button already owns, and
     * the device voice is shared for the same reason. Edge is the ONLY hop.
     * If Edge cannot speak it, the chain fails closed (`voiceUnavailable`)
     * instead of quietly playing the other button's woman.
     * See `buttonCannotUseGtts` in lib/tts-button-registry.ts.
     */
    neuralOnly?: boolean;
  },
): FreeVoiceHop[] {
  const hops: FreeVoiceHop[] = [];
  // Fail closed: no gTTS, no synth — both tiers would deliver a speaker that
  // belongs to another button in this language.
  if (opts?.neuralOnly) {
    if (opts?.edge !== false) hops.push('edge');
    return hops;
  }
  if (opts?.preferMale) {
    // Real male neural / OS voice first; gTTS pitch-fallback last.
    if (opts?.edge !== false) hops.push('edge');
    hops.push('synth');
    if (opts?.gtts !== false) hops.push('gtts');
    if (locale === 'yue' && opts?.cantoNano) hops.push('canto-nano');
    return hops;
  }
  // A button whose gTTS `tl` is shared with another button (Cantonese only)
  // must hear its own neural speaker, not the shared Google woman. Legacy
  // order only: `neuralOnly` above is the rule-3 path that refuses the
  // duplicate. Remove preferEdge once no caller passes it.
  if (opts?.preferEdge) {
    if (opts?.edge !== false) hops.push('edge');
    if (opts?.gtts !== false) hops.push('gtts');
    hops.push('synth');
    if (locale === 'yue' && opts?.cantoNano) hops.push('canto-nano');
    return hops;
  }
  // Female / default: Google Translate MP3 first (Edge read-aloud often 403s).
  // Edge BEFORE speechSynthesis so a flaky gTTS hop does not jump mid-reply
  // into a different OS speaker (owner J-161: voice changes every few sentences).
  if (opts?.gtts !== false) hops.push('gtts');
  if (opts?.edge !== false) hops.push('edge');
  if (locale === 'yue' && opts?.cantoNano) hops.push('canto-nano');
  hops.push('synth');
  return hops;
}

/**
 * Keep the hop that already spoke this reply at the front of later sentences.
 * Without this, sentence 1 can finish on gTTS and sentence 2 fall through to
 * Edge/synth after a transient MP3 failure — the mid-turn voice identity switch.
 */
export function preferStickyHop(
  hops: readonly FreeVoiceHop[],
  sticky: FreeVoiceHop | null | undefined,
): FreeVoiceHop[] {
  if (!sticky) return [...hops];
  if (!hops.includes(sticky)) return [...hops];
  return [sticky, ...hops.filter((h) => h !== sticky)];
}

export function formatVoiceChain(hops: readonly string[], lead?: string | null): string {
  const all = lead ? [lead, ...hops] : [...hops];
  return all.join('→');
}
