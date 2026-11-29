# Evidence: Story 002, 3D shop world on Three.js r170

**Story:** `production/epics/afecto-brew-bond/story-002-shop-world-r170.md`
**Captured:** 2026-11-29, test build (`VITE_TEST_BUILD=true`), headless Chromium, Kiosk in its opening state
**Stamp:** `story-002-shop-world-r170/stamp.txt`

| Size | Port | Prototype |
|---|---|---|
| Phone 400×844 | `story-002-shop-world-r170/port-kiosk-phone.png` | `story-002-shop-world-r170/prototype-kiosk-phone.png` |
| Laptop 1100×800 | `story-002-shop-world-r170/port-kiosk-laptop.png` | `story-002-shop-world-r170/prototype-kiosk-laptop.png` |

## Observed

- Isometric orthographic view, cutaway walls on −Z and −X, toon shading, ink outlines, rim light, city block, furniture and the "You" label all match the prototype.
- No console errors. Kiosk opening state: 14,388 triangles, 186 draw calls (after the character detail cut).
- `story-002-shop-world-r170/port-kiosk-character-closeup.png`: lower-detail head and hair still read round, and the outline sits evenly (outline-centre fix).
- The port shows the shop larger than the prototype because the bottom panel is not ported yet, so the auto-fit only reserves room for the top HUD.

## Close-out run (2026-11-29, test build, headless Chromium)

Each check drove `window.__afectoWorld` from a Playwright script.

- **Order bubbles, patience rings, mood pop-up, Tap to clear:** four guests went in, with patience at 85%, 45%, 15% and 60%. One was seated at the table and then stood up, leaving a cup. One went out with `slow`.
  - Bubbles with patience rings, the "Too slow!" pop-up and the "Tap to clear" label over the cup all show, with no console errors.
  - Screenshots: `story-002-shop-world-r170/port-kiosk-bubbles-laptop.png` and `-phone.png`. Kiosk with 4 guests: 21,252 triangles.
  - On the phone the queued guests' bubbles overlap one another.
- **Tile-tap raycast:** a click at the projected centre of floor cell 9 called `onCell(9, 'live')`. A click on the table called `onCell(8, 'live')`. Pass.
- **Tab hidden:** with `visibilityState` faked to hidden and `visibilitychange` fired, the world reported `running: false` and made 0 renders in 1 s. It made 8 before and 8 after shown again; SwiftShader renders that slowly. Pass.
- **Pixel ratio cap:** at device scale factor 3, `renderer.getPixelRatio()` returned 2. Pass.
- **No WebGL:** Chromium was run with `--disable-webgl --disable-3d-apis`. No canvas and no world were created. The 2D floor plan SVG shows the counter, stool, plant, table with chairs and door mat. Screenshots: `story-002-shop-world-r170/fallback-floorplan-laptop.png` and `-phone.png`. Pass.

## Colour management (2026-11-29, after /story-done)

At `/story-done`, the own call "colour management off" was changed to proper colour management.
- **Setup:** sRGB output, sRGB canvas textures, linear lighting.
- **Retuned values:** ambient 0.72 → 0.485 (0.72^2.2) and toon ramp 0,48,92 → 0,80,168. Light intensities are still scaled by π (r155+ physical units).
- **Retaken:** every port screenshot (`port-kiosk-*`, `-bubbles-*`, `-character-closeup`), and the stamp re-hashed. The Kiosk still matches the prototype's colours and shading steps. No console errors; the Tap-to-clear label and patience rings show.
- **Not retaken:** the fallback floor plan screenshots. That plan is SVG and is unaffected.

## Budget

- Triangle budget: after the character detail cut, the programmer measured the fully staffed Flagship (stage musician, 12 furniture pieces, 8 guests, city) at 53,178 triangles including outlines, under 60,000. It was 71,070 before. A stress case with 22 guests and about 45 furniture pieces is 99,854.

## Sign-off

**Lead sign-off:** Approved
