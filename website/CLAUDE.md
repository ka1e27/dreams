# D.R.E.A.M.S website: notes for Claude Code sessions

Static site for the D.R.E.A.M.S autonomous survey boat. It lives in the `website/` folder of the D.R.E.A.M.S repo (ka1e27/dreams), and paths below are relative to `website/`. It's live at https://ka1e27.github.io/dreams/: the "Deploy website" GitHub Actions workflow publishes `website/` whenever a push to `main` changes it. Team: Kyle Tran and Matthew Hong (co-founders), Nolan Ting, Caleb Kong and Logan Chen (marketing). Kyle and Matthew both push to this repo.

**The repo-wide rules in the root `CLAUDE.md` apply to every change here.** Two matter most for the site: what must never be published (§4.1), because everything here is public the moment it's pushed, and the weekly update every session adds (§4.2). This file covers only how the site works.

## Weekly update pages

- `UPDATES.md` (in `website/`) holds every week under `## Week ending <Mon> <day>, <year>` (its Friday): one paragraph, one to three photo lines, then the bullets. The rules for writing it are in the root `CLAUDE.md` §4.2.
- **A week comes out on its Friday at 5 pm Boston time.** `site.js` (`RELEASE_HOUR`, `isOut`) hides it on both pages until then, so the team adds to it all week. `?preview` on either page shows it early.
- The Updates page (`updates.html`) shows the newest week big and the rest as rows, each with up to three photos and only **the first sentences** of its paragraph (`opening()` in `site.js`: whole sentences, up to about 430 characters for the newest and 270 for the rest). So put the week's main news in the first sentence or two. The whole card opens `week.html?w=<YYYY-MM-DD>` (the Friday), which shows the full paragraph, the photos, the bullets ("What we did") and the longer write-up from `updates/<YYYY-MM-DD>.md` if there is one: `# Headline`, then `## Sections` with text and photos. Photos on adjacent lines share a row and open full size when clicked. Old `## Week of <Monday>` headings and `?w=<Monday>` links still work; they're read as that week's Friday.
- Photos: put the sources in `images/updates/` (git-ignored), add them to `UPDATES` in `tools/build_images.py`, run it, and link the `img/upd-<week>-<name>-1600.jpg` it writes (the page picks the 900 px and WebP copies itself). The script re-encodes images, which drops their location data.

## Editing the site

- Pages are plain HTML. `site.js` holds the shared nav, footer and contacts. `styles.css` is the whole design system. One rule for pictures: real photos of what exists, and renders only for what isn't built yet.
- `build-log.html` is generated. Edit `tools/gen_build_log.py` and `tools/build-log.template.html`, then run `python -I tools/gen_build_log.py`.
- Board callouts: run `python -I tools/gen_callouts.py`. When the board or a callout's parts (`refs`) change, run `tools/callout_boxes.py` with KiCad's Python as well: it reads the outlines off the layout. Logo: run `python -I tools/make_logo.py`. Images: run `python -I tools/build_images.py <slugs>`.
- After editing `styles.css` or any script, or replacing a 3D model or the boat's poster, run `python -I tools/stamp.py` so browsers fetch the new files.
- The Boat page's 3D boat (`#explore`) is `boat-explorer.js` with `media/boat-v3.glb`, built from a STEP export of the team's SolidWorks model with `tools/step2glb.py` (it maps SolidWorks body names to parts; hidden bodies are left out of a STEP, so show them all before exporting). The part names, numbers and "why" text live at the top of `boat-explorer.js`.
- `_directions/` is local scratch (mockups, Instagram slides, sponsor drafts). It's git-ignored and never published.

## The interactive parts

Each is one script that finds its own section, does nothing on other pages, and leaves a normal page behind when JavaScript, WebGL or motion is off. three.js comes from the import map in `index.html` and `boat.html`, and loads only when a 3D section comes near the screen.

| Script | Page, section | What it does |
|---|---|---|
| `water.js` | Home, hero | Ripples in the photo's water, and nowhere else: `img/hero-water-mask.png` marks which pixels are water. A new hero photo needs a new mask |
| `survey.js` | Home, `#try` | "Map a pond yourself": a satellite map with the water, its bottom and the boat drawn over it. Shorelines are real everywhere. Depths are real for the 264 ponds Massachusetts has measured and made up elsewhere, and temperatures are always made up. The note under the map says which, and how much larger and faster than life the boat is (it works that out from `BOAT_SIZE` and `PACE`) |
| `boat-explorer.js` | Boat, `#explore` | The 3D boat, with a drive on each hull. It uses `media/drive.glb` as well as `media/boat-v3.glb`. The CAD has no belt, and its pulleys are plain cylinders as big as their flanges, so the script draws the belt and the toothed pulleys: sizes in `PULLEYS` and `BELT` at the top, speed in `SPIN`. If the drive changes in CAD, check those against it. Afloat with its drives running it leaves a wake, `media/wake.bin`: `tools/make_wake.py` works the waves out from the hulls in `boat-v3.glb` at 2.5 knots. Run it again when the hulls, their spacing or `WATERLINE` change |
| `board-viewer.js` | Boat, `#model` | Flies over the carrier board and outlines each part. Its stops are the numbered picture's callouts: their places and outlines (`boxes`) come from `media/v3-carrier-callouts.json`, their words from the picture (`DETAIL` in `tools/gen_callouts.py`) |
| `gearbox.js` | Boat, `#gearbox` | The arm's cycloidal joint, turning. 18 ring teeth and 17 lobes (17:1), measured off the CAD view in `img/arm-disc-900`. If the joint changes in CAD, change the numbers at the top and the words in `boat.html` |
| `contact.js` | Contact, `#write` | Writes an email with blanks to fill in, then opens it in the visitor's own email. It sends and saves nothing. `contact.html?about=<topic>#write` opens it on a topic: `test-site`, `research`, `funding`, `mentoring`, `parts` or `other` |

- `media/drive.glb` and `media/boat-lite.glb` (the light boat in the pond) come from `tools/make_models.py`, which needs a mesh of the team's SolidWorks drive part (how to get one is at the top of the script). When `boat-v3.glb` or the drive changes, run it again. The boat pictures (`img/boat-v3-*`) show the same model.
- **Map a pond:** the three ponds with a button are in `PLACES` (`survey.js`), and their shorelines and depth lines in `media/ponds.json`, which `tools/build_ponds.py` makes from OpenStreetMap and MassGIS. Any other water is looked up as the visitor goes: shorelines from OpenFreeMap, depths from MassGIS, names from Nominatim (one request per search, never while typing), pictures from Esri. All are free with credit, so keep the credit line in `index.html`. MapLibre comes from jsDelivr with an integrity hash: to update it, change `MAPLIBRE` and `SRI` together. `img/survey-*` is the still picture shown when the map can't run, a screenshot of Walden Pond all mapped.
- **Sounding line** (the depth gauge on the right of a wide screen): give a section `data-nav="Short name"` and it gets a mark. A page needs at least three.
- **Photo viewer:** `data-photo="Caption"` on a figure makes it open full size, `data-photos` on the element around several lets people step through them, and `data-full="img/…"` names a bigger file. Build log cards and week photos open in it without any of these.
- **Build log pictures** are 4:5. For a landscape one, add its slug to `WIDE` in `tools/gen_build_log.py` with the bigger file to open, and make it with the `log-v3-*` lines in `tools/build_images.py`. Status `sim` reads "Simulated".
- **Sponsors:** add an `<article class="sponsor">` under PCBWay's in `partners.html` (a comment marks the place), with the logo in `img/partners/`.
