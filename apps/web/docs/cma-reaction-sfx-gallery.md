# CMA Reaction SFX gallery (wired)

- **URL (after Pages deploy):** /sfx-gallery
- **Range:** CMA00304–CMA00366 (**13** ship clips after owner #1–23 review)
  **+** CMA00448–CMA00555 (**108** owner "New poke" one-shots, 2026-12-01)
- **Active (zone / poke defaults):**
  - `#3` `CMA00350` female HA punch/hit → torso/foot
  - `#4` `CMA00351` slow soft press → chest/breast/default
  - `#7` `CMA00354` young pretty smile → head/arms
  - `#9` `CMA00359` old-woman scare (gasp)
  - `#10` `CMA00360` age-35 small scare → back
  - `#11` `CMA00363` fast soft press → belly
  - `#12` `CMA00364` slow soft press → hands
  - `#13` `CMA00365` scary surprise → side
  - `#14` `CMA00366` sensitive poke → butt/legs
  - `#15` `CMA00318` male effort (only surviving male)
- **Archive (gallery for future Want; not zone defaults):**
  - `#1` `CMA00320` giggle too long
  - `#2` `CMA00335` kid-boy ouch
  - `#6` `CMA00353` evil-lady giggle
- **Deleted:** `#5` name (`CMA00352`), `#8` no voice (`CMA00358`), `#16` dog bark (`CMA00327`), `#17–23` (`CMA00330/339/355–357/361/362`) plus prior CMA00304–349 cull
- **Assets:** `public/voice-clips/cma-reaction/`
- **New poke batch (2026-12-01):** all 108 clips CMA00448–CMA00555 are catalog rows
  (`lib/cma-poke-batch.ts`, generated from the SFX library manifest) and are listed in
  `/sfx-gallery` so the owner can Want `any others`. They do **not** join body-poke
  rotation until Wanted; the rail never waits for a Want pick.
- **New poke batch (2026-12-02 pm):** the ten hand-picked clips `CMA00557`, `CMA00560`,
  `CMA00561`, `CMA00565`, `CMA00566`, `CMA00621`, `CMA00623`, `CMA00624`, `CMA00642`,
  `CMA00645` are catalog rows in `CMA_REACTION_NEW_POKE_CLIPS` and are on disk. Four of them
  are also rail chips (see below); the rest stay gallery-only.
- **Right chat rail (7 chips, one-shot):** `POKE_REACTION_SFX` in `lib/cma-reaction-gallery.ts`
  → played by `lib/poke-rail-sfx.ts` through `playVoiceClipOverlay` (single slot, so a tap
  replaces the previous chip instead of stacking).
  Owner 2026-12-05: "keep 2 , 6, 7 … and delete others, and move in new poke voice for me to
  select." Chip numbers stay the old numbers (`n` in `POKE_REACTION_SFX`, NOT `index + 1`).
  The default "poke voice" is chip 2 (`oh`) via `POKE_VOICE_DEFAULT_FAMILY` in
  `lib/poke-speech.ts` — change that one string to `'gasp'` to switch.

  | # | Family | Female take | Male take |
  |---|--------|-------------|-----------|
  | 2 | oh | `CMA00480` `CMA00480_universal_female_oh.mp3` | `CMA00560` `CMA00560_universal_male_oh.mp3` |
  | 6 | huh | `CMA00496` `CMA00496_universal_female_huh.mp3` | `CMA00498` `CMA00498_universal_male_huh.mp3` |
  | 7 | gasp | `CMA00483` `CMA00483_universal_female_gasp.mp3` | — |
  | 8 | ah | `CMA00557` `CMA00557_universal_female_ah.mp3` | — |
  | 10 | argh | `CMA00469` `CMA00469_universal_female_arrr.mp3` | `CMA00645` `CMA00645_universal_male_argh.mp3` |
  | 11 | ow | `CMA00500` `CMA00500_universal_female_ouch.mp3` | `CMA00561` `CMA00561_universal_male_ow.mp3` |
  | 12 | ouch | `CMA00623` `CMA00623_universal_female_ouch.mp3` | `CMA00566` `CMA00566_universal_male_ouch.mp3` |
  | 13 | smile | `CMA00354` `CMA00354_universal_female_ouch_smile.mp3` | — |
  | 14 | giggle | `CMA00364` `CMA00364_universal_female_ouch_giggle_full.mp3` | — |
  | 15 | ha | `CMA00350` `CMA00350_universal_female_ouch_ha.mp3` | — |

  Owner 2026-12-06 round 2: "2, 6,7,8 sound good. Keep them. 9 sound bad. Delete 9.
  10,11 have no sound. Please add another round". Chip 9 (`grunt` `CMA00624`) is deleted
  from the rail and from the catalog; the MP3 stays on disk. 10/11 were male-only and
  therefore silent on the female character the owner tests: they now have genuine female
  takes (`CMA00469` is the "Arggh! take3 argh" recording catalogued as `arrr`; `CMA00500`
  is the "ow voice 1" recording catalogued as `ouch`). New chips 12–15 are distinct
  families; 13–15 are female-only because the gallery has no male smile/giggle/ha.

  A chip with no take for the character's gender is **not rendered** (`pokeVoiceChipsFor`),
  never a silent button and never the other gender's recording (owner 2026-12-05:
  "Skip that sound for male characters entirely"). The right rail scrolls now: ten
  female chips no longer fit the 360 px band on a 320×568 phone.

  These are SOUNDS, not sentences: never route them through `speak()`. Body-hit pokes keep
  the spoken `POKE_LINES` bank (7 zone-agnostic lines) in `lib/poke-speech.ts`.
- **Catalog + picks:** `lib/cma-reaction-gallery.ts`
- **localStorage key:** `amoji.cmaReactionSfx.picks.v1`
- **Select UI:** EmotionClipRow tap cycles Want → Skip → clear (same picks as /sfx-gallery).
- **Play wire:** Wanted poke codes feed `recordedPokeClip` (zone clip preferred when still Wanted/enabled). Empty Want → active poke-role list minus Skip. Archive never enters the default poke pool. Skip never enters the pool.
