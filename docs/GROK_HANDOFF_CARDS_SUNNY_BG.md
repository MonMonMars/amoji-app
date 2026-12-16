# Amoji character cards + sunny backgrounds — Grok handoff

Date: 2026-12-01 ~00:41 Asia/Hong_Kong  
From: Momoto (Grok) for the Cursor agent working in `D:\AI app development\amoji-app`  
Do not commit, push, or open a PR unless Mon says go. D: only, never leave files on C:.

## What is already done

Twenty-six new sunny daytime chat backgrounds are in this pack, style-matched to the existing painterly 1920×1080 anime landscapes (meadow / sakura). No people, no text, no watermarks. The first four (beach, lakeside, plaza, sunflower) were delivered earlier; fourteen more were added later the same night, then a zen garden, a beach cove, and a beach-front resort, then five original theme-park sections (entrance, coaster, carousel, castle courtyard, water ride) with no logos or famous-park copies.

| id | file | suggested nameKey | en / yue / zh / ja | fx |
| --- | --- | --- | --- | --- |
| beach | `backgrounds/beach.jpg` | bgBeach | Beach / 海灘 / 海滩 / ビーチ | shimmer |
| lakeside | `backgrounds/lakeside.jpg` | bgLakeside | Lakeside / 湖畔 / 湖畔 / 湖畔 | shimmer |
| plaza | `backgrounds/plaza.jpg` | bgPlaza | Plaza / 廣場 / 广场 / 広場 | shimmer |
| sunflower | `backgrounds/sunflower.jpg` | bgSunflower | Sunflowers / 向日葵 / 向日葵 / ひまわり | shimmer |
| resort | `backgrounds/resort.jpg` | bgResort | Resort / 度假村 / 度假村 / リゾート | shimmer |
| hotel | `backgrounds/hotel.jpg` | bgHotel | Hotel / 酒店 / 酒店 / ホテル | shimmer |
| pool | `backgrounds/pool.jpg` | bgPool | Pool / 泳池 / 泳池 / プール | shimmer |
| infinity | `backgrounds/infinity.jpg` | bgInfinity | Infinity Pool / 無邊泳池 / 无边泳池 / インフィニティプール | shimmer |
| lagoon | `backgrounds/lagoon.jpg` | bgLagoon | Lagoon / 潟湖 / 泻湖 / ラグーン | shimmer |
| forest | `backgrounds/forest.jpg` | bgForest | Forest / 森林 / 森林 / 森 | shimmer |
| yard | `backgrounds/yard.jpg` | bgYard | Yard / 庭院 / 庭院 / 庭 | shimmer |
| ship | `backgrounds/ship.jpg` | bgShip | Ship / 帆船 / 帆船 / ヨット | shimmer |
| cruise | `backgrounds/cruise.jpg` | bgCruise | Cruise / 郵輪 / 邮轮 / クルーズ | shimmer |
| dock | `backgrounds/dock.jpg` | bgDock | Dock / 碼頭 / 码头 / 桟橋 | shimmer |
| school | `backgrounds/school.jpg` | bgSchool | School / 校園 / 校园 / 校庭 | shimmer |
| playground | `backgrounds/playground.jpg` | bgPlayground | Playground / 遊樂場 / 游乐场 / 公園 | shimmer |
| japangarden | `backgrounds/japangarden.jpg` | bgJapanGarden | Japanese Garden / 日本庭園 / 日本庭园 / 日本庭園 | shimmer |
| fuji | `backgrounds/fuji.jpg` | bgFuji | Mount Fuji / 富士山 / 富士山 / 富士山 | shimmer |
| zengarden | `backgrounds/zengarden.jpg` | bgZenGarden | Zen Garden / 禪庭 / 禅庭 / 枯山水 | shimmer |
| beachcove | `backgrounds/beachcove.jpg` | bgBeachCove | Beach Cove / 海灣沙灘 / 海湾沙滩 / 入り江 | shimmer |
| beachresort | `backgrounds/beachresort.jpg` | bgBeachResort | Beach Resort / 海灘度假村 / 海滩度假村 / ビーチリゾート | shimmer |
| parkentrance | `backgrounds/parkentrance.jpg` | bgParkEntrance | Park Entrance / 樂園入口 / 乐园入口 / 園の入口 | shimmer |
| coaster | `backgrounds/coaster.jpg` | bgCoaster | Coaster / 過山車 / 过山车 / コースター | shimmer |
| carousel | `backgrounds/carousel.jpg` | bgCarousel | Carousel / 旋轉木馬 / 旋转木马 / メリーゴーランド | shimmer |
| parkcastle | `backgrounds/parkcastle.jpg` | bgParkCastle | Castle Court / 城堡廣場 / 城堡广场 / お城広場 | shimmer |
| waterride | `backgrounds/waterride.jpg` | bgWaterRide | Water Ride / 漂流河 / 漂流河 / ウォーターライド | shimmer |

All are 1920×1080 RGB JPEG. Install them at:

`apps/web/public/backgrounds/{id}.jpg`

Then add catalog entries in `apps/web/lib/prefs.ts` next to the existing backgrounds (around the `meadow` / `sakura` entries, and the `nameKey` union plus the `bgMeadow` locale strings around lines 156 and 519). Suggested entries:

```ts
{ id: 'beach', nameKey: 'bgBeach', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 40%, #fde68a 100%)', scene: '#0e7490', setting: 'outdoor', image: '/backgrounds/beach.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'lakeside', nameKey: 'bgLakeside', css: 'linear-gradient(180deg, #7dd3fc 0%, #38bdf8 45%, #166534 100%)', scene: '#164e63', setting: 'outdoor', image: '/backgrounds/lakeside.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'plaza', nameKey: 'bgPlaza', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 55%, #ca8a04 100%)', scene: '#365314', setting: 'outdoor', image: '/backgrounds/plaza.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'sunflower', nameKey: 'bgSunflower', css: 'linear-gradient(180deg, #38bdf8 0%, #facc15 55%, #166534 100%)', scene: '#365314', setting: 'outdoor', image: '/backgrounds/sunflower.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'resort', nameKey: 'bgResort', css: 'linear-gradient(180deg, #38bdf8 0%, #2dd4bf 45%, #fde68a 100%)', scene: '#0f766e', setting: 'outdoor', image: '/backgrounds/resort.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'hotel', nameKey: 'bgHotel', css: 'linear-gradient(180deg, #7dd3fc 0%, #e7e5e4 50%, #a8a29e 100%)', scene: '#44403c', setting: 'outdoor', image: '/backgrounds/hotel.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'pool', nameKey: 'bgPool', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 50%, #155e75 100%)', scene: '#0e7490', setting: 'outdoor', image: '/backgrounds/pool.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'infinity', nameKey: 'bgInfinity', css: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 50%, #0c4a6e 100%)', scene: '#0c4a6e', setting: 'outdoor', image: '/backgrounds/infinity.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'lagoon', nameKey: 'bgLagoon', css: 'linear-gradient(180deg, #38bdf8 0%, #2dd4bf 45%, #115e59 100%)', scene: '#134e4a', setting: 'outdoor', image: '/backgrounds/lagoon.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'forest', nameKey: 'bgForest', css: 'linear-gradient(180deg, #86efac 0%, #22c55e 45%, #14532d 100%)', scene: '#14532d', setting: 'outdoor', image: '/backgrounds/forest.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'yard', nameKey: 'bgYard', css: 'linear-gradient(180deg, #7dd3fc 0%, #86efac 50%, #166534 100%)', scene: '#3f6212', setting: 'outdoor', image: '/backgrounds/yard.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'ship', nameKey: 'bgShip', css: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 45%, #1e3a8a 100%)', scene: '#1e3a8a', setting: 'outdoor', image: '/backgrounds/ship.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'cruise', nameKey: 'bgCruise', css: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 50%, #1d4ed8 100%)', scene: '#1e40af', setting: 'outdoor', image: '/backgrounds/cruise.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'dock', nameKey: 'bgDock', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #0369a1 100%)', scene: '#0e7490', setting: 'outdoor', image: '/backgrounds/dock.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'school', nameKey: 'bgSchool', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 45%, #d6b370 100%)', scene: '#a16207', setting: 'outdoor', image: '/backgrounds/school.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'playground', nameKey: 'bgPlayground', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 50%, #4d7c0f 100%)', scene: '#3f6212', setting: 'outdoor', image: '/backgrounds/playground.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'japangarden', nameKey: 'bgJapanGarden', css: 'linear-gradient(180deg, #38bdf8 0%, #5eead4 45%, #166534 100%)', scene: '#115e59', setting: 'outdoor', image: '/backgrounds/japangarden.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'fuji', nameKey: 'bgFuji', css: 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 40%, #166534 100%)', scene: '#164e63', setting: 'outdoor', image: '/backgrounds/fuji.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'zengarden', nameKey: 'bgZenGarden', css: 'linear-gradient(180deg, #7dd3fc 0%, #e7e5e4 50%, #166534 100%)', scene: '#57534e', setting: 'outdoor', image: '/backgrounds/zengarden.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'beachcove', nameKey: 'bgBeachCove', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #fde68a 100%)', scene: '#0e7490', setting: 'outdoor', image: '/backgrounds/beachcove.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'beachresort', nameKey: 'bgBeachResort', css: 'linear-gradient(180deg, #38bdf8 0%, #2dd4bf 45%, #fde68a 100%)', scene: '#0f766e', setting: 'outdoor', image: '/backgrounds/beachresort.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'parkentrance', nameKey: 'bgParkEntrance', css: 'linear-gradient(180deg, #38bdf8 0%, #f9a8d4 50%, #fde68a 100%)', scene: '#9d174d', setting: 'outdoor', image: '/backgrounds/parkentrance.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'coaster', nameKey: 'bgCoaster', css: 'linear-gradient(180deg, #38bdf8 0%, #60a5fa 45%, #f97316 100%)', scene: '#1d4ed8', setting: 'outdoor', image: '/backgrounds/coaster.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'carousel', nameKey: 'bgCarousel', css: 'linear-gradient(180deg, #38bdf8 0%, #fde68a 50%, #86efac 100%)', scene: '#a16207', setting: 'outdoor', image: '/backgrounds/carousel.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'parkcastle', nameKey: 'bgParkCastle', css: 'linear-gradient(180deg, #38bdf8 0%, #c4b5fd 45%, #86efac 100%)', scene: '#6d28d9', setting: 'outdoor', image: '/backgrounds/parkcastle.jpg', fx: 'shimmer', kidSafe: true },
{ id: 'waterride', nameKey: 'bgWaterRide', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #166534 100%)', scene: '#0e7490', setting: 'outdoor', image: '/backgrounds/waterride.jpg', fx: 'shimmer', kidSafe: true },
```

```ts
bgBeach: { en: 'Beach', yue: '海灘', zh: '海滩', ja: 'ビーチ' },
bgLakeside: { en: 'Lakeside', yue: '湖畔', zh: '湖畔', ja: '湖畔' },
bgPlaza: { en: 'Plaza', yue: '廣場', zh: '广场', ja: '広場' },
bgSunflower: { en: 'Sunflowers', yue: '向日葵', zh: '向日葵', ja: 'ひまわり' },
bgResort: { en: 'Resort', yue: '度假村', zh: '度假村', ja: 'リゾート' },
bgHotel: { en: 'Hotel', yue: '酒店', zh: '酒店', ja: 'ホテル' },
bgPool: { en: 'Pool', yue: '泳池', zh: '泳池', ja: 'プール' },
bgInfinity: { en: 'Infinity Pool', yue: '無邊泳池', zh: '无边泳池', ja: 'インフィニティプール' },
bgLagoon: { en: 'Lagoon', yue: '潟湖', zh: '泻湖', ja: 'ラグーン' },
bgForest: { en: 'Forest', yue: '森林', zh: '森林', ja: '森' },
bgYard: { en: 'Yard', yue: '庭院', zh: '庭院', ja: '庭' },
bgShip: { en: 'Ship', yue: '帆船', zh: '帆船', ja: 'ヨット' },
bgCruise: { en: 'Cruise', yue: '郵輪', zh: '邮轮', ja: 'クルーズ' },
bgDock: { en: 'Dock', yue: '碼頭', zh: '码头', ja: '桟橋' },
bgSchool: { en: 'School', yue: '校園', zh: '校园', ja: '校庭' },
bgPlayground: { en: 'Playground', yue: '遊樂場', zh: '游乐场', ja: '公園' },
bgJapanGarden: { en: 'Japanese Garden', yue: '日本庭園', zh: '日本庭园', ja: '日本庭園' },
bgFuji: { en: 'Mount Fuji', yue: '富士山', zh: '富士山', ja: '富士山' },
bgZenGarden: { en: 'Zen Garden', yue: '禪庭', zh: '禅庭', ja: '枯山水' },
bgBeachCove: { en: 'Beach Cove', yue: '海灣沙灘', zh: '海湾沙滩', ja: '入り江' },
bgBeachResort: { en: 'Beach Resort', yue: '海灘度假村', zh: '海滩度假村', ja: 'ビーチリゾート' },
bgParkEntrance: { en: 'Park Entrance', yue: '樂園入口', zh: '乐园入口', ja: '園の入口' },
bgCoaster: { en: 'Coaster', yue: '過山車', zh: '过山车', ja: 'コースター' },
bgCarousel: { en: 'Carousel', yue: '旋轉木馬', zh: '旋转木马', ja: 'メリーゴーランド' },
bgParkCastle: { en: 'Castle Court', yue: '城堡廣場', zh: '城堡广场', ja: 'お城広場' },
bgWaterRide: { en: 'Water Ride', yue: '漂流河', zh: '漂流河', ja: 'ウォーターライド' },
```

These are chat backgrounds (`prefs.ts` + `public/backgrounds/`), not story-mode GLB scenes.

## Character cards still to make (keep style aligned)

Selection cards are packed front-facing VRM stills:

`apps/web/public/thumbs/bighead/{wantId}_bighead.png`

Style lock (match existing cards such as `a01-shino`, `a109-riona`, `a112` official still):

- Pure black background
- Front-facing, head + shoulders / upper body
- Arms slightly out, same framing as existing bigheads
- No text, no watermark, no UI
- Bake from the local VRM, not a freehand 2D redraw, so the card matches the 3D model

Official want-list PNGs (GitHub release `free-library-want-2026-10-12`) are front-on and hide hair in the back. Mon’s art notes:

| Cast # | want id | Work needed |
| --- | --- | --- |
| 17 | `a74-mizuka` | Remake. She has **two long hair tails**. Also render a **45° side view** while generating so both tails stay visible. Do not crop or style them away. |
| 18 | `a75-sorano` | Remake. She has a **ponytail** — put it back; it is missing from the front-on still. |
| 25 | `a89-rurina` | Remake. She has a **ponytail** — put it back; it is missing from the front-on still. |
| 26 | `a93-edokko` | Include / remake the card (Mon asked for 26 too). Current bighead is a later, much smaller file than the others. |
| 39 | `a112-mahochan-jk` | **New** bighead (VRM exists; no packed bighead yet) |
| 40 | `a114-sailor-cardigan-girl` | New bighead |
| 41 | `a116-haru-uniform` | New bighead |
| 42 | `a117-erigawa-risa` | New bighead |
| 43 | `a119-kanami-uniform` | New bighead |
| 44 | `a120-morikawa-yuki-summer-uniform` | New bighead |
| 45 | `a121-nagano-mami-uniform` | New bighead |
| 46 | `a122-shiratori-hikari-shifuku` | New bighead |
| 47–48 | — | **Not in the live roster.** `CAST_NO` and want VRMs end at 46. Do not invent characters 47–48 unless Mon adds them. |

VRMs: `apps/web/public/models/want\{id}.vrm`  
Add new packed ids to `apps/web/lib/bighead.ts` (`BIGHEAD_IDS`) once the PNGs exist.  
For 17, keep a 45° side-view reference next to the final front card if the tails still disappear in a pure front shot — the select card can be a slightly turned front (about 45°) so both tails read clearly.

## Constraints from Mon

- DeepSeek Flash via OpenRouter is the default; Pro only for a special debug/hard case
- No Higgsfield generations unless Mon explicitly says go
- No Cursor Cloud / pool Flash unless Mon says go
- No commit / push / merge unless Mon says go
- D: only, never C:

Pack root on this PC: `D:\GrokBot_Files\amoji-cards-sunny-bg-2026-12-01\`
