/**
 * After the mic / location / voice door, never land in the chat room.
 * Character selection is the next step (J-185). `/change` and `/select`
 * stay themselves; first-run `/` (title) is unchanged.
 */
export function hrefAfterAudioGate(nextHref: string): string {
  const path = (nextHref.split('?')[0] || nextHref).trim() || '/';
  if (path === '/chat' || path.startsWith('/chat/')) return '/select';
  return nextHref.startsWith('/') && !nextHref.startsWith('//') ? nextHref : '/';
}
