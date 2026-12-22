// DISPLAY NAMES for the cast — the owner's J-110 request (2026-12-13).
//
// The strings in want-roster.json / characters-want.ts (`Towadapa Simple
// Swimsuit`, `AmanoEririn`, `BasicBoy`, …) are ASSET-PACK NAMES. They are the
// only link back to the source PNG/VRM library and the cast CDN, so they are
// ARCHIVED: never rename or delete them. They must never be shown to a user.
// This table is the display name for each stable character id.
//
// One ordinary Japanese name per character, one unique per person. Surnames
// are capped at 2 appearances so the board never reads like one family, and
// every kana reading is real because the kana was authored with the kanji.
// Famous-person and political names are excluded; see tests/cast-japanese-
// names.test.ts for the enforced deny list and docs/CAST_JAPANESE_NAMES.md
// for the full review table.
//
// Resolution order for one character:
//   1. exact stable id (`a107-...`)
//   2. libraryId carried on the caller's roster row (`A107`)
//   3. numeric id stem (`a107-` → `A107`), so a J-108 merge may change the
//      slug without losing the name
//   4. the archived roster name (never `undefined`), then the id itself
import { CHARACTERS_WANT } from './characters-want';
import { fitUiScript } from './cjk-script';
import { ROBOT_FACE_CHARACTER, ROBOT_FACE_ID } from './robot-character';
import { SOFT_FACE_CHARACTER, SOFT_FACE_ID } from './soft-character';

export type CastNameFormat = 'kanji-full' | 'kanji-given' | 'romaji';
export type CastNameGender = 'm' | 'f' | 'x';

export interface CastJapaneseName {
  /** Roster source-library id (`A###`), the merge-safe secondary key. */
  readonly libraryId?: string;
  readonly gender: CastNameGender;
  /** Family + given, Japanese order, one space: `佐藤 春香`. */
  readonly kanji: string;
  /** Exact hiragana reading: `さとう はるか`. Used for speech. */
  readonly kana: string;
  /** Common English order, given first: `Haruka Sato`. */
  readonly romaji: string;
}

/**
 * ONE-LINE FLIP for the card label. The owner has not picked a format yet;
 * 'kanji-full' (「佐藤 春香」) is the default. `'kanji-given'` shows 「春香」,
 * `'romaji'` shows 「Haruka Sato」.
 */
export const NAME_FORMAT: CastNameFormat = 'kanji-full';

/** Every named character, keyed by stable roster id. */
export const CAST_JAPANESE_NAMES: Readonly<Record<string, CastJapaneseName>> = {
  'a158-schooluniformgirl-summer-a': { libraryId: 'A158', gender: 'f', kanji: '佐藤 美咲', kana: 'さとう みさき', romaji: 'Misaki Sato' },
  'a156-tsumi-summeruniform': { libraryId: 'A156', gender: 'f', kanji: '鈴木 陽菜', kana: 'すずき ひな', romaji: 'Hina Suzuki' },
  'a154-mayu': { libraryId: 'A154', gender: 'f', kanji: '高橋 結衣', kana: 'たかはし ゆい', romaji: 'Yui Takahashi' },
  'a152-cozygirly': { libraryId: 'A152', gender: 'f', kanji: '田中 葵', kana: 'たなか あおい', romaji: 'Aoi Tanaka' },
  'a148-iinchou-jk': { libraryId: 'A148', gender: 'f', kanji: '渡辺 菜々子', kana: 'わたなべ ななこ', romaji: 'Nanako Watanabe' },
  'a135-mamika': { libraryId: 'A135', gender: 'f', kanji: '伊藤 真由美', kana: 'いとう まゆみ', romaji: 'Mayumi Ito' },
  'a124-himekawa-mayu-shifuku': { libraryId: 'A124', gender: 'f', kanji: '山本 由美', kana: 'やまもと ゆみ', romaji: 'Yumi Yamamoto' },
  'a282-fashionswimsuit2': { libraryId: 'A282', gender: 'f', kanji: '中村 恵子', kana: 'なかむら けいこ', romaji: 'Keiko Nakamura' },
  'a266-towadapamelonswimsuit': { libraryId: 'A266', gender: 'f', kanji: '小林 美穂', kana: 'こばやし みほ', romaji: 'Miho Kobayashi' },
  'a262-sendagayashibu-daywear': { libraryId: 'A262', gender: 'f', kanji: '加藤 真央', kana: 'かとう まお', romaji: 'Mao Kato' },
  'a260-towadapacuteswimsuit': { libraryId: 'A260', gender: 'f', kanji: '吉田 彩', kana: 'よしだ あや', romaji: 'Aya Yoshida' },
  'a249-pink-swimsuit': { libraryId: 'A249', gender: 'f', kanji: '山田 麻衣', kana: 'やまだ まい', romaji: 'Mai Yamada' },
  'a244-aoi-blackbikini': { libraryId: 'A244', gender: 'f', kanji: '佐々木 千夏', kana: 'ささき ちなつ', romaji: 'Chinatsu Sasaki' },
  'a243-aoi-competitiveswimsuit': { libraryId: 'A243', gender: 'f', kanji: '山口 春香', kana: 'やまぐち はるか', romaji: 'Haruka Yamaguchi' },
  'a239-towadapa-simpleswimsuit': { libraryId: 'A239', gender: 'f', kanji: '松本 優子', kana: 'まつもと ゆうこ', romaji: 'Yuko Matsumoto' },
  'a238-mire-swimsuit': { libraryId: 'A238', gender: 'f', kanji: '井上 理沙', kana: 'いのうえ りさ', romaji: 'Risa Inoue' },
  'a220-halterneck-bikini': { libraryId: 'A220', gender: 'f', kanji: '木村 沙織', kana: 'きむら さおり', romaji: 'Saori Kimura' },
  'a215-riana': { libraryId: 'A215', gender: 'f', kanji: '林 直美', kana: 'はやし なおみ', romaji: 'Naomi Hayashi' },
  'a212-anna-bean': { libraryId: 'A212', gender: 'f', kanji: '清水 亜美', kana: 'しみず あみ', romaji: 'Ami Shimizu' },
  'a206-genericgirla': { libraryId: 'A206', gender: 'f', kanji: '山崎 智子', kana: 'やまざき ともこ', romaji: 'Tomoko Yamazaki' },
  'a202-cutegirl-st4rzy': { libraryId: 'A202', gender: 'f', kanji: '森 久美子', kana: 'もり くみこ', romaji: 'Kumiko Mori' },
  'a198-miho-shirtjeans': { libraryId: 'A198', gender: 'f', kanji: '池田 裕美', kana: 'いけだ ひろみ', romaji: 'Hiromi Ikeda' },
  'a191-kanon-blazer': { libraryId: 'A191', gender: 'f', kanji: '橋本 明美', kana: 'はしもと あけみ', romaji: 'Akemi Hashimoto' },
  'a190-basicblackhoodie': { libraryId: 'A190', gender: 'f', kanji: '阿部 佳奈', kana: 'あべ かな', romaji: 'Kana Abe' },
  'a166-shiranui-hakuchou': { libraryId: 'A166', gender: 'f', kanji: '石川 晶子', kana: 'いしかわ あきこ', romaji: 'Akiko Ishikawa' },
  'a443-masugakiseifuku': { libraryId: 'A443', gender: 'f', kanji: '前田 千尋', kana: 'まえだ ちひろ', romaji: 'Chihiro Maeda' },
  'a421-kimurasakura': { libraryId: 'A421', gender: 'f', kanji: '藤田 瞳', kana: 'ふじた ひとみ', romaji: 'Hitomi Fujita' },
  'a374-seisoonepiece': { libraryId: 'A374', gender: 'f', kanji: '小川 栞', kana: 'おがわ しおり', romaji: 'Shiori Ogawa' },
  'a372-nankikyoka': { libraryId: 'A372', gender: 'f', kanji: '岡田 芽依', kana: 'おかだ めい', romaji: 'Mei Okada' },
  'a362-kurobikini': { libraryId: 'A362', gender: 'f', kanji: '後藤 心春', kana: 'ごとう こはる', romaji: 'Koharu Goto' },
  'a352-cocktailberry': { libraryId: 'A352', gender: 'f', kanji: '長谷川 愛', kana: 'はせがわ あい', romaji: 'Ai Hasegawa' },
  'a343-msmiami': { libraryId: 'A343', gender: 'f', kanji: '村上 恵', kana: 'むらかみ めぐみ', romaji: 'Megumi Murakami' },
  'a335-kira': { libraryId: 'A335', gender: 'f', kanji: '近藤 綾乃', kana: 'こんどう あやの', romaji: 'Ayano Kondo' },
  'a325-lillithswimsuit': { libraryId: 'A325', gender: 'f', kanji: '石井 楓', kana: 'いしい かえで', romaji: 'Kaede Ishii' },
  'a317-swimwear3': { libraryId: 'A317', gender: 'f', kanji: '斉藤 涼子', kana: 'さいとう りょうこ', romaji: 'Ryoko Saito' },
  'a306-sidetailswim': { libraryId: 'A306', gender: 'f', kanji: '坂本 渚', kana: 'さかもと なぎさ', romaji: 'Nagisa Sakamoto' },
  'a299-blackbikini': { libraryId: 'A299', gender: 'f', kanji: '遠藤 澪', kana: 'えんどう みお', romaji: 'Mio Endo' },
  'a294-leopardswimsuit': { libraryId: 'A294', gender: 'f', kanji: '青木 桃', kana: 'あおき もも', romaji: 'Momo Aoki' },
  'a292-poolsidewear': { libraryId: 'A292', gender: 'f', kanji: '藤井 桜', kana: 'ふじい さくら', romaji: 'Sakura Fujii' },
  'a291-whiteswimsuit': { libraryId: 'A291', gender: 'f', kanji: '西村 蘭', kana: 'にしむら らん', romaji: 'Ran Nishimura' },
  'a284-largecompetitiveswimsuit': { libraryId: 'A284', gender: 'f', kanji: '福田 薫', kana: 'ふくだ かおる', romaji: 'Kaoru Fukuda' },
  'a439-amanoeririn': { libraryId: 'A439', gender: 'm', kanji: '太田 大輝', kana: 'おおた だいき', romaji: 'Daiki Ota' },
  'a438-shinojisan': { libraryId: 'A438', gender: 'm', kanji: '三浦 翔太', kana: 'みうら しょうた', romaji: 'Shota Miura' },
  'a433-sokkurisan': { libraryId: 'A433', gender: 'm', kanji: '藤原 健太', kana: 'ふじわら けんた', romaji: 'Kenta Fujiwara' },
  'a432-chilldark': { libraryId: 'A432', gender: 'm', kanji: '岡本 拓也', kana: 'おかもと たくや', romaji: 'Takuya Okamoto' },
  'a419-manv2': { libraryId: 'A419', gender: 'm', kanji: '松田 雄大', kana: 'まつだ ゆうだい', romaji: 'Yudai Matsuda' },
  'a417-iliya': { libraryId: 'A417', gender: 'm', kanji: '中川 陸', kana: 'なかがわ りく', romaji: 'Riku Nakagawa' },
  'a413-basicboy': { libraryId: 'A413', gender: 'm', kanji: '中野 蓮', kana: 'なかの れん', romaji: 'Ren Nakano' },
  'a412-ftest2': { libraryId: 'A412', gender: 'm', kanji: '原田 湊', kana: 'はらだ みなと', romaji: 'Minato Harada' },
  'a407-salzyouth': { libraryId: 'A407', gender: 'm', kanji: '小野 陽介', kana: 'おの ようすけ', romaji: 'Yosuke Ono' },
  'a401-rkunshirt': { libraryId: 'A401', gender: 'm', kanji: '竹内 直樹', kana: 'たけうち なおき', romaji: 'Naoki Takeuchi' },
  'a396-swagrazor': { libraryId: 'A396', gender: 'm', kanji: '和田 亮', kana: 'わだ りょう', romaji: 'Ryo Wada' },
  'a01-shino': { libraryId: 'A01', gender: 'f', kanji: '中山 泉', kana: 'なかやま いずみ', romaji: 'Izumi Nakayama' },
  'a02-shibu': { libraryId: 'A02', gender: 'f', kanji: '石田 環', kana: 'いしだ たまき', romaji: 'Tamaki Ishida' },
  'a03-fumiriya': { libraryId: 'A03', gender: 'm', kanji: '上田 隆', kana: 'うえだ たかし', romaji: 'Takashi Ueda' },
  'a10-agahomei-normal': { libraryId: 'A10', gender: 'f', kanji: '森田 梢', kana: 'もりた こずえ', romaji: 'Kozue Morita' },
  'a103-rockredgradientjk': { libraryId: 'A103', gender: 'f', kanji: '柴田 翠', kana: 'しばた みどり', romaji: 'Midori Shibata' },
  'a104-simplebrownsailorjk': { libraryId: 'A104', gender: 'f', kanji: '酒井 麻美', kana: 'さかい まみ', romaji: 'Mami Sakai' },
  'a105-serizawa-aoi': { libraryId: 'A105', gender: 'm', kanji: '工藤 誠', kana: 'くどう まこと', romaji: 'Makoto Kudo' },
  'a106-auroragradhairjk': { libraryId: 'A106', gender: 'f', kanji: '横山 由香', kana: 'よこやま ゆか', romaji: 'Yuka Yokoyama' },
  'a109-riona': { libraryId: 'A109', gender: 'f', kanji: '宮崎 友美', kana: 'みやざき ともみ', romaji: 'Tomomi Miyazaki' },
  'a112-mahochan-jk': { libraryId: 'A112', gender: 'f', kanji: '宮本 幸子', kana: 'みやもと さちこ', romaji: 'Sachiko Miyamoto' },
  'a114-sailor-cardigan-girl': { libraryId: 'A114', gender: 'f', kanji: '内田 和子', kana: 'うちだ かずこ', romaji: 'Kazuko Uchida' },
  'a116-haru-uniform': { libraryId: 'A116', gender: 'f', kanji: '高木 京子', kana: 'たかぎ きょうこ', romaji: 'Kyoko Takagi' },
  'a117-erigawa-risa': { libraryId: 'A117', gender: 'f', kanji: '安藤 洋子', kana: 'あんどう ようこ', romaji: 'Yoko Ando' },
  'a119-kanami-uniform': { libraryId: 'A119', gender: 'f', kanji: '谷口 文子', kana: 'たにぐち ふみこ', romaji: 'Fumiko Taniguchi' },
  'a120-morikawa-yuki-summer-uniform': { libraryId: 'A120', gender: 'f', kanji: '大野 悦子', kana: 'おおの えつこ', romaji: 'Etsuko Ono' },
  'a121-nagano-mami-uniform': { libraryId: 'A121', gender: 'f', kanji: '丸山 夏美', kana: 'まるやま なつみ', romaji: 'Natsumi Maruyama' },
  'a122-shiratori-hikari-shifuku': { libraryId: 'A122', gender: 'f', kanji: '今井 香織', kana: 'いまい かおり', romaji: 'Kaori Imai' },
  'a14-vivi': { libraryId: 'A14', gender: 'f', kanji: '高田 奈美', kana: 'たかだ なみ', romaji: 'Nami Takada' },
  'a16-vita': { libraryId: 'A16', gender: 'f', kanji: '藤本 絵美', kana: 'ふじもと えみ', romaji: 'Emi Fujimoto' },
  'a17-victoria-rubin': { libraryId: 'A17', gender: 'f', kanji: '武田 里美', kana: 'たけだ さとみ', romaji: 'Satomi Takeda' },
  'a23-hairsample-female': { libraryId: 'A23', gender: 'f', kanji: '上野 美和', kana: 'うえの みわ', romaji: 'Miwa Ueno' },
  'a24-hairsample-male': { libraryId: 'A24', gender: 'm', kanji: '杉山 学', kana: 'すぎやま まなぶ', romaji: 'Manabu Sugiyama' },
  'a61-saori-kamiya-llunne': { libraryId: 'A61', gender: 'f', kanji: '増田 真希', kana: 'ますだ まき', romaji: 'Maki Masuda' },
  'a63-hinoame-satuki-mei-sirayuki': { libraryId: 'A63', gender: 'f', kanji: '小島 真歩', kana: 'こじま まほ', romaji: 'Maho Kojima' },
  'a64-lily-lily-animeit': { libraryId: 'A64', gender: 'f', kanji: '小山 美紀', kana: 'こやま みき', romaji: 'Miki Koyama' },
  'a70-vtuber-aihina-sample': { libraryId: 'A70', gender: 'f', kanji: '平野 靖子', kana: 'ひらの やすこ', romaji: 'Yasuko Hirano' },
  'a71-mary-sweety': { libraryId: 'A71', gender: 'f', kanji: '菅原 順子', kana: 'すがわら じゅんこ', romaji: 'Junko Sugawara' },
  'a74-mizuka': { libraryId: 'A74', gender: 'f', kanji: '久保 典子', kana: 'くぼ のりこ', romaji: 'Noriko Kubo' },
  'a75-sorano': { libraryId: 'A75', gender: 'f', kanji: '松井 弘子', kana: 'まつい ひろこ', romaji: 'Hiroko Matsui' },
  'a77-sasha': { libraryId: 'A77', gender: 'm', kanji: '千葉 修', kana: 'ちば おさむ', romaji: 'Osamu Chiba' },
  'a79-amami-karasu': { libraryId: 'A79', gender: 'f', kanji: '岩崎 加奈子', kana: 'いわさき かなこ', romaji: 'Kanako Iwasaki' },
  'a81-cinna': { libraryId: 'A81', gender: 'f', kanji: '桜井 由紀', kana: 'さくらい ゆき', romaji: 'Yuki Sakurai' },
  'a82-renel-bonnie': { libraryId: 'A82', gender: 'f', kanji: '木下 有紗', kana: 'きのした ありさ', romaji: 'Arisa Kinoshita' },
  'a83-ao-witch': { libraryId: 'A83', gender: 'f', kanji: '野口 彩香', kana: 'のぐち あやか', romaji: 'Ayaka Noguchi' },
  'a85-kara': { libraryId: 'A85', gender: 'f', kanji: '松尾 沙耶', kana: 'まつお さや', romaji: 'Saya Matsuo' },
  'a89-rurina': { libraryId: 'A89', gender: 'f', kanji: '菊地 未来', kana: 'きくち みらい', romaji: 'Mirai Kikuchi' },
  'a93-edokko': { libraryId: 'A93', gender: 'm', kanji: '野村 浩二', kana: 'のむら こうじ', romaji: 'Koji Nomura' },
  'a95-mizu': { libraryId: 'A95', gender: 'f', kanji: '新井 美月', kana: 'あらい みづき', romaji: 'Mizuki Arai' },
  'a96-pee-aruako': { libraryId: 'A96', gender: 'f', kanji: '渡部 凛', kana: 'わたべ りん', romaji: 'Rin Watabe' },
  'a97-pee-saaya': { libraryId: 'A97', gender: 'f', kanji: '佐野 莉子', kana: 'さの りこ', romaji: 'Riko Sano' },
  'a99-miyora': { libraryId: 'A99', gender: 'f', kanji: '杉本 花', kana: 'すぎもと はな', romaji: 'Hana Sugimoto' },
  'a107-dm-office-casual': { libraryId: 'A107', gender: 'm', kanji: '大西 智也', kana: 'おおにし ともや', romaji: 'Tomoya Onishi' },
  'a94-rita': { libraryId: 'A94', gender: 'm', kanji: '古川 健一', kana: 'ふるかわ けんいち', romaji: 'Kenichi Furukawa' },
  'a98-ethan': { libraryId: 'A98', gender: 'm', kanji: '浜田 正樹', kana: 'はまだ まさき', romaji: 'Masaki Hamada' },
  'a111-showa-yukiko': { libraryId: 'A111', gender: 'f', kanji: '市川 桃香', kana: 'いちかわ ももか', romaji: 'Momoka Ichikawa' },
  'a134-fuyutsuki-casual-dress': { libraryId: 'A134', gender: 'f', kanji: '小松 結菜', kana: 'こまつ ゆいな', romaji: 'Yuina Komatsu' },
  'a137-koede-sumire-chef': { libraryId: 'A137', gender: 'f', kanji: '水野 心美', kana: 'みずの ここみ', romaji: 'Kokomi Mizuno' },
  'a140-shoujoa': { libraryId: 'A140', gender: 'f', kanji: '吉川 美羽', kana: 'よしかわ みう', romaji: 'Miu Yoshikawa' },
  'a141-azusa-komiko': { libraryId: 'A141', gender: 'f', kanji: '佐藤 優奈', kana: 'さとう ゆうな', romaji: 'Yuna Sato' },
  'a142-salty-prototype': { libraryId: 'A142', gender: 'f', kanji: '鈴木 理恵', kana: 'すずき りえ', romaji: 'Rie Suzuki' },
  'a146-akiya-kasumi-casual': { libraryId: 'A146', gender: 'f', kanji: '高橋 千秋', kana: 'たかはし ちあき', romaji: 'Chiaki Takahashi' },
  'a151-yukochan-sweater': { libraryId: 'A151', gender: 'f', kanji: '田中 佳代', kana: 'たなか かよ', romaji: 'Kayo Tanaka' },
  'a159-schooluniformgirl-summer-d': { libraryId: 'A159', gender: 'f', kanji: '渡辺 亜紀', kana: 'わたなべ あき', romaji: 'Aki Watanabe' },
  'a160-hana-casual': { libraryId: 'A160', gender: 'f', kanji: '伊藤 美奈', kana: 'いとう みな', romaji: 'Mina Ito' },
  'a165-momoji': { libraryId: 'A165', gender: 'f', kanji: '山本 七海', kana: 'やまもと ななみ', romaji: 'Nanami Yamamoto' },
  'a171-chinatsu-shifuku': { libraryId: 'A171', gender: 'f', kanji: '中村 美佳', kana: 'なかむら みか', romaji: 'Mika Nakamura' },
  'a174-pocky-eater': { libraryId: 'A174', gender: 'f', kanji: '小林 里奈', kana: 'こばやし りな', romaji: 'Rina Kobayashi' },
  'a178-moyu-ol': { libraryId: 'A178', gender: 'f', kanji: '加藤 麻里', kana: 'かとう まり', romaji: 'Mari Kato' },
  'a179-rizu-ol': { libraryId: 'A179', gender: 'f', kanji: '吉田 咲子', kana: 'よしだ さきこ', romaji: 'Sakiko Yoshida' },
  'a180-miyuka-ol': { libraryId: 'A180', gender: 'f', kanji: '山田 幸恵', kana: 'やまだ さちえ', romaji: 'Sachie Yamada' },
  'a181-hinase-ol': { libraryId: 'A181', gender: 'f', kanji: '佐々木 奈緒', kana: 'ささき なお', romaji: 'Nao Sasaki' },
  'a182-rinna-ol': { libraryId: 'A182', gender: 'f', kanji: '山口 佳苗', kana: 'やまぐち かなえ', romaji: 'Kanae Yamaguchi' },
  'a184-zip-pee-overalls': { libraryId: 'A184', gender: 'f', kanji: '松本 瑞穂', kana: 'まつもと みずほ', romaji: 'Mizuho Matsumoto' },
  'a187-rei-cardigan': { libraryId: 'A187', gender: 'f', kanji: '井上 恵理', kana: 'いのうえ えり', romaji: 'Eri Inoue' },
  'a188-satomi-tanktopskirt': { libraryId: 'A188', gender: 'f', kanji: '木村 萌', kana: 'きむら もえ', romaji: 'Moe Kimura' },
  'a193-daisydress': { libraryId: 'A193', gender: 'f', kanji: '林 萌香', kana: 'はやし もえか', romaji: 'Moeka Hayashi' },
  'a197-watanuki-alice': { libraryId: 'A197', gender: 'f', kanji: '清水 美玖', kana: 'しみず みく', romaji: 'Miku Shimizu' },
  'a201-schoolgirl-goldenfox': { libraryId: 'A201', gender: 'f', kanji: '山崎 心愛', kana: 'やまざき ここあ', romaji: 'Kokoa Yamazaki' },
  'a205-bowwieremake': { libraryId: 'A205', gender: 'f', kanji: '森 結愛', kana: 'もり ゆあ', romaji: 'Yua Mori' },
  'a210-chika': { libraryId: 'A210', gender: 'f', kanji: '池田 琴音', kana: 'いけだ ことね', romaji: 'Kotone Ikeda' },
  'a213-innercolorgirl': { libraryId: 'A213', gender: 'f', kanji: '橋本 美琴', kana: 'はしもと みこと', romaji: 'Mikoto Hashimoto' },
  'a214-anivroid': { libraryId: 'A214', gender: 'f', kanji: '阿部 千鶴', kana: 'あべ ちづる', romaji: 'Chizuru Abe' },
  'a221-mef2': { libraryId: 'A221', gender: 'f', kanji: '石川 若菜', kana: 'いしかわ わかな', romaji: 'Wakana Ishikawa' },
  'a224-boy-gratiaxjuan': { libraryId: 'A224', gender: 'm', kanji: '前田 明宏', kana: 'まえだ あきひろ', romaji: 'Akihiro Maeda' },
  'a227-akeno-purpleswimsuit': { libraryId: 'A227', gender: 'f', kanji: '藤田 春菜', kana: 'ふじた はるな', romaji: 'Haruna Fujita' },
  'a229-rikuya': { libraryId: 'A229', gender: 'm', kanji: '小川 裕太', kana: 'おがわ ゆうた', romaji: 'Yuta Ogawa' },
  'a230-hayato-vest': { libraryId: 'A230', gender: 'm', kanji: '岡田 康平', kana: 'おかだ こうへい', romaji: 'Kohei Okada' },
  'a235-isekaisummonboy': { libraryId: 'A235', gender: 'm', kanji: '後藤 圭介', kana: 'ごとう けいすけ', romaji: 'Keisuke Goto' },
  'a236-oratsukiotsukao': { libraryId: 'A236', gender: 'm', kanji: '長谷川 靖', kana: 'はせがわ やすし', romaji: 'Yasushi Hasegawa' },
  'a241-saegusa-maleidol': { libraryId: 'A241', gender: 'm', kanji: '村上 篤志', kana: 'むらかみ あつし', romaji: 'Atsushi Murakami' },
  'a242-shinya-malemono': { libraryId: 'A242', gender: 'm', kanji: '近藤 雅典', kana: 'こんどう まさのり', romaji: 'Masanori Kondo' },
  'a246-malemodel-sajiro': { libraryId: 'A246', gender: 'm', kanji: '石井 健介', kana: 'いしい けんすけ', romaji: 'Kensuke Ishii' },
  'a247-centerpart-male': { libraryId: 'A247', gender: 'm', kanji: '斉藤 大和', kana: 'さいとう やまと', romaji: 'Yamato Saito' },
  'a248-houraikun': { libraryId: 'A248', gender: 'm', kanji: '坂本 颯太', kana: 'さかもと そうた', romaji: 'Sota Sakamoto' },
  'a250-floralbikini': { libraryId: 'A250', gender: 'f', kanji: '遠藤 夏帆', kana: 'えんどう かほ', romaji: 'Kaho Endo' },
  'a251-denise-swimsuit': { libraryId: 'A251', gender: 'f', kanji: '青木 秋穂', kana: 'あおき あきほ', romaji: 'Akiho Aoki' },
  'a253-terao': { libraryId: 'A253', gender: 'm', kanji: '藤井 悠斗', kana: 'ふじい ゆうと', romaji: 'Yuto Fujii' },
  'a256-mobua1-swimwear2025': { libraryId: 'A256', gender: 'f', kanji: '西村 冬美', kana: 'にしむら ふゆみ', romaji: 'Fuyumi Nishimura' },
  'a259-ryutoku': { libraryId: 'A259', gender: 'm', kanji: '福田 海斗', kana: 'ふくだ かいと', romaji: 'Kaito Fukuda' },
  'a265-rein41-salopette': { libraryId: 'A265', gender: 'm', kanji: '太田 悠真', kana: 'おおた ゆうま', romaji: 'Yuma Ota' },
  'a269-hoodieboy': { libraryId: 'A269', gender: 'm', kanji: '三浦 拓海', kana: 'みうら たくみ', romaji: 'Takumi Miura' },
  'a272-vrc02male': { libraryId: 'A272', gender: 'm', kanji: '藤原 隼人', kana: 'ふじわら はやと', romaji: 'Hayato Fujiwara' },
  'a274-maidswimsuitcosplay': { libraryId: 'A274', gender: 'f', kanji: '岡本 麻由', kana: 'おかもと まゆ', romaji: 'Mayu Okamoto' },
  'a275-kurachiyosuke': { libraryId: 'A275', gender: 'm', kanji: '松田 健人', kana: 'まつだ けんと', romaji: 'Kento Matsuda' },
  'a277-casualmale': { libraryId: 'A277', gender: 'm', kanji: '中川 亮太', kana: 'なかがわ りょうた', romaji: 'Ryota Nakagawa' },
  'a278-beachsidewear': { libraryId: 'A278', gender: 'f', kanji: '中野 由紀子', kana: 'なかの ゆきこ', romaji: 'Yukiko Nakano' },
  'a279-towadapahotlimit': { libraryId: 'A279', gender: 'f', kanji: '原田 恵麻', kana: 'はらだ えま', romaji: 'Ema Harada' },
  'a281-boy-piyachato': { libraryId: 'A281', gender: 'm', kanji: '小野 大輔', kana: 'おの だいすけ', romaji: 'Daisuke Ono' },
  'a283-leatherminiskirt': { libraryId: 'A283', gender: 'f', kanji: '竹内 直子', kana: 'たけうち なおこ', romaji: 'Naoko Takeuchi' },
  'a287-originalavatar0006uniform': { libraryId: 'A287', gender: 'm', kanji: '和田 雄一', kana: 'わだ ゆういち', romaji: 'Yuichi Wada' },
  'a288-inamorikeisuke': { libraryId: 'A288', gender: 'm', kanji: '中山 浩', kana: 'なかやま ひろし', romaji: 'Hiroshi Nakayama' },
  'a289-mobstudentglasses': { libraryId: 'A289', gender: 'm', kanji: '石田 淳', kana: 'いしだ じゅん', romaji: 'Jun Ishida' },
  'a290-draymale': { libraryId: 'A290', gender: 'm', kanji: '上田 聡', kana: 'うえだ さとし', romaji: 'Satoshi Ueda' },
  'a295-roauniform': { libraryId: 'A295', gender: 'm', kanji: '森田 達也', kana: 'もりた たつや', romaji: 'Tatsuya Morita' },
  'a302-suitver': { libraryId: 'A302', gender: 'm', kanji: '柴田 克彦', kana: 'しばた かつひこ', romaji: 'Katsuhiko Shibata' },
  'a303-brown': { libraryId: 'A303', gender: 'm', kanji: '酒井 秀樹', kana: 'さかい ひでき', romaji: 'Hideki Sakai' },
  'a314-oujiboy': { libraryId: 'A314', gender: 'm', kanji: '工藤 博之', kana: 'くどう ひろゆき', romaji: 'Hiroyuki Kudo' },
  'a319-mobua-summer': { libraryId: 'A319', gender: 'f', kanji: '横山 道子', kana: 'よこやま みちこ', romaji: 'Michiko Yokoyama' },
  'a323-shorthair': { libraryId: 'A323', gender: 'm', kanji: '宮崎 実', kana: 'みやざき みのる', romaji: 'Minoru Miyazaki' },
  'a337-tsumiko': { libraryId: 'A337', gender: 'f', kanji: '宮本 信子', kana: 'みやもと のぶこ', romaji: 'Nobuko Miyamoto' },
  'a339-yuiboy': { libraryId: 'A339', gender: 'm', kanji: '内田 進', kana: 'うちだ すすむ', romaji: 'Susumu Uchida' },
  'a347-mobumale01': { libraryId: 'A347', gender: 'm', kanji: '高木 光', kana: 'たかぎ ひかる', romaji: 'Hikaru Takagi' },
  'a350-casualrockperson': { libraryId: 'A350', gender: 'm', kanji: '安藤 守', kana: 'あんどう まもる', romaji: 'Mamoru Ando' },
  'a358-coolboyken': { libraryId: 'A358', gender: 'm', kanji: '谷口 勇気', kana: 'たにぐち ゆうき', romaji: 'Yuki Taniguchi' },
  'a361-m58': { libraryId: 'A361', gender: 'm', kanji: '大野 颯', kana: 'おおの はやて', romaji: 'Hayate Ono' },
  'a365-nona': { libraryId: 'A365', gender: 'f', kanji: '丸山 芳子', kana: 'まるやま よしこ', romaji: 'Yoshiko Maruyama' },
  'a367-joushi': { libraryId: 'A367', gender: 'm', kanji: '今井 樹', kana: 'いまい いつき', romaji: 'Itsuki Imai' },
  'a369-kireinaabon': { libraryId: 'A369', gender: 'f', kanji: '菊地 瑞希', kana: 'きくち みずき', romaji: 'Mizuki Kikuchi' },
  'a373-konon': { libraryId: 'A373', gender: 'f', kanji: '藤本 正子', kana: 'ふじもと まさこ', romaji: 'Masako Fujimoto' },
  'a376-actor3casual': { libraryId: 'A376', gender: 'm', kanji: '武田 涼介', kana: 'たけだ りょうすけ', romaji: 'Ryosuke Takeda' },
  'a377-pinkoniisan': { libraryId: 'A377', gender: 'm', kanji: '上野 駿', kana: 'うえの しゅん', romaji: 'Shun Ueno' },
  'a383-shunin': { libraryId: 'A383', gender: 'm', kanji: '杉山 大地', kana: 'すぎやま だいち', romaji: 'Daichi Sugiyama' },
  'a385-kengosakamoto': { libraryId: 'A385', gender: 'm', kanji: '増田 健吾', kana: 'ますだ けんご', romaji: 'Kengo Masuda' },
  'a386-keikatsuragi': { libraryId: 'A386', gender: 'm', kanji: '小島 康太', kana: 'こじま こうた', romaji: 'Kota Kojima' },
  'a387-tokurahiromasa': { libraryId: 'A387', gender: 'm', kanji: '小山 祐介', kana: 'こやま ゆうすけ', romaji: 'Yusuke Koyama' },
  'a391-ayrcomm': { libraryId: 'A391', gender: 'm', kanji: '平野 智之', kana: 'ひらの ともゆき', romaji: 'Tomoyuki Hirano' },
  'a394-hypeventure': { libraryId: 'A394', gender: 'm', kanji: '菅原 和樹', kana: 'すがわら かずき', romaji: 'Kazuki Sugawara' },
  'a397-nano': { libraryId: 'A397', gender: 'f', kanji: '久保 光子', kana: 'くぼ みつこ', romaji: 'Mitsuko Kubo' },
  'a399-takedaemi': { libraryId: 'A399', gender: 'f', kanji: '松井 静子', kana: 'まつい しずこ', romaji: 'Shizuko Matsui' },
  'a409-fembase56': { libraryId: 'A409', gender: 'f', kanji: '千葉 春子', kana: 'ちば はるこ', romaji: 'Haruko Chiba' },
  'a415-natsumikun': { libraryId: 'A415', gender: 'm', kanji: '岩崎 昌也', kana: 'いわさき まさや', romaji: 'Masaya Iwasaki' },
  'a416-tatsuoparka': { libraryId: 'A416', gender: 'm', kanji: '桜井 信之', kana: 'さくらい のぶゆき', romaji: 'Nobuyuki Sakurai' },
  'a420-maimommyshiranui': { libraryId: 'A420', gender: 'f', kanji: '木下 夏子', kana: 'きのした なつこ', romaji: 'Natsuko Kinoshita' },
  // Three cards that exist only in the /cast artwork gallery (no playable
  // roster row). They are still characters a user sees, so they get names too.
  'a271-ukimatsuaoisamurai': { libraryId: 'A271', gender: 'm', kanji: '杉本 修平', kana: 'すぎもと しゅうへい', romaji: 'Shuhei Sugimoto' },
  'a366-kaishain': { libraryId: 'A366', gender: 'm', kanji: '大西 直人', kana: 'おおにし なおと', romaji: 'Naoto Onishi' },
  'a445-amamiv05': { libraryId: 'A445', gender: 'm', kanji: '古川 智弘', kana: 'ふるかわ ともひろ', romaji: 'Tomohiro Furukawa' },
  'mira-face': { gender: 'f', kanji: '野口 節子', kana: 'のぐち せつこ', romaji: 'Setsuko Noguchi' },
  'pixel-face': { gender: 'm', kanji: '松尾 孝之', kana: 'まつお たかゆき', romaji: 'Takayuki Matsuo' },
};

export const CAST_JAPANESE_NAME_IDS: readonly string[] = Object.keys(CAST_JAPANESE_NAMES);

const BY_LIBRARY_ID = new Map<string, CastJapaneseName>();
for (const entry of Object.values(CAST_JAPANESE_NAMES)) {
  if (entry.libraryId) BY_LIBRARY_ID.set(entry.libraryId, entry);
}

export interface CastNameSubject {
  id: string;
  libraryId?: string;
  /** The roster's archived asset name. Read only as a last-resort label. */
  name?: string;
}

export type CastNameLookup = string | CastNameSubject | null | undefined;

function libraryIdFromId(id: string): string | undefined {
  const match = /^a(\d+)-/.exec(id);
  return match ? `A${match[1]}` : undefined;
}

/** If a character id changes (a J-108 merge), the numeric stem still matches. */
export function castNameFor(who: CastNameLookup): CastJapaneseName | undefined {
  if (!who) return undefined;
  const id = typeof who === 'string' ? who : who.id;
  const exact = CAST_JAPANESE_NAMES[id];
  if (exact) return exact;
  if (typeof who !== 'string') {
    const byRow = who.libraryId ? BY_LIBRARY_ID.get(who.libraryId) : undefined;
    if (byRow) return byRow;
  }
  const stem = libraryIdFromId(id);
  return stem ? BY_LIBRARY_ID.get(stem) : undefined;
}

/**
 * The archived source/asset name from the roster — kept ONLY so an unnamed
 * character can fall back to something readable, never for the front end.
 */
export function archivedNameFor(who: CastNameLookup): string | undefined {
  if (!who) return undefined;
  const id = typeof who === 'string' ? who : who.id;
  // A caller that passes the roster row carries the archived name with it; a
  // bare id can only resolve through the hand-maintained list.
  const carried = typeof who === 'string' ? undefined : who.name;
  if (carried) return carried;
  const rosterName = CHARACTERS_WANT.find((c) => c.id === id)?.name;
  if (rosterName) return rosterName;
  if (id === ROBOT_FACE_ID) return ROBOT_FACE_CHARACTER.name;
  if (id === SOFT_FACE_ID) return SOFT_FACE_CHARACTER.name;
  return undefined;
}

function givenOf(kanji: string): string {
  const parts = kanji.split(' ');
  return parts.length > 1 ? parts.slice(1).join(' ') : kanji;
}

/**
 * The card label. `format` defaults to `NAME_FORMAT`; pass a value only from a
 * test or the one place that will switch when the owner picks.
 */
export function displayNameFor(who: CastNameLookup, format: CastNameFormat = NAME_FORMAT): string {
  const name = castNameFor(who);
  if (!name) {
    const archived = archivedNameFor(who);
    if (archived) return archived;
    return typeof who === 'string' ? who : who?.id ?? '';
  }
  if (format === 'kanji-given') return givenOf(name.kanji);
  if (format === 'romaji') return name.romaji;
  return name.kanji;
}

/**
 * Name for a text-to-speech / startup-line path. Japanese is spoken from the
 * exact kana reading; English from romaji; Chinese/Cantonese keep the written
 * kanji the user already sees. There is no speech path that needs the archived
 * asset name.
 */
export function speechNameFor(who: CastNameLookup, lang: string): string {
  const name = castNameFor(who);
  if (!name) return displayNameFor(who);
  if (lang === 'ja') return name.kana;
  if (lang === 'en') return name.romaji;
  return name.kanji;
}

/** Replace the archived name embedded in a display tagline with the new one. */
export function taglineFor(
  character: { id: string; name: string; tagline: Record<string, string> },
  lang: string,
): string {
  const text = character.tagline[lang] ?? character.tagline.en ?? '';
  const shown = displayNameFor(character);
  const resolved = character.name && character.name !== shown
    ? text.split(character.name).join(shown)
    : text;
  return fitUiScript(resolved, lang);
}

/**
 * Persona for the model. The roster text starts `You are <asset name>:`; left
 * alone, she would introduce herself with the asset name in chat. Swap every
 * occurrence for the display name — the roster copy itself is untouched.
 */
export function personaFor(character: { id: string; name: string; persona: string }): string {
  const shown = displayNameFor(character);
  return character.name && character.name !== shown
    ? character.persona.split(character.name).join(shown)
    : character.persona;
}
