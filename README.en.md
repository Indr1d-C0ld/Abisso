# ABISSO

*[Italiano](README.md) · English*

**An analytical study of depth-charge damage to the U-boats of the Second World War**
(North Atlantic, 1939–1945). *Abisso* is Italian for “abyss”.

A physical model built on open literature, a 3D scene that reconstructs the burst and its
consequences over time, and an archive of historical cases in which what is documented is
always kept apart from what is assumed.

**Online: <https://timrouter.dns.army/abisso/en.html>**

[![Test](https://github.com/Indr1d-C0ld/Abisso/actions/workflows/test.yml/badge.svg)](https://github.com/Indr1d-C0ld/Abisso/actions/workflows/test.yml)

![A tear in the side of a Type VIIC: plating torn into petals, bent frames, paint blown off](docs/img/squarcio.jpg)

> A study model, not an operational tool. Every formula declares its source and its status:
> *verified*, *reconstructed* or *not found*. The verdict is an index calibrated on a period
> estimate, not a prediction.

## What it does

- **Calculates** the damage one or more charges do to a boat: peak pressure, impulse, rupture
  radius scaled by charge, hull and depth, damage level for each compartment.
- **Reconstructs over time** the descent of the charges, the shock wave, the gas bubble with its jet
  and the whipping of the hull, flooding, trim, surfacing or implosion. Each phase has its own time
  scale (milliseconds, tenths of a second, minutes), stated on the timeline.
- **Shows the damage on the hull**: dented plating catching the light, bays pushed in between the
  frames, paint blown down to primer and bare steel around the burst, tears with rolled edges and
  broken frames, debris, water in the compartments, load on the bulkheads, chlorine in the battery
  rooms, oil on the surface.
- **Lets you step inside**: furnished compartments for all five families, seen in cutaway or walked
  through on foot, with tears, jets of water, darkness and chlorine where the calculation puts them.
- **Sums up** the attack at the top of the report (distance, rupture radius, flooded compartments,
  water, trim, fate) and keeps the detail in four tabs: *Outcome*, *Damage*, *Physics*, *Sources*.
- **Responds as you experiment**: when you move a slider the reconstruction stays at the moment you
  are looking at, and the damage changes there.
- **Compares** two cases side by side with the same camera and the same timeline.
- **Estimates the hit probability**: repeats the attack 8,000 times with the aiming errors measured
  at the time (OEG Report 51, 1946), draws where the salvos fall and compares with wartime results.
- **Can be shared with a link**: whoever opens it sees the same case, recalculated in their browser.
  The data sit after the `#`, so they never reach the server.
- **Attacks from the air**: sticks of depth bombs dropped by Hudsons, Avengers and Liberators, with
  the fall, the burst near the surface and the water columns. The boat can be caught on the surface.
- **Lets the crew respond**: bilge pumps, hydroplanes and motors fight for depth, with the capacities
  and areas given in period manuals. They can be switched off with a click, and the report compares
  the two outcomes.
- **Reconstructs historical cases** (U-99, U-110, U-118, U-175, U-202, U-505, U-569, U-570, U-701,
  U-736) with a guided camera and, for each phase, one *Documented* line and one *Assumption* line.
- **Surfaces in a real sea**: waves, overcast sky, foam where the hull cuts the water, an oil slick
  that damps the ripples.
- **Exports** PNG images and WebM video at 30 frames per second, entirely in the browser.
- **Speaks Italian and English**: the link at the top right switches language and keeps the case and the tab.

## Interface

![The Studio: controls, reconstruction and report](docs/img/interfaccia-en.jpg)

The attack on the left, the reconstruction with the view controls in the middle, the report on the right.

| Key | Effect |
|---|---|
| `Space` | play or pause the reconstruction |
| `←` `→` | half a second back or forward; with `Shift`, one frame |
| `Home` `End` | to the start or the end |
| `1`–`6`, `R` | fixed cameras, director |
| `A`, `S`, `L` | look, damage thresholds, legend |
| `I`, `V` | cutaway, walk-through (`W` `S` to walk, `A` `D` to turn, `Esc` to leave) |
| `H`, `F` | hide the panels, full screen |
| `?` | complete list |

## Interiors

![A VIIC with its side removed, stern to bow, and the control room up close](docs/img/spaccato.jpg)

**Cutaway**: the side facing you disappears and leaves the compartments, from the electric motors to the bow torpedoes.
**Walk-through**: you walk inside, from one bulkhead to the next, and climb into the conning tower.

![Six compartments: control room, engine room, officers and radio, bow torpedoes of the VIIC; control room of the XXI; mine shafts of the XB](docs/img/interni.jpg)

The bulkheads are at the frames given by the German manuals and the 1946 reports. Putting them in the right place
also corrected the calculation: flooding and trim depend on where one compartment ends and the next begins.

![The breached control room by torchlight; the same room flooded; chlorine in the battery compartment](docs/img/interni-danno.jpg)

The damage is the same as seen from outside. Where the plating gives way the petals open, the jet comes in and the
lamps fail. The water rises as calculated, the gauges show depth and trim, and in the dark you go by torchlight.

The Type II and many details of the XXI are reconstructed: what was read and what was inferred is listed in
[`docs/FONTI-INTERNI.md`](docs/FONTI-INTERNI.md) (in Italian).

## Hit probability

![Plan of 900 attacks for a single charge, Hedgehog and Squid, coloured by outcome](docs/img/probabilita.jpg)

Single charge, Hedgehog and Squid against the same boat at 4 knots, bow to the right. Each dot is the centre of a
salvo, the dashed circle contains half of the attacks. The depth charge arrives when the last known
position is already half a minute old; Hedgehog and Squid fire ahead and miss by less.

## Air attack

![A Hudson and an Avenger drop four bombs; the water columns around a surfaced Type VIIC; the shock front under the hull](docs/img/attacco-aereo.jpg)

Four depth bombs (British Mark VIII and XI, American Mark 17 and 47), from one to eight in a stick, with
course and interval of your choice. The damage formula is the same as for ship weapons, untouched. With the
aiming errors measured on photographs from 1943, four bombs on a boat in sight give a loss in 28–39% of cases, depending on course;
British aircraft achieved 28%.

Four real cases: U-570, which surrendered to a Hudson; U-701, sunk by an A-29 off Cape Hatteras; U-569 and
U-118, hit by Avengers from the escort carrier Bogue.

## Pumps, planes and motors

![Bow and stern planes tilted by the calculation; chart of depth with and without the crew's response](docs/img/pompe-timoni-en.jpg)

The same VIIC, the same attack at 14 m. If the crew pumps, steers and goes to full ahead, the boat surfaces in two
minutes. If it only blows air into the tanks, the boat rises a little, plunges again and passes collapse depth within
three minutes. The pumps alone count for little: at 70 m they balance a 6 cm² hole. Speed matters more, because the
planes push with its square.

When a compartment is lost, so is its equipment: control room breached, no pumps and no planes; batteries under
water, no power. On screen the planes tilt by the calculated angles and the propellers turn with the speed.

## Gallery

| | |
|---|---|
| ![Atlantic look](docs/img/studio-atlantico.jpg) | ![Damage thresholds](docs/img/soglie.jpg) |
| *Atlantic* look: water, light and particles change with depth. | *Damage thresholds*: rupture, flooding, leaks and shock around the charge. |
| ![Flooding](docs/img/allagamento.jpg) | ![Implosion](docs/img/implosione.jpg) |
| Cutaway in the *Inspection* look: water in the compartments with a level free surface. | Beyond collapse depth: sections crushed between bays and a cloud of air. |

| ![Flash](docs/img/lampo.jpg) | ![Bubble](docs/img/bolla.jpg) |
|---|---|
| The burst lights up the hull; the shock front bends the image like a lens. | The gas bubble contracts, ripples and leaves a cloud of small bubbles. |

**Surfacing**: a VIIC hit aft and out of control breaks the surface with its bow, then levels out.

![A VIIC breaks the surface with its bow](docs/img/emersione.jpg)

**Side-by-side comparison**: the same VIIC hit at 8 m (sinks) and at 12 m (surfaces).

![Comparison of two cases](docs/img/confronto-en.jpg)

**Historical case**: U-505, 4 June 1944, five moments of the guided reconstruction.

![U-505](docs/img/caso-u505-en.jpg)

**Model archive**: five families of boats (IIB, VIIC, IXC, XB, XXI, with the 1944 variants) and nine
ship weapons (Mark VII, Mark VII Heavy, Mark X, US Mark 6, 7 and 9, Hedgehog, Squid). Aircraft and
air-dropped bombs are instead built by the code, from catalogue measurements.

| ![Boats](docs/img/battelli.jpg) | ![Weapons](docs/img/armi.jpg) |
|---|---|

## Getting started

Node.js 22.15 or later is required.

```bash
npm install
npm run dev        # http://localhost:8080 in Italian, http://localhost:8080/en.html in English
npm test           # 129 tests: calibration, catalogue, physics, historical cases, air weapons, crew, interiors, video, interface, rendering, links, probability, loading, languages
npm run build      # type check + static site in dist/
npm run smoke      # headless screenshots (needs `npm run preview` running)
node scripts/comprimi-modelli.mjs   # compresses new GLBs in public/models
```

**What gets downloaded.** About 2 MB on opening: interface, 3D engine, the boat and weapon of the
case. Controls and report appear while the 3D engine is still on its way; other models, gallery and
charts arrive when needed. The models are compressed with `EXT_meshopt_compression`, with a position
error of less than a millimetre.

The build is a static site with a relative base: it can be served from any folder. Fonts are hosted
locally, with no external resources at run time. The interface is designed for desktop computers.

**Languages.** `index.html` is in Italian and `en.html` in English, with the same program: the language comes from
`<html lang>`. In the sources every text is written `L("italiano", "English")`, the two versions side by side,
and a test fails if one is missing. Code comments and the source notes in `docs/` are in Italian.

## The physical model

| Phenomenon | Formula or figure | Source | Status |
|---|---|---|---|
| Peak pressure | Cole's similitude, 52.16 MPa, exponent 1.13 | Cole 1948 | verified |
| Rupture radius | 6.1 m for the Mark VII on a VIIC at 75 m | Royal Navy estimate | calibration |
| Bubble: maximum radius | 3.50 · W^⅓ / (d + 10)^⅓ | Swisdak 1978 | verified |
| Bubble: cycles and rise | period and radius ratios; 12.3 √W / (d + 10) | Riley 2010, Brainard 2015 | √W reconstructed |
| Bubble jet | anisotropy ζ = 0.195 γ⁻², vector sum with buoyancy | Supponen et al. 2016 | verified |
| Hull whipping | first free–free mode, virtual mass 2 × displacement | Yin et al. 2014, Stettler 1995 | illustrative amplitude |
| Plating between frames | δ/H = 0.506 φ − 0.158 | Nurick–Martin, Yuen et al. 2017 | extrapolated |
| Thicknesses and frames | VIIC 22 mm, spacing 600 mm; IXC/40 18 mm; XXI 26/18 mm | ONI 1941 (U-570), Portsmouth 1946 | verified |
| Submerged trim | Δ · BG · tan θ = w · x | USNA EN400 | BG estimated |
| Compressed air | VIIC: 12 cylinders of 325 l at 205 at | M.Dv. 371,181 (1940) | verified |
| Bilge pumps | VIIC: 1658 l/min at 15 m, 700 at 105 m | M.Dv. 371,181 (1940) | verified, 57 m reconstructed |
| Hydroplanes | VIIC: 4.8 m² forward, 4.5 aft, up to 30–35° | M.Dv. 371,181 (1940) | lift assumed |
| Hull lift | SUBOFF derivatives, adapted to the slenderness | Roddy 1990, via Kıyçak and Kınacı 2023 | adaptation reconstructed |
| Rise of the oil | Johansen's law, 7.6 cm/s for 2 mm droplets | Nordam et al. 2020 | diameter assumed |
| Aiming error | E = √(60² + 240 v² + 22 v³) yards, scaled with the blind time | OEG Report 51, 1946 | verified |
| Aircraft aiming error | means 139 × 66 feet along the track, 124 × 75 across | OEG Report 51, 1946, ch. 12 | verified |
| Implosion | compression in 37 ms | Rule 2018 (USS Scorpion) | shape is a rendering choice |

The complete sources, with pages and links, are in these notes (in Italian):

- [`docs/FONTI-RISPOSTA.md`](docs/FONTI-RISPOSTA.md): bubble, jet, whipping, surface
- [`docs/FONTI-LAMIERA.md`](docs/FONTI-LAMIERA.md): plating, frames, thicknesses, petalling
- [`docs/FONTI-CONSEGUENZE.md`](docs/FONTI-CONSEGUENZE.md): water, trim, chlorine, oil, implosion
- [`docs/FONTI-POMPE-TIMONI.md`](docs/FONTI-POMPE-TIMONI.md): pumps, planes, motors, conduct of the crew
- [`docs/FONTI-INTERNI.md`](docs/FONTI-INTERNI.md): bulkheads, compartments, furnishings, what is reconstructed
- [`docs/FONTI-PROBABILITA.md`](docs/FONTI-PROBABILITA.md): aiming errors, hit probability, comparison with the war
- [`docs/FONTI-ARMI-AEREE.md`](docs/FONTI-ARMI-AEREE.md): bombs, release, aircraft aiming errors, cases, surfaced boat
- [`docs/PIANO-MOTORE-DANNI.md`](docs/PIANO-MOTORE-DANNI.md): plan of the phases and their status

### Declared limits

- The distance between centre of gravity and centre of buoyancy of the U-boats was not found: large
  trim angles depend on an estimate.
- The VIIC's 250 m collapse depth has no confirmation in a period document.
- No production rate for chlorine: the mist in the battery rooms is only a rendering choice.
- The conduct of the crew (when it blows, pumps, speeds up) is an assumption inspired by the diving regulations.
- In U-99, U-110, U-175 and U-505 motors and planes are switched off because the real boat came up at once: this
  is inferred from the outcome, not documented.
- For the pumps, the VIIC manual also gives a table with lower figures than the capacities used here.
- In the historical events the miss distance in metres is almost never documented: the model chooses it, and the
  record says so.
- The hit probability is more optimistic than history, above all for Hedgehog.
- For the air-dropped bombs the sinking speed in water was not found: 3 m/s is an estimate. All aircraft attack from
  30 m at 175 knots, even in the cases where the real one did otherwise.
- Interiors: the layout of the Type II and many details of the XXI are reconstructed; where the joints leak is an assumption.
- The sea bed, list to one side, gunfire, rockets and homing torpedoes are not modelled.

## Structure

| Path | Contents |
|---|---|
| `src/sim/model.ts` | Damage model: Cole, bubble, rupture radius, levels, flooding |
| `src/sim/timeline.ts` | Timeline: real time ↔ screen time for each phase |
| `src/sim/response.ts` | Bubble jet, cycles, hull whipping, surface effects |
| `src/sim/plate.ts` | Plating between frames, damage number, petals |
| `src/sim/hydrostatics.ts` | Weight, trim, blowing, sinking, surfacing, implosion |
| `src/sim/crew.ts` | Pumps, hydroplanes, motors: curves, areas, what gets lost |
| `src/sim/fate.ts` | Reconstructed fate and reasons for the verdict, in words |
| `src/sim/odds.ts` | Hit probability: 8,000 attacks with the aiming errors of the time |
| `src/sim/airdrop.ts`, `src/sim/fall.ts` | Release from the aircraft: fall, course, surfaced boat |
| `src/state/link.ts` | A case in an address, to share |
| `src/i18n/lang.ts` | Page language and `L(italian, english)` |
| `src/sim/shape.ts` | Parametric hull geometry by family |
| `src/render/` | Damage shaders, sea and sky, post-processing, effects, export (`webm.ts` writes the container) |
| `src/render/interior/` | Interiors: plan, furnishings, light computed per compartment, water, materials; built in a worker |
| `src/components/abisso/` | Interface: `Controls`, `Viewport`, `Report`, cases, archive, method |
| `src/components/abisso/scene/` | The scene (React Three Fiber): hull, cameras, interiors, fittings; the stage is `Scene.tsx` |
| `src/data/` | Boats, weapons, historical events, batteries, interior structure |
| `public/models/` | 3D models in GLB format, with provenance in `README.md` |
| `public/archive/` | Public-domain archive drawings and photographs |
| `tests/` | `node:test` with the `@/` alias (see `tests/alias.mjs`) |
| `scripts/` | Smoke test, frames of the studio and historical cases with Chromium, model compression |
| `.github/workflows/` | On every push: types, style, tests, build and a check of the page in Chrome |

## Rendering

All surface detail is calculated in the shaders, in metres and in the boat's own frame of reference; the
3D models provide only shape and base materials.

- **Hull**: plating strakes and welds, dishing between frames at the spacing given by the sources, rust running
  from the scuppers, green film at the waterline, wet hull on surfacing.
- **Water**: absorption that removes red first, caustics, shafts of light, shadows, reflections from an
  environment that changes with depth.
- **Damage**: relief of the dents from the same profile as the calculation; the outline of the tear is a
  single function, shared by shader and petal geometry (a test compares them).
- **Interiors**: lamp light computed on a grid for each compartment, with the shadows of the furnishings; plates,
  dials and lettering drawn by the code; about half a million triangles per boat, no extra files.
- **Sky**: parametric aircraft with panel lines and glazing, bombs that tilt along their path, water columns made of
  thousands of jets with weight and air drag.
- **Burst**: a flash with its own light, a bubble with total reflection and foam, a water jet at the first collapse,
  distortion at the front.

What is calculated and what is a rendering choice is stated in the sources. If the scene stutters: *View* →
*High quality* off removes shadows, caustics and fine grain.

## Technology

Vite 8, React 19, TypeScript, three.js with React Three Fiber and drei, postprocessing, zustand,
Recharts, Tailwind 4. The damage is drawn in shaders on top of the standard material (`onBeforeCompile`),
with a GLSL copy of the effects curve that the tests compare with the model's.

## Origin and credits

- The first version was born as a prototype in Grok App Builder; here it was extracted into a static
  site and then extended (damage engine, reconstruction over time, consequences, analytical reading,
  historical cases).
- The 3D models of boats and weapons were generated with [Thrixel](https://thrixel.com) from
  descriptions and period plans; they are not surveys and have known defects, listed in
  `public/models/README.md`. The interiors are built by the code instead.
- The archive photographs are in the public domain (US Navy, Imperial War Museums with expired Crown
  Copyright); the captions in the app give their reference.
- Development assisted by Claude Code.

## Licence

The code is free software, distributed under the
[GNU General Public License version 3](LICENSE) or later (GPL-3.0-or-later): you may use, study,
modify and redistribute it, provided that derived versions stay under the same licence. It comes with
no warranty.

The photographs in `public/archive/` are in the public domain and are not covered by the licence of the
code; the captions in the app give their reference.
