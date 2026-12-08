# OWNER_STATUS — 現時真實狀態（2026-12-08 17:45 HKT）

**一句話：** `origin/main` 係 **`4846f837`**（`apps/web/public/revision.txt` = **`r2026-12-08.384`**），但**手機確認仍然係 0 筆**；`cursor/*` 分支 **72 條，40 條唔係 `main` 嘅 ancestor**（其中幾條嘅內容其實已經 squash 上咗 `main`，見 §3 註）。合併路線：直推 `main` 仍然被 **GH006** 封（§6），而 `gh` 已經登入（`MonMonMars`／`repo` scope），**開 PR 再 merge 係唯一路線**。

> 呢個 page 一日之內要追 5 個 revision（`.380` → `.383` → `.384`）。所有數字都帶核實時間；**`git rev-parse origin/main` 同 ledger 行數永遠係即時真相**，呢份文件只係一個帶時間戳嘅快照。

**Mic 狀態，唔可以講錯：** owner 喺 `.382` 仍然報 iPhone Safari 收唔到音。`.382` 嘅「一個 capture client 揸住部電話」重寫、同 `.383` 嘅 capture-strategy ladder，兩者都係**結構性改動，真機效果 UNVERIFIED**；ledger 亦仍然寫 `J-008 = open`。呢份文件**唔會、亦唔應該**講「mic 已經修好」。

## 核實數字（2026-12-08 17:45 HKT 由 repo 重新計，唔係抄上一版）

| 項目 | 數值 |
|---|---|
| `origin/main` | **`4846f837`** · `apps/web/public/revision.txt` = **`r2026-12-08.384`** |
| live `revision.txt` | 核實時 **`r2026-12-08.383`**。`origin/main` 落 `.384` 之後 Pages 要幾分鐘先追到；**以你部電話個 chip 為準**，live 只會等於或落後 `main` |
| `cursor/*` 分支 | 共 **72**：`main` ancestor **32** · 非 ancestor **40** |
| Ledger 行 | **67 行**：`J-001`…`J-067`，**無重複、無斷號** |
| — `shipped, awaiting phone` | **33** |
| — `in progress` | **21** |
| — `done` | **7** |
| — `open` | **4** |
| — `blocked` | **1** |
| — `superseded by J-013` | **1** |
| 已填真實 `ROW: … DEVICE: …` | **0 筆**（`PHONE_SMOKE.md` 47 個 `ROW:` 全部係 `<model>` 模板） |
| 程式已 live 但未經手機確認 | **49 項** = 33 個 `shipped` 行 **+** 16 個 `in progress` 但程式已在 `main` 嘅行（`J-045`…`J-060`，見 §2B） |

### 得出上面數字嘅 command（可以照跑）

```powershell
git fetch origin
git rev-parse origin/main                                   # 4846f837...
git show origin/main:apps/web/public/revision.txt           # r2026-12-08.384
(Invoke-WebRequest -UseBasicParsing 'https://monmonmars.github.io/amoji-app/revision.txt').Content

# 分支：ancestor of main = 已含喺 main 歷史；其餘 = 非 ancestor
$all    = git branch -r --format='%(refname:short)' | Where-Object { $_ -match '^origin/cursor/' }
$merged = git branch -r --merged origin/main --format='%(refname:short)' | Where-Object { $_ -match '^origin/cursor/' }
"total=$($all.Count) ancestor=$($merged.Count) rest=$($all.Count - $merged.Count)"   # 72 / 32 / 40

# ledger：以每行 `- **Status:**` 為準
$c    = (git show origin/main:docs/OWNER_JOB_LEDGER.md) -join "`n"
$rows = [regex]::Matches($c, '(?ms)^### (J-\d{3})\b.*?(?=^### J-|\z)')
$rows.Count                                                                                 # 67
$rows | ForEach-Object { [regex]::Match($_.Value, '(?m)^- \*\*Status:\*\*\s*(.+)$').Groups[1].Value.Trim() } |
  Group-Object | Sort-Object Count -Descending                                              # 33 / 21 / 7 / 4 / 1 / 1

# 真機行：DEVICE: 後面仍然係 <model> 就唔算
git show origin/main:docs/PHONE_SMOKE.md | Select-String 'DEVICE:' | Where-Object { $_.Line -notmatch '<model>' }   # 0 行
```

**邊份文件為準：** 每項請求嘅狀態以 `docs/OWNER_JOB_LEDGER.md` 每個行嘅 `- **Status:**` 為準；規則以 `docs/USER_PRODUCT_BIBLE.md` 為準（rule 5：merged ≠ done）。ledger 頂部嗰個 “Open at a glance” index **已經過時**（有 `in progress, hidden` 呢類唔喺 status key 嘅字，亦仍然當 `J-045`…`J-051` 未上線），**唔可以當佢係記錄**。

---

## 1. DONE（7 行，全部係文件／流程／基建；產品行為 0 項）

| Ledger | 項目 | 證據 |
|---|---|---|
| J-010 | 版本印記三處同步（`.364` 發佈） | `lib/revision.ts` + `public/revision.txt` + `public/sw.js` |
| J-011 | 建立 `OWNER_JOB_LEDGER` + 修訂 Bible | 2026-12-05 文件提交 |
| J-012 | 給業主 iPhone demo link | 已包含 |
| J-017 | Handoff pack 打包 | 已包含 |
| J-027 | 保護 `main`，禁止直接推送 | branch protection 已開（見 §6；`enforce_admins = true`） |
| J-032 | frozen revision marker 令舊 client 卡喺 stale service-worker bundle | #697 · `515da6e3` |
| J-037 | Pages 紅：收好 #712／#713 嘅 merge，令網站可以 deploy | #714 |

**一張產品卡都唔係 done。** 產品 done 嘅定義係 `docs/PHONE_SMOKE.md` 有一行真機 `ROW: … DEVICE: …`；現時 **0 筆**。merge 幾多次、deploy 幾多次都唔會改變呢點（`AGENTS.md` owner rule）。

---

## 2. SHIPPED, AWAITING PHONE（33 行；全部 0 筆手機確認）

### 2A. 33 個 `shipped, awaiting phone` 行

| Ledger | 項目 | 上線版本 |
|---|---|---|
| J-001 | 89 個角色卡上 `/cast` | 早於 `.378` |
| J-002 | 還原 12 張插畫卡 | 早於 `.378` |
| J-004 | 九個你揀嘅 pose／dance | 早於 `.378` |
| J-006 | 你加嘅 3D 模型要見到做角色 | 早於 `.378` |
| J-007 | 一指旋轉、兩指平移 | 早於 `.378` |
| J-013 | 左邊 idle、右邊 poke，唔遮住佢 | 早於 `.378` |
| J-014 | poke 方向同 poke 語音 | 早於 `.378` |
| J-015 | 睇星星 close-up | 早於 `.378` |
| J-019 | Idle 貼地定浮空 | 早於 `.378` |
| J-020 | 統一 cast 打光 | 早於 `.378` |
| J-021 | 你揀嘅歌唔可以消失 | 早於 `.378` |
| J-023 | Chat 歷史文字唔好貼住背景 | 早於 `.378` |
| J-025 | Chat 房 pose 按鈕 | 早於 `.378` |
| J-026 | BGM 再細聲（barely audible） | 早於 `.378` |
| J-031 | 左邊 idle rail 25 格（8/9 保留） | `.364` 期間 |
| J-033 | 網絡內容先摘要、永不直讀 | 早於 `.378` |
| J-034 | 新聞摘要 4–5 句 | 早於 `.378` |
| J-035 | 右邊 poke rail 留 2/6/7 + 新聲 | `r2026-12-05.368` |
| J-036 | 篤身體一定答 chip 2（oh） | `r2026-12-05.369` |
| J-038 | Poke rail 第二輪：刪 9、修 10/11、加 12–15 | `r2026-12-05.371` |
| J-039 | Poke 聲 2 唔再遲（preload） | `r2026-12-05.372` |
| J-040 | 還原舊 9/10（現排在 10/11） | `r2026-12-05.373` |
| J-041 | Mic 單一 state machine + Chrome 被封時教你開 | `r2026-12-05.374` |
| J-042 | Poke rail 第三輪：加 16（um）／17（wow） | `r2026-12-05.375` |
| J-044 | 新聞只講今日（香港），冇就一句 `今日暫時未有新聞。` | `r2026-12-07.378` |
| J-043 | Poke 先講、然後原本句子續講，不重疊 | `r2026-12-07.376–.377` |
| J-061 | 舊 poke 聲清走（`amoji.pokeVoice.v2`）+ 由下一句未講嘅句子續講 | `r2026-12-08.381` |
| J-062 | Chat 房 build stamp 釘喺中上 | `r2026-12-08.381` |
| J-063 | Poke pin v2 落地證明（v1 見到即刪、壞值 fail-closed 去 chip 2） | `r2026-12-08.381` |
| J-064 | 兩把廣東話女聲唔可以再渲染成同一把（任何裝置） | `r2026-12-08.381` |
| J-065 | Voice session 只有一個 capture owner（結構性重寫，Bible rule 16） | `r2026-12-08.382` |
| J-066 | Mic 輸入路徑變成一條 capture-strategy ladder（第二次重寫） | `r2026-12-08.383` |
| J-067 | Mute all 之後場景床返嚟要係靜音；`Background music` 唔會再郁佢 | `r2026-12-08.384` |

### 2B. 16 個程式已上 `main`、但 ledger 仍然寫 `in progress` 嘅行

呢批就係「你覺得冇改過」嘅主體之一：程式**確實已經喺 `main` 同 live**，但佢哋嗰行由各自分支擁有，本文件唔改寫（rule 10），所以 ledger 仍然寫 `in progress`。

| Ledger | 內容 | 實際上線 |
|---|---|---|
| J-045 | 編號 music rail（18 條，歌／音樂／舞／動作） | `.379` |
| J-046 | Poke rail 2–12（刪 13）、身體 poke 一定 chip 2 | `.379` |
| J-047 | 天氣先講已解析嘅地點 | `.379` |
| J-048 | 第二把廣東話女聲用佢自己嘅 neural 聲 | `.379` |
| J-049 | 胸部彈跳更大、左右對稱、一定回到靜止 | `.379` |
| J-050 | 文字框上面 phrase rail 可用 PC 滾輪捲 | `.379` |
| J-051 | 每五次 poke 只講一次，20 秒後重置 | `.379` |
| J-052 | 自毀式 service worker：舊 cache 自己清，build 喺 UI 見到 | `.380` |
| J-053 | 舊 localStorage 唔可以再令她把聲靜音；Settings 有「重設聲音設定」 | `.380` |
| J-054 | iPhone Safari：MediaRecorder + `/stt` 收音，同一個 gesture 解鎖播放元素 | `.380` |
| J-055 | 編號 music rail 一撳要有聲（Mixkit 403 → 自家 CC0 bed，foreground 音量） | `.380` |
| J-056 | 依 rail 編號分配 idle 角色（7/10/12/17/19）＋ 兩邊 rail 變常駐可捲欄 | `.380` |
| J-057 | 聲音檔層稽核；唔再讓第二個按鈕借用別人嘅 speaker；聲線 rail 無框 | `.380` |
| J-058 | 普通話多一把女聲（曉伊／Xiaoyi）用自己嘅 relay speaker | `.380` |
| J-059 | 拖佢手會出害羞對白（三級遞進），唔當 poke | `.380` |
| J-060 | 靜態 `/doctor/` 自我診斷頁 | `.380` |

**合計要你部電話確認：49 項（33 + 16）。** 現時 0 筆。

---

## 3. 邊啲分支未合併（40 條）

> **重要：** 「唔係 `main` 嘅 ancestor」**唔等於**「內容未上線」。`#728`／`#729`／`#730`／`#732`／`#733` 都係 **squash merge**，所以 `cursor/mic-engine`、`cursor/mic-session`、`cursor/zh-voice-xiaoyi`、`cursor/poke-voice-resume`、`cursor/bgm-restore` 呢幾條分支嘅程式**已經喺 `main`**，但個 branch ref 永遠唔會變成 ancestor。要判斷一條分支係咪真係未落地，睇**內容**，唔好只睇 ancestor。

### 3A. 2026-12-07／08 現行（9 條）

| 分支 | tip | 日期 | 狀態／內容 |
|---|---|---|---|
| `cursor/bgm-restore-0340-0eac` | `224144cc` | 12-08 | **已合併（squash）成 `4846f837` / `.384` / `J-067`**：unmute 後還原場景床，`Background music` 自己揸。合併時 renumber 咗（原本自稱 `.383` / `J-066`），所以 `.383` 撞號已經解決 |
| `cursor/joke-fallback-0340-0eac` | `68682c6c` | 12-08 | PR **#731** 開住；每語言 50 個唔重複笑話。仍帶 `J-052` 行（見 §4） |
| `cursor/gate-fix2-0340-0eac` | `87031ca7` | 12-07 | 純文件（為 #725 補 row）。仍帶 `J-052` 行 |
| `cursor/mic-engine-0340-0eac` | `dad80473` | 12-08 | **內容已 squash 上 `main`（#732 / `.383` / J-066）**，分支可刪 |
| `cursor/mic-session-0340-0eac` | `d3239442` | 12-08 | **內容已 squash 上 `main`（#730 / `.382` / J-065）**，分支可刪 |
| `cursor/poke-voice-resume-0340-0eac` | `bc791b2b` | 12-07 | **內容已上 `main`（#729 / `.381` / J-061）**；分支仍帶自己嘅 `J-052` 行，唔好照合 |
| `cursor/round2-badge-poke-0340-0eac` | `b75e8ad2` | 12-08 | **內容已上 `main`（#729）**，分支可刪 |
| `cursor/zh-voice-xiaoyi-0340-0eac` | `16a9b34f` | 12-08 | **內容已上 `main`（#728 / `.380` / J-058）**，分支可刪 |
| `cursor/owner-status-0340-0eac` | 見 PR #734 | 12-08 | **本文件**（純文件） |

### 3B. 舊快照／舊嘗試（31 條，冇人等緊）

**唔應該合併**，除非你點名某個症狀。列表係 `分支 · tip · 最後提交日 · 最後提交標題`，全部照 repo 抄，冇判斷。

```text
cursor/bgm-louder-balance-0340-0eac         0583aed6  11-29  cut default BGM 5.2 dB and duck it 12 dB under speech
cursor/canto-one-voice-0340-0eac            e4841402  12-01  revision: claim r2026-11-30.330 after main took .329
cursor/chat-rails-honor-owner-0340-0eac     79756615  12-02  honour the owner's idle pick on the left rail, 7 poke chips
cursor/chat-rails-idle-poke-0340-0eac       c1b2a699  11-30  idle + poke rails in the side margin, drop the covering sheet
cursor/cosyvoice-tts-spike-5cc1             c3eada9e  10-17  optional CosyVoice hop, off by default (Spike #20, Bible Hold)
cursor/hand-drag-sfx-only-0340-0eac         45133104  11-29  r2026-11-29.316 — merge main, renumber past #627
cursor/handoff-2026-12-02-0340-0eac         629979dd  12-02  2026-12-02 Pixel handoff pack (r2026-12-01.352)
cursor/handoff-prompt-0340-0eac             4ce50154  12-02  copy-pasteable handoff prompt
cursor/handoff-refresh-0340-0eac            4e8eb7da  12-02  refresh every stale status/handoff doc to .352
cursor/handoff-serial-stable-0340-0eac      7860fc7e  12-02  status banners serial-stable, drop the pinned tip SHA
cursor/idle-cadence-countdown-0340-0eac     4b9e3eb2  11-30  test(master-mute): 20 s budget, not 5 s
cursor/mouse-wheel-cards-0340-0eac          4e02ec3b  12-01  a mouse wheel notch now moves the cards, PC first
cursor/music-motion-ghost-0340-0eac         2b8508d5  12-01  stop the music/song ghost wrist spin (r339)
cursor/news-summary-not-scrape-0340-0eac    104b4396  11-29  merge main; news summariser ships as r2026-11-29.319
cursor/owner-songs-authoritative-0340-0eac  5f588787  12-01  the owner's committed song + listen selection is authoritative
cursor/pc-middle-drag-camera-0340-0eac      d123bfd2  12-02  wip(camera): desktop middle-button drag orbit [preservation]
cursor/phone-smoke-stargaze-0340-0eac       e5548da3  12-02  rows for the star screen and the resting distance
cursor/poke-round2-0340-0eac                e4e32354  12-06  rail round 2 — delete 9, fix silent 10/11, add 12-15
cursor/rev-368-poke-0340-0eac               87a7e616  12-06  name the .368 bump PR in J-035
cursor/silence-off-chat-0340-0eac           56418573  12-01  silence every output when leaving chat or opening Settings
cursor/sky-licence-verified-0340-0eac       6cd922a3  12-02  the d3-celestial licence is verified BSD-3-Clause
cursor/soft-face-tenmin-class-0340-0eac     1398997f  11-30  merge main into soft-face (Mira); release r2026-11-29.323
cursor/starview-closeup-0340-0eac           c27e16da  12-01  closer startup framing + stargazing close-up (r345)
cursor/starview-realsky-0340-0eac           9dda327c  12-02  no z-index on the sky, so the stage HUD and quit stay on top
cursor/starwatch-game-stage-0340-0eac       fdbffa23  12-01  stargazing is a game screen with a quit that really quits
cursor/starwatch-stage-layers-0340-0eac     66d2e509  12-02  stop the star screen burying her close-up (r350)
cursor/voice-picker-one-button-one-voice-0340-0eac 1e93db07 11-29  one button one voice picker (old attempt)
cursor/voice-trim-3x3-0340-0eac             0e3cea6d  11-29  3×3 voice trim (old attempt)
cursor/volume-sliders-settings-0340-0eac     b8bf9b7e  11-29  volume sliders ship as r2026-11-29.318
cursor/web-search-summary-0340-0eac         01b22dcd  11-30  bound the lookup, fix the Worker GET lane, ship .320
cursor/zh-female-distinct-0340-0eac         37f02e32  12-02  ship the Mandarin voice fix at reserved serial .34x
```

---

## 4. `J-052` 撞號歷史（大部分已解決，但**未完全**）

**歷史：** 一個 ship round 期間，**七條分支各自獨立開咗一個 `J-052`**（`ios-audio`、`voice-dedupe`、`poke-voice-resume`、`idle-roles-rails`、`shy-hand-drag`、`joke-fallback`，加上 `gate-fix2` 嘅純文件版）。

**`main` 上面已經解決：** 合併時全部 renumber 成連續嘅 `J-052`…`J-067`。現時 `docs/OWNER_JOB_LEDGER.md` 有 **67 行、`J-001`…`J-067`、無重複、無斷號**，而 `apps/web/tests/owner-job-ledger.test.ts` 硬性守住 `no duplicate ids` 同 `no gaps`，所以呢個問題**唔會再喺 `main` 出現**。

**但仲未完：** 七條之中 **4 條已合併**（`ios-audio`、`voice-dedupe`、`idle-roles-rails`、`shy-hand-drag`），**3 條仍未合併**，而且每一條相對佢自己嘅 base 都**仍然加一個 `### J-052`**：

| 分支 | base | 仍然加 |
|---|---|---|
| `cursor/poke-voice-resume-0340-0eac` | `87b07d50` | `J-052`（內容已上 `main` 做 `J-061`） |
| `cursor/joke-fallback-0340-0eac`（PR #731） | `87b07d50` | `J-052` |
| `cursor/gate-fix2-0340-0eac` | `e9f40e1d` | `J-052` |

呢三條**合併前必須先 renumber**（照現時編號就係 `J-068` 起），否則一 merge 就會撞號、`owner-job-ledger.test.ts` 會紅。本文件唔會代佢哋改（rule 10：唔喺度預先改人哋嘅行）。

---

## 5. TO DO（要你決定，或者未開始）

| 項目 | 狀態 | 需要誰 | 下一步 |
|---|---|---|---|
| 跑一輪手機 smoke | **最大阻塞（產品）** | 你 | 開 `docs/PHONE_SMOKE.md`，逐段報 `ROW: … DEVICE: …`；**49 項**等緊，現時 **0 筆** |
| J-008（mic 完全開唔到） | `open` | 你＋Agent | `.382`／`.383` 兩次結構性重寫都未經真機證實。如果仍然唔得，開 `/doctor/` 撳齊所有按鈕，copy 成段貼返嚟——嗰段會講明係邊一層（`recorder-plain · …`）死 |
| J-022 串流音樂（YouTube／Spotify） | `blocked` | 你 | 揀：接受「歌播但角色唔跳／唔對嘴」，定留 CORS 檔案？未答唔實作 |
| J-005 廣東話／重複聲線 | `in progress` | 你 | 你要一把定兩把？（`.381` 嘅 prosody floor 已經令兩把唔會變同一把，但「刪唔刪」係你嘅決定） |
| J-003 卡 30–42 用插畫 render | `open` | Agent | 九張圖已在 `apps/web/public/thumbs/bighead/`；要改卡去用，39–42 要核對 |
| J-016 女聲平板／機械 | `open` | Agent＋你 | 量度＋改 emotion contour；或你話「接受現狀」 |
| J-009 新聞摘要 | `in progress` | 你 | 程式（J-033／J-034／J-044）已上 live；只欠手機確認 |
| J-024／J-029 Poke 聲暫時收起 | `in progress`／`open` | 你 | 要唔要等 mic 確認先放返出嚟？ |
| J-028／J-030 語音契約 | `in progress` | Agent | 未對 `.381` 之後嘅「poke 續講」契約 |
| J-052 撞號（剩 3 條分支） | 見 §4 | Agent | 合併前 renumber 做 `J-068` 起 |

---

## 6. 點樣放上 live（2026-12-08 實測）

### 路線 (a) — 直推 `main`：**仍然被封**

```
remote: error: GH006: Protected branch update failed for refs/heads/main.
remote: - Changes must be made through a pull request.
! [remote rejected]   HEAD -> main (protected branch hook declined)
```

用 GitHub API 讀返現時嘅保護設定（`gh api repos/MonMonMars/amoji-app/branches/main/protection`）：

- `required_pull_request_reviews` 存在 → **一定要經 PR**
- `enforce_admins.enabled = true` → **連 admin 都冇豁免**
- `allow_force_pushes.enabled = false`、`allow_deletions.enabled = false`

> ⚠️ **`git push --dry-run` 測唔到呢個保護。** dry-run 只係本機計 fast-forward，唔會行伺服器端嗰個 branch-protection hook，所以佢會好開心地印「成功」，然後真 push 先至 GH006。

### 路線 (b) — 推分支 + 瀏覽器開 PR：可行

```bash
git push -u origin HEAD
# 終端機會印出：
#   remote: Create a pull request for '<branch>' on GitHub by visiting:
#   remote:   https://github.com/MonMonMars/amoji-app/pull/new/<branch>
```

撳嗰條 link → 開 PR → 等 CI 綠 → 撳 **Merge**。全程唔需要 `gh`。

### 路線 (c) — `gh`：**現時已登入，可以直接用**

`gh auth status` = `Logged in to github.com account MonMonMars`，token scopes `gist, read:org, repo`。所以：

```bash
gh pr create --fill
gh pr checks <number> --watch      # 要綠先好 merge
gh pr merge <number> --squash
```

**規矩：** 唔好 merge 紅色 CI；`main` 保護開住，所以 `gh` 開 PR／merge 係現時**唯一**合法路線。merge 之後 Pages 要幾分鐘先部署完，live `revision.txt` 會慢過 `origin/main` 一小段時間——以 `origin/main:apps/web/public/revision.txt` 為準，再用你部電話個 chip 對。

---

## 7. 本次更正（2026-12-08 17:45 HKT）

**上一版（`b739d6e4`）已經全部過時：** 佢寫 `origin/main = 87b07d50`、live `.379`、分支 63 條（22/41）、ledger 51 行。呢啲數字喺 `.380`–`.384` 五輪之後全部唔啱。

**本次改動：**

- `origin/main` 由 `87b07d50` → **`4846f837`**；revision `r2026-12-08.379` → **`.384`**（`lib/revision.ts` + `public/revision.txt` + `public/sw.js` 三個字面值一致）。
- **`.380`–`.384` 五輪嘅內容加入 §2**：`.380`（iOS audio / self-destruct SW / stale prefs / `/doctor/` / voice dedupe / Xiaoyi / idle roles + 無框 rails / shy hand drag / music rail）、`.381`（廣東話女聲 distinctness / poke pin v2 / chat build stamp）、`.382`（voice-session 單一 capture owner）、`.383`（mic capture-strategy ladder）、`.384`（mute 後場景床還原 / `Background music` 唔再郁佢）。
- **冇任何一項由 `shipped, awaiting phone` 升做 `done`**：`PHONE_SMOKE.md` 仍然 0 筆真機行。
- **Mic 段落照實寫**：`.382` 同 `.383` 都係結構性改動，真機效果 **UNVERIFIED**；ledger `J-008` 仍然 `open`。本文明確寫「唔會、亦唔應該講 mic 已經修好」。
- **§6 全面改寫**：`gh` 已經登入（`MonMonMars`／`repo`），所以 `gh pr create`／`gh pr merge` 可行；直推仍然 GH006（附 API 保護設定證據）；保留「`--dry-run` 測唔到保護」嘅警告。
- **數字全部重跑**，並附 command（見上面）：分支 72（ancestor 32／非 ancestor 40）；ledger 67 行（33 shipped、21 in progress、7 done、4 open、1 blocked、1 superseded）；真機 0 筆。
- **`J-052` 段落改成分兩半講**：`main` 上面已完全解決（67 行連續、測試守住）；但七條分支之中仍有 3 條未合併、仍各自帶 `J-052`，合併前要 renumber。
- 本次**只改呢一個文件**：冇 bump revision、冇改 `apps/web/public/`、冇改任何產品程式碼、**冇加或改任何 ledger 行**（避免同兩條 in-flight 代碼分支爭 ledger id）。

**核實限制（照實講）：**

- **Live 會追唔切：** 核實時 live `revision.txt` 讀到 `.383`，而 `origin/main` 已經 `.384`（#733 啱啱上）。本文件嘅數字一律以 `origin/main` 為準；live 只會等於或落後 `main`，唔會超前。
- **`.383` 撞號已解決：** #732 用咗 `.383`／`J-066`；#733 喺 rebase 之後 renumber 做 **`.384`／`J-067`** 才合併。現時 `main` 冇重複 revision 號。
- **任何真機確認**：0 筆。本文件冇能力核實 mic 喺真 iPhone 上嘅行為。
