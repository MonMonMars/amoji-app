// Owner dance VRMA prefs — curated rail enables + per-character pins (#432).

import { curatedRailByClipId } from './idle-curated-rail';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { listEnabledDanceClipIds } from './idle-enabled';
import { idlePickFor } from './idle-pick';
import { idleByClipId } from './idle-library';
import { ownerIdleClipDeleted } from './owner-picker-decisions';

/**
 * True when a character pin is a dance body.
 *
 * Two sources qualify:
 *   1. A curated rail row in the `dance` category (rails #25–28, the original
 *      rule).
 *   2. A pose-rail pin whose library source lives under `animations/dance/`.
 *      The left pose rail (`idle-rail-poses.ts`) offers the Shapeweld clips
 *      C156 Samba / C157 WaveDance / C158 Uprock / C159 Breakdance, but they
 *      are deliberately NOT on `CHAT_IDLE_CURATED` (anti-promotion rule), so
 *      `curatedRailByClipId(pin)` has no category. Before this, a pin on one
 *      of them was honoured while idle (`ownerCalmIdleClip`) and silently
 *      dropped as soon as music played — she stood as Samba, then danced
 *      hip-hop. The `animations/dance/` path is the library's own category
 *      signal, so a planted STAND such as `lib_C160` Bashful
 *      (`animations/idle/shapeweld/...`) can never become a dance body.
 */
function isDanceBodyPin(pin: string): boolean {
  if (curatedRailByClipId(pin)?.category === 'dance') return true;
  const lib = idleByClipId(pin);
  if (!lib || lib.retired || !lib.playable) return false;
  return lib.path.replace(/\\/g, '/').startsWith('animations/dance/');
}

/**
 * The current character's own dance-motion pin, when the pinned pose is a
 * dance body (`null` for ordinary stands or when the pin was deleted).
 * J-230: music/listen rotation keeps this pick first so a per-character
 * selection is never displaced by the rotation pool.
 */
export function ownerDancePinFor(characterId?: string | null): string | null {
  if (!characterId) return null;
  const pin = idlePickFor(characterId);
  if (!pin || !isDanceBodyPin(pin)) return null;
  if (!isHonorableIdleClip(pin) || ownerIdleClipDeleted(pin)) return null;
  return pin;
}

/** Ordered owner dance clips: character pin (when dance) then enabled dance rails. */
export function ownerDanceClipPrefs(characterId?: string | null): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    if (!isHonorableIdleClip(id) || seen.has(id) || ownerIdleClipDeleted(id)) return;
    seen.add(id);
    out.push(id);
  };
  const pin = ownerDancePinFor(characterId);
  if (pin) push(pin);
  for (const id of listEnabledDanceClipIds()) push(id);
  return out;
}