# QA report

Tested 31 December 2026 against the production build served by `vite preview` at `/Portfolio/`.

## Environment

- Windows 11, Intel Core Ultra 9 275HX, Node 26.15.1
- Google Chrome 159.0.8154.113, headless, rendering on the laptop's **integrated Intel GPU** through Direct3D 11
- Firefox and WebKit builds supplied by Playwright 1.66.0
- Phone and tablet results come from emulated screen sizes and touch, not real devices

## Automated checks

| Command                                  | Result                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| `npm ci`                                 | Pass                                                                    |
| `npm run format:check`                   | Pass                                                                    |
| `npm run lint`                           | Pass, no warnings                                                       |
| `npm run typecheck`                      | Pass                                                                    |
| `npm test`                               | 33 of 33                                                                |
| `npm run build`                          | Pass                                                                    |
| `node tests/browser/timeline.mjs <size>` | 256 of 256 across four sizes                                            |
| `node tests/browser/interact.mjs <size>` | 394 of 394 in Chrome across four sizes                                  |
| Same, `QA_BROWSER=firefox`, desktop      | 101 of 101                                                              |
| Same, `QA_BROWSER=webkit`, desktop       | 100 of 100                                                              |
| `node tests/browser/resize.mjs`          | 87 of 87 (seven window sizes, three quality levels, four scroll points) |
| `node tests/browser/extras.mjs`          | 9 of 9                                                                  |

## Browser matrix (Chrome)

|                                                       | 1440 × 900    | 1024 × 768    | 390 × 844     | 360 × 800     |
| ----------------------------------------------------- | ------------- | ------------- | ------------- | ------------- |
| Checkpoint every 5%, forwards                         | Pass          | Pass          | Pass          | Pass          |
| Every 5% again, backwards                             | Pass          | Pass          | Pass          | Pass          |
| Most pixels differing, forwards against backwards     | 0.06%         | 0.13%         | 0.26%         | 0.31%         |
| No overflow or overlapping controls                   | Pass          | Pass          | Pass          | Pass          |
| Six regions open, close and restore scroll            | Pass          | Pass          | Pass          | Pass          |
| Six deep links                                        | Pass          | Pass          | Pass          | Pass          |
| Skip, menu, Back button                               | Pass          | Pass          | Pass          | Pass          |
| Keyboard only, visible focus, Escape                  | Pass          | Pass          | Pass          | Pass          |
| Mouse: hover, drag, click, wheel                      | Pass          | Pass          | –             | –             |
| Touch: swipe to scroll, tap, drag to spin             | –             | –             | Pass          | Pass          |
| Reduced motion, no WebGL, lost context, no JavaScript | Pass          | Pass          | Pass          | Pass          |
| axe WCAG 2.2 A and AA, ten views                      | No violations | No violations | No violations | No violations |

Forward and backward pictures are compared with ambient clocks frozen, because clouds, stars and drones keep moving on purpose. A checkpoint fails above 0.4% of pixels.

Also confirmed: sound code is fetched only after sound is switched on, every request stays under `/Portfolio/`, Glitch never sat behind text in 21 samples across seven scroll points, and there were no console errors, page errors or failed requests.

## Performance

| Measure                                                 | Result                                        |
| ------------------------------------------------------- | --------------------------------------------- |
| First view, 3D                                          | 645 KB, 10 requests                           |
| First view, plain page                                  | 338 KB, 9 requests                            |
| 3D chunk / main chunk / sound chunk, before compression | 1,141 / 388 / 2 KB                            |
| First contentful paint, local server                    | 0.2 s                                         |
| 3D scene ready, local server                            | 2.2 s                                         |
| Whole journey scrolled in 12 s                          | 59.8 fps average, slowest frame 33 ms         |
| Idle cover, idle explore, opening a panel               | 59.8 to 60 fps                                |
| High, medium and low quality, four scroll points each   | 60 fps                                        |
| Emulated phone, CPU slowed 4×                           | 60 fps, slowest frame 17 ms                   |
| 20 open and close cycles                                | GPU objects unchanged, memory 10.5 to 11.2 MB |

Frame rate is capped at 60 by the display. The integrated GPU is typical of laptops, but this processor is faster than most. **The phone figure still used the laptop's GPU, so the brief's 30 fps phone target is not proven.**

Lighthouse 13.8.0, desktop preset:

|            | Performance | Accessibility | Best practices | SEO |
| ---------- | ----------- | ------------- | -------------- | --- |
| Plain page | 100         | 100           | 100            | 100 |
| 3D version | 79          | 100           | 100            | 100 |

The 3D score is held back by 460 ms of blocking work while the planets are generated. Text and controls are already on screen by then.

## Defects found and fixed

| Rank | Defect                                                                                                             | Fix                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| P0   | Terrain shaders took over a minute to compile on Windows                                                           | Noise is precomputed into a small volume and baking is split into small passes. The scene is ready in about 2 s              |
| P0   | The scene went black at some window sizes                                                                          | An invalid number in the crack glow was spread by bloom. Fixed at the source, with a guard on every shader and a resize test |
| P0   | On touch screens, tapping the planet opened a panel that closed at once                                            | Taps now act on the click event                                                                                              |
| P1   | Closing a panel lost keyboard focus; so did Skip                                                                   | Focus returns to the region, or moves to the regions after Skip                                                              |
| P1   | Shards and flash overexposed, terrain too patterned, phone labels colliding                                        | Reworked lighting, terrain and phone layout. See `screenshots/before`                                                        |
| P1   | 100 ms stall when Ruinworld first appeared                                                                         | All shaders compile before the scene is shown                                                                                |
| P2   | Wormhole off screen, stale hover label, header showing through panels, plain-page anchors drifting as fonts loaded | Fixed                                                                                                                        |

No P0 or P1 defects are known to remain.

## Known limitations

- **No resume file was supplied.** Resume buttons open an email request until one is added.
- **No real phone, tablet or Safari on Apple hardware was tested.**
- **Not deployed.** The live site was not touched.
- LinkedIn and LeetCode refuse automated requests (codes 999 and 403), so those two links need a click by hand. All four repositories and the GitHub profile returned 200.
- Chrome logs one deprecation warning, `THREE.Clock`, from inside React Three Fiber 9.8.2. It is harmless and not from this code.
- Shard faces look slightly soft in the few moments they pass right by the camera (P3).
- The frame-rate and sound checks confirm behaviour, but nobody has listened to the sound.

## Content sources

Facts and numbers were checked against `docs/ORIGINAL_BRIEF.txt`, and unit tests keep them in step. The brief asks for a problem and a design decision on each large project card without giving the words, so those come from Ankit's career profile. The interview platform's problem line is an interpretation and should be confirmed. The skill-to-project map was checked against the public repositories on 30 December 2026.

## Screenshots

- `screenshots/final/<size>/000.jpg` to `100.jpg`: every 5%, no gaps, for all four sizes
- `screenshots/final/<size>/`: panels, menu, wormhole and plain page
- `screenshots/final/desktop-firefox/` and `desktop-webkit/`: panels and menu in the other engines
- `screenshots/before/`: earlier versions of the defects above
