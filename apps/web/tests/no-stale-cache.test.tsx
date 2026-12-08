/**
 * Owner 2026-12-08: "I suggest you write the program again or use new website
 * to clear the cache problem."
 *
 * The app logic did not need rewriting; the stale CACHE LAYER did. This test
 * pins the structural guarantees that make a stale bundle visible and
 * recoverable without asking the owner to clear site data:
 *
 *   1. the revision chip renders the exact baked APP_REVISION and copies it;
 *   2. the chip is on the pre-chat gate and in the chat settings sheet;
 *   3. the root layout asks the browser not to reuse a stored document;
 *   4. a chunk-load failure has one visible reload banner;
 *   5. nothing in the app ever calls serviceWorker.register() again.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import LiveRevisionBadge from '../components/LiveRevisionBadge';
import StaleChunkBanner from '../components/StaleChunkBanner';
import { APP_REVISION } from '../lib/revision';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe('revision chip', () => {
  it('renders the exact baked APP_REVISION in a tappable monospace chip', () => {
    const html = renderToStaticMarkup(<LiveRevisionBadge lang="en" />);
    expect(html).toContain(APP_REVISION);
    expect(html).toContain('data-testid="revision-chip"');
    expect(html).toContain('font-mono');
  });

  it('copies the full build string and confirms it momentarily', () => {
    const badge = read('components/LiveRevisionBadge.tsx');
    expect(badge).toContain('navigator.clipboard');
    expect(badge).toContain('writeText');
    expect(badge).toContain("'revisionCopied'");
    expect(badge).toContain('copyBuildString(buildString)');
  });

  it('is on the pre-chat gate and in the chat settings sheet', () => {
    expect(read('components/PreChatAudioGate.tsx')).toContain('LiveRevisionBadge');
    expect(read('components/PreChatAudioGate.tsx')).toContain('pre-chat-revision');
    expect(read('components/SettingsSheet.tsx')).toContain('LiveRevisionBadge');
  });
});

describe('cached documents cannot silently outlive their chunks', () => {
  it('the root layout sends no-cache / pragma / expires metas', () => {
    const layout = read('app/layout.tsx');
    expect(layout).toContain('httpEquiv="cache-control"');
    expect(layout).toContain('no-cache, no-store, must-revalidate');
    expect(layout).toContain('httpEquiv="pragma"');
    expect(layout).toContain('httpEquiv="expires"');
  });

  it('mounts a chunk-failure banner that offers one reload', () => {
    const layout = read('app/layout.tsx');
    expect(layout).toContain('StaleChunkBanner');
    const banner = read('components/StaleChunkBanner.tsx');
    expect(banner).toContain("addEventListener('error'");
    expect(banner).toContain("addEventListener('unhandledrejection'");
    expect(banner).toContain('chunkloaderror');
    expect(banner).toContain('stale-chunk-banner');
    expect(banner).toContain('location.reload');
    // At rest there is no banner.
    expect(renderToStaticMarkup(<StaleChunkBanner />)).toBe('');
  });
});

describe('the app never installs a service worker again', () => {
  it('no app/component/lib source calls serviceWorker.register()', () => {
    const files = [
      ...sourceFiles(join(web, 'app')),
      ...sourceFiles(join(web, 'components')),
      ...sourceFiles(join(web, 'lib')),
    ];
    const offenders = files.filter((file) =>
      /serviceWorker\s*\.\s*register\s*\(/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
