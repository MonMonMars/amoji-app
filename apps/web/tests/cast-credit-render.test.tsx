/**
 * Render proof for creator attribution on `/cast`.
 *
 * Data-level tests can show that four cards declare `creditRequired`; this one
 * renders the gallery and asserts the property that matters to a rightsholder:
 * each of those four tiles carries the creator's name as real, selectable text,
 * and none of the other 84 tiles grows a credit line it was never asked for.
 *
 * The credit must survive without a hover, so it is asserted in the tile body
 * (not a `title` tooltip) and in the button's accessible name.
 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CastLibraryPage from '../app/cast/page';
import { CAST_LIBRARY_CREDIT_REQUIRED_CARDS } from '../lib/cast-library';
import { DEFAULT_PREFS, STRINGS } from '../lib/prefs';
import { displayNameFor } from '../lib/cast-japanese-names';

const html = renderToStaticMarkup(<CastLibraryPage />);
const shownName = (id: string) => displayNameFor({ id, libraryId: id });
// The page boots on DEFAULT_PREFS, which is Cantonese — so this also proves the
// credit is translated rather than hardcoded English.
const LANG = DEFAULT_PREFS.lang;
const creditLabel = (name: string) => STRINGS.castLibraryCredit[LANG].replace('{name}', name);
const CREDITED = [
  { id: 'A156', name: 'Tsumi_SummerUniform', credit: 'Hatsumi' },
  { id: 'A154', name: 'Mayu', credit: 'SlyBlue' },
  { id: 'A152', name: 'Cozygirly', credit: 'Mug' },
  { id: 'A64', name: 'Lily_Lily_Animeit', credit: 'Animeit/Neural4D' },
] as const;
const UNCEDITED = [
  { id: 'A158', name: 'SchoolUniformGirl_Summer_A' },
  { id: 'A135', name: 'Mamika' },
  { id: 'A124', name: 'Himekawa_Mayu_Shifuku' },
] as const;

describe('cast gallery renders the four required credits as real text', () => {
  it('shows every credited creator on their own tile', () => {
    for (const { id, credit } of CREDITED) {
      expect(html, `${id} credit line`).toContain(`data-testid="cast-credit-${id}"`);
      expect(html, `${id} credit name`).toContain(credit);
    }
  });

  it('renders exactly four credit lines — the other 84 tiles stay clean', () => {
    expect((html.match(/data-testid="cast-credit-/g) ?? []).length).toBe(4);
    expect(CAST_LIBRARY_CREDIT_REQUIRED_CARDS).toHaveLength(4);
  });

  it('the three new non-attribution cards render their display name and no credit', () => {
    for (const { id, name } of UNCEDITED) {
      expect(html, `${id} tile`).toContain(shownName(id));
      // J-110: the archived library name is backend-only now.
      expect(html, `${id} leaked the archived name`).not.toContain(name);
      expect(html, `${id} must not be credited`).not.toContain(`data-testid="cast-credit-${id}"`);
    }
  });

  it('the credit is not hidden behind a hover-only tooltip', () => {
    // `title` alone is the anti-pattern this guards against: no keyboard
    // focus, no touch, no screen-reader name.
    expect(html).not.toMatch(/title="Credit/);
    expect(html).not.toMatch(/title="\{?Hatsumi/);
  });

  it('the credit joins the tile accessible name, so a screen reader hears it', () => {
    for (const { id, name, credit } of CREDITED) {
      expect(html, `${name} aria-label`).toContain(`aria-label="${shownName(id)} — ${id} ♀ · ${creditLabel(credit)}"`);
      expect(html, `${id} leaked the archived name`).not.toContain(name);
    }
  });

  it('the credit label is localised, not hardcoded English', () => {
    expect(LANG).not.toBe('en');
    for (const { credit } of CREDITED) {
      expect(html).toContain(creditLabel(credit));
      expect(html).not.toContain(`Credit: ${credit}`);
    }
    expect(STRINGS.castLibraryCredit.en).toContain('{name}');
  });
});
