# Ion Stitch SDK — Orthodontics Site Generator

A pipeline that uses [Google's Stitch AI SDK](https://www.npmjs.com/package/@google/stitch-sdk) to generate a full-page orthodontics marketing website from a text prompt, apply a custom design system, and swap in curated images — all in one command.

## How it works

```
npm run generate
```

1. Reads `DESIGN.md` and syncs your brand tokens (colors, fonts, roundness) to a Stitch design system
2. Sends the prompt to Stitch's `generate_screen_from_text` API (~30–90 seconds)
3. Downloads `index.html` + `preview.png` into a timestamped output folder
4. Runs `apply-images.mjs` to replace Stitch's placeholder images with your curated URLs from `images.json`

Each run is saved to `output/{YYYYMMDD-HHMMSS}-{slug}/`. The path of the latest run is always written to `output/latest.txt`.

## Prerequisites

- Node.js 18+
- A Stitch API key from [Google Labs](https://stitch.withgoogle.com)

## Setup

```bash
npm install
```

Create a `.env` file in the project root:

```env
STITCH_API_KEY=your_api_key_here
```

## Usage

| Command | What it does |
|---|---|
| `npm run generate` | Full pipeline: sync design → generate → download → swap images |
| `npm run variants` | Generate variants of the last generated screen |
| `npm run apply-design` | Sync `DESIGN.md` to Stitch only (no generation) |
| `npm run apply-images` | Re-run image swap on the latest output folder |

## Customization

### Brand & design system — `DESIGN.md`

Edit `DESIGN.md` to change colors, fonts, corner radii, and spacing. The YAML front matter is parsed and sent to Stitch before every generation. Changes take effect on the next `npm run generate`.

```yaml
colors:
  primary: "#1B3A5C"    # navy — headings, navbar, footer
  secondary: "#F26B7A"  # coral — CTA buttons, step badges
  tertiary: "#F5A623"   # orange — full-bleed highlight sections
typography:
  h1:
    fontFamily: DM Sans
    fontSize: 56px
    fontWeight: 700
rounded:
  md: 16px   # cards
  full: 9999px  # buttons (pill-shaped)
```

### Section images — `images.json`

Maps section keys to Unsplash (or any) image URLs. Three formats are supported:

```json
"hero": "https://...",                    // single URL — all imgs in section
"doctors": ["https://...", "https://..."], // array — assigned by position
"treatments": {                            // object — matched by card heading text
  "Braces": "https://...",
  "Aligners": "https://...",
  "Exam": "https://..."
}
```

Available section keys: `hero`, `upgrading`, `journey`, `doctors`, `smilesForEveryone`, `treatments`, `priority`, `smileGallery`

### Page content & structure — `generate.mjs`

Edit the `PROMPT` constant in `generate.mjs` to change the page sections, copy, or layout.

## Generating variants

After a `npm run generate`, explore alternative takes on the same screen:

```bash
npm run variants                                         # 3 variants, EXPLORE range
npm run variants -- --count 5                           # up to 5 variants
npm run variants -- --range REIMAGINE                   # radical changes
npm run variants -- --range REFINE                      # subtle tweaks only
npm run variants -- --aspects LAYOUT,COLOR_SCHEME       # constrain what changes
npm run variants -- --prompt "Darker hero section with larger typography"
```

`--range` options: `REFINE` (subtle) · `EXPLORE` (balanced, default) · `REIMAGINE` (radical)

`--aspects` options: `LAYOUT` · `COLOR_SCHEME` · `IMAGES` · `TEXT_FONT` · `TEXT_CONTENT`

Each variant is saved to its own folder: `output/{timestamp}-v{n}-{slug}/`

## Output structure

```
output/
├── latest.txt                              # path to most recent run
└── 20260507-112600-orthodontics-template/
    ├── index.html                          # generated page (images swapped)
    ├── preview.png                         # screenshot from Stitch
    └── manifest.json                       # metadata: prompt, IDs, timestamp
```

## Project files

| File | Purpose |
|---|---|
| `generate.mjs` | Main pipeline script |
| `apply-images.mjs` | Post-processes HTML to swap image `src` attributes |
| `apply-design.mjs` | Standalone design system sync |
| `DESIGN.md` | Brand tokens + design rationale (source of truth) |
| `images.json` | Curated image URLs per section |
| `.stitch-state.json` | Auto-generated — persists Stitch project ID between runs |
