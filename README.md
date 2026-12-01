# Template 04 · Architecture and interiors

A VidaKai Studio template: a one-page site that builds itself in front of the visitor, on a background of fluid, iridescent film.
The demo content is a fictional studio, **VidaKai Interiors**, an architecture and interior design practice in Bristol.

Little labelled cursors ("architect 01", "site lead 02"…) fly in and type each section letter by letter, wipe in the pictures and draw the highlighter marks. The page background is a real fluid simulation that the pointer stirs.

## Stack

- **Next.js 16** (App Router, TypeScript), statically prerendered
- **Tailwind CSS 4** for a few utilities, CSS Modules for components
- **GSAP** (core timelines and Flip) for animation, **Lenis** for smooth scroll
- **WebGL2** (no 3D library) for the fluid background, **Canvas 2D** for the placeholder photos
- **Google Fonts** via `next/font`: Newsreader (display), Hanken Grotesk (body), IBM Plex Mono (labels and ASCII)

## Run

```bash
npm install
npm run dev
```

```bash
npm run build && npm start
```

```bash
npm run lint
```

## Make it a client's site

| What | Where |
| --- | --- |
| All copy, numbers, links, contact details, FAQ, fees, floor plan, media slots | `src/content/site.ts` |
| Colours, film shimmer, easing, column width | `:root` in `src/app/globals.css` |
| Fonts | `src/app/layout.tsx` |
| Logo | `src/components/site/Header.tsx` |
| Built-in placeholder photos | `src/lib/scenes.ts` |
| Fluid tuning | `TUNE` in `src/components/fluid/fluid.ts` |
| Build timing (typing speed, fly-in) | `BUILD` in `src/components/build/cursor.ts` |

### Re-theme

Change the block at the top of `globals.css`:

```css
--paper: #9fe4d8;        /* page ground under the film */
--ink: #08213a;          /* text, dark pills */
--mark-coral: #ff7a59;   /* the three highlighter colours */
--mark-blue: #8a96ff;
--mark-butter: #ffe27a;
--film-hue: 0.42;        /* turns the shimmer around the colour wheel (0–1) */
--film-strength: 0.4;    /* how much film shows over the paper */
```

The fluid background reads `--paper`, `--film-hue` and `--film-strength` at runtime, so keep them as plain values. Cursor colours rotate through the three marks, `--foam` and `--mint`.

### Media slots

```ts
{ type: "scene", scene: "living", alt: "…" }         // drawn in code, no asset needed
{ type: "image", src: "/img/kiln-house.jpg", alt: "…" } // a real photo in /public
```

Scenes: `living`, `kitchen`, `stair`, `bath`, `bedroom`, `facade`. They are placeholders; replace them with the client's photos.

### Highlighted text

Any text in `site.ts` typed as `Rich` can carry marks:

```ts
["Homes and workplaces, drawn around ", { mark: "the way you live.", colour: "coral", note: 1 }]
```

## How the page builds itself

`src/components/build/`

Every section has `data-build`. Before a section reaches the screen it is prepared; as each block crosses 10% above the bottom edge, cursors build it.

- **Text:** every heading, paragraph and list item is split into one span per letter (hidden). One cursor per word for type of 40 px or more, otherwise one per 32–56 letters, at most 8 cursors per block. Each letter takes 0.045 s × (font size ÷ 80), between 0.3× and 1×, ±40%.
- **Cursor:** an arrow and a pill label. It pops in 8–40% of the screen away from its target, then flies there in 0.55 s ±35% with a randomly picked ease (power3, power2, expo, back or circ). It shrinks away when done.
- **Blocks** (`data-wipe`): pictures, pills, ASCII art and the floor plan are revealed with a clip-path from a random corner while a cursor drags the opposite corner. `data-wipe="x"` wipes left to right instead.
- **Highlighter marks:** after their words are typed, each line's box scales out from a random corner, then the note number pops in.
- **Hero:** the title first, then the pills, then the contents row. When it is done and the page has been still for 2.5 s, one cursor sweeps a highlighter over a word in the title and retypes it (`site.hero.revision`), like a drawing revision.
- **FAQ:** after the list builds, a cursor frames one question and moves it up the list with GSAP Flip, labelled "↑ asked more often".
- All timelines run at 1.25× speed. Sections scrolled past before they build appear at once. Afterwards every split is undone, so the DOM ends exactly as React rendered it.

## The fluid background

`src/components/fluid/`

A Stable Fluids solver on half-float textures, drawn as a thin soap film over the paper colour.

Each step:

1. **Forces:** the pointer pushes the fluid along its whole stroke with a Gaussian falloff of radius 0.07 screen heights. Push is 1.1 × pointer speed, velocity is capped at 3.
2. **Advection** along the flow and along the page scroll, so the film travels with the page. Velocity fades as e^(−1.5·t), dye 1.25× faster.
3. **Scroll** stirs the film in vertical waves and pushes it along in bands.
4. **Swirl:** vorticity confinement (strength 15) keeps eddies curling after the pointer stops.
5. **Pressure:** 11 Jacobi iterations, keeping 60% of last frame's pressure on the first.
6. **Displacement:** a field that follows the flow (capped at 0.3 screen heights) with a spring of 3.1 pulling it back, so the film bends and then settles.

The film pass warps domain-warped noise into a film thickness and colours it with a cosine palette. Dye brightens it where the pointer moved. A distance field of the page's text (`contentMask.ts`, exact Euclidean distance transform) halves the effect next to words so copy stays readable.

- **Idle ghosts** (`ghosts.ts`): 1.5 s after the pointer stops, two invisible cursors wander on springs and flick to new spots about 8 times a minute.
- **Pointer** is smoothed at rate 30/s. The sim grid is 256 cells on the long side (128 on phones); the canvas renders at half resolution because the film is soft.
- **Sleeps** 3.7 s after the last input; only the slow drift redraws, at 30 fps. Pauses on hidden tabs.
- **Fades in** on load: opacity over 1 s, blur 32 px to none over 2.2 s, scale 1.08 to 1 over 2.6 s.
- **Without WebGL2** or float render targets the canvas shows plain paper.
- Cleanup frees every texture, framebuffer and program but never loses the context, so React's dev double mount works.

## Sections

| Section | File | Notes |
| --- | --- | --- |
| Header | `site/Header.tsx` | Logo in a highlighter pill (colour picked per visit before paint), one call to action that inverts on hover. |
| Hero | `sections/hero/` | Two pills (book, copy email), contents row, title with a highlighted phrase that gets revised. |
| Statement | `sections/statement/` | One big sentence with numbered marks, four notes. Note links show a preview card of the article on hover. |
| Start | `sections/start/` | Pills and a stage table drawn in box characters. |
| Team | `sections/team/` | Three ASCII characters whose eyes follow the pointer in 8 directions and blink every 3–7 s. Each `●` in the art is an eye. |
| Services | `sections/services/` | Three lists and stacks of highlighted phrases. |
| Project | `sections/project/` | Featured project: one large and two small pictures, a floor plan drawn from `site.project.plan` (rooms in metres, scale bar, north arrow), key facts. |
| Fees | `sections/fees/` | Fee table in box characters. |
| FAQ | `sections/faq/` | Accordion; the cursor reorder runs after it builds. |
| Materials | `sections/materials/` | Material chips and a schedule table. |
| Journal | `sections/journal/` | Three articles with picture, date, title, summary and tags. |
| Footer | `site/Footer.tsx` | Link columns, contact, and a giant italic wordmark cropped by the bottom of the page. |

## Shared pieces

| Piece | File | What it does |
| --- | --- | --- |
| `Rich` | `components/ui/Rich.tsx` | Renders text with highlighter marks and note numbers from `site.ts`. |
| `AsciiTable` | `components/ui/AsciiTable.tsx` | Draws a table in box characters, re-wraps columns to fit, shrinks type down to 9 px. A real table sits beside it for screen readers. |
| `AsciiFace` | `components/ui/AsciiFace.tsx` | Eyes that follow the pointer and blink. Look where you tap on touch screens. |
| `CopyPill` / `PillLink` | `components/ui/CopyPill.tsx` | Dark pills. The copy pill confirms in place. |
| `NoteLink` | `components/ui/NoteLink.tsx` | Link with a hover preview card of a journal article. |
| `LinkMarks` | `components/ui/LinkMarks.tsx` | Every `.link` gets a random highlighter colour on hover, never the same twice in a row. |
| `Photo` | `components/media/Photo.tsx` | Real photo, or a lit placeholder drawn once it comes near the screen. |
| `SmoothScroll` | `components/motion/SmoothScroll.tsx` | Lenis (duration 1, expo-out easing) on GSAP's ticker, plus smooth in-page `#links`. |

## Placeholder photos

`src/lib/scenes.ts` draws rooms in one-point perspective with a sun direction. Faces that turn towards the light are brighter, sunlight through the window or roof light falls on the floor as a soft bright patch with a visible beam, and furniture casts soft shadows. A vignette and grain finish them. Each picture has real highlights and shadows, so it works as a stand-in for a photo.

## Accessibility and performance

- All text is HTML. Canvases are decorative or carry an `aria-label`; ASCII tables have real tables beside them.
- Reduced motion turns off smooth scroll, the build animation (everything shows at once), the cursor revisions and the pointer effects; the background draws one still frame.
- If the build script has not started after 5 s, every section is shown anyway.
- The fluid sleeps when nothing moves, and placeholder photos draw only near the screen.
