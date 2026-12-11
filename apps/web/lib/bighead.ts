// Local 2D select portraits. Filenames are `{wantId}_bighead.png`.
// CAST.md maps wantId → libraryId (A01…); the app character id is the wantId,
// so the file stem matches `CharacterDef.id` directly.
// Ids missing from public/thumbs/bighead fall back to the release still.
//
// Keyed by character id on purpose — the selection fan reorders itself
// (cast-adjust PROMOTE_SELECT_ID moves a104 to slot 3), so a positional lookup
// would put the wrong face under the wrong card. The owner's J-003 set is the
// nine ids with badge 30–38: a97, a98, a99, a103, a104, a105, a106, a107, a109.

const BIGHEAD_IDS: readonly string[] = [
  'a01-shino',
  'a02-shibu',
  'a03-fumiriya',
  'a10-agahomei-normal',
  'a103-rockredgradientjk',
  'a104-simplebrownsailorjk',
  'a105-serizawa-aoi',
  'a106-auroragradhairjk',
  'a107-dm-office-casual',
  'a109-riona',
  'a112-mahochan-jk',
  'a114-sailor-cardigan-girl',
  'a116-haru-uniform',
  'a117-erigawa-risa',
  'a119-kanami-uniform',
  'a120-morikawa-yuki-summer-uniform',
  'a121-nagano-mami-uniform',
  'a122-shiratori-hikari-shifuku',
  'a124-himekawa-mayu-shifuku',
  'a135-mamika',
  'a14-vivi',
  'a148-iinchou-jk',
  'a152-cozygirly',
  'a154-mayu',
  'a156-tsumi-summeruniform',
  'a158-schooluniformgirl-summer-a',
  'a16-vita',
  'a166-shiranui-hakuchou',
  'a17-victoria-rubin',
  'a190-basicblackhoodie',
  'a191-kanon-blazer',
  'a198-miho-shirtjeans',
  'a202-cutegirl-st4rzy',
  'a206-genericgirla',
  'a212-anna-bean',
  'a215-riana',
  'a220-halterneck-bikini',
  'a23-hairsample-female',
  'a238-mire-swimsuit',
  'a239-towadapa-simpleswimsuit',
  'a24-hairsample-male',
  'a243-aoi-competitiveswimsuit',
  'a244-aoi-blackbikini',
  'a249-pink-swimsuit',
  'a260-towadapacuteswimsuit',
  'a262-sendagayashibu-daywear',
  'a266-towadapamelonswimsuit',
  'a282-fashionswimsuit2',
  'a284-largecompetitiveswimsuit',
  'a291-whiteswimsuit',
  'a292-poolsidewear',
  'a294-leopardswimsuit',
  'a299-blackbikini',
  'a306-sidetailswim',
  'a317-swimwear3',
  'a325-lillithswimsuit',
  'a335-kira',
  'a343-msmiami',
  'a352-cocktailberry',
  'a362-kurobikini',
  'a372-nankikyoka',
  'a374-seisoonepiece',
  'a421-kimurasakura',
  'a443-masugakiseifuku',
  'a61-saori-kamiya-llunne',
  'a63-hinoame-satuki-mei-sirayuki',
  'a64-lily-lily-animeit',
  'a70-vtuber-aihina-sample',
  'a71-mary-sweety',
  'a74-mizuka',
  'a75-sorano',
  'a77-sasha',
  'a79-amami-karasu',
  'a81-cinna',
  'a82-renel-bonnie',
  'a83-ao-witch',
  'a85-kara',
  'a89-rurina',
  'a93-edokko',
  'a95-mizu',
  'a96-pee-aruako',
  'a97-pee-saaya',
  'a98-ethan',
  'a99-miyora',
];

const BIGHEAD = new Set<string>(BIGHEAD_IDS);

/** Public path for a packed bighead, or undefined when this id has no file. */
export function bigheadPath(id: string): string | undefined {
  if (!BIGHEAD.has(id)) return undefined;
  return `/thumbs/bighead/${id}_bighead.png`;
}

export { BIGHEAD_IDS };
