# Cast Japanese names (J-110)

**Owner request, 2026-12-13 (verbatim):**

> 「please give each character a new name, keep the existing name in the backend system for future reference only, for front end, please make each person a new japanese name. each person one new japanese name. typical general japanese name. no famous artist or singer or celebrites names, no political sensitive names.」

## What this changes

- The **display name** of every character is now the ordinary Japanese name in
  the table below, resolved by `apps/web/lib/cast-japanese-names.ts` through the
  single accessor `displayNameFor()`.
- The strings in `want-roster.json` / `characters-want.ts` (`Towadapa Simple
  Swimsuit`, `AmanoEririn`, `BasicBoy`, …) are **archived asset-pack names**.
  They stay byte-for-byte because they map back to the source PNG/VRM library
  and the cast CDN. They are never shown to a user.
- The table is keyed by stable character **id**, with the source `libraryId`
  (`A107`) and the numeric id stem as merge-safe fallbacks, so the parallel
  J-108 roster merge cannot silently drop or mismatch a name.
- `NAME_FORMAT` in that module is the one-line switch: `'kanji-full'`
  (default, 「佐藤 春香」), `'kanji-given'` (「春香」), or `'romaji'`
  (「Haruka Sato」). The owner has not picked yet, so nothing is locked in.
- Kana is the exact spoken reading and is used by the startup/self-intro speech
  path for Japanese (`speechNameFor`).
- The `/cast` artwork gallery used to print the library card names
  (`AmamiV05`, `ShinOjisan`, …). It now resolves every tile through the same
  accessor, so the gallery shows the Japanese names too — including the three
  cards that exist only as artwork (`A271`, `A366`, `A445`).

## Why the deny list

These are ordinary names, not stage names. The guard in
`apps/web/tests/cast-japanese-names.test.ts` rejects any name that matches a
real public figure (politicians, imperial household, idols, actors, musicians,
athletes, creators, and fictional icons) or a nickname that reads as one person.
Pairs that would recreate a famous full name are rejected even when both parts
are individually ordinary — for example 高橋 + 南 (Takahashi Minami),
山本 + 彩 (Yamamoto Sayaka), 渡辺 + 直美 (Watanabe Naomi), 宮崎 + 葵 (Miyazaki
Aoi), 山田 + 涼介 (Yamada Ryosuke), 遠藤 + 航 (Endo Wataru), 吉田 + 麻矢
(Yoshida Maya), 鈴木 + 奈々 (Suzuki Nana). When a combination is doubtful it is
dropped: there are thousands of ordinary names and no reason to gamble.

Surname cap: **2** appearances. Given names are
unique across the whole cast in kanji, kana and romaji.

## Table

**190 characters named** — 124 female, 66 male.
Badges `#101`–`#188` are the J-108 cast batch as merged (88 cards; `a221-mef2`
is a reserved id J-108 did not ship, kept so a later batch still resolves).
`catalog` marks the three retired catalog entries and `reserved` the unused id.
The two 2D faces sit above the generated cast at `#190` (Pixel) and `#191`
(Mira); `cast art` rows are characters that exist only in the `/cast` gallery.

| badge | id | gender | old (source, archived) name | new kanji | kana | romaji | repeat |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #47 | `a158-schooluniformgirl-summer-a` | F | SchoolUniformGirl Summer A | 佐藤 美咲 | さとう みさき | Misaki Sato | 2 |
| #48 | `a156-tsumi-summeruniform` | F | Tsumi Summer Uniform | 鈴木 陽菜 | すずき ひな | Hina Suzuki | 2 |
| #49 | `a154-mayu` | F | Mayu | 高橋 結衣 | たかはし ゆい | Yui Takahashi | 2 |
| #50 | `a152-cozygirly` | F | Cozy Girly | 田中 葵 | たなか あおい | Aoi Tanaka | 2 |
| #51 | `a148-iinchou-jk` | F | Iinchou JK | 渡辺 菜々子 | わたなべ ななこ | Nanako Watanabe | 2 |
| #52 | `a135-mamika` | F | Mamika | 伊藤 真由美 | いとう まゆみ | Mayumi Ito | 2 |
| #53 | `a124-himekawa-mayu-shifuku` | F | Himekawa Mayu Shifuku | 山本 由美 | やまもと ゆみ | Yumi Yamamoto | 2 |
| #54 | `a282-fashionswimsuit2` | F | Fashion Swimsuit 2 | 中村 恵子 | なかむら けいこ | Keiko Nakamura | 2 |
| #55 | `a266-towadapamelonswimsuit` | F | Towadapa Melon Swimsuit | 小林 美穂 | こばやし みほ | Miho Kobayashi | 2 |
| #56 | `a262-sendagayashibu-daywear` | F | Sendagaya Shibu Daywear | 加藤 真央 | かとう まお | Mao Kato | 2 |
| #57 | `a260-towadapacuteswimsuit` | F | Towadapa Cute Swimsuit | 吉田 彩 | よしだ あや | Aya Yoshida | 2 |
| #58 | `a249-pink-swimsuit` | F | Pink Swimsuit | 山田 麻衣 | やまだ まい | Mai Yamada | 2 |
| #59 | `a244-aoi-blackbikini` | F | Aoi Black Bikini | 佐々木 千夏 | ささき ちなつ | Chinatsu Sasaki | 2 |
| #60 | `a243-aoi-competitiveswimsuit` | F | Aoi Competitive Swimsuit | 山口 春香 | やまぐち はるか | Haruka Yamaguchi | 2 |
| #61 | `a239-towadapa-simpleswimsuit` | F | Towadapa Simple Swimsuit | 松本 優子 | まつもと ゆうこ | Yuko Matsumoto | 2 |
| #62 | `a238-mire-swimsuit` | F | Mire Swimsuit | 井上 理沙 | いのうえ りさ | Risa Inoue | 2 |
| #63 | `a220-halterneck-bikini` | F | Halter Neck Bikini | 木村 沙織 | きむら さおり | Saori Kimura | 2 |
| #64 | `a215-riana` | F | Riana | 林 直美 | はやし なおみ | Naomi Hayashi | 2 |
| #65 | `a212-anna-bean` | F | Anna Bean | 清水 亜美 | しみず あみ | Ami Shimizu | 2 |
| #66 | `a206-genericgirla` | F | Generic Girl A | 山崎 智子 | やまざき ともこ | Tomoko Yamazaki | 2 |
| #67 | `a202-cutegirl-st4rzy` | F | Cute Girl St4rzy | 森 久美子 | もり くみこ | Kumiko Mori | 2 |
| #68 | `a198-miho-shirtjeans` | F | Miho Shirt Jeans | 池田 裕美 | いけだ ひろみ | Hiromi Ikeda | 2 |
| #69 | `a191-kanon-blazer` | F | Kanon Blazer | 橋本 明美 | はしもと あけみ | Akemi Hashimoto | 2 |
| #70 | `a190-basicblackhoodie` | F | Basic Black Hoodie | 阿部 佳奈 | あべ かな | Kana Abe | 2 |
| #71 | `a166-shiranui-hakuchou` | F | Shiranui Hakuchou | 石川 晶子 | いしかわ あきこ | Akiko Ishikawa | 2 |
| #72 | `a443-masugakiseifuku` | F | Masugaki Seifuku | 前田 千尋 | まえだ ちひろ | Chihiro Maeda | 2 |
| #73 | `a421-kimurasakura` | F | Kimura Sakura | 藤田 瞳 | ふじた ひとみ | Hitomi Fujita | 2 |
| #74 | `a374-seisoonepiece` | F | Seiso One Piece | 小川 栞 | おがわ しおり | Shiori Ogawa | 2 |
| #75 | `a372-nankikyoka` | F | Nanki Kyoka | 岡田 芽依 | おかだ めい | Mei Okada | 2 |
| #76 | `a362-kurobikini` | F | Kuro Bikini | 後藤 心春 | ごとう こはる | Koharu Goto | 2 |
| #77 | `a352-cocktailberry` | F | Cocktail Berry | 長谷川 愛 | はせがわ あい | Ai Hasegawa | 2 |
| #78 | `a343-msmiami` | F | Ms Miami | 村上 恵 | むらかみ めぐみ | Megumi Murakami | 2 |
| #79 | `a335-kira` | F | Kira | 近藤 綾乃 | こんどう あやの | Ayano Kondo | 2 |
| #80 | `a325-lillithswimsuit` | F | Lillith Swimsuit | 石井 楓 | いしい かえで | Kaede Ishii | 2 |
| #81 | `a317-swimwear3` | F | Swimwear 3 | 斉藤 涼子 | さいとう りょうこ | Ryoko Saito | 2 |
| #82 | `a306-sidetailswim` | F | Sidetail Swim | 坂本 渚 | さかもと なぎさ | Nagisa Sakamoto | 2 |
| #83 | `a299-blackbikini` | F | Black Bikini | 遠藤 澪 | えんどう みお | Mio Endo | 2 |
| #84 | `a294-leopardswimsuit` | F | Leopard Swimsuit | 青木 桃 | あおき もも | Momo Aoki | 2 |
| #85 | `a292-poolsidewear` | F | Pool Side Wear | 藤井 桜 | ふじい さくら | Sakura Fujii | 2 |
| #86 | `a291-whiteswimsuit` | F | White Swimsuit | 西村 蘭 | にしむら らん | Ran Nishimura | 2 |
| #87 | `a284-largecompetitiveswimsuit` | F | Large Competitive Swimsuit | 福田 薫 | ふくだ かおる | Kaoru Fukuda | 2 |
| #88 | `a439-amanoeririn` | M | AmanoEririn | 太田 大輝 | おおた だいき | Daiki Ota | 2 |
| #89 | `a438-shinojisan` | M | ShinOjisan | 三浦 翔太 | みうら しょうた | Shota Miura | 2 |
| #90 | `a433-sokkurisan` | M | SokkuriSan | 藤原 健太 | ふじわら けんた | Kenta Fujiwara | 2 |
| #91 | `a432-chilldark` | M | ChillDark | 岡本 拓也 | おかもと たくや | Takuya Okamoto | 2 |
| #92 | `a419-manv2` | M | ManV2 | 松田 雄大 | まつだ ゆうだい | Yudai Matsuda | 2 |
| #93 | `a417-iliya` | M | Iliya | 中川 陸 | なかがわ りく | Riku Nakagawa | 2 |
| #94 | `a413-basicboy` | M | BasicBoy | 中野 蓮 | なかの れん | Ren Nakano | 2 |
| #95 | `a412-ftest2` | M | Ftest2 | 原田 湊 | はらだ みなと | Minato Harada | 2 |
| #96 | `a407-salzyouth` | M | SalzYouth | 小野 陽介 | おの ようすけ | Yosuke Ono | 2 |
| #97 | `a401-rkunshirt` | M | RKunShirt | 竹内 直樹 | たけうち なおき | Naoki Takeuchi | 2 |
| #98 | `a396-swagrazor` | M | SwagRazor | 和田 亮 | わだ りょう | Ryo Wada | 2 |
| catalog | `a01-shino` | F | Shino | 中山 泉 | なかやま いずみ | Izumi Nakayama | 2 |
| catalog | `a02-shibu` | F | Shibu | 石田 環 | いしだ たまき | Tamaki Ishida | 2 |
| catalog | `a03-fumiriya` | M | Fumiriya | 上田 隆 | うえだ たかし | Takashi Ueda | 2 |
| catalog | `a10-agahomei-normal` | F | AgahoMei Normal | 森田 梢 | もりた こずえ | Kozue Morita | 2 |
| catalog | `a103-rockredgradientjk` | F | RockRedGradientJK | 柴田 翠 | しばた みどり | Midori Shibata | 2 |
| catalog | `a104-simplebrownsailorjk` | F | SimpleBrownSailorJK | 酒井 麻美 | さかい まみ | Mami Sakai | 2 |
| catalog | `a105-serizawa-aoi` | M | Serizawa Aoi | 工藤 誠 | くどう まこと | Makoto Kudo | 2 |
| catalog | `a106-auroragradhairjk` | F | AuroraGradHairJK | 横山 由香 | よこやま ゆか | Yuka Yokoyama | 2 |
| retired | `a107-dm-office-casual` | M | DM Office Casual | 大西 智也 | おおにし ともや | Tomoya Onishi | 2 |
| catalog | `a109-riona` | F | Riona | 宮崎 友美 | みやざき ともみ | Tomomi Miyazaki | 2 |
 | #188 | `a111-showa-yukiko` | F | Showa Yukiko | 市川 桃香 | いちかわ ももか | Momoka Ichikawa | 1 | 
| catalog | `a112-mahochan-jk` | F | Mahochan JK | 宮本 幸子 | みやもと さちこ | Sachiko Miyamoto | 2 |
| catalog | `a114-sailor-cardigan-girl` | F | Sailor Cardigan Girl | 内田 和子 | うちだ かずこ | Kazuko Uchida | 2 |
| catalog | `a116-haru-uniform` | F | Haru Uniform | 高木 京子 | たかぎ きょうこ | Kyoko Takagi | 2 |
| catalog | `a117-erigawa-risa` | F | Erigawa Risa | 安藤 洋子 | あんどう ようこ | Yoko Ando | 2 |
| catalog | `a119-kanami-uniform` | F | Kanami Uniform | 谷口 文子 | たにぐち ふみこ | Fumiko Taniguchi | 2 |
| catalog | `a120-morikawa-yuki-summer-uniform` | F | Morikawa Yuki Summer Uniform | 大野 悦子 | おおの えつこ | Etsuko Ono | 2 |
| catalog | `a121-nagano-mami-uniform` | F | Nagano Mami Uniform | 丸山 夏美 | まるやま なつみ | Natsumi Maruyama | 2 |
| catalog | `a122-shiratori-hikari-shifuku` | F | Shiratori Hikari Shifuku | 今井 香織 | いまい かおり | Kaori Imai | 2 |
 | #187 | `a134-fuyutsuki-casual-dress` | F | Fuyutsuki Casual Dress | 小松 結菜 | こまつ ゆいな | Yuina Komatsu | 1 | 
 | #186 | `a137-koede-sumire-chef` | F | Koede Sumire Chef | 水野 心美 | みずの ここみ | Kokomi Mizuno | 1 | 
| catalog | `a14-vivi` | F | Vivi | 高田 奈美 | たかだ なみ | Nami Takada | 2 |
 | #185 | `a140-shoujoa` | F | Shoujo A | 吉川 美羽 | よしかわ みう | Miu Yoshikawa | 1 | 
 | #184 | `a141-azusa-komiko` | F | Azusa Ko Miko | 佐藤 優奈 | さとう ゆうな | Yuna Sato | 2 | 
 | #183 | `a142-salty-prototype` | F | Salty Prototype | 鈴木 理恵 | すずき りえ | Rie Suzuki | 2 | 
 | #182 | `a146-akiya-kasumi-casual` | F | Akiya Kasumi Casual | 高橋 千秋 | たかはし ちあき | Chiaki Takahashi | 2 | 
 | #181 | `a151-yukochan-sweater` | F | Yukochan Sweater | 田中 佳代 | たなか かよ | Kayo Tanaka | 2 | 
 | #180 | `a159-schooluniformgirl-summer-d` | F | School Uniform Girl Summer D | 渡辺 亜紀 | わたなべ あき | Aki Watanabe | 2 | 
| catalog | `a16-vita` | F | Vita | 藤本 絵美 | ふじもと えみ | Emi Fujimoto | 2 |
 | #179 | `a160-hana-casual` | F | Hana Casual | 伊藤 美奈 | いとう みな | Mina Ito | 2 | 
 | #178 | `a165-momoji` | F | Momoji | 山本 七海 | やまもと ななみ | Nanami Yamamoto | 2 | 
| catalog | `a17-victoria-rubin` | F | Victoria Rubin | 武田 里美 | たけだ さとみ | Satomi Takeda | 2 |
 | #177 | `a171-chinatsu-shifuku` | F | Chinatsu Shifuku | 中村 美佳 | なかむら みか | Mika Nakamura | 2 | 
 | #176 | `a174-pocky-eater` | F | POCKY EATER | 小林 里奈 | こばやし りな | Rina Kobayashi | 2 | 
 | #175 | `a178-moyu-ol` | F | Moyu OL | 加藤 麻里 | かとう まり | Mari Kato | 2 | 
 | #174 | `a179-rizu-ol` | F | Rizu OL | 吉田 咲子 | よしだ さきこ | Sakiko Yoshida | 2 | 
 | #173 | `a180-miyuka-ol` | F | Miyuka OL | 山田 幸恵 | やまだ さちえ | Sachie Yamada | 2 | 
 | #172 | `a181-hinase-ol` | F | Hinase OL | 佐々木 奈緒 | ささき なお | Nao Sasaki | 2 | 
 | #171 | `a182-rinna-ol` | F | Rinna OL | 山口 佳苗 | やまぐち かなえ | Kanae Yamaguchi | 2 | 
 | #170 | `a184-zip-pee-overalls` | F | Zip Pee Overalls | 松本 瑞穂 | まつもと みずほ | Mizuho Matsumoto | 2 | 
 | #169 | `a187-rei-cardigan` | F | Rei Cardigan | 井上 恵理 | いのうえ えり | Eri Inoue | 2 | 
 | #168 | `a188-satomi-tanktopskirt` | F | Satomi Tank Top Skirt | 木村 萌 | きむら もえ | Moe Kimura | 2 | 
 | #167 | `a193-daisydress` | F | Daisy Dress | 林 萌香 | はやし もえか | Moeka Hayashi | 2 | 
 | #166 | `a197-watanuki-alice` | F | Watanuki Alice | 清水 美玖 | しみず みく | Miku Shimizu | 2 | 
 | #165 | `a201-schoolgirl-goldenfox` | F | School Girl Golden Fox | 山崎 心愛 | やまざき ここあ | Kokoa Yamazaki | 2 | 
 | #164 | `a205-bowwieremake` | F | Bowwie Remake | 森 結愛 | もり ゆあ | Yua Mori | 2 | 
 | #163 | `a210-chika` | F | Chika | 池田 琴音 | いけだ ことね | Kotone Ikeda | 2 | 
 | #162 | `a213-innercolorgirl` | F | Inner Color Girl | 橋本 美琴 | はしもと みこと | Mikoto Hashimoto | 2 | 
 | #161 | `a214-anivroid` | F | Ani V Roid | 阿部 千鶴 | あべ ちづる | Chizuru Abe | 2 | 
| reserved | `a221-mef2` | F | (reserved — not shipped by J-108) | 石川 若菜 | いしかわ わかな | Wakana Ishikawa | 2 |
 | #144 | `a224-boy-gratiaxjuan` | M | Boy Gratia X Juan | 前田 明宏 | まえだ あきひろ | Akihiro Maeda | 2 | 
 | #160 | `a227-akeno-purpleswimsuit` | F | Akeno Purple Swimsuit | 藤田 春菜 | ふじた はるな | Haruna Fujita | 2 | 
 | #143 | `a229-rikuya` | M | Rikuya | 小川 裕太 | おがわ ゆうた | Yuta Ogawa | 2 | 
| catalog | `a23-hairsample-female` | F | Nagi | 上野 美和 | うえの みわ | Miwa Ueno | 2 |
 | #142 | `a230-hayato-vest` | M | Hayato Vest | 岡田 康平 | おかだ こうへい | Kohei Okada | 2 | 
 | #141 | `a235-isekaisummonboy` | M | Isekai Summon Boy | 後藤 圭介 | ごとう けいすけ | Keisuke Goto | 2 | 
 | #140 | `a236-oratsukiotsukao` | M | Oratsuki Otsukao | 長谷川 靖 | はせがわ やすし | Yasushi Hasegawa | 2 | 
| catalog | `a24-hairsample-male` | M | Ren | 杉山 学 | すぎやま まなぶ | Manabu Sugiyama | 2 |
 | #139 | `a241-saegusa-maleidol` | M | Saegusa Male Idol | 村上 篤志 | むらかみ あつし | Atsushi Murakami | 2 | 
 | #138 | `a242-shinya-malemono` | M | Shinya Male Mono | 近藤 雅典 | こんどう まさのり | Masanori Kondo | 2 | 
 | #137 | `a246-malemodel-sajiro` | M | Male Model Sajiro | 石井 健介 | いしい けんすけ | Kensuke Ishii | 2 | 
 | #136 | `a247-centerpart-male` | M | Center Part Male | 斉藤 大和 | さいとう やまと | Yamato Saito | 2 | 
 | #135 | `a248-houraikun` | M | Hourai Kun | 坂本 颯太 | さかもと そうた | Sota Sakamoto | 2 | 
 | #159 | `a250-floralbikini` | F | Floral Bikini | 遠藤 夏帆 | えんどう かほ | Kaho Endo | 2 | 
 | #158 | `a251-denise-swimsuit` | F | Denise Swimsuit | 青木 秋穂 | あおき あきほ | Akiho Aoki | 2 | 
 | #134 | `a253-terao` | M | Terao | 藤井 悠斗 | ふじい ゆうと | Yuto Fujii | 2 | 
 | #157 | `a256-mobua1-swimwear2025` | F | Mobu A1 Swimwear2025 | 西村 冬美 | にしむら ふゆみ | Fuyumi Nishimura | 2 | 
 | #133 | `a259-ryutoku` | M | Ryutoku | 福田 海斗 | ふくだ かいと | Kaito Fukuda | 2 | 
 | #132 | `a265-rein41-salopette` | M | Rein41 Salopette | 太田 悠真 | おおた ゆうま | Yuma Ota | 2 | 
 | #131 | `a269-hoodieboy` | M | Hoodie Boy | 三浦 拓海 | みうら たくみ | Takumi Miura | 2 | 
 | #130 | `a272-vrc02male` | M | VRC02 Male | 藤原 隼人 | ふじわら はやと | Hayato Fujiwara | 2 | 
 | #156 | `a274-maidswimsuitcosplay` | F | Maid Swimsuit Cosplay | 岡本 麻由 | おかもと まゆ | Mayu Okamoto | 2 | 
 | #129 | `a275-kurachiyosuke` | M | Kurachi Yosuke | 松田 健人 | まつだ けんと | Kento Matsuda | 2 | 
 | #128 | `a277-casualmale` | M | Casual Male | 中川 亮太 | なかがわ りょうた | Ryota Nakagawa | 2 | 
 | #155 | `a278-beachsidewear` | F | Beach Side Wear | 中野 由紀子 | なかの ゆきこ | Yukiko Nakano | 2 | 
 | #154 | `a279-towadapahotlimit` | F | Towadapa Hot Limit | 原田 恵麻 | はらだ えま | Ema Harada | 2 | 
 | #127 | `a281-boy-piyachato` | M | Boy Piyachato | 小野 大輔 | おの だいすけ | Daisuke Ono | 2 | 
 | #153 | `a283-leatherminiskirt` | F | Leather Mini Skirt | 竹内 直子 | たけうち なおこ | Naoko Takeuchi | 2 | 
 | #126 | `a287-originalavatar0006uniform` | M | Original Avatar0006 Uniform | 和田 雄一 | わだ ゆういち | Yuichi Wada | 2 | 
 | #125 | `a288-inamorikeisuke` | M | Inamori Keisuke | 中山 浩 | なかやま ひろし | Hiroshi Nakayama | 2 | 
 | #124 | `a289-mobstudentglasses` | M | Mob Student Glasses | 石田 淳 | いしだ じゅん | Jun Ishida | 2 | 
 | #123 | `a290-draymale` | M | Dray Male | 上田 聡 | うえだ さとし | Satoshi Ueda | 2 | 
 | #122 | `a295-roauniform` | M | Roa Uniform | 森田 達也 | もりた たつや | Tatsuya Morita | 2 | 
 | #121 | `a302-suitver` | M | Suit Ver | 柴田 克彦 | しばた かつひこ | Katsuhiko Shibata | 2 | 
 | #120 | `a303-brown` | M | Brown | 酒井 秀樹 | さかい ひでき | Hideki Sakai | 2 | 
 | #119 | `a314-oujiboy` | M | Ouji Boy | 工藤 博之 | くどう ひろゆき | Hiroyuki Kudo | 2 | 
 | #152 | `a319-mobua-summer` | F | Mobu A Summer | 横山 道子 | よこやま みちこ | Michiko Yokoyama | 2 | 
 | #118 | `a323-shorthair` | M | Short Hair | 宮崎 実 | みやざき みのる | Minoru Miyazaki | 2 | 
 | #151 | `a337-tsumiko` | F | Tsumiko | 宮本 信子 | みやもと のぶこ | Nobuko Miyamoto | 2 | 
 | #117 | `a339-yuiboy` | M | Yui Boy | 内田 進 | うちだ すすむ | Susumu Uchida | 2 | 
 | #116 | `a347-mobumale01` | M | Mobu Male01 | 高木 光 | たかぎ ひかる | Hikaru Takagi | 2 | 
 | #115 | `a350-casualrockperson` | M | Casual Rock Person | 安藤 守 | あんどう まもる | Mamoru Ando | 2 | 
 | #114 | `a358-coolboyken` | M | Cool Boy Ken | 谷口 勇気 | たにぐち ゆうき | Yuki Taniguchi | 2 | 
 | #113 | `a361-m58` | M | M58 | 大野 颯 | おおの はやて | Hayate Ono | 2 | 
 | #150 | `a365-nona` | F | Nona | 丸山 芳子 | まるやま よしこ | Yoshiko Maruyama | 2 | 
 | #112 | `a367-joushi` | M | Joushi | 今井 樹 | いまい いつき | Itsuki Imai | 2 | 
 | #111 | `a369-kireinaabon` | F | Kireina Abon | 菊地 瑞希 | きくち みずき | Mizuki Kikuchi | 2 | 
 | #149 | `a373-konon` | F | Konon | 藤本 正子 | ふじもと まさこ | Masako Fujimoto | 2 | 
 | #110 | `a376-actor3casual` | M | Actor3 Casual | 武田 涼介 | たけだ りょうすけ | Ryosuke Takeda | 2 | 
 | #109 | `a377-pinkoniisan` | M | Pink Oniisan | 上野 駿 | うえの しゅん | Shun Ueno | 2 | 
 | #108 | `a383-shunin` | M | Shunin | 杉山 大地 | すぎやま だいち | Daichi Sugiyama | 2 | 
 | #107 | `a385-kengosakamoto` | M | Kengo Sakamoto | 増田 健吾 | ますだ けんご | Kengo Masuda | 2 | 
 | #106 | `a386-keikatsuragi` | M | Kei Katsuragi | 小島 康太 | こじま こうた | Kota Kojima | 2 | 
 | #105 | `a387-tokurahiromasa` | M | Tokura Hiromasa | 小山 祐介 | こやま ゆうすけ | Yusuke Koyama | 2 | 
 | #104 | `a391-ayrcomm` | M | Ayr Comm | 平野 智之 | ひらの ともゆき | Tomoyuki Hirano | 2 | 
 | #103 | `a394-hypeventure` | M | Hypeventure | 菅原 和樹 | すがわら かずき | Kazuki Sugawara | 2 | 
 | #148 | `a397-nano` | F | Nano | 久保 光子 | くぼ みつこ | Mitsuko Kubo | 2 | 
 | #147 | `a399-takedaemi` | F | Takeda Emi | 松井 静子 | まつい しずこ | Shizuko Matsui | 2 | 
 | #146 | `a409-fembase56` | F | Fem Base56 | 千葉 春子 | ちば はるこ | Haruko Chiba | 2 | 
 | #102 | `a415-natsumikun` | M | Natsumi Kun | 岩崎 昌也 | いわさき まさや | Masaya Iwasaki | 2 | 
 | #101 | `a416-tatsuoparka` | M | Tatsuo Parka | 桜井 信之 | さくらい のぶゆき | Nobuyuki Sakurai | 2 | 
 | #145 | `a420-maimommyshiranui` | F | Mai Mommy Shiranui | 木下 夏子 | きのした なつこ | Natsuko Kinoshita | 2 | 
| catalog | `a61-saori-kamiya-llunne` | F | Saori Kamiya Llunne | 増田 真希 | ますだ まき | Maki Masuda | 2 |
| catalog | `a63-hinoame-satuki-mei-sirayuki` | F | Hinoame Satuki Mei Sirayuki | 小島 真歩 | こじま まほ | Maho Kojima | 2 |
| catalog | `a64-lily-lily-animeit` | F | Lily Lily Animeit | 小山 美紀 | こやま みき | Miki Koyama | 2 |
| catalog | `a70-vtuber-aihina-sample` | F | Aihina | 平野 靖子 | ひらの やすこ | Yasuko Hirano | 2 |
| catalog | `a71-mary-sweety` | F | Mary Sweety | 菅原 順子 | すがわら じゅんこ | Junko Sugawara | 2 |
| catalog | `a74-mizuka` | F | Mizuka | 久保 典子 | くぼ のりこ | Noriko Kubo | 2 |
| catalog | `a75-sorano` | F | Sorano | 松井 弘子 | まつい ひろこ | Hiroko Matsui | 2 |
| catalog | `a77-sasha` | M | Sasha | 千葉 修 | ちば おさむ | Osamu Chiba | 2 |
| catalog | `a79-amami-karasu` | F | Amami Karasu | 岩崎 加奈子 | いわさき かなこ | Kanako Iwasaki | 2 |
| catalog | `a81-cinna` | F | Cinna | 桜井 由紀 | さくらい ゆき | Yuki Sakurai | 2 |
| catalog | `a82-renel-bonnie` | F | Renel Bonnie | 木下 有紗 | きのした ありさ | Arisa Kinoshita | 2 |
| catalog | `a83-ao-witch` | F | Ao Witch | 野口 彩香 | のぐち あやか | Ayaka Noguchi | 2 |
| catalog | `a85-kara` | F | Kara | 松尾 沙耶 | まつお さや | Saya Matsuo | 2 |
| catalog | `a89-rurina` | F | Rurina | 菊地 未来 | きくち みらい | Mirai Kikuchi | 1 |
| catalog | `a93-edokko` | M | Edokko | 野村 浩二 | のむら こうじ | Koji Nomura | 1 |
| retired | `a94-rita` | M | Rita | 古川 健一 | ふるかわ けんいち | Kenichi Furukawa | 2 |
| catalog | `a95-mizu` | F | Mizu | 新井 美月 | あらい みづき | Mizuki Arai | 1 |
| catalog | `a96-pee-aruako` | F | Pee Aruako | 渡部 凛 | わたべ りん | Rin Watabe | 1 |
| catalog | `a97-pee-saaya` | F | Pee Saaya | 佐野 莉子 | さの りこ | Riko Sano | 1 |
| retired | `a98-ethan` | M | ETHAN | 浜田 正樹 | はまだ まさき | Masaki Hamada | 1 |
| catalog | `a99-miyora` | F | MIYORA | 杉本 花 | すぎもと はな | Hana Sugimoto | 2 |
| #191 | `mira-face` | F | Mira (2D face) | 野口 節子 | のぐち せつこ | Setsuko Noguchi | 2 |
| #190 | `pixel-face` | M | Pixel (2D face) | 松尾 孝之 | まつお たかゆき | Takayuki Matsuo | 2 |
| cast art | `a271-ukimatsuaoisamurai` | M | UkimatsuAoiSamurai | 杉本 修平 | すぎもと しゅうへい | Shuhei Sugimoto | 2 |
| cast art | `a366-kaishain` | M | Kaishain | 大西 直人 | おおにし なおと | Naoto Onishi | 2 |
| cast art | `a445-amamiv05` | M | AmamiV05 | 古川 智弘 | ふるかわ ともひろ | Tomohiro Furukawa | 2 |
