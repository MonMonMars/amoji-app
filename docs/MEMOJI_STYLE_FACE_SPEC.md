# Memoji-style 2D face — design + feasibility spec

**Status:** proposal / docs only. Nothing in this document ships yet.
**Owner:** Pixel (designer). **Author:** agent, 2026-11-28.
**Scope:** the B2B robot face (`/face`, `/robot-demo`, `@amoji/robot-face`), plus the
companion app's face surface.
**Not in scope:** code, models, revision files, `sw.js`, the 3D VRM path, or edits to
`apps/web/lib/robot-face.ts` (owned by another agent at the time of writing).

---

## RECOMMENDATION

**Yes, worth building — but as an art-style layer over the face engine we already have,
not as a new animation system.** The hard part of expressiveness is already solved:
`packages/robot-face/src/index.ts` authors a tuned look for all 19 catalog emotions plus
the six transient robot states, and a separate blink path, in channels a face can
actually be drawn from (lid opening, eye slant, pupil offset/dilation, brow tilt/raise/
asymmetry, mouth curve/open/pucker, blush). What is missing is **not** expression data;
it is a **soft, illustrated rendering** of that data. So the build is one new renderer
plus one art pass, and every new expression afterwards is a data row, not a drawing.

**Recommended stack: Canvas2D, with soft shading pre-baked into offscreen sprites.**
One canvas, ~1–4 ms/frame at 512², zero new dependencies, no binary assets, and the
designer hands off a flat layered PNG set plus the numeric grid in §A.7, not a `.riv`
or a shader.

**Highest-value first step (this is the whole decision):** draw **one** face — `idle`
and `joy` only — on the §A.7 grid, and put it behind a style toggle on `/robot-demo`
next to the current glow face. Judge that still frame on the real display, at the real
viewing distance, before anyone draws the other 24 states. If the single face is not
charming, 26 states of it will not be either. Do **not** start with the camera tracking;
a 52-blendshape puppet of an unconvincing face is the fastest way to waste the quarter.

---

## Three hard truths (read before designing)

### 1. Apple's Memoji cannot be embedded in a web app

There is no public Memoji or Animoji API for the web. Memoji live inside Messages and
FaceTime; the rendering framework (`AvatarKit`) is private, and a shipping product that
links it does not survive App Store review. There is no `<memoji>` element, no WebGL
export, no official asset pack. Third-party "Memoji API" image services exist but serve
*Apple-look-alike* generated art with no Apple licence — using one is strictly worse
than drawing our own, because it imports both the legal risk and a vendor dependency.

**Consequence:** "make the face look like Memoji" is not an integration task. It is an
art-direction task with a numeric spec (this document).

### 2. The *look* can be recreated; the assets cannot be copied

We recreate **principles**: the cranium-to-jaw ratio, the eye-to-face ratio, the
highlight grammar, the soft top-down shading. We do not extract, rip, trace, screenshot,
or approximate any specific Apple asset, and we do not ship a Memoji-derived SVG or PNG.
Style inspiration is normal practice; copying character assets is not, and a traced
Memoji is a derivative work regardless of how many nodes were redrawn.

**Naming:** do not ship the word "Memoji" in UI, store copy, or docs headings that a
customer sees — it is an Apple trademark, and a B2B buyer's legal team will flag it.
Use **"sticker face"**, **"cute face"**, **"avatar face"**, or an Amoji character name.
This document's title is internal shorthand only.

### 3. Memoji is 3D-rendered; a flat redraw will read differently

Memoji's charm is largely *shading*: soft area light from above, subsurface warmth at the
nose and ears, contact shadow under the jaw, a rim light on the silhouette, and eyes that
are actual spheres with a cornea. A pure flat-vector version of the same proportions
reads as **cute emoji**, not as Memoji. The gap closes with baked gradients and blurred
sprites (achievable in Canvas2D), and closes fully only with a 3D/shader renderer (not
worth it for a robot display — see §E). §A.5 states exactly which effects survive which
renderer. Design to the medium: aim for "soft 2.5D illustration", not for "3D render".

---

## A. Decomposing the "Memoji look" into implementable rules

Everything below is a **design target derived from visual comparison**, not a measurement
of Apple's assets. The numbers are starting points for Pixel to draw against and for a
dev to code; they are internally consistent and expressed as fractions of **head width
(HW)**, so they scale from a 360 px demo canvas to a 1080 px robot panel.

### A.1 Shape language

| Property | Rule (fraction of HW) | Why it reads as "Memoji" |
|---|---|---|
| Head silhouette | Cranium widest at 0.30 of head **height**; head **height = 1.10 × HW** | A near-circular cranium with a shorter lower face is the single strongest cue |
| Jaw taper | Width 0.72 at 0.80 H, narrowing to 0.34 at the chin | Small jaw / small chin; never a square jaw |
| Chin | Rounded, corner radius 0.12, apex at 1.00 H | Soft, no point |
| Cheek fullness | Mass centred at (±0.30, 0.66 H), rx 0.20, ry 0.14 — a *shading* volume, not an outline | Full cheeks are what make the face look young; the outline stays simple, the cheeks are painted |
| Ear | Optional: centre (±0.505, 0.56 H), 0.13 × 0.20 | Only if the character has visible ears; on a robot head, **omit** — ear nubs read as antennae and are a mascot cue, not a human cue |
| Neck | Optional 0.34 wide from 0.98 H | A child-proportioned head on a robot does not need a neck; omit and let the face float in the panel |

Design rule that matters more than the numbers: **the face is one closed silhouette
plus painted interior volumes.** No outline detail on the jaw, no cheek line, no nose
outline. All the "3D" comes from gradients inside the silhouette.

### A.2 Eyes — the highest-value 20% of the drawing

| Property | Rule | Notes |
|---|---|---|
| Eye size | W 0.300 HW, H 0.200 HW (H/W = 0.67) | Large; roughly 2× a realistic eye-to-face ratio |
| Placement | Centres (±0.225, 0.47 H); inner-corner gap 0.150; outer margin to silhouette 0.125 | Slightly wide-set, low on the head — both are child cues |
| Sclera | Off-white `#FFFDFB`, never `#FFFFFF` | Pure white reads as a screen, not an eye |
| Iris | Ø 0.150 (0.75 × eye height); sits centred, 0.02 above the lid midline | Big iris is the "cute" cue; keep the top slightly under the upper lid |
| Pupil | Ø 0.063 (0.42 × iris), `#20181A` | Dilation is a live channel (`pupil`), so keep the base small enough to grow |
| Highlights | **Two dots.** Primary Ø 0.26 × iris at 32 %/28 % (upper-left, in the iris); secondary Ø 0.12 × iris at 68 %/70 %. Optional third Ø 0.05 at 22 %/78 % | Two asymmetric dots are the Memoji signature. Do not add a full white ring; it turns the eye plastic |
| Upper lid line | 0.012 thick, `#3A2B26` at 92 % | This line carries most of the expression; it must be a stroked path, not a filled shape, so it can taper |
| Lower lid | 0.006 at 30 %, only the outer 60 % of the eye | A hint of waterline; full lower lid looks like eyeliner |
| Lash flick | 0.035 long at the outer corner, same weight as the upper lid | One flick only, on the outside |
| Squint (happy) | Lower lid rises to cover 35–45 % of the iris; the eye becomes a downward-curved lens | Needs its own shape variant — see §B art column |

**Blink is a path swap, not a scale.** Squashing the eye ellipse to zero looks like a
line; a real blink is a downward arc with a slight inward pull at the corners. Draw the
closed-eye arc once (0.30 wide, 0.045 tall, curve sag 0.018); it is reused by `blink`,
`sleeping`, and the happy squint at low opacity.

### A.3 Brows

| Property | Rule |
|---|---|
| Length | 0.240 HW, from 0.06 inside the inner eye corner to 0.18 outside the outer corner |
| Thickness | 0.036 at the inner end, tapering to 0.018 at the outer end (soft ends, round caps) |
| Height | 0.075 above the top of the eye at rest |
| Arch | Peak at 60 % of the length from the inner end; the arch is a quadratic, not a bump |
| Colour | Two shades darker than the hair/character accent, 80 % opacity — **not** pure black |
| Range | Inner end moves ±0.045 vertically (that is the whole anger/sadness vocabulary); outer end ±0.030; whole brow ±0.030 (raise) |

Brows are the cheapest expressiveness in the whole rig: `browTilt`, `browRaise` and
`browAsym` already exist in `FACE_STATES`, and a single asymmetric brow carries
`confusion` and `contempt` almost alone.

### A.4 Mouth

| Property | Rule |
|---|---|
| Rest | Width 0.300 HW at y 0.735 H; a 0.010 line with 0.018 rounded corners, corners level |
| Smile | Corners lift up to 0.080; the *corner* moves more than the middle (a smile is a U, a grin is a wider U with a flat top) |
| Frown | Corners drop up to 0.055; middle stays near flat (a deep arc reads as a cartoon, not a face) |
| Open | Lower lip drops to 0.140 max; the opening is an ellipse clipped by the upper-lip line, never a free-floating oval |
| Upper lip | Always drawn as a line; the opening's top edge **is** that line (otherwise the mouth looks detached) |
| Teeth | One flat bar, 0.10 wide × 0.030 tall, `#FFFDF8`, top edge only visible when open > 0.35 |
| Tongue | Flat ellipse 0.070 × 0.025, `#E07A86`, only when open > 0.55; no physics |
| Pucker | Width ×0.58, height ×1.25, corners pulled in; used by `love` and `surprise` |

The mouth vocabulary needed is small: **rest, smile, grin (open + teeth), laugh (open +
teeth + squint), frown, wavy (distress), O (surprise), clenched (anger), smirk
(asymmetric)**. Nine shapes cover all 26 states, and eight of the nine are parameters of
the same two paths.

### A.5 Skin and shading — what each renderer can fake

| Effect | SVG | Canvas2D | WebGL | Verdict |
|---|---|---|---|---|
| Base skin fill + radial cheek warmth | Yes (radial gradients) | Yes (cached gradient) | Yes | Do it |
| Soft top-down light (large soft gradient over the cranium) | Yes | Yes | Yes | Do it |
| Blush | Yes (`feGaussianBlur` or a radial gradient) | Yes, **pre-baked into a sprite** | Yes | Do it |
| Ambient occlusion under the jaw / neck | Yes but per-frame `feGaussianBlur` is the expensive path | Pre-baked blurred sprite, drawn once per frame | Trivial | Do it |
| Rim light on upper-left silhouette | Yes (blurred stroke) | Pre-baked sprite, masked | Trivial | Do it |
| Iris depth (dark limbal ring + inner glow) | Yes | Yes (two radial gradients) | Yes | Do it |
| Cornea highlight that stays put while the eye moves | Hard (must counter-animate) | Easy (draw after the pupil) | Automatic | Canvas2D wins |
| Subsurface scattering / skin translucency | No | No (fake with a warm midpoint) | Yes | **Skip** |
| True specular on nose/lips | No | Weak | Yes | **Skip** |
| Contact shadow of glasses/hair on skin | Yes, static | Static sprite | Yes | **Skip** (no hair) |

The practical rule: **anything blurred gets baked once into an offscreen canvas at load
and drawn as an image.** Never call `ctx.filter = 'blur(...)'` per frame, and never rely
on SVG `feGaussianBlur` inside an animated subtree — both re-rasterise every frame and
are exactly what makes a "simple SVG face" stutter on a low-end panel or Safari.

### A.6 Colour

Reuse the repo's existing colour language so the new face does not fight the orb or the
current 2D face. Accent tints below are converted from
`apps/web/lib/emotion-orb-colors.ts` (`ORB_MOOD_RGB`) and the per-state primaries in
`packages/robot-face/src/index.ts` (`FACE_STATES`).

**Skin (choose one per character, do not tint per emotion):**

| Name | Base | Shadow | Warm midpoint |
|---|---|---|---|
| Porcelain | `#F7DCCB` | `#E3BCA6` | `#FBE9DC` |
| Light | `#F2C9A8` | `#D9A585` | `#F8DCC4` |
| Warm | `#E0AC7E` | `#C08659` | `#EDC39C` |
| Tan | `#C68A5E` | `#A2683F` | `#D9A377` |
| Deep | `#9A5F3F` | `#7B452B` | `#AE7150` |
| Rich | `#6E4229` | `#54301C` | `#835137` |

Fixed palette: eye white `#FFFDFB`, pupil `#20181A`, lid/lash `#3A2B26`, teeth `#FFFDF8`,
tongue `#E07A86`, blush `#F2879B` (opacity 0.18–0.45), iris options `#6B4B32` `#4A7C6F`
`#3F6FA8` `#55607A` `#8A6A3B`.

**Per-state accent** — applied only to blush, iris inner glow, and rim light. Never to
skin. This one rule is what stops `jealousy` from turning the character green:

| State | Accent | State | Accent |
|---|---|---|---|
| neutral | `#8CDCDC` | love | `#FF78AA` |
| idle | `#78C8CD` | pride | `#FFD25A` |
| listening | `#82D2FF` | surprise | `#78DCFF` |
| thinking | `#A0AADC` | confusion | `#AAAAFF` |
| speaking | `#96E1E1` | sadness | `#5A8CFF` |
| sleeping | `#466EA0` | anger | `#FF5046` |
| greeting | `#FFD26E` | fear | `#AA78FF` |
| joy | `#FFC850` | disgust | `#96BE5A` |
| excitement | `#FFAA3C` | embarrassment | `#FF96AA` |
| contentment | `#78DCA0` | shame | `#8278C8` |
| boredom | `#6E8CA0` | jealousy | `#6EB46E` |
| relief | `#82DCBE` | guilt | `#8C82D2` |
| contempt | `#C8B478` | | |

Accessibility: these are *decorative* accents, not information. The emotion must still
read from shape alone in greyscale (test: desaturate the render, a stranger should still
name the emotion). If an accent is the only difference between two states, the drawing
is wrong.

### A.7 The drawing sheet (numbers a dev can code)

Design on a **1000 × 1000 square**, head width 780, head centred at x 500, head top at
y 60. All values below are ratios of HW; multiply by 780 for the design grid, or by
`0.78 × canvasWidth` at runtime. Keep the whole head inside the middle 80 % so it
survives any panel's overscan.

```
HW = head width
head        W 1.000  H 1.100   cranium widest 0.30 H   jaw 0.72 @ 0.80 H   chin 0.34
eyes        W 0.300  H 0.200   centres ±0.225, 0.47 H  inner gap 0.150
iris        Ø 0.150 (0.75 × eye H)        pupil Ø 0.063       highlight 0.26 / 0.12 × iris
lid         upper 0.012   lower 0.006 @ 30 %   lash flick 0.035
brows       L 0.240   thick 0.036 → 0.018   0.075 above eye top   arch @ 0.60
mouth       W 0.300   y 0.735 H   line 0.010   max open 0.140   teeth 0.10 × 0.030
blush       (±0.235, 0.615 H)  rx 0.110  ry 0.055  opacity 0.18–0.45
ao          y 1.00 → 1.12 H   opacity 0.10   blur 0.060
rim         stroke 0.020 @ 35 % white, upper-left 90° arc, blur 0.030
bob         0.012 H idle, 0.030 H excitement (squash 4 % on the down beat)
```

Sanity check at the smallest real target, the 360 × 300 demo canvas (HW = 281 px): eye
84 × 56 px, iris 42 px, primary highlight 11 px, lid line 3.4 px. **All readable.** At
16 × 16 (the LED-matrix path) none of this applies — the LED renderer keeps using
`ledFrame`; this style is for LCD/OLED panels only.

Designer handoff package: one layered PNG per emotion at 1000² (skin, shadow, blush,
rim, sclera, iris, pupil, highlights, lash, brow, mouth, props), plus the flat base skin
and the two mouth paths as SVG. Do not hand off a single flattened image — the dev needs
the layers to drive them independently.

---

## B. Expression inventory — 26 states

Two groups: **19 catalog emotions** (ids read from
`packages/emotion-core/src/catalog.ts`) and **7 transients** (`idle`, `listening`,
`thinking`, `speaking`, `sleeping`, `greeting`, `blink`). Values match the shipped
`FACE_STATES` in `packages/robot-face/src/index.ts` so the art and the engine cannot
drift.

**Art legend.** ✅ = pure parameter interpolation of the base rig (data only, no drawing).
◐ = interpolation + one small reusable sprite or prop. ❌ = one new shape/art piece
(this is the real art budget).

### Transient states

| State | Eyes | Brows | Mouth | Colour / blush | Extra cue | Art |
|---|---|---|---|---|---|---|
| `idle` | 0.78 open, soft, gaze drifts | relaxed, level | tiny smile, ~0.10 | `#78C8CD`, no blush | blink every 2.5–5 s; 0.012 H breathing bob; occasional 40 ms gaze saccade | ✅ |
| `listening` | 0.95 open, pupil 0.70, gaze slightly up | raise 0.25 | closed, small smile | `#82D2FF`, cool rim | pupil dilates on speech onset; +0.02 H head lean | ✅ |
| `thinking` | 0.50 open, slant 0.15, gaze up-right (0.55, −0.35) | asym 0.60, inner up 0.20 | flat, −0.05 | `#A0AADC` | gaze saccades every 700–1200 ms; optional "…" bubble | ◐ (dots) |
| `speaking` | 0.85 open, pupil 0.55 | neutral | open from audio level; smile 0.25 | `#96E1E1` | lipsync is already implemented (`smoothMouthLevel`); jaw follows vowel openness | ✅ |
| `sleeping` | closed arc, no pupil | relaxed, low | 0.04, tiny | `#466EA0`, heavy lids | slow breath 0.02 H; floating "Z" sprites; no blink | ◐ (Z) |
| `greeting` | 1.05 open, bright | raise 0.35 | smile 0.80, open 0.25 | `#FFD26E`, blush 0.18 | 0.5 bounce, 2-frame sparkle on the cheeks | ◐ (sparkle) |
| `blink` | closed arc for ~110 ms | unchanged | unchanged | unchanged | must be a path swap, not a squash; closes fast, opens 1.6× slower | ❌ closed-eye arc |

`blink` is the one entry that is not a `FACE_STATES` row — it is the `blink` argument to
`drawFace`, applied on top of whatever state is showing. It is listed because it is the
one shape that must be drawn rather than interpolated.

### Catalog emotions

| State | Eyes | Brows | Mouth | Colour / blush | Extra cue | Art |
|---|---|---|---|---|---|---|
| `neutral` | 0.80 open, centred gaze, pupil 0.50 | relaxed, level | rest 0.15 | `#8CDCDC`, no blush | the baseline the other 25 are measured against; blink 2.5–5 s, 0.12 bob | ✅ |
| `joy` | 1.00 open → squint; lower lid covers 40 % of iris | raise 0.10 | wide smile 1.00, open 0.30 | `#FFC850`, blush 0.12 | cheek raise; 0.4 bounce; one 4-frame sparkle on big beats | ❌ squint eye |
| `excitement` | 1.10, pupil 0.80 | raise 0.60 | grin 0.70, teeth on | `#FFAA3C`, blush 0.15 | 0.9 bounce (squash 4 %), sparkles, tiny body-wobble | ❌ squint + open grin |
| `love` | 0.75, pupil 0.60, soft gaze | tilt 0.25 | smile 0.90, pucker 0.20 | `#FF78AA`, blush 0.55 | heart pupil or 2 floating hearts; slow 0.3 bounce | ❌ heart pupil |
| `contentment` | 0.70, heavy lids | tilt 0.15 | smile 0.60 | `#78DCA0`, blush 0.20 | slow 0.1 bob; blink slightly longer than idle | ✅ |
| `pride` | 0.85, gaze up (−0.15) | raise 0.25, tilt −0.10 | smile 0.80, open 0.25 | `#FFD25A` | chin lift (head pitch up 4°), one sparkle; chest-out is a body effect, not a face one | ◐ (sparkle) |
| `surprise` | 1.20, pupil 0.75 | raise 1.00, tilt 0.15 | **O** 0.80 open, pucker | `#78DCFF` | 1-frame white flash on the sclera; eyebrows at max for 300 ms then settle | ❌ O-mouth |
| `confusion` | 0.90, gaze up-right, pupil 0.60 | asym 1.00, tilt 0.25 | flat, −0.10 | `#AAAAFF` | 8° head tilt; "?" sprite appears 250 ms after the gaze | ◐ ("?") |
| `sadness` | 0.45, gaze down 0.25 | tilt 0.85 (inner ends up) | frown 0.60 | `#5A8CFF` | tear welling on the lower lid, one drop after ~2 s; lids heavy | ❌ tear |
| `anger` | 0.50, narrowed, pupil 0.35 | tilt −1.00 (inner down) | **clenched** 0.20, frown 0.90 | `#FF5046`, blush 0.05 | 2 px tremor; optional steam/vein sprite; brow shadow darkens 10 % | ❌ clenched mouth |
| `fear` | 1.15, pupil 0.80, sclera above iris | tilt 0.70 + raise 0.90 | wavy 0.50 open | `#AA78FF` | sweat drop on the temple; 2 px tremor; gaze flicks outward | ❌ sweat drop |
| `disgust` | 0.55, slant −0.15, one eye narrower | tilt −0.35, asym 0.35 | frown 0.65, upper lip raised 0.02 | `#96BE5A` | two nose-crease arcs; head pulls back 3° | ❌ nose creases |
| `embarrassment` | 0.60, gaze away (0.35, 0.25) | tilt 0.45, asym 0.20 | small smile 0.25 | `#FF96AA`, **blush 0.80** | sweat drop (reuse) + blush lines on the cheeks; head down 4° | ◐ (reuse sweat) |
| `shame` | 0.35, heavily lidded, gaze down-left | tilt 0.80 | frown 0.35, pucker 0.20 | `#8278C8`, blush 0.30 | head down 6°, eyes avoid camera; no props — the point is withdrawal | ✅ |
| `boredom` | 0.30, **flat upper lid**, gaze side (0.50) | tilt 0.10 | flat 0.15, slight frown | `#6E8CA0` | slow blink (double blink every 6 s); "…" prop; 0.02 bob | ◐ (half-lid is a lid crop) |
| `jealousy` | 0.45, **side-eye** (pupil clipped at the inner corner) | tilt −0.50, asym 0.30 | forced smile 0.40 | `#6EB46E`, blush 0.10 | gaze holds on one side 1.5 s; green accent only in the rim | ❌ side-eye clip |
| `guilt` | 0.50, gaze down-left 0.40 | tilt 0.75 | frown 0.30, pucker 0.30 | `#8C82D2`, blush 0.22 | look-away after 400 ms; lip press | ✅ |
| `relief` | 0.50, closing slowly | tilt 0.20, raise 0.10 | soft smile 0.50 | `#82DCBE` | exhale: two 0.06 curved puffs leaving the mouth, 600 ms; shoulders drop (body) | ❌ breath puff |
| `contempt` | 0.55, slant 0.20, one eye lower | tilt −0.40, asym −0.70 (one brow up) | **smirk**: one corner up 0.06 | `#C8B478` | head roll 3°; the smirk is the whole expression — keep the rest still | ❌ asymmetric mouth |

**Art budget: 11 new pieces** (closed-eye arc, squint eye, O-mouth, clenched mouth,
asymmetric/smirk mouth, open grin — reuses the O-mouth plus teeth, heart pupil, tear,
sweat drop, nose crease, side-eye clip, breath puff) **plus 4 props** (sparkle, "Z", "?",
blush lines). Everything else is a data row. That is the
practical reason this is a two-week design task rather than a character-animation
project.

---

## C. Rendering approach — comparison and decision

Target: a face on a modest robot display (7–10" LCD/OLED at 1–2 m, or a phone-class
panel), animated continuously, on cheap ARM hardware, shipped inside an existing
Next.js static export with no new paid dependencies.

| Criterion | 1. Pure SVG + JS attrs | 2. **Canvas2D** | 3. Rive / Lottie | 4. WebGL / three.js |
|---|---|---|---|---|
| Payload | 15–40 KB of markup, no runtime | **0 KB** (API already in the browser) | Rive runtime is MIT, several hundred KB WASM+JS; `.riv` asset 50–300 KB. Lottie runtime ~250 KB + JSON | three.js ~150 KB gzip (or a 30 KB custom renderer) |
| CPU per frame | Path updates are cheap; **filters are not** — `feGaussianBlur`/`feDropShadow` inside an animated subtree re-rasterises and janks on low-end GPUs and Safari | **~1–4 ms** at 512² on desktop, ~4–8 ms on a mid phone, if blurred layers are pre-baked | Small (native animation engine), stable 60 fps | GPU-cheap, but overkill for 8 shapes |
| Animation smoothness | Good for shape morphs; inconsistent with filters | **Excellent** — full control, no compositor surprises | Excellent (authored curves, state machine) | Excellent |
| Designer handoff | Figma → SVG, very easy, but the filters you draw are the ones that jank | Layer PNGs + the §A.7 grid; medium effort, high fidelity | **Best in class** — designer animates in the editor | Hard: shaders, no visual editing |
| Adding expression #27 | Edit a path + a data row | **Add a data row** | Open editor, rig, republish binary | Edit shader/uniforms |
| Fits this repo | Yes | **Yes** | Adds a paid authoring tier and a binary asset agents cannot review in a diff | New dependency, new failure modes |
| Honest risk | Looks flat; filter jank | Must discipline shading into sprites | Rive's free exports play a splash screen; removing it needs Cadet at $9/seat/mo (annual, verified Nov 2026). The *runtime* is MIT and royalty-free | Complexity for no visual gain on a flat face |

### Decision: **Canvas2D, with baked soft-shading sprites**

Reasoning, in order of weight:

1. **Zero dependencies and zero licence questions.** The repo already renders the face
   with Canvas2D (`drawFace` in `@amoji/robot-face`), so the style variant is a second
   draw function, not a new subsystem. No npm package, no vendor, no splash screen.
2. **It can actually produce the shading that makes this style read.** Radial gradients
   + pre-blurred offscreen sprites give soft light, blush, jaw AO and rim light at 60 fps
   on cheap hardware. SVG can draw the same things but pays for them every frame.
3. **It is reviewable and diffable.** Every expression stays a number in a TypeScript
   table. An agent can tune a brow by 0.05 and CI can assert it. A `.riv` breaks that
   loop; the owner would have to open an editor to change one eyebrow.
4. **It degrades cleanly.** Same channel values drive `ledFrame` for a 16×16 matrix; the
   style layer simply does not apply there. One engine, two surfaces.

Keep SVG as the **handoff and documentation format** (the mouth and brow paths), and
keep WebGL in reserve only if the owner later wants a real 3D head turn.

**Suggested shape of the implementation (future work, not this doc):** a new
`apps/web/lib/sticker-face.ts` that exports `drawStickerFace(ctx, w, h, look, lookX,
lookY, mouthLevel, t)`, consuming the existing `FaceLook` from
`@amoji/robot-face`. Do not modify `robot-face.ts`; add a `style: 'glow' | 'sticker'`
option in the demo page. `/face` keeps the glow face until the owner picks.

---

## D. Driving the face

### D.1 Driven by app state (what ships today)

```
user text ──► analyzeText() ──► Partial<Record<EmotionId, number>>   (lexicon hints)
LLM tags ───►────────────────► Partial<Record<EmotionId, number>>   (model-declared)
                     │
                     ▼
             paramsForHints()  ── dominant-blend of top 3 ──► FaceLook
                     │
direct API ─► setEmotion(id, intensity) ─► FACE_STATES[id] blended from NEUTRAL
                     │
                     ▼
   createExpressionBlender: 160 ms cross-fade + onset punch
   (120 ms attack, 120 ms hold, 200 ms settle, 1.22× gain — the same envelope
    as apps/web/lib/emotion-presentation.ts)
                     │
                     ▼
       sample(nowMs) ──► drawFace(canvas)  |  ledFrame(16×16)
                     ▲
     live modifiers: setLook(x, y) gaze · setVoiceLevel(0..1) lipsync
```

Mapping rules that already exist and should not be re-litigated in the style layer:
**emotion picks the look, intensity blends from neutral, hold decays back to `idle`**
(`holdMs`, default 4000). The style layer only changes *how* a `FaceLook` is painted, so
the mapping stays identical and every existing test keeps passing. Accent colour comes
from `faceColorsFor(state)`; on the app side, `orbBaseRgb` should keep owning the orb so
the orb and face agree.

For the companion app, the path is the same but the *sink* is the orb + avatar; the
sticker face is an additional surface, not a replacement.

### D.2 Driven by the user's real face (the genuinely interesting B2B angle)

`@mediapipe/tasks-vision` **Face Landmarker** (Apache-2.0) runs entirely in the browser
via WASM + WebGL, with `outputFaceBlendshapes: true` returning **52 blendshape scores**
plus 478 landmarks. No server, no key, no per-seat cost, and no frame ever leaves the
device.

**Verified (official docs, checked 2026-11-28):**

- 52 blendshape coefficients with names such as `browInnerUp`, `browDownLeft`,
  `jawOpen`, `eyeBlinkRight`, `mouthSmileLeft`, `cheekSquintLeft` — note `*Left`/`*Right`
  refer to the *subject's* face, so a mirrored webcam flips them; correct once in code.
  ([Face Landmarker docs](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker))
- The web task runs on a **WebGL delegate**; the library ships SIMD and non-SIMD WASM.
- Asset cost is real: `face_landmarker.task` ≈ **3.8 MB**, the vision WASM ≈ **8.5 MB**
  (SIMD) plus ~8.4 MB non-SIMD and ~200 KB loader — roughly **12–13 MB** for one
  variant, ~21 MB if both are served.
- Chrome/Edge on desktop: the mainstream path, well covered by examples. Firefox runs
  the CPU path.

**Expected, not verified here (label it as such in any demo):**

- **Safari / iOS.** The web path needs WebGL2 and WASM SIMD. Modern iOS Safari has both,
  but MediaPipe's web examples have historically failed on iOS Safari
  ([issue #1427](https://github.com/google/mediapipe/issues/1427)), and WebKit's GPU
  delegate is less predictable than Chromium's. **Treat iOS as "must be tested on the
  target device before promising it".** If it fails, the CPU delegate may run but can be
  too slow on older phones.
- **Throughput.** Expect ~5–20 ms inference per frame on a desktop GPU delegate and
  ~15–40 ms on a mid-range phone. At 30 fps that is workable; at 15 fps it still reads
  as "following you". These are expectations from the task's cost profile, not
  measurements on this repo's hardware. Cap detection at 24–30 fps and interpolate
  between results — nobody notices, and it halves the CPU.
- **Robot Chromium builds** often lack camera permissions or a camera at all. Make the
  feature opt-in and fail closed to `idle`.

**Privacy is the selling point, and it is true:** inference is local, the video never
leaves the device, nothing is uploaded, and there is no vendor account. For a school,
clinic, or retail deployment that is a materially easier conversation than a cloud
avatar service. Say it plainly: *"the camera feed is processed on this device and is
never transmitted."* Still show a visible camera indicator and require an explicit
enable — a robot that watches without a cue is a trust failure regardless of where the
pixels go.

**Mapping 52 → 2D.** Do not build a 52-channel rig. Pick **14** and smooth them:

| MediaPipe blendshape | Face channel | Notes |
|---|---|---|
| `eyeBlinkLeft` / `eyeBlinkRight` | `lidUpper` | take the max; the eye closes on the stronger side |
| `eyeWideLeft` / `eyeWideRight` | `eyeRound` | scale 0.5–1.15 |
| `eyeSquintLeft` / `eyeSquintRight` | `lidLower` | the happy-squint channel |
| `browInnerUp` | `browTilt` + | sadness/fear vocabulary |
| `browOuterUpLeft` / `browOuterUpRight` | `browRaise` | average |
| `browDownLeft` / `browDownRight` | `browTilt` − | anger vocabulary |
| `jawOpen` | `open` | drives the mouth opening |
| `mouthSmileLeft` / `mouthSmileRight` | `mouthCornerUp` | average → smile |
| `mouthFrownLeft` / `mouthFrownRight` | `mouthCornerUp` − | average → frown |
| `mouthPucker` | `pucker` | narrows the mouth |
| `mouthFunnel` / `mouthStretch*` | `mouthWidth` | feeds O vs wide |
| `cheekSquintLeft` / `cheekSquintRight` | `cheekRaise` | blush intensity + lower-lid lift |
| `eyeLookIn/Out/Up/Down*` | `pupilX`, `pupilY` | clamp to ±0.6 so the pupils stay on the eye |
| `tongueOut` | `tongueShow` | optional, novelty only |

Then: one-euro or attack/release smoothing (the repo already has
`smoothMouthLevel` with 45 ms attack / 110 ms release — reuse the idea), dead-zone the
noisy channels (brows), and clamp gaze. Add a "mirror or follow" toggle, because a robot
that copies your blink is charming and a robot that copies your blink *while you talk to
it* is unnerving.

**The tradeoff, stated plainly:** driving a 3D rig from 52 blendshapes is a hard problem
(you must also solve head pose, eye convergence, occlusion, and skin deformation). Driving
this 2D face is *easy*, because a 2D face only needs a handful of monotonic mappings —
there is no depth, no self-occlusion, and no rig to break. **The 2D face is the cheapest
possible way to get a face-tracking demo that actually looks good.** That is the strongest
argument for this whole direction.

---

## E. What is not worth doing

| Memoji quality | Verdict for a robot face |
|---|---|
| Full 3D head rotation (yaw/pitch/roll) | **Skip.** It needs a 3D model, lighting, and a rig; the payoff is a slightly more alive head. A 2D face can fake ±6° with a 2-DOF warp, which is enough. |
| Hair, eyebrows-as-geometry, eyelashes | **Skip.** Hair is the single biggest art and physics cost, and on a robot head it fights the industrial design. |
| Tongue physics, real teeth, inner mouth | **Skip.** A flat teeth bar and a flat tongue ellipse are indistinguishable at 1–2 m. |
| Skin subsurface scattering, specular sheen | **Skip in 2D, low value even in 3D.** Fake with a warm midpoint gradient; nobody at 1.5 m can tell. |
| Memoji-style avatar *creator* (sliders, 100s of combinations) | **Skip.** Combinatorial art work, and a B2B buyer wants *their* character, not a customer's selfie. |
| Photoreal human child face | **Actively avoid** — see below. |
| Voice/lipsync, gaze, blink, onset punch | **Keep.** These are what make a static drawing feel alive, and they already exist. |

### Human face or mascot? — a design judgement

Recommendation: **stylised mascot, Memoji-informed proportions — not a literal human
child head.**

- **Perception.** A robot with a human child's face sits deep in the uncanny valley, and
  the effect is worst in exactly the B2B settings (schools, clinics, retail floors) where
  a friendly face is supposed to do commercial work. A slightly abstract character gets
  the warmth without the "why is there a kid in the machine" reaction.
- **Consent and trust.** A recognisably human child on an autonomous machine invites
  questions about whose child it is and who approved the likeness. A mascot has no such
  question.
- **Brand.** Licensees put this on *their* robot. A neutral mascot is rebrandable; a
  specific human face is not.
- **What to keep from Memoji:** the *grammar* — big cranium, small jaw, 2× eye ratio, two
  highlight dots, soft top-down light, cheek blush. **What to drop:** ears, hair, neck,
  human skin realism. Replace with a rounder silhouette, a subtle antenna nub or cheek
  panel, and a slightly wider eye spacing, which reads "character" instead of "child".

A useful test: show the still at 360 px to five people who have not seen this doc. If
they say "cute robot", ship it. If they say "a kid", redo the silhouette.

### One more honest note on product fit

The current `/face` is a **glow face on black**: high contrast, readable at distance,
unmistakably a machine, and it does not need skin tones or lighting. A sticker face is a
**different product identity** — a character, not a spirit. Both are defensible; they
should not be mixed on the same panel. Keep `glow` as the B2B default and offer `sticker`
as a style a licensee can enable, or reserve `sticker` for the companion app and
humanoid robots with an actual head. That decision is the owner's, and it is bigger than
the drawing.

---

## Build plan (if the owner says go)

| Step | Work | Gate |
|---|---|---|
| 0 | Owner picks `glow` vs `sticker` as the B2B default | decision, no code |
| 1 | Draw `idle` + `joy` on the §A.7 grid; render with Canvas2D behind a `/robot-demo` toggle | owner judges the still at real distance |
| 2 | Add the 10 art pieces + 4 props; author the remaining 24 states as data | every state distinguishable in greyscale |
| 3 | Recognition test: 5 people, 1.5 s per state, name the emotion | ≥ 20/26 correct, no two states confused |
| 4 | Performance budget on the real panel: 512² at 60 fps, < 8 ms/frame | measured, not assumed |
| 5 | Face-tracking spike (MediaPipe, opt-in, desktop Chromium first) | works on the target robot; iOS labelled "untested" |

Do not skip step 3. The whole value of 26 states is that a viewer can *tell them apart*;
a table of numbers that renders to 26 similar faces is worse than 8 good ones.

---

## Appendix — channel notes

- The renderer should consume the **existing `FaceLook`** (20 channels:
  `eyeW eyeH eyeSlant pupil pupilX pupilY browTilt browRaise browAsym smile open pucker
  blush r g b r2 g2 b2 bounce`). Do not invent a parallel emotion vocabulary.
- Eight additive channels are needed for this style and are not in `FaceLook` today:
  `lidUpper`, `lidLower`, `eyeRound`, `mouthCorner`, `mouthWidth`, `teethShow`,
  `tongueShow`, `cheekRaise`. Add them as optional with defaults, exactly the way the v3
  channels were added. (`mouthCorner` is the single signed corner lift used by smile,
  frown and smirk; `cheekRaise` also drives blush intensity.)
- Props (tear, sweat, sparkle, "Z", "?", blush lines) are **not** face channels; keep
  them in a separate effect list driven by `(state, t)` so they cannot corrupt a blend.
- `emotion-core`'s `FaceParams` (16 ARKit-ish channels, used by the VRM path) and
  `FaceLook` are **different vocabularies**. Do not try to unify them in this work; map
  only where useful (`eyeSquint → lidLower`, `cheekRaise → cheekRaise`).

## Sources

- MediaPipe Face Landmarker — 478 landmarks, 52 blendshapes, WebGL delegate:
  <https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker>
- MediaPipe web-on-iOS Safari history (caution, dated):
  <https://github.com/google/mediapipe/issues/1427>
- Rive runtime licence (MIT) and pricing (free editor; exports without splash require a
  paid plan, Cadet $9/seat/mo annual): <https://rive.app/pricing>
- Memoji is not exposed outside Messages/FaceTime (`AvatarKit` is private):
  <https://reuben.science/posts/making-my-memoji>
- Repo: `packages/emotion-core/src/catalog.ts` (19 emotions),
  `packages/robot-face/src/index.ts` (`FACE_STATES`, `drawFace`, `ledFrame`,
  `createExpressionBlender`), `apps/web/lib/emotion-presentation.ts` (punch envelope),
  `apps/web/lib/emotion-orb-colors.ts` (`ORB_MOOD_RGB` accent palette).
