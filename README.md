# Claude Lottie Forge

Claude writes real Lottie animations for your app or website, and renders them to video too. No After Effects.

![demo](docs/demo.gif)

## What it does

- **Real Lottie JSON** (bodymovin 5.7) that plays in lottie-web, dotLottie, lottie-ios, lottie-android, Flutter and React
- **A tiny builder** (`lottie-kit.mjs`): rect / ellipse / star / polygon / SVG-path shapes, fills, strokes, trim paths,
  parenting, path morphs, position / scale / rotation / opacity keyframes with named or cubic-bezier easing (overshoot included)
- **Validated**: every file is loaded in lottie-web in headless Chromium and checked for errors, frame count and visible geometry
- **9 ready-made animations**: checkmark, error shake, spinner, heart pop, bell ring, upload arrow, sparkles, loading dots, confetti burst
- **Renders to video**: MP4, transparent ProRes MOV, GIF, WebM, in three looks (plain player, app card, grid)
- **`preview.html`**: a live grid of every animation that works straight from disk, drag in any `.json` to check it
- Files are tiny: 2–8 KB for icons

## Install

**As a plugin (recommended)**

```
/plugin marketplace add flowerbed/claude-lottie-forge
/plugin install lottie-forge@claude-lottie-forge
```

**Manual**

```bash
cp -r skills/lottie-forge ~/.claude/skills/
cd ~/.claude/skills/lottie-forge && npm install
```

Needs Node 18+. Video rendering also needs `ffmpeg` and Playwright's Chromium (`npx playwright install chromium`).
lottie-web is vendored, so everything works offline.

## Example prompts

- "Make a Lottie success checkmark for our checkout page, brand green #16a34a, under 5 KB."
- "I need a loading spinner Lottie that loops seamlessly, purple to pink."
- "Create a like-button heart pop with a burst of little particles."
- "Animate a notification bell that rings and shows a red badge, then give me an MP4 for the launch video."
- "Confetti burst Lottie for when a user finishes onboarding, plus a transparent .mov I can drop in Premiere."
- "Turn this SVG icon into a Lottie that draws itself on."

## Templates (for rendering)

| Template | Look | Use it for |
|---|---|---|
| `player` | just the animation, fitted to the frame | overlays (`--alpha`), GIFs for docs |
| `card` | on an app-style card with a label, dark or light | socials, product demos, README hero |
| `grid` | many animations at once, popping in and looping | showreels, design-system overviews |

## Spec reference (short)

```json
{
  "name": "checkmark", "width": 512, "height": 512, "fps": 60, "duration": 2,
  "layers": [
    { "name": "disc", "type": "ellipse", "size": [300, 300], "fill": "#22c55e",
      "animate": { "scale": [[0, 0, "outBack"], [0.5, 100]] } },
    { "name": "check", "type": "path", "d": "M -66 6 L -20 50 L 70 -46",
      "stroke": { "color": "#ffffff", "width": 32 }, "trim": { "end": 0 },
      "animate": { "trimEnd": [[0.42, 0, "inOutCubic"], [0.98, 100]] } }
  ]
}
```

- **Layers** (back to front): `position, anchor, scale, rotation, opacity, in, out, parent, animate, shapes[]`
- **Shapes**: `rect, ellipse, star, polygon, path (SVG d), line` with `fill, stroke, trim` and their own transform
- **Animatable**: transforms, `trimStart/End/Offset`, `strokeWidth`, `strokeColor`, `fillColor`, opacities, `size`, `radius`, star radii, path `d` (morph)
- **Keyframes**: `[seconds, value, ease]`, eases like `outBack`, `inOutCubic`, `hold`, or `[x1, y1, x2, y2]`
- **`.mjs` specs** for loops and seeded randomness (see `examples/confetti.mjs`)

Full reference: [`skills/lottie-forge/SKILL.md`](skills/lottie-forge/SKILL.md).

## Rendering CLI

```bash
cd skills/lottie-forge
node scripts/build.mjs examples/checkmark.json --out out/checkmark.json          # spec -> Lottie JSON
node scripts/validate.mjs out/checkmark.json                                      # load-test in lottie-web
node scripts/build.mjs examples/checkmark.json --render out/checkmark.mp4        # -> video
node scripts/build.mjs examples/confetti.mjs --alpha --render out/confetti.mov    # transparent overlay
node scripts/build.mjs examples/bell.json --template card --theme light --label "3 new notifications" --render out/bell.mp4
node scripts/build.mjs --grid examples/lottie/*.json --columns 5 --render out/all.mp4
```

Flags: `--template player|card`, `--grid`, `--size`, `--width/--height`, `--fps`, `--loops`, `--hold`, `--bg`, `--label`, `--sublabel`, `--theme`, `--alpha`, `--still <seconds>`.

## Using the JSON

```html
<script src="https://unpkg.com/lottie-web/build/player/lottie.min.js"></script>
<div id="anim" style="width:160px;height:160px"></div>
<script>
  lottie.loadAnimation({ container: anim, renderer: 'svg', loop: false, autoplay: true, path: '/anim/checkmark.json' });
</script>
```

- **dotLottie web component**: `<dotlottie-wc src="/anim/checkmark.json" autoplay loop></dotlottie-wc>`
- **React**: `lottie-react` → `<Lottie animationData={checkmark} loop={false} />`
- **iOS / Android / Flutter**: `lottie-ios`, `lottie-android`, `lottie` package, same file
- **No After Effects anywhere**: Claude edits the spec, you rebuild, done. Hand the JSON to LottieFiles if a designer wants to tweak it visually.

## Output formats

| Output | What you get |
|---|---|
| `.json` | the Lottie animation itself, for web and apps |
| `.mp4` | H.264 video of the animation |
| `.mov` + `--alpha` | ProRes 4444 with transparency for Premiere / Resolve / Final Cut |
| `.gif` / `.webm` | looping previews for docs and socials |
| `.png` + `--still` | a single frame to check the design |

## How it works

`lottie-kit.mjs` compiles the spec into Lottie's layer / shape-group / keyframe structure (cubic-bezier
easing tangents, trim paths, parenting, bezier paths parsed from SVG `d`). To render video, a template page
loads the vendored lottie-web and exposes `MG.seek(t)`, which calls `goToAndStop(frame, true)`: a pure function of
time. Playwright steps through every frame in headless Chromium and pipes the screenshots into ffmpeg.

## License

MIT © 2026 AI Samson. Bundles [lottie-web](https://github.com/airbnb/lottie-web) (MIT, Airbnb), see `skills/lottie-forge/templates/vendor/LICENSE-lottie-web.md`.

---

Part of the Claude Motion Skills collection — 10 repos that turn Claude into a motion designer.
