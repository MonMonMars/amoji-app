'use client';
// AUTO-GENERATED from want-roster.json — keep in sync with CHARACTERS order in prefs.ts
// releaseTag: free-library-want-2026-10-12
//
// Badge numbers are STABLE and deliberately not renumbered: a04 (4), a05 (5),
// a94 (27), a98 (31) and a107 (37) were removed from the live roster, so their
// numbers are retired. Everything after them keeps the number it already shipped with.
// Retired ids still resolve, so a saved prefs/localStorage value cannot come
// back as "unknown character".
export const CAST_NO = {
  'a01-shino': 1,
  'a02-shibu': 2,
  'a03-fumiriya': 3,
  'a10-agahomei-normal': 6,
  'a14-vivi': 7,
  'a16-vita': 8,
  'a17-victoria-rubin': 9,
  'a23-hairsample-female': 10,
  'a24-hairsample-male': 11,
  'a61-saori-kamiya-llunne': 12,
  'a63-hinoame-satuki-mei-sirayuki': 13,
  'a64-lily-lily-animeit': 14,
  'a70-vtuber-aihina-sample': 15,
  'a71-mary-sweety': 16,
  'a74-mizuka': 17,
  'a75-sorano': 18,
  'a77-sasha': 19,
  'a79-amami-karasu': 20,
  'a81-cinna': 21,
  'a82-renel-bonnie': 22,
  'a83-ao-witch': 23,
  'a85-kara': 24,
  'a89-rurina': 25,
  'a93-edokko': 26,
  'a95-mizu': 28,
  'a96-pee-aruako': 29,
  'a97-pee-saaya': 30,
  'a99-miyora': 32,
  'a103-rockredgradientjk': 33,
  'a104-simplebrownsailorjk': 34,
  'a105-serizawa-aoi': 35,
  'a106-auroragradhairjk': 36,
  'a109-riona': 38,
  'a112-mahochan-jk': 39,
  'a114-sailor-cardigan-girl': 40,
  'a116-haru-uniform': 41,
  'a117-erigawa-risa': 42,
  'a119-kanami-uniform': 43,
  'a120-morikawa-yuki-summer-uniform': 44,
  'a121-nagano-mami-uniform': 45,
  'a122-shiratori-hikari-shifuku': 46,
  'a158-schooluniformgirl-summer-a': 47,
  'a156-tsumi-summeruniform': 48,
  'a154-mayu': 49,
  'a152-cozygirly': 50,
  'a148-iinchou-jk': 51,
  'a135-mamika': 52,
  'a124-himekawa-mayu-shifuku': 53,
  'a282-fashionswimsuit2': 54,
  'a266-towadapamelonswimsuit': 55,
  'a262-sendagayashibu-daywear': 56,
  'a260-towadapacuteswimsuit': 57,
  'a249-pink-swimsuit': 58,
  'a244-aoi-blackbikini': 59,
  'a243-aoi-competitiveswimsuit': 60,
  'a239-towadapa-simpleswimsuit': 61,
  'a238-mire-swimsuit': 62,
  'a220-halterneck-bikini': 63,
  'a215-riana': 64,
  'a212-anna-bean': 65,
  'a206-genericgirla': 66,
  'a202-cutegirl-st4rzy': 67,
  'a198-miho-shirtjeans': 68,
  'a191-kanon-blazer': 69,
  'a190-basicblackhoodie': 70,
  'a166-shiranui-hakuchou': 71,
  'a443-masugakiseifuku': 72,
  'a421-kimurasakura': 73,
  'a374-seisoonepiece': 74,
  'a372-nankikyoka': 75,
  'a362-kurobikini': 76,
  'a352-cocktailberry': 77,
  'a343-msmiami': 78,
  'a335-kira': 79,
  'a325-lillithswimsuit': 80,
  'a317-swimwear3': 81,
  'a306-sidetailswim': 82,
  'a299-blackbikini': 83,
  'a294-leopardswimsuit': 84,
  'a292-poolsidewear': 85,
  'a291-whiteswimsuit': 86,
  'a284-largecompetitiveswimsuit': 87,
  'a439-amanoeririn': 88,
  'a438-shinojisan': 89,
  'a433-sokkurisan': 90,
  'a432-chilldark': 91,
  'a419-manv2': 92,
  'a417-iliya': 93,
  'a413-basicboy': 94,
  'a412-ftest2': 95,
  'a407-salzyouth': 96,
  'a401-rkunshirt': 97,
  'a396-swagrazor': 98,
  'a04-avatarsample-a': 4, // retired — removed from the live roster
  'a05-avatarsample-c': 5, // retired — removed from the live roster
  'a94-rita': 27, // retired — removed from the live roster
  'a98-ethan': 31, // retired — removed from the live roster
  'a107-dm-office-casual': 37, // retired — removed from the live roster
} as const;

/** Ids that shipped, then left the live roster. `prefs` migrates them. */
export const RETIRED_CAST_IDS: readonly string[] = ['a04-avatarsample-a', 'a05-avatarsample-c', 'a94-rita', 'a98-ethan', 'a107-dm-office-casual'];

export type CastId = keyof typeof CAST_NO;

/** stable number for a character id — 0 means unknown (never shipped) */
export function castNo(id: string): number {
  return (CAST_NO as Record<string, number>)[id] ?? 0;
}
