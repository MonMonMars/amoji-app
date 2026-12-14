// J-114 — per-character face crop boxes for the card-art thumbnail.
//
// OWNER (2026-12-13): 「the top left corner of chat room, there is a thumnail of
// the character, please update teh thumnail using the character card, crop the
// big face area of each character card image. exisiting is 3D model which looks
// bad.」
//
// The pack art is NOT uniform, so one shared crop cannot work:
//   · the 84 bust "bighead" cards (382x512, public/thumbs/bighead) put the face
//     at ~35% of the height, and the head fills ~half the width;
//   · the 99 CDN full-body cards (384x512) put the face at ~12.5% of the height
//     and the head is ~18% of the width.
// A blind centre crop decapitates the second group and zooms past the eyes of
// the first, so the box is MEASURED ONCE, at authoring time, and committed.
//
// Measurement (tools were throwaway, nothing ships): lbpcascade_animeface over
// every live card at 4 rotations (-10/-5/+5/+10 deg) x 4 scale factors x flip,
// with a skin-region blob as an independent second opinion and OpenCV YuNet as
// a third where it fires (it is a human-face DNN and fires on 128 of the 183).
// 165 of 183 cards had 4/4 agreement across the rotation set, 178 had >=2;
// YuNet agreed on every card it detected; the 3 cards no detector agreed on are
// pinned from YuNet's own box. The box is grown 1/0.72 so the face keeps some
// hair/headroom inside the disc, then clamped so it never leaves the image.
// Ceiling check: the crop squares never needed clamping by more than 12% of
// their side (0 cards), so every box is centred on its measured face.
//
// Units: cx/cy are the FACE CENTRE as fractions of the image WIDTH (so cy can
// exceed 1 on tall art — it is width-normalised, not height-normalised), and
// `side` is the square's side as a fraction of the image width. Runtime only
// multiplies these into CSS (see components/CardFacePortrait.tsx): no canvas,
// no new image assets, no CV dependency at runtime.
//
// J-144: the chat chip reads this table by character id (the same id the
// selection board uses) and falls back to the two measured ASPECT boxes in
// lib/card-face-crop.ts for any id the table misses. The table was measured
// against the primary art the chip actually paints — all 84 local bigheads
// (382x512, asserted in tests/card-face-thumbnail.test.ts) plus the 99 CDN
// card-art ids — so preferring the bighead does not invalidate the box.
//
// Regenerate only by re-measuring; do not hand-nudge individual numbers.

/** [cx, cy, side] in image-width units. */
export type FaceCrop = readonly [cx: number, cy: number, side: number];

/**
 * Measured box for a character id, or undefined when this id was never
 * measured (a future card). Callers fall back to the aspect table in
 * lib/card-face-crop.ts — never to a guessed face zoom, which is what would
 * decapitate art we never measured.
 */
export function measuredFaceCrop(id: string | undefined): FaceCrop | undefined {
  return id ? CROPS[id] : undefined;
}

const CROPS: Record<string, FaceCrop> = {
  'a01-shino': [0.5964, 0.5419, 0.8072],
  'a02-shibu': [0.4660, 0.5157, 0.8435],
  'a03-fumiriya': [0.5092, 0.6165, 0.8617],
  'a10-agahomei-normal': [0.4948, 0.5759, 0.7999],
  'a103-rockredgradientjk': [0.4935, 0.5406, 0.7962],
  'a104-simplebrownsailorjk': [0.5052, 0.4241, 0.6545],
  'a105-serizawa-aoi': [0.4974, 0.5759, 0.7708],
  'a106-auroragradhairjk': [0.5144, 0.5092, 0.7817],
  'a107-dm-office-casual': [0.4987, 0.4699, 0.6508],
  'a109-riona': [0.4908, 0.3076, 0.4472],
  'a111-showa-yukiko': [0.5000, 0.1953, 0.3255],
  'a112-mahochan-jk': [0.5079, 0.4555, 0.7199],
  'a114-sailor-cardigan-girl': [0.5052, 0.4634, 0.6690],
  'a116-haru-uniform': [0.5079, 0.4424, 0.6981],
  'a117-erigawa-risa': [0.5131, 0.4398, 0.6690],
  'a119-kanami-uniform': [0.5079, 0.4581, 0.7272],
  'a120-morikawa-yuki-summer-uniform': [0.5065, 0.4751, 0.7090],
  'a121-nagano-mami-uniform': [0.5170, 0.4437, 0.6581],
  'a122-shiratori-hikari-shifuku': [0.5052, 0.4503, 0.7126],
  'a124-himekawa-mayu-shifuku': [0.5013, 0.4777, 0.6726],
  'a134-fuyutsuki-casual-dress': [0.5065, 0.1549, 0.2351],
  'a135-mamika': [0.5105, 0.4791, 0.6472],
  'a137-koede-sumire-chef': [0.5026, 0.2031, 0.2604],
  'a14-vivi': [0.4306, 0.5668, 0.8181],
  'a140-shoujoa': [0.4961, 0.2096, 0.3074],
  'a141-azusa-komiko': [0.5026, 0.1667, 0.2604],
  'a142-salty-prototype': [0.5026, 0.1797, 0.2749],
  'a146-akiya-kasumi-casual': [0.5039, 0.1680, 0.2496],
  'a148-iinchou-jk': [0.5013, 0.4332, 0.6145],
  'a151-yukochan-sweater': [0.5013, 0.1914, 0.2857],
  'a152-cozygirly': [0.5026, 0.4686, 0.6545],
  'a154-mayu': [0.5013, 0.4594, 0.6944],
  'a156-tsumi-summeruniform': [0.5039, 0.4699, 0.6363],
  'a158-schooluniformgirl-summer-a': [0.5079, 0.4607, 0.6690],
  'a159-schooluniformgirl-summer-d': [0.5013, 0.1732, 0.2713],
  'a16-vita': [0.5223, 0.5118, 0.7381],
  'a160-hana-casual': [0.5000, 0.1615, 0.2677],
  'a165-momoji': [0.5039, 0.1862, 0.2496],
  'a166-shiranui-hakuchou': [0.5065, 0.3599, 0.4690],
  'a17-victoria-rubin': [0.4712, 0.4712, 0.6472],
  'a171-chinatsu-shifuku': [0.5013, 0.1654, 0.2496],
  'a174-pocky-eater': [0.5030, 0.1640, 0.2611],
  'a178-moyu-ol': [0.5026, 0.1615, 0.2532],
  'a179-rizu-ol': [0.5026, 0.1719, 0.2604],
  'a180-miyuka-ol': [0.5000, 0.1615, 0.2677],
  'a181-hinase-ol': [0.5026, 0.1693, 0.2532],
  'a182-rinna-ol': [0.5026, 0.1641, 0.2604],
  'a184-zip-pee-overalls': [0.5039, 0.1810, 0.3002],
  'a187-rei-cardigan': [0.5013, 0.1680, 0.2496],
  'a188-satomi-tanktopskirt': [0.5026, 0.1797, 0.2966],
  'a190-basicblackhoodie': [0.5026, 0.4712, 0.6399],
  'a191-kanon-blazer': [0.5065, 0.4542, 0.6799],
  'a193-daisydress': [0.5026, 0.1719, 0.2604],
  'a197-watanuki-alice': [0.5013, 0.1732, 0.2351],
  'a198-miho-shirtjeans': [0.5079, 0.4634, 0.6763],
  'a201-schoolgirl-goldenfox': [0.5039, 0.1706, 0.2423],
  'a202-cutegirl-st4rzy': [0.5065, 0.4673, 0.5999],
  'a205-bowwieremake': [0.5013, 0.1654, 0.2351],
  'a206-genericgirla': [0.5039, 0.4620, 0.6435],
  'a210-chika': [0.5013, 0.1680, 0.2713],
  'a212-anna-bean': [0.5026, 0.4686, 0.6399],
  'a213-innercolorgirl': [0.5039, 0.1602, 0.2568],
  'a214-anivroid': [0.5013, 0.1732, 0.2640],
  'a215-riana': [0.5118, 0.4777, 0.6290],
  'a220-halterneck-bikini': [0.5065, 0.4804, 0.7381],
  'a224-boy-gratiaxjuan': [0.5026, 0.1589, 0.2315],
  'a227-akeno-purpleswimsuit': [0.5013, 0.1654, 0.2351],
  'a229-rikuya': [0.5039, 0.1706, 0.2423],
  'a23-hairsample-female': [0.5432, 0.4280, 0.5781],
  'a230-hayato-vest': [0.5000, 0.1510, 0.2387],
  'a235-isekaisummonboy': [0.5026, 0.1641, 0.2604],
  'a236-oratsukiotsukao': [0.5013, 0.1654, 0.2640],
  'a238-mire-swimsuit': [0.4974, 0.5052, 0.8144],
  'a239-towadapa-simpleswimsuit': [0.5092, 0.4123, 0.6217],
  'a24-hairsample-male': [0.4740, 0.3244, 0.4583],
  'a241-saegusa-maleidol': [0.5039, 0.2018, 0.2279],
  'a242-shinya-malemono': [0.5010, 0.1667, 0.2574],
  'a243-aoi-competitiveswimsuit': [0.5052, 0.4660, 0.6763],
  'a244-aoi-blackbikini': [0.5105, 0.4738, 0.7126],
  'a246-malemodel-sajiro': [0.5013, 0.1706, 0.2423],
  'a247-centerpart-male': [0.5013, 0.1602, 0.2568],
  'a248-houraikun': [0.5013, 0.1706, 0.2423],
  'a249-pink-swimsuit': [0.5039, 0.4830, 0.7890],
  'a250-floralbikini': [0.5013, 0.1680, 0.2713],
  'a251-denise-swimsuit': [0.5013, 0.1680, 0.2713],
  'a253-terao': [0.5026, 0.1432, 0.2315],
  'a256-mobua1-swimwear2025': [0.5013, 0.1836, 0.3364],
  'a259-ryutoku': [0.5013, 0.1654, 0.2496],
  'a260-towadapacuteswimsuit': [0.5052, 0.4712, 0.6690],
  'a262-sendagayashibu-daywear': [0.5092, 0.4516, 0.6363],
  'a265-rein41-salopette': [0.5000, 0.1615, 0.2604],
  'a266-towadapamelonswimsuit': [0.5013, 0.5092, 0.7817],
  'a269-hoodieboy': [0.5013, 0.1680, 0.2351],
  'a272-vrc02male': [0.5026, 0.1458, 0.2315],
  'a274-maidswimsuitcosplay': [0.5013, 0.1940, 0.2351],
  'a275-kurachiyosuke': [0.5013, 0.1602, 0.2640],
  'a277-casualmale': [0.5026, 0.1562, 0.2459],
  'a278-beachsidewear': [0.5039, 0.1628, 0.2423],
  'a279-towadapahotlimit': [0.5026, 0.1667, 0.2677],
  'a281-boy-piyachato': [0.5013, 0.1758, 0.2713],
  'a282-fashionswimsuit2': [0.5131, 0.5366, 0.7781],
  'a283-leatherminiskirt': [0.5026, 0.1667, 0.2315],
  'a284-largecompetitiveswimsuit': [0.5079, 0.4764, 0.6254],
  'a287-originalavatar0006uniform': [0.5013, 0.1706, 0.2640],
  'a288-inamorikeisuke': [0.5013, 0.1758, 0.2423],
  'a289-mobstudentglasses': [0.5026, 0.1641, 0.2459],
  'a290-draymale': [0.5013, 0.1732, 0.2568],
  'a291-whiteswimsuit': [0.5092, 0.4620, 0.6944],
  'a292-poolsidewear': [0.5092, 0.4620, 0.6726],
  'a294-leopardswimsuit': [0.5079, 0.4660, 0.7563],
  'a295-roauniform': [0.5026, 0.1667, 0.2459],
  'a299-blackbikini': [0.5039, 0.4725, 0.6944],
  'a302-suitver': [0.5013, 0.1497, 0.2568],
  'a303-brown': [0.5013, 0.1680, 0.2568],
  'a306-sidetailswim': [0.5118, 0.4647, 0.6363],
  'a314-oujiboy': [0.5026, 0.1719, 0.2604],
  'a317-swimwear3': [0.5092, 0.4542, 0.7381],
  'a319-mobua-summer': [0.5013, 0.1914, 0.3364],
  'a323-shorthair': [0.5026, 0.1693, 0.2749],
  'a325-lillithswimsuit': [0.5353, 0.5510, 0.6508],
  'a335-kira': [0.4961, 0.4699, 0.6872],
  'a337-tsumiko': [0.5000, 0.1927, 0.2459],
  'a339-yuiboy': [0.5039, 0.1654, 0.2423],
  'a343-msmiami': [0.5013, 0.4804, 0.6654],
  'a347-mobumale01': [0.5013, 0.1549, 0.2279],
  'a350-casualrockperson': [0.5026, 0.1615, 0.2315],
  'a352-cocktailberry': [0.5144, 0.4699, 0.6363],
  'a358-coolboyken': [0.5013, 0.1602, 0.2423],
  'a361-m58': [0.5026, 0.1562, 0.2387],
  'a362-kurobikini': [0.5065, 0.4935, 0.7017],
  'a365-nona': [0.5000, 0.1615, 0.2677],
  'a367-joushi': [0.5000, 0.1510, 0.2459],
  'a369-kireinaabon': [0.5026, 0.1536, 0.2459],
  'a372-nankikyoka': [0.5039, 0.4856, 0.6726],
  'a373-konon': [0.5013, 0.1784, 0.2568],
  'a374-seisoonepiece': [0.5092, 0.4620, 0.6508],
  'a376-actor3casual': [0.5013, 0.1602, 0.2206],
  'a377-pinkoniisan': [0.5026, 0.1615, 0.2315],
  'a383-shunin': [0.4920, 0.1493, 0.2056],
  'a385-kengosakamoto': [0.5120, 0.1787, 0.2130],
  'a386-keikatsuragi': [0.5013, 0.1706, 0.2568],
  'a387-tokurahiromasa': [0.5039, 0.1628, 0.2496],
  'a391-ayrcomm': [0.5026, 0.1536, 0.2459],
  'a394-hypeventure': [0.5026, 0.1771, 0.2532],
  'a396-swagrazor': [0.4990, 0.1773, 0.1981],
  'a397-nano': [0.5026, 0.1745, 0.2677],
  'a399-takedaemi': [0.5039, 0.2044, 0.2351],
  'a401-rkunshirt': [0.5013, 0.1523, 0.2279],
  'a407-salzyouth': [0.5000, 0.1562, 0.2315],
  'a409-fembase56': [0.5026, 0.1719, 0.2677],
  'a412-ftest2': [0.5000, 0.1667, 0.2459],
  'a413-basicboy': [0.5013, 0.1549, 0.2423],
  'a415-natsumikun': [0.5020, 0.1733, 0.2574],
  'a416-tatsuoparka': [0.5013, 0.1680, 0.2423],
  'a417-iliya': [0.5013, 0.1497, 0.2351],
  'a419-manv2': [0.5013, 0.1914, 0.2568],
  'a420-maimommyshiranui': [0.5013, 0.1862, 0.2713],
  'a421-kimurasakura': [0.5065, 0.4673, 0.6654],
  'a432-chilldark': [0.4990, 0.2013, 0.2319],
  'a433-sokkurisan': [0.5026, 0.2161, 0.2677],
  'a438-shinojisan': [0.5010, 0.1520, 0.2264],
  'a439-amanoeririn': [0.5026, 0.1719, 0.2604],
  'a443-masugakiseifuku': [0.5079, 0.4660, 0.6690],
  'a61-saori-kamiya-llunne': [0.4817, 0.5000, 0.7781],
  'a63-hinoame-satuki-mei-sirayuki': [0.5065, 0.4411, 0.6726],
  'a64-lily-lily-animeit': [0.5105, 0.5916, 0.7417],
  'a70-vtuber-aihina-sample': [0.4948, 0.5288, 0.8726],
  'a71-mary-sweety': [0.4948, 0.3639, 0.4654],
  'a74-mizuka': [0.5079, 0.4031, 0.5963],
  'a75-sorano': [0.4974, 0.4791, 0.6181],
  'a77-sasha': [0.5013, 0.4071, 0.6072],
  'a79-amami-karasu': [0.5851, 0.3547, 0.5272],
  'a81-cinna': [0.5340, 0.4084, 0.6181],
  'a82-renel-bonnie': [0.5079, 0.5131, 0.6399],
  'a83-ao-witch': [0.5026, 0.5157, 0.6326],
  'a85-kara': [0.5026, 0.6126, 0.8290],
  'a89-rurina': [0.5105, 0.4555, 0.5963],
  'a93-edokko': [0.5118, 0.4542, 0.6872],
  'a95-mizu': [0.4869, 0.5052, 0.7490],
  'a96-pee-aruako': [0.5013, 0.4202, 0.6654],
  'a97-pee-saaya': [0.5000, 0.5079, 0.7417],
  'a98-ethan': [0.5026, 0.3168, 0.3781],
  'a99-miyora': [0.4882, 0.4359, 0.5199],
};

/**
 * The measured box as CSS for a square clip: the image is scaled to `100/side %`
 * of the disc and shifted so (cx, cy) lands on the centre. Pure maths, no
 * canvas — `width` is a percentage of the (square) container, and because the
 * container is square the same percentage is valid for `left`/`top`.
 */
export function faceCropCss(crop: FaceCrop): { width: string; left: string; top: string } {
  const [, , side] = crop;
  return {
    width: `${100 / side}%`,
    left: `${(0.5 - crop[0] / side) * 100}%`,
    top: `${(0.5 - crop[1] / side) * 100}%`,
  };
}

/** Ids with a measured box (the generated table's own keys, for tests). */
export const MEASURED_FACE_CROP_IDS: readonly string[] = Object.keys(CROPS);
