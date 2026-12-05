/**
 * Guard for `docs/OWNER_JOB_LEDGER.md` — shape, not completion.
 *
 * The owner asked for a task record that is kept for history check and updated
 * continuously. The failure mode is silent rot: a row deleted, an ID reused, a
 * status that is not one of the agreed words, or an "evidence" / "what remains"
 * cell left empty so nobody can tell what happened. This test fails on those.
 *
 * It deliberately does NOT fail because work is unfinished. `open`,
 * `in progress`, `blocked` and `shipped, awaiting phone` are all valid.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '..', '..');

const LEDGER_PATH = path.join(REPO, 'docs/OWNER_JOB_LEDGER.md');
const BIBLE_PATH = path.join(REPO, 'docs/USER_PRODUCT_BIBLE.md');
const AGENTS_PATH = path.join(REPO, 'AGENTS.md');

const STATUSES = new Set([
  'open',
  'in progress',
  'shipped, awaiting phone',
  'done',
  'blocked',
  'abandoned',
  // Added 2026-12-05 with the owner's "park it" decision: deliberately not planned,
  // distinct from `abandoned` (dropped) and `blocked` (waiting on an input).
  'parked',
]);

interface Row {
  id: string;
  body: string;
}

function read(file: string): string {
  return fs.readFileSync(file, 'utf8');
}

/** Split the permanent record into rows. Index tables do not use `### J-`. */
function parseRows(ledger: string): Row[] {
  const starts = [...ledger.matchAll(/^### (J-\d{3})\b/gm)];
  return starts.map((match, i) => {
    const from = match.index ?? 0;
    const to = i + 1 < starts.length ? (starts[i + 1]!.index ?? ledger.length) : ledger.length;
    return { id: match[1]!, body: ledger.slice(from, to) };
  });
}

function field(body: string, name: string): string {
  const match = body.match(new RegExp(`^- \\*\\*${name}:\\*\\*\\s*(.+)$`, 'm'));
  return (match?.[1] ?? '').trim();
}

const ledger = read(LEDGER_PATH);
const rows = parseRows(ledger);

describe('owner job ledger — file and rows', () => {
  it('exists and says it is append-only', () => {
    expect(fs.existsSync(LEDGER_PATH)).toBe(true);
    expect(ledger.toLowerCase()).toContain('append-only');
  });

  it('has at least one row', () => {
    expect(rows.length).toBeGreaterThan(0);
  });

  it('gives every row a stable J-nnn id', () => {
    for (const row of rows) {
      expect(row.id, row.body.slice(0, 80)).toMatch(/^J-\d{3}$/);
    }
  });

  it('has no duplicate ids', () => {
    const ids = rows.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has no gaps — a deleted row is a broken history, not a tidy-up', () => {
    const numbers = rows.map((row) => Number(row.id.slice(2))).sort((a, b) => a - b);
    const max = numbers[numbers.length - 1]!;
    const expected = Array.from({ length: max }, (_, i) => i + 1);
    expect(numbers).toEqual(expected);
  });

  it('gives every row an opened date, owner quote, status, change, evidence and remains', () => {
    for (const row of rows) {
      expect(field(row.body, 'Opened'), row.id).toMatch(/^\d{4}-\d{2}-\d{2}\b/);
      expect(field(row.body, 'Owner').length, `${row.id} owner quote`).toBeGreaterThan(0);
      expect(field(row.body, 'Status').length, `${row.id} status`).toBeGreaterThan(0);
      expect(field(row.body, 'Changed').length, `${row.id} changed`).toBeGreaterThan(0);
      expect(field(row.body, 'Evidence').length, `${row.id} evidence`).toBeGreaterThan(0);
      expect(field(row.body, 'Remains').length, `${row.id} remains`).toBeGreaterThan(0);
    }
  });
});

describe('owner job ledger — statuses', () => {
  it('uses only the agreed status words', () => {
    for (const row of rows) {
      const status = field(row.body, 'Status');
      const ok = STATUSES.has(status) || /^superseded by J-\d{3}$/.test(status);
      expect(ok, `${row.id}: "${status}"`).toBe(true);
    }
  });

  it('never marks a product row done from a merge alone — the word may exist, but only with evidence', () => {
    for (const row of rows.filter((r) => field(r.body, 'Status') === 'done')) {
      // Completion must be justified. The text need not name a phone row for
      // docs-only work, but it must not be empty or a bare "merged".
      const evidence = field(row.body, 'Evidence').toLowerCase();
      expect(evidence.length, row.id).toBeGreaterThan(10);
      expect(evidence, `${row.id} says only "merged"`).not.toBe('merged');
    }
  });
});

describe('owner job ledger — history is not deleted', () => {
  it('still carries the .363 card restore row and its shipped revision', () => {
    const restored = rows.find((row) => row.id === 'J-002');
    expect(restored, 'J-002 (.363 card restore) must never be deleted').toBeDefined();
    expect(restored!.body).toContain('r2026-12-02.363');
    expect(restored!.body).toContain('d7bb3116');
  });

  it('keeps a superseded row with a pointer to its replacement', () => {
    const superseded = rows.filter((row) => field(row.body, 'Status').startsWith('superseded by J-'));
    expect(superseded.length).toBeGreaterThan(0);
    for (const row of superseded) {
      const target = field(row.body, 'Status').replace('superseded by ', '');
      expect(rows.some((candidate) => candidate.id === target), `${row.id} → ${target}`).toBe(true);
    }
  });
});

describe('the ledger is actually discoverable', () => {
  it('AGENTS.md sends the next agent to it before coding', () => {
    const agents = read(AGENTS_PATH);
    expect(agents).toContain('OWNER_JOB_LEDGER.md');
    expect(agents).toMatch(/## When you finish/);
  });

  it('USER_PRODUCT_BIBLE.md carries the dated owner-rules section', () => {
    const bible = read(BIBLE_PATH);
    expect(bible).toMatch(/^## Owner operating rules \(added 2026-12-05\)/m);
    expect(bible).toContain('OWNER_JOB_LEDGER.md');
  });
});
