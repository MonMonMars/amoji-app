# OWNER_STATUS — 現時真實狀態（2026-12-07 21:33 HKT）

**一句話：** live 同 `main` 係同一個版本（`r2026-12-07.378` / `e9f40e1d`），但**手機確認數 = 0**；另有 **42 條分支未合併**，全部卡在同一件手續：`gh auth login`。

## 核實數字（raw）

| 項目 | 數值 |
|---|---|
| Live revision（`revision.txt`） | `r2026-12-07.378` |
| `origin/main` | `e9f40e1d` · revision.txt `r2026-12-07.378`（同 live） |
| Cursor 分支總數 | 55（已合併 13 · **未合併 42**） |
| Ledger 行 | 44：done 7 · shipped/awaiting phone 26 · in progress 5 · open 4 · blocked 1 · superseded 1 |
| 已填 `ROW: … DEVICE: …` 手機報告 | **0** |
| `gh` 登入 | **未登入** → 開不到 PR、合併不到任何分支 |

**邊份文件為準：** 每一項請求嘅狀態以 `docs/OWNER_JOB_LEDGER.md` 為準；規則以 `docs/USER_PRODUCT_BIBLE.md` 為準（rule 5：merged ≠ done）。文件開頭嘅版本號只係舊快照，一律以 live `revision.txt` 為準。Bible 舊「Done」表只代表「已合併」，唔係手機接受。

---

## 1. DONE（已上 `main`、live 有、核實過）

產品行為**零項**有手機確認。以下 7 項係流程／文件／基建，按 rule 5 嘅 docs-only 例外可以叫 done。

| 項目 | 證據 | 上線版本 | 手機確認 |
|---|---|---|---|
| 版本印記三處同步（.364 發佈） | `786f2d62`（保護 main 前直接推送） | `r2026-12-02.364` | 不適用（非產品行為） |
| 建立 `OWNER_JOB_LEDGER` + 修訂 Bible | `bd6b54ff` 等 2026-12-05 文件提交 | 文件變更 | 不適用 |
| 給業主 iPhone demo link | 早期提交（J-012） | 已包含 | 不適用 |
| Handoff pack 打包 | `docs/HANDOFF_*`（J-017） | 已包含 | 不適用 |
| 保護 `main`，禁止直接推送 | #683 · `dfae1d17` | live `.378` 已包含 | 不適用 |
| 修正 service worker 舊 bundle（frozen revision marker） | #697 · `515da6e3` | live `.378` 已包含 | 不適用 |
| 修好 Pages 紅燈（#712/#713 合併後） | #714 · `17d9057b` | `r2026-12-05.370` | 不適用 |

---

## 2. OUTSTANDING（已推、未合併，或已合併但未經手機確認）

### 2A. 已上 `main`／live，等手機確認（26 項）

全部 26 項喺 `PHONE_SMOKE.md` **都未有** `ROW: … DEVICE: …`。呢 26 項就係「你覺得冇改過」嘅主體：改動確實上咗 live，但未經你部電話證實。

| Ledger | 項目 | 尚欠 |
|---|---|---|
| J-001 | 89 個角色卡上 `/cast` | 手機確認 |
| J-002 | 還原 12 張插畫卡 | 手機確認 |
| J-004 | 九個你揀嘅 pose／dance | 手機確認 |
| J-006 | 你加嘅 3D 模型要見到做角色 | 手機確認 |
| J-007 | 一指旋轉、兩指平移 | 手機確認 |
| J-013 | 左邊 idle、右邊 poke，唔遮住佢 | 手機確認 |
| J-014 | poke 方向同 poke 語音 | 手機確認 |
| J-015 | 睇星星 close-up | 手機確認 |
| J-019 | Idle 貼地定浮空 | 手機答 planted / floating |
| J-020 | 統一 cast 打光 | 手機確認 |
| J-021 | 你揀嘅歌唔可以消失 | 手機確認 |
| J-023 | Chat 歷史文字唔好貼住背景 | 手機確認 |
| J-025 | Chat 房 pose 按鈕 | 手機確認 |
| J-026 | BGM 再細聲（barely audible） | 手機確認 |
| J-031 | 左邊 idle rail 25 格（8/9 保留） | 手機確認 |
| J-033 | 網絡內容先摘要、永不直讀 | 手機確認 |
| J-034 | 新聞摘要 4–5 句 | 手機確認 |
| J-035 | 右邊 poke rail 留 2/6/7 + 新聲 | 手機確認 |
| J-036 | 篤身體一定答 chip 2（oh） | 手機確認 |
| J-038 | Poke rail 第二輪：刪 9、修 10/11、加 12–15 | 手機確認 |
| J-039 | Poke 聲 2 唔再遲（preload） | 手機確認 |
| J-040 | 還原舊 9/10（現排在 10/11） | 手機確認（另有一個小選擇見 §3） |
| J-041 | Mic 單一 state machine + Chrome 被封時教你開 | 手機確認；Chrome 網站權限要你自己開 |
| J-042 | Poke rail 第三輪：加 16（um）／17（wow） | 手機確認 |
| J-043 | Poke 先講、然後原本句子續講，不重疊 | 手機確認 |
| J-044 | 新聞只講今日（香港），冇就一句 `今日暫時未有新聞。` | 手機確認 |

### 2B. 分支未合併（42 條）

**全部同一個原因：`gh` 未登入，開不到 PR。** 解鎖方法全部一樣：你執行 `gh auth login`（或授權一個已登入嘅帳戶），之後由 agent 開 PR、CI 綠、合併、bump revision、等 Pages。

#### 2B-1. 現行工作（18 條）

| 分支 | tip | 內容（一句） | Ledger | 解鎖 |
|---|---|---|---|---|
| `cursor/owner-batch-0340-0eac` | `87b07d50` | 整合批：音樂 rail、poke round 4、天氣先講地點、廣東話女聲、胸部彈跳、phrase rail 滾輪、poke 節奏；revision `.379` | J-045…J-051（全部 in progress） | `gh auth login` → 開一個 PR |
| `cursor/bgm-louder-balance-0340-0eac` | `0583aed6` | 預設 BGM 減 5.2 dB，講話時再 duck 12 dB | J-026／J-016 | 同上；要先決定同 J-026 已上線版本點併 |
| `cursor/mic-truth-0340-0eac` | `1f6caaad` | Chat mic 收成一個 state machine（#712 之後嘅 2 個 commit 未上） | J-008／J-041 | 同上 |
| `cursor/silence-off-chat-0340-0eac` | `56418573` | 離開 chat／開 Settings 時靜晒所有輸出 | J-030 | 同上 |
| `cursor/news-summary-not-scrape-0340-0eac` | `104b4396` | 一條新鮮摘要新聞，唔要 feed chrome、唔重複 | J-009／J-033 | 同上；先確認同 #701/#702 嘅重複 |
| `cursor/owner-songs-authoritative-0340-0eac` | `5f588787` | 你 commit 咗嘅歌同 listen 選擇係最終權威 | J-021／J-045 | 同上 |
| `cursor/chat-rails-honor-owner-0340-0eac` | `79756615` | 左 rail 尊重你嘅 idle 選擇；7 個 poke chip 7 把唔同聲 | J-013／J-035 | 同上 |
| `cursor/chat-rails-idle-poke-0340-0eac` | `c1b2a699` | Idle + poke rail 放側邊，移走遮住佢嘅 sheet | J-013 | 同上；大機會已被合併版取代，合併前要對 |
| `cursor/mouse-wheel-cards-0340-0eac` | `4e02ec3b` | Select 畫面用滑鼠滾輪轉卡（PC 先行） | 新增（未開 row） | 同上 |
| `cursor/chest-spring-0340-0eac` | `2b852cd1` | 胸部彈跳更大、唔會向後 park（已入 batch） | J-046→J-049 | 經 batch |
| `cursor/live-info-0340-0eac` | `210de9fa` | 天氣先講地名；新聞只講今日（已入 batch） | J-045→J-047 | 經 batch |
| `cursor/music-rail-0340-0eac` | `f6eeefb6` | 一條有編號嘅音樂 rail + 老實歌名（已入 batch） | J-045 | 經 batch |
| `cursor/poke-rail-0340-0eac` | `bd300d48` | 刪 poke chip 13、2–12 編號、身體 poke 一定 chip 2（已入 batch） | J-045→J-046 | 經 batch |
| `cursor/phrase-rail-scroll-0340-0eac` | `eaa0b52b` | PC 滾輪可捲 chat 文字框上面嘅 phrase rail（已入 batch） | J-050 | 經 batch |
| `cursor/poke-cadence-0340-0eac` | `63fd4634` | 每 5 次 poke 先講一次，20 秒後重置（已入 batch） | J-051 | 經 batch |
| `cursor/yue-voices-dedupe-0340-0eac` | `115492c3` | 第二把廣東話女聲用佢真正 neural 聲（已入 batch） | J-045→J-048 | 經 batch |
| `cursor/rule16-rewrite-0340-0eac` | `974dbcc5` | Bible rule 16：同一子系統反覆壞就重寫，唔好補幾個禮拜（已入 batch） | 文件 | 經 batch |
| `cursor/gate-fix2-0340-0eac` | `87031ca7` | 純文件：為 #725 已修好嘅 gate 缺陷補 J-052 | J-052（只在分支） | 同上；冇程式改動 |

小提醒：多條分支各自開咗 `J-045`／`J-046`，合併時一定會撞號；呢個要留到 merge 時處理，唔可以事先改寫。

#### 2B-2. 2026-11 舊快照（24 條，冇人等緊）

呢批係舊嘗試或文件快照，唔在 `main`，亦冇任何現行 owner 問題掛住。除非你點名某一個症狀，否則唔應該合併。

| 分支 | tip | 內容 | 處置 |
|---|---|---|---|
| `cursor/canto-one-voice-0340-0eac` | `e4841402` | 廣東話一把女聲（r.330） | 已被 J-048／J-005 方向取代 |
| `cursor/voice-picker-one-button-one-voice-0340-0eac` | `1e93db07` | 一按鈕一聲音嘅 picker | 舊嘗試，J-005 未答 |
| `cursor/voice-trim-3x3-0340-0eac` | `0e3cea6d` | 3×3 聲線修剪 | 舊嘗試 |
| `cursor/zh-female-distinct-0340-0eac` | `37f02e32` | 普通話女聲要唔同（r.349） | 舊嘗試 |
| `cursor/web-search-summary-0340-0eac` | `01b22dcd` | 搜尋先摘要（r.320） | 已被 J-033 摘要規則取代 |
| `cursor/starview-closeup-0340-0eac` | `c27e16da` | 開場近鏡 + 觀星 close-up（r.345） | J-015 舊嘗試 |
| `cursor/starview-realsky-0340-0eac` | `9dda327c` | 星空 z-index 修正 | J-015 舊嘗試 |
| `cursor/starwatch-game-stage-0340-0eac` | `fdbffa23` | 觀星變遊戲畫面 + 真 quit（r.347） | J-015 舊嘗試 |
| `cursor/starwatch-stage-layers-0340-0eac` | `66d2e509` | 星空唔好遮住佢 close-up（r.350） | J-015 舊嘗試 |
| `cursor/soft-face-tenmin-class-0340-0eac` | `1398997f` | Mira 柔臉 + TTS class（r.323） | 舊嘗試 |
| `cursor/music-motion-ghost-0340-0eac` | `2b8508d5` | 停止音樂／唱歌 ghost 手腕自轉（r.339） | 舊修正，未合併 |
| `cursor/hand-drag-sfx-only-0340-0eac` | `45133104` | 拖手只出手 Foley（r.316） | 舊嘗試 |
| `cursor/volume-sliders-settings-0340-0eac` | `b8bf9b7e` | Settings 音量滑桿（r.318） | 舊嘗試 |
| `cursor/poke-round2-0340-0eac` | `e4e32354` | Poke rail 第二輪 | J-038 已經由其他 PR 上咗，重複 |
| `cursor/rev-368-poke-0340-0eac` | `87a7e616` | Revision .368 文件 | 已被 .378 取代 |
| `cursor/idle-cadence-countdown-0340-0eac` | `4b9e3eb2` | 只改測試 timeout | 唔影響產品 |
| `cursor/pc-middle-drag-camera-0340-0eac` | `d123bfd2` | 桌面中鍵拖曳 orbit（WIP） | 保存快照，唔可照合併（rule 4） |
| `cursor/cosyvoice-tts-spike-5cc1` | `c3eada9e` | 可選 CosyVoice hop，預設關 | Bible Hold：Spike #20 |
| `cursor/handoff-2026-12-02-0340-0eac` | `629979dd` | 2026-12-02 handoff pack | 文件快照，過時 |
| `cursor/handoff-prompt-0340-0eac` | `4ce50154` | Handoff prompt | 文件快照，過時 |
| `cursor/handoff-refresh-0340-0eac` | `4e8eb7da` | 重寫所有狀態／handoff 文件 | 文件快照，過時 |
| `cursor/handoff-serial-stable-0340-0eac` | `7860fc7e` | 令狀態橫額唔寫死 tip SHA | 文件快照，過時 |
| `cursor/phone-smoke-stargaze-0340-0eac` | `e5548da3` | 觀星／距離嘅 phone smoke 行 | 文件快照，過時 |
| `cursor/sky-licence-verified-0340-0eac` | `6cd922a3` | d3-celestial 授權已核實 BSD-3 | 文件快照 |

---

## 3. TO DO（要你決定，或者未開始）

| 項目 | 狀態 | 需要誰 | 下一步 |
|---|---|---|---|
| 開返 `gh` 登入 | **最大阻塞** | 你 | 執行 `gh auth login`；呢一步一次過解鎖 42 條分支 |
| J-022 串流音樂（YouTube／Spotify） | blocked | 你 | 揀：接受「歌播但角色唔跳／唔對嘴」，定係留 CORS 檔案？未答唔會實作 |
| J-005 廣東話女聲數目 | in progress | 你 | 你要一把定兩把？兩把要真係唔同人（J-048 分支方向）；你之前叫「重複就刪」 |
| J-040 舊 9/10 排位 | 等回覆 | 你 | 現排在 10/11（8=Street、9=ShowOff 冇搬）；要唔要換到正 9/10？ |
| J-003 卡 30–38 用插畫 render | open | Agent | 九張圖其實已經在 `apps/web/public/thumbs/bighead/`；要改卡去用佢，39–42 要核對 |
| J-016 女聲平板／機械 | open | Agent＋你 | 量度＋改 emotion contour；或者你話「接受現狀」 |
| J-008／J-041／J-028／J-030 Mic 鏈 | in progress | 你＋Agent | 程式在 main（#720 等）；你部 Chrome 網站權限被封，要你自己開；開完再報 `ROW: … DEVICE: …` |
| J-024／J-029 Poke 聲暫時收起 | open | 你 | 等 mic 確認先放返出嚟（單一可逆 flag，冇刪聲） |
| J-009 新聞摘要 | in progress | 你 | 程式（J-033／J-034／J-044）已上 live；只欠手機確認 |
| 手機 smoke 一輪 | 未開始 | 你 | 開 `docs/PHONE_SMOKE.md`，逐段報 `ROW: … DEVICE: …`；現時 0 筆 |

---

## 本次更正（2026-12-07）

- `docs/PHONE_SMOKE.md`、`docs/AGENT_SMOKE.md` 嘅版本橫額寫住 live `r2026-12-01.352`，實際 live 係 `r2026-12-07.378`；已改正為 `.378`。
- `docs/USER_PRODUCT_BIBLE.md` 嘅 `Done` 表停在 r282（2026-11-22），已按原風格**只新增** r282 之後真正合併嘅行，冇改舊行、冇把舊行當「已接受」。
- `docs/OWNER_JOB_LEDGER.md` **冇改**（append-only；`J-045`／`J-046` 撞號留待合併時處理）。
- 未能核實：任何手機確認（0 筆）；`gh` 登入狀態只在本機確認過。
