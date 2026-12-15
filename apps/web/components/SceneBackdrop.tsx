'use client';
// Painted anime backdrop + gradient fallback + animated particle layer,
// with a slow Ken-Burns drift so the scene always feels alive.
//
// J-157 (owner 2026-12-15, iPhone "slim up"): on phone-class devices the
// particle canvas and Ken-Burns CSS are OFF. Decorative RAF was competing
// with VRM + mic + TTS on the main thread. Desktop keeps the full look.
import { useEffect, useState } from 'react';
import { assetUrl } from '../lib/asset';
import { chatRoomDecor, type ChatRoomDecor } from '../lib/chat-room-slim';
import type { BackgroundDef } from '../lib/prefs';
import { readDeviceProfile } from '../lib/render-budget';
import { prefersReducedMotion } from '../lib/soft-face/motion';
import SceneFX from './SceneFX';

const STILL: ChatRoomDecor = {
  sceneFx: false,
  kenBurns: false,
  underwaterAnimate: false,
};

export default function SceneBackdrop({
  background,
  animate = true,
  className,
}: {
  background: BackgroundDef;
  /** Ken-Burns drift + particles on/off (thumbnails keep it still) */
  animate?: boolean;
  className?: string;
}) {
  // null = not measured yet → still image only. Never start sakura RAF on a
  // phone for a speculative first frame; desktop petals appear one tick later.
  const [decor, setDecor] = useState<ChatRoomDecor | null>(animate ? null : STILL);

  useEffect(() => {
    if (!animate) {
      setDecor(STILL);
      return;
    }
    setDecor(chatRoomDecor(readDeviceProfile(), {
      reducedMotion: prefersReducedMotion(),
    }));
  }, [animate]);

  const ken = Boolean(animate && decor?.kenBurns);
  const fx = Boolean(animate && decor?.sceneFx);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className ?? ''}`}
      style={{ background: background.css }}
      aria-hidden
    >
      {background.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={assetUrl(background.image)}
          alt=""
          draggable={false}
          className={`h-full w-full object-cover ${ken ? 'animate-kenburns' : ''}`}
        />
      )}
      {/* readability vignette so UI text floats above the painting */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
      {fx && <SceneFX fx={background.fx} />}
    </div>
  );
}
