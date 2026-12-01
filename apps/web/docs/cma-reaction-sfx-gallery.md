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
- **Right chat rail (7 chips, one-shot):** `POKE_REACTION_SFX` in `lib/cma-reaction-gallery.ts`
  → played by `lib/poke-rail-sfx.ts` through `playVoiceClipOverlay` (single slot, so a tap
  replaces the previous chip instead of stacking).

  | # | Family | Code | File |
  |---|--------|------|------|
  | 1 | ouch | `CMA00449` | `CMA00449_universal_female_ouch.mp3` |
  | 2 | oh | `CMA00480` | `CMA00480_universal_female_oh.mp3` |
  | 3 | what | `CMA00489` | `CMA00489_universal_female_what.mp3` |
  | 4 | yelp | `CMA00541` | `CMA00541_universal_female_yelp.mp3` |
  | 5 | arrr | `CMA00536` | `CMA00536_universal_female_arrr.mp3` |
  | 6 | huh | `CMA00496` | `CMA00496_universal_female_huh.mp3` |
  | 7 | gasp | `CMA00483` | `CMA00483_universal_female_gasp.mp3` |

  These are SOUNDS, not sentences: never route them through `speak()`. Body-hit pokes keep
  the spoken `POKE_LINES` bank (7 zone-agnostic lines) in `lib/poke-speech.ts`.
- **Catalog + picks:** `lib/cma-reaction-gallery.ts`
- **localStorage key:** `amoji.cmaReactionSfx.picks.v1`
- **Select UI:** EmotionClipRow tap cycles Want → Skip → clear (same picks as /sfx-gallery).
- **Play wire:** Wanted poke codes feed `recordedPokeClip` (zone clip preferred when still Wanted/enabled). Empty Want → active poke-role list minus Skip. Archive never enters the default poke pool. Skip never enters the pool.
