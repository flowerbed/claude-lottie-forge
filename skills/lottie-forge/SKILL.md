---
name: lottie-forge
description: Write real Lottie (bodymovin) JSON animations from scratch — animated icons, loaders and spinners, checkmarks, success / error states, like-heart pops, notification bells, upload arrows, sparkles, confetti bursts, micro-interactions — ready to drop into a website or app with lottie-web, dotLottie, lottie-ios or lottie-android, and render them to MP4, transparent MOV or GIF. Use whenever the user says "make a Lottie", "Lottie animation", "bodymovin JSON", "animated icon for my app", "loading spinner animation", "success checkmark animation", "animate this icon", "micro-interaction", "empty state animation", "confetti animation", or wants a lightweight vector animation without After Effects.
---

# Lottie Forge

You write a small spec (layers of shapes + keyframes). `scripts/lottie-kit.mjs` turns it into a valid
Lottie 5.7 JSON file. `scripts/validate.mjs` proves it loads in lottie-web. The render templates play it
with lottie-web and `goToAndStop(frame)`, so it can also be rendered to video. No After Effects needed.

## One-time setup
The skill folder is the directory containing this SKILL.md.
```bash
cd <skill-dir> && npm install
```
lottie-web is vendored in `templates/vendor/lottie.min.js`, so rendering and previews work offline.

## Workflow
1. Write the spec to a file (e.g. `out/specs/success.json`). Use `.mjs` when you need loops or randomness (see `examples/confetti.mjs`).
2. Build + validate:
   ```bash
   node scripts/build.mjs out/specs/success.json --out out/lottie/success.json
   node scripts/validate.mjs out/lottie/success.json
   ```
3. Render stills at 3 key moments and **look at them with Read**:
   ```bash
   node scripts/build.mjs out/specs/success.json --render out/check.png --still 0.4
   ```
4. Fix timing / sizes / colours, rebuild. Then deliver the `.json` (and a video if asked).
5. Tell the user how to use it (snippets below) and the file size.

## Spec
```jsonc
{
  "name": "success", "width": 512, "height": 512, "fps": 60, "duration": 2.0,   // seconds
  "layers": [                       // BACK to FRONT: later layers draw on top
    {
      "name": "disc",
      "position": [256, 256], "anchor": [0, 0], "scale": 100, "rotation": 0, "opacity": 100,
      "in": 0, "out": 2.0,          // visible time range (s)
      "parent": "otherLayer",       // inherit another layer's transform (e.g. bell clapper)
      "animate": {                  // layer transform keyframes
        "scale": [[0, 0, "outBack"], [0.5, 100]],
        "position": [[1.0, [256, 256], "inOutSine"], [1.1, [236, 256]]],
        "rotation": [[0, 0], [1, 360]], "opacity": [[0, 0], [0.2, 100]]
      },
      "shapes": [ /* Shape objects, back to front */ ]
      // or single-shape shorthand: put the shape fields (type, size, fill, stroke, trim, d...) on the layer
    }
  ]
}
```
Shape fields:
| Field | Use |
|---|---|
| `type` | `rect`, `ellipse`, `star`, `polygon`, `path`, `line` |
| `size` `[w,h]`, `radius` | rect / ellipse size, rect corner radius |
| `points`, `outerRadius`, `innerRadius`, `outerRoundness`, `innerRoundness` | star / polygon |
| `d` | SVG path data for `path` (M L H V C S Q T Z, abs or rel; no arcs: use C curves or ellipses). Centre your coordinates on 0,0 and move with `position` |
| `from`, `to` | `line` end points |
| `fill` | `"#hex"` or `{ "color", "opacity" }` |
| `stroke` | `{ "color", "width", "cap": round|butt|square, "join": round|miter|bevel, "opacity", "dash": [dash, gap] }` |
| `trim` | `{ "start": 0, "end": 100, "offset": 0 }` (percent; the classic "draw on" effect) |
| `position`, `anchor`, `scale`, `rotation`, `opacity` | the shape group's own transform |
| `animate` | `position scale rotation opacity trimStart trimEnd trimOffset strokeWidth strokeColor strokeOpacity fillColor fillOpacity size radius outerRadius innerRadius d` (path morph: same vertex count in every key) |

Keyframes are `[time, value, ease]`; the ease shapes the motion from that key to the next. Values: numbers,
`[x, y]`, `"#hex"` for colours, scale as a number or `[sx, sy]` (percent). Eases: `linear smooth ease easeIn
easeOut easeInOut inSine outSine inOutSine inQuad outQuad inOutQuad inCubic outCubic inOutCubic outQuart
inOutQuart inExpo outExpo inOutExpo inBack outBack outBackStrong inOutBack hold`, or a cubic-bezier array
`[x1, y1, x2, y2]` (y may go past 0..1 for overshoot). Default `smooth`.

Programmatic specs (`.mjs`) export the spec object (or a function returning it). Helpers:
`import { rng, keys, EASES } from '../scripts/lottie-kit.mjs'` — `rng(seed)` is deterministic random,
`keys(t0, t1, n, t => value)` samples a function into keyframes (gravity arcs, wobbles).

## Motion recipes that look premium
- Pop in: `scale [[t, 0, "outBack"], [t+0.45, 100]]`; settle with a small second bump (100 → 106 → 100).
- Draw on: `trim.end 0` + `trimEnd [[t, 0, "inOutCubic"], [t+0.5, 100]]`, round caps.
- Stagger elements by 0.08–0.15 s. Shake: ±20 px position keys every 0.1 s, `inOutSine`, decaying.
- Seamless loops: first and last keys identical; for a spinner, keep total rotation + trim offset a multiple of 360°.
- Burst: a ring with growing `scale` and shrinking `strokeWidth`, plus 6–40 particles on short arcs.
- Keep files small: few layers, short durations, `fps` 60 for UI, 30 is fine for big scenes.

## Render to video
`build.mjs --render` builds a render spec and calls `scripts/render.mjs` for you. Templates:
| `--template` | Look |
|---|---|
| `player` (default) | the animation alone, fitted to the frame; with `--alpha` it is a clean transparent overlay |
| `card` | on an app-style card with `--label` / `--sublabel`, `--theme dark|light`, for socials and demos |
| `--grid` | many animations at once (pass several files), cells pop in and loop; `--columns`, `--title` |

```bash
node scripts/build.mjs examples/checkmark.json --render out/check.mp4                     # 1080x1080 MP4
node scripts/build.mjs examples/checkmark.json --render out/check.mov --alpha             # ProRes 4444 + alpha
node scripts/build.mjs examples/heart.json --render out/heart.gif --size 480 --fps 20 --loops 2
node scripts/build.mjs examples/bell.json --template card --theme light --label "3 new notifications" --render out/bell.mp4
node scripts/build.mjs --grid examples/lottie/*.json --columns 5 --render out/all.mp4
```
Flags: `--size N` or `--width/--height`, `--fps` (video fps, default 30), `--loops`, `--hold` (seconds on the last
frame), `--padding` (player), `--bg "#hex"`, `--duration`, `--still T` (PNG). Any existing Lottie file (e.g. from
LottieFiles) can be passed instead of a spec. You can also call the renderer directly:
`node scripts/render.mjs --page templates/player.html --spec <lottie.json> --width 1080 --height 1080 --out x.mp4`.

## Using the JSON (tell the user)
Web, lottie-web:
```html
<script src="https://unpkg.com/lottie-web/build/player/lottie.min.js"></script>
<div id="anim" style="width:160px;height:160px"></div>
<script>lottie.loadAnimation({ container: anim, renderer: 'svg', loop: false, autoplay: true, path: '/anim/success.json' });</script>
```
Web component (dotLottie player): `<script src="https://unpkg.com/@lottiefiles/dotlottie-wc/dist/dotlottie-wc.js" type="module"></script>`
then `<dotlottie-wc src="/anim/success.json" autoplay loop style="width:160px"></dotlottie-wc>`.
React: `lottie-react` (`<Lottie animationData={json} loop={false} />`). iOS: `lottie-ios` `LottieAnimationView(name:)`.
Android: `lottie-android` `LottieAnimationView` with `app:lottie_rawRes`. Flutter: `lottie` package `Lottie.asset()`.
Convert to `.lottie` (zipped) with the LottieFiles tools if wanted. Preview everything locally: open `preview.html`
(drag any .json onto it). After rebuilding examples, refresh with
`node scripts/build.mjs examples/*.json examples/*.mjs --outdir examples/lottie --bundle`.

## Editor tips
Render `--alpha` MOVs and drop them on a track above footage in Premiere / Resolve / Final Cut (ProRes 4444
keeps the transparency). Use `--size 2160` for crisp 4K overlays — it is vector, so any size is sharp.

## Examples
`examples/`: `checkmark`, `error`, `spinner`, `heart`, `bell`, `upload`, `sparkles`, `loading-dots` (JSON specs),
`confetti.mjs` (programmatic). Built Lottie files live in `examples/lottie/`.
