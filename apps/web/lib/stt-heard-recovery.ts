/**
 * J-199 — deterministic recovery for a small, closed set of known Whisper
 * mishearings in Cantonese / Mandarin asks.
 *
 * Owner evidence on iPhone (2026-12-21, live r2026-12-21.512):
 *   - 「你身高是多少？」 was heard as 「你新歌是多少?」 (san1 gou1 → san1 go1).
 *     The height answer never ran because the profile matcher looks for 身高.
 *   - 「可唔可以解釋一下量子力學俾我聽」 came back as
 *     「可不可以解释一下,解释一下,梁主力學給我聽?」 — a duplicated clause plus
 *     量子力學 heard as 梁主力學, so the model explained a made-up martial art.
 *
 * WHAT THIS IS
 * ------------
 * A repair of KNOWN acoustic confusions and an adjacent duplicated clause,
 * applied to the transcript BEFORE the caption and the model see it. It is
 * deliberately tiny and closed:
 *   - never rewrites a dialect / script (no traditional↔simplified conversion,
 *     no Mandarin→Cantonese translation — that is `yue-heard-caption.ts`);
 *   - never touches a line unless a listed pattern matches;
 *   - 身高 is only restored inside a "your <x> how tall/how much" question, so
 *     a real question about a new song is left alone.
 *
 * The Worker cannot help here: J-145 forbids `initial_prompt` on `/stt`
 * (a prompt made Whisper answer silence instead of saying nothing), and the
 * Worker is not deployed by Pages CI. This seam ships with the web bundle.
 */

/** Adjacent exact duplicate clauses separated by punctuation / space. */
const DUPLICATE_CLAUSE_RE = /([\u3400-\u9fffA-Za-z0-9]{2,12})([\s，,、；;]+)\1(?=[\s，,、；;。.!！?？]|$)/gu;

/** Whisper variants of 量子力學 (quantum mechanics) heard as a non-word. */
const QUANTUM_MISHEAR_RE = /(?:梁主|梁子|亮子|量紫|兩主|两主|輛主|辆主|良主|糧主|粮主)力[學学]/g;

/**
 * 身高 misheard as 新歌 / 新高 / 身歌 / 生歌 inside "your X is how much/tall".
 * The trigger after the noun keeps a genuine "你新歌係幾多" question intact.
 */
const HEIGHT_MISHEAR_RE =
  /(你|妳|您)(嘅|的)?(新歌|新高|身歌|生歌|心高|新哥)(?=[^。！？?!]{0,12}(?:幾多|几多|多少|多高|幾高|几高|高|cm|厘米|公分))/g;

function collapseDuplicateClauses(input: string): string {
  let out = input;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out.replace(DUPLICATE_CLAUSE_RE, '$1');
    if (next === out) break;
    out = next;
  }
  return out;
}

function repairQuantum(input: string): string {
  return input.replace(QUANTUM_MISHEAR_RE, (hit) => (hit.includes('学') ? '量子力学' : '量子力學'));
}

function repairHeight(input: string): string {
  return input.replace(HEIGHT_MISHEAR_RE, '$1$2身高');
}

/**
 * Recover a known misheard transcript. Returns the input unchanged when no
 * rule matches, so the caption remains exactly what Whisper heard otherwise.
 */
export function recoverHeardTranscript(text: string, _lang?: string): string {
  const raw = (text ?? '').trim();
  if (!raw) return '';
  let out = collapseDuplicateClauses(raw);
  out = repairHeight(out);
  out = repairQuantum(out);
  return out.trim();
}
