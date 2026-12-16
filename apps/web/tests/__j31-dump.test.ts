import { expect, it } from 'vitest';
import { resolveIdleRail } from '../lib/idle-rail-poses';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { t } from '../lib/prefs';

it('dump the J-031 rail', () => {
  const poses = resolveIdleRail().poses;
  const rows = listIdlePickerRows();
  for (let i = 0; i < poses.length; i += 1) {
    const p = poses[i]!;
    // eslint-disable-next-line no-console
    console.log(
      `ROW ${String(i + 1).padStart(2)} | ${p.clipId.padEnd(22)} | ${t('en', p.nameKey).padEnd(14)} | ${t('en', p.purposeKey)} | label=${rows[i]?.label ?? '—'}`,
    );
  }
  expect(poses[7]!.clipId).toBe('lib_C158');
  expect(poses[8]!.clipId).toBe('lib_C159');
});
