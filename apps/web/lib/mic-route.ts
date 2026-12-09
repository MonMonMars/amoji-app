'use client';
/**
 * WHICH INPUT DEVICE A TURN SHOULD USE — one small, pure decision, plus the
 * two browser reads it needs.
 *
 * WHY THIS FILE EXISTS (owner, 2026-12-09)
 * ----------------------------------------
 * The owner ran `mic-check.html` twice on the same iPhone, same OS, same
 * Safari, same recorder lifecycle, same Worker:
 *
 *   run 1 · default input `OHR687 Acer Rose Gold Ear Ring` (Bluetooth)
 *         6 s, recorder `recording` throughout, 147,198 B / 24 chunks
 *         `POST /stt` → 200 — Whisper: 「字幕志愿者 李宗盛」 (near-silence)
 *
 *   run 2 · default input `iPhone咪高風` (built-in)
 *         6 s, recorder `recording` throughout, 145,492 B / 24 chunks
 *         `POST /stt` → 200 in 2.4 s — his actual voice, transcribed
 *
 * So the capture pipeline, the recorder, the relay and the service are all
 * correct. `getUserMedia({ audio: true })` takes the SYSTEM DEFAULT route, and
 * on his phone that default is a Bluetooth ear ring that delivers silence.
 * The chat room therefore lights the button (capture did start), gets nothing
 * usable, and the turn ends — exactly what he reported.
 *
 * THE DECISION (and what it deliberately will NOT do)
 * ---------------------------------------------------
 * iOS only reveals `deviceId`/`label` through `enumerateDevices()` AFTER a
 * grant, so a turn must first open the default, then look, then re-open with
 * an explicit built-in `deviceId` when exactly one can be identified.
 *
 * It is conservative on purpose (Bible M-1: never invent a fix that looks
 * productive):
 *
 *   - no permission / no labels / no API → `null`, keep the default;
 *   - more than one plausible built-in and no unique iPhone/iPad label →
 *     `null`, keep the default rather than guessing;
 *   - pseudo ids (`default`, `communications`, `''`) are never selected — they
 *     are the very route we are trying to leave;
 *   - a caller that already named a device is left completely alone;
 *   - a PROBE (the pre-chat gate's 1.5 s self-test) never re-opens anything.
 *     The gate path is fixed (`.391`) and its budget cannot afford two
 *     `getUserMedia` calls. Only a real turn prefers the built-in input.
 *
 * Nothing here throws: every read is best-effort, and the runtime that uses it
 * treats a `null` as "keep what the browser gave you".
 */

/** Enough of `MediaDeviceInfo` for the decision (and for test stubs). */
export interface InputDeviceLike {
  deviceId?: string;
  kind?: string;
  label?: string;
}

/** Enough of `navigator.mediaDevices` for the decision. */
export interface MediaDevicesLike {
  enumerateDevices?: () => Promise<InputDeviceLike[]>;
}

/** Pseudo ids that stand for "whatever the system picked" — never a choice. */
const PSEUDO_DEVICE_IDS: ReadonlySet<string> = new Set(['', 'default', 'communications']);

/**
 * The built-in input's own label on the platforms this path serves. The owner's
 * phone calls it 「iPhone咪高風」; iOS in English says `iPhone Microphone`; a
 * desktop says `Built-in Microphone`. CJK variants are included because the
 * owner runs the UI in Cantonese/Chinese.
 */
export const BUILT_IN_INPUT_LABEL = /iphone|ipad|built[-\s]?in|內建|內置|内置|内建/i;

export function isBuiltInInputLabel(label: string): boolean {
  return BUILT_IN_INPUT_LABEL.test(label);
}

/**
 * The built-in input's `deviceId`, or `null` when the choice is not obvious.
 *
 * Conservative by contract: ambiguity returns `null` (keep the default), never
 * a guess. A wrong `deviceId` would trade a silent route for a different
 * silent route, which is worse than the honest default.
 */
export function preferredBuiltInInputId(
  devices: readonly InputDeviceLike[] | null | undefined,
): string | null {
  if (!devices || devices.length === 0) return null;
  const candidates = devices.filter((device) => {
    const id = device.deviceId;
    const label = device.label ?? '';
    if (typeof id !== 'string' || PSEUDO_DEVICE_IDS.has(id)) return false;
    if ((device.kind ?? 'audioinput') !== 'audioinput') return false;
    return isBuiltInInputLabel(label);
  });
  if (candidates.length === 1) return candidates[0]?.deviceId ?? null;
  if (candidates.length > 1) {
    // Only an unambiguous iPhone/iPad label outranks the rest.
    const phones = candidates.filter((device) => /^(iphone|ipad)/i.test((device.label ?? '').trim()));
    if (phones.length === 1) return phones[0]?.deviceId ?? null;
  }
  return null;
}

/** Ask the browser (once, best-effort) for the preferred built-in input. */
export async function findPreferredInputId(
  mediaDevices: MediaDevicesLike | null | undefined,
): Promise<string | null> {
  try {
    const list = await mediaDevices?.enumerateDevices?.();
    return preferredBuiltInInputId(list ?? null);
  } catch {
    return null;
  }
}

/** The device id the open stream is actually using, when the browser says. */
export function inputDeviceIdOf(stream: MediaStream | null | undefined): string | null {
  try {
    const tracks = typeof stream?.getAudioTracks === 'function'
      ? stream.getAudioTracks()
      : stream?.getTracks?.() ?? [];
    const settings = (tracks[0] as { getSettings?: () => { deviceId?: string } } | undefined)
      ?.getSettings?.();
    const id = settings?.deviceId;
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}

/**
 * The input route as the owner would name it: `OHR687 Acer Rose Gold Ear Ring`,
 * `iPhone咪高風`, or '' when the platform hides labels. This is the fact that
 * was missing from nine reports.
 */
export function inputRouteLabel(stream: MediaStream | null | undefined): string {
  try {
    const tracks = typeof stream?.getAudioTracks === 'function'
      ? stream.getAudioTracks()
      : stream?.getTracks?.() ?? [];
    const label = (tracks[0] as { label?: unknown } | undefined)?.label;
    return typeof label === 'string' ? label.trim() : '';
  } catch {
    return '';
  }
}

/** Has this constraint set already named a device? Then it is not ours to pick. */
export function namesInputDevice(constraints: MediaStreamConstraints | undefined): boolean {
  const audio = constraints?.audio;
  return Boolean(audio && typeof audio === 'object' && audio.deviceId !== undefined);
}

/**
 * The same request, but pinned to one input device. Everything the caller
 * already asked for (a mime is separate; the tuned toggles, if any) is kept —
 * only `deviceId` is added.
 */
export function withInputDevice(
  base: MediaStreamConstraints | undefined,
  deviceId: string,
): MediaStreamConstraints {
  const audio = base?.audio;
  if (audio === false) return base ?? {};
  const asked = audio && typeof audio === 'object' ? audio : {};
  return { ...(base ?? {}), audio: { ...asked, deviceId: { exact: deviceId } } };
}

/**
 * Refusals that mean "this device cannot be selected on this browser" — a
 * reason to fall back to the default route, never to fail the turn.
 */
export function isDeviceSelectionRefusal(err: unknown): boolean {
  const name = (err as { name?: unknown } | null | undefined)?.name;
  return name === 'OverconstrainedError'
    || name === 'ConstraintNotSatisfiedError'
    || name === 'NotFoundError';
}
