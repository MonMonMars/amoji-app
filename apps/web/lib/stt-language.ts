/**
 * One selected UI language → one `/stt` request language.
 *
 * J-180: Cantonese STT is this seam, not another yue/zh knob. The selected
 * language is the recogniser language. `yue` stays `yue`. There is no remap
 * to `zh` or `en`, and a selected language never falls through to auto-detect.
 *
 * The Worker (`server/amoji-proxy/worker.js` `sttAttempts`) is the same table
 * on the other side of the upload: one attempt, `task: 'transcribe'`, no
 * second hop.
 */

export type SttRequestLang = 'yue' | 'zh' | 'en' | 'ja' | 'auto';

export function sttRequestLang(selected: string | undefined): SttRequestLang {
  switch (selected) {
    case 'yue':
    case 'zh':
    case 'en':
    case 'ja':
      return selected;
    default:
      return 'auto';
  }
}
