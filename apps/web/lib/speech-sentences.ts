// Sentence boundaries for the speech queue.
//
// Owner 2026-12-07: "when the poke voice ended, the phase restart from
// beginning, please either start from the point the phase got stopped, or end
// the old phase and idle again."
//
// The poke cuts the line she is on. The old queue held ONE job per reply, so
// putting that job back replayed the whole reply from sentence 1. `speak()`
// now enqueues one job per SENTENCE (see `splitSpeechSentences`), which is the
// unit the owner hears and the unit he asked to resume from: the interrupted
// sentence is dropped, the next unspoken one is spoken.
//
// This is deliberately NOT `splitClauses()` from gtts.ts: that splits on every
// comma so TTS can breathe, but a comma is not a sentence. Resuming at a comma
// would repeat or drop half a clause ("do not half-repeat a clause").
//
// Rules:
//  - one sentence per entry, punctuation kept on the sentence it closes;
//  - `.` only closes a sentence when the dot is not inside a token
//    (`3.14`, `08400.HK`, `unwire.hk`) and is followed by whitespace/end —
//    the same guard `splitClauses` uses for tickers;
//  - CJK `。！？` and `! ?` close immediately (Cantonese has no space after);
//  - trailing closers (`"` `'` `”` `’` `」` `』` `)` `]`) stay with the sentence;
//  - newlines are boundaries only when the line break separates words.

/** Characters that may follow a terminator and still belong to that sentence. */
const CLOSERS = new Set(['"', "'", '\u201d', '\u2019', '\u300d', '\u300f', ')', ']', '\uff09', '\u3011']);
const CJK_END = new Set(['\u3002', '\uff01', '\uff1f', '\u2026']); // 。！？…
const ASCII_END = new Set(['!', '?']);

function isSpace(ch: string | undefined): boolean {
  return ch === ' ' || ch === '\t' || ch === '\u3000';
}

/** A `.` closes a sentence only when it is a real full stop, not part of a token. */
function dotEndsSentence(text: string, i: number): boolean {
  let j = i + 1;
  while (j < text.length && CLOSERS.has(text[j]!)) j += 1;
  const next = text[j];
  // Decimal point / version number / ticker / domain: 3.14, v1.2, 08400.HK.
  // The NEXT character is the tell, not the previous one: "today." ends a
  // sentence, while the dot in "today.hk" does not.
  if (next && /[0-9A-Za-z]/.test(next)) return false;
  // The first two dots of an ellipsis are not sentence ends.
  if (next === '.') return false;
  return next === undefined || isSpace(next) || next === '\n';
}

/**
 * Split a reply into the sentences that will be queued and resumed.
 * Empty input yields `[]`; every other input yields at least one entry.
 */
export function splitSpeechSentences(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const out: string[] = [];
  let cur = '';

  const flush = () => {
    const s = cur.trim();
    cur = '';
    if (s) out.push(s);
  };

  for (let i = 0; i < t.length; i += 1) {
    const ch = t[i]!;
    if (ch === '\n') {
      // A paragraph/line break ends the sentence, but a wrapped English line
      // can also break mid-sentence; only flush when the next line starts a
      // word and the current line already looks finished.
      const before = cur.trimEnd();
      const next = t[i + 1];
      if (!next || next === '\n' || /[。！？!?….]$/.test(before)) {
        flush();
      } else {
        cur += ' ';
      }
      continue;
    }
    cur += ch;

    const ends =
      CJK_END.has(ch)
      || ASCII_END.has(ch)
      || (ch === '.' && dotEndsSentence(t, i));
    if (!ends) continue;

    // Absorb closing quotes/brackets so they are spoken with this sentence.
    let j = i + 1;
    while (j < t.length && CLOSERS.has(t[j]!)) {
      cur += t[j];
      j += 1;
    }
    i = j - 1;
    // Skip the single space after an English full stop.
    if (isSpace(t[i + 1])) i += 1;
    flush();
  }
  flush();
  return out;
}
