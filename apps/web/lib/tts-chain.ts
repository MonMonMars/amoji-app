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
     * apart. Try the button's own neural id first; gTTS stays as the fallback.
     * See `buttonNeedsNeuralFirst` in lib/tts-button-registry.ts.
     */
    preferEdge?: boolean;
  },
): FreeVoiceHop[] {
  const hops: FreeVoiceHop[] = [];
  if (opts?.preferMale) {
    // Real male neural / OS voice first; gTTS pitch-fallback last.
    if (opts?.edge !== false) hops.push('edge');
    hops.push('synth');
    if (opts?.gtts !== false) hops.push('gtts');
    if (locale === 'yue' && opts?.cantoNano) hops.push('canto-nano');
    return hops;
  }
  // A button whose gTTS `tl` is shared with another button (Cantonese only)
  // must hear its own neural speaker, not the shared Google woman. Edge first;
  // the normal gTTS/synth order stays as the fallback if the relay is down.
  if (opts?.preferEdge) {
    if (opts?.edge !== false) hops.push('edge');
    if (opts?.gtts !== false) hops.push('gtts');
    hops.push('synth');
    if (locale === 'yue' && opts?.cantoNano) hops.push('canto-nano');
    return hops;
  }
  // Female / default: Google Translate MP3 first (Edge read-aloud often 403s).
  // speechSynthesis after (iOS silent switch); Edge as a rare upside.
  if (opts?.gtts !== false) hops.push('gtts');
  hops.push('synth');
  if (locale === 'yue' && opts?.cantoNano) hops.push('canto-nano');
  if (opts?.edge !== false) hops.push('edge');
  return hops;
}

export function formatVoiceChain(hops: readonly string[], lead?: string | null): string {
  const all = lead ? [lead, ...hops] : [...hops];
  return all.join('→');
}
