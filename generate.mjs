import "dotenv/config";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { stitch, StitchToolClient } from "@google/stitch-sdk";
import yaml from "js-yaml";

const STATE_FILE = ".stitch-state.json";
const OUT_DIR = "output";

const PROMPT = `
Design a single-page marketing website for a generic orthodontics practice.
Do not use any specific practice name, doctor name, phone number, or address —
use neutral placeholder copy instead (e.g. "Our Practice", "Our Doctors",
"Contact Us", "(555) 000-0000"). The goal is a reusable template that any
orthodontics clinic can adopt.

All visual styling — color palette, typography, corner radius, spacing — is
defined by the project's design system. Apply that design system consistently
across every section. This prompt only describes structure, content, and
layout intent.

The page must have these 13 sections, top to bottom, in this exact order:

1. TOP UTILITY BAR (slim, ~32px tall, dark branded fill, light text):
   - Left: three small circular social icons — Facebook, Instagram, TikTok.
   - Right: three inline links separated by thin dividers — a phone icon +
     "(555) 000-0000", a calculator icon + "Payment Calculator", and a
     heart-plus icon + "Refer a Patient". Subtle hover underline on each.

2. MAIN NAVBAR (~80px tall, soft drop shadow underneath, sticky, on hover topbar will be in top 0):
   - Left: logo mark (abstract smile or tooth glyph) beside a bold practice
     wordmark.
   - Right: nav links — "Our Practice | Services | Smile Gallery | New
     Patients | Contact" — then a primary pill CTA button "Request
     Appointment" with a right-arrow icon.

3. HERO SECTION (full-width, ~720px tall, single immersive full-bleed
   background photo covering the entire hero, with a subtle dark/branded
   tint overlay layered on top for text legibility):
   - Background image: a warm, inviting wide-angle photo of an inviting
     dental practice interior — could be a kid-friendly themed reception/
     play area, a softly lit treatment lounge, or a welcoming consultation
     room. Photo should feel premium and intentional, not clinical.
   - Centered content overlay (both vertically and horizontally centered
     within the hero, max width ~700px):
     - Small uppercase pill label at the top with a generic location
       placeholder, e.g., "[CITY], [STATE]". Pill background is a slightly
       darkened or translucent surface so it sits gently against the photo.
     - Two-line display headline:
       - Line 1: large light/white display text in a refined serif or
         display font — "Where Healthy Smiles".
       - Line 2: rendered in a hand-drawn script/cursive style, set inside
         a pill-shaped filled accent-color background with white script
         text — "Come to Shine".
     - One short subtitle sentence in light/white text underneath the
       headline (~max 18 words, soft tone).
     - Two pill CTA buttons side-by-side, centered below the subtitle:
       - Primary filled pill "Request an Appointment".
       - Translucent dark outlined pill with a small phone-icon prefix and
         a placeholder number "(555) 000-0000".

4. "UPGRADING YOUR SMILE IS EASY" SECTION:
   - Top row: left = eyebrow "GET STARTED", headline "Upgrading Your Smile
     Is Easy", two lines of supporting copy, primary pill CTA "Schedule
     Free Consult". Right = circular patient photo (~220px, soft shadow).
   - Below the row: three large filled numbered step circles (01, 02, 03)
     evenly spaced, each with a one-line label underneath: "Book Free
     Consult", "Custom Treatment Plan", "Start Your Journey".

5. "YOUR SMILE'S JOURNEY STARTS HERE" SECTION (full-bleed featured/highlight
   section, ~600px tall, light text on a vivid filled background):
   - Left: eyebrow, large headline "Your Smile's Journey / Starts Here",
     three lines of practice-philosophy copy, outline pill CTA "Discover the
     Experience".
   - Right: large rounded photo of a smiling patient with braces.

6. "WE LOVE SERVING SMILES" SECTION:
   - Left: eyebrow "OUR DOCTORS", headline "We Love Serving Smiles",
     paragraph about the team's expertise.
   - Right: two stacked horizontal doctor cards — each has a square photo,
     a generic name placeholder ("Dr. First Last, DMD"), ~3 lines of bio,
     and a text link "Meet [Name] →". Alternate photo left/right between
     the two cards.

7. "SMILES FOR EVERYONE" SECTION (full-bleed featured/highlight section,
   light text on a vivid filled background):
   - Centered top: eyebrow "WHO WE TREAT", large headline "Smiles for
     Everyone", small decorative flower/sun icon beside the headline.
   - Below, two columns:
     - Left: stacked collage of three rounded patient photos (child, teen,
       adult).
     - Right: tall card with three rows divided by thin lines — "Children",
       "Teens", "Adults" — each with one sentence of copy and two small
       inline text links (e.g., "Orthopedics →", "Clear Aligners →").

8. "TREATMENTS TAILORED TO YOU" SECTION:
   - Eyebrow "WHAT WE OFFER", headline "Treatments Tailored To You",
     one-line subtitle.
   - 3-column card grid, each card: rounded photo on top, bold title,
     one-paragraph description, primary text link "Learn More →":
     - Braces (close-up of patient with braces)
     - Clear Aligners (hand holding aligner tray)
     - Orthodontic Exams (dentist examining patient)

9. "YOUR SMILE IS OUR PRIORITY" CTA SECTION:
   - Centered headline "Your Smile Is Our Priority".
   - Primary pill CTA "Book Free Consultation" centered below.
   - Large full-width rounded banner photo of a smiling patient, with a
     hand-drawn script text overlay in the bottom-left corner.

10. TESTIMONIALS SECTION (full-bleed dark branded section, light text):
    - Two-column header: left = eyebrow "OUR PATIENTS ARE", large headline
      "Hearing From Our Smiling Patients"; right = two-sentence supporting
      paragraph.
    - Three testimonial cards in a row (subtle tinted card background),
      each: Google "G" logo + 5 filled stars, quote paragraph, bold patient
      first name.
    - Below cards: carousel dot indicators left, primary pill CTA "Book
      Free Consultation" right-aligned.

11. "FIND US NEAR YOU" SECTION:
    - Centered eyebrow "FIND US NEAR YOU", headline "Convenient Locations".
    - Three columns separated by thin dividers:
      - Column 1 — "Our Practice": placeholder address lines, phone.
      - Column 2 — "New Patients": link "Existing Patient Portal", one-line
        note about the portal.
      - Column 3 — "Office Hours": Mon–Fri rows with placeholder times.

12. SMILE GALLERY BANNER (full-width photo strip, ~280px tall, no overlay):
    A single panoramic photo of multiple smiling patients in a cheerful
    group scene.

13. FOOTER (full-bleed dark branded section, light text, generous padding):
    - Four columns:
      - Practice logo + wordmark + one-line tagline + primary pill CTA
        "Schedule Free Consult".
      - "Quick Links": Our Practice, Services, Smile Gallery, New Patients,
        Contact.
      - "Contact Us": placeholder phone, email, address.
      - "Follow Us": circular Facebook, Instagram, TikTok icons.
    - Thin divider then bottom bar: copyright left, "Privacy Policy | Terms"
      right.
`.trim();

const FONT_ENUMS = new Set([
  "BE_VIETNAM_PRO","EPILOGUE","INTER","LEXEND","MANROPE","NEWSREADER",
  "NOTO_SERIF","PLUS_JAKARTA_SANS","PUBLIC_SANS","SPACE_GROTESK","SPLINE_SANS",
  "WORK_SANS","DOMINE","LIBRE_CASLON_TEXT","EB_GARAMOND","LITERATA",
  "SOURCE_SERIF_FOUR","MONTSERRAT","METROPOLIS","SOURCE_SANS_THREE","NUNITO_SANS",
  "ARIMO","HANKEN_GROTESK","RUBIK","GEIST","DM_SANS","IBM_PLEX_SANS","SORA",
]);
const toFontEnum = (f) => { const k = (f||"").trim().toUpperCase().replace(/[\s-]+/g,"_"); return FONT_ENUMS.has(k) ? k : "DM_SANS"; };
const toPxRoundness = (v) => { const n = parseInt(v,10); return n>=9999?"ROUND_FULL":n>=12?"ROUND_TWELVE":n>=8?"ROUND_EIGHT":"ROUND_FOUR"; };

// ---------------------------------------------------------------------------
// Curated randomization pools — every run gets a fresh visual identity
// ---------------------------------------------------------------------------

const PALETTE_POOL = [
  { name: "Ocean Trust",       primary: "#1B3A5C", secondary: "#F26B7A", tertiary: "#F5A623" },
  { name: "Sage & Gold",       primary: "#2D5016", secondary: "#D4A853", tertiary: "#C17732" },
  { name: "Plum & Teal",       primary: "#4A1942", secondary: "#2BBFBF", tertiary: "#F7A800" },
  { name: "Slate & Coral",     primary: "#2C3E50", secondary: "#E74C3C", tertiary: "#3498DB" },
  { name: "Forest & Peach",    primary: "#1E4D40", secondary: "#FF8C69", tertiary: "#FFD700" },
  { name: "Midnight Berry",    primary: "#1A1A2E", secondary: "#E94560", tertiary: "#F5A623" },
  { name: "Steel & Lime",      primary: "#2B3A4B", secondary: "#7CB518", tertiary: "#F0A500" },
  { name: "Dusty Rose Pro",    primary: "#5C2D3A", secondary: "#E8A598", tertiary: "#7FB3D3" },
  { name: "Arctic Blue",       primary: "#0D3B66", secondary: "#FAA916", tertiary: "#60AFFF" },
  { name: "Charcoal & Violet", primary: "#2D2D3A", secondary: "#9B59B6", tertiary: "#1ABC9C" },
];

const HEADLINE_FONT_POOL = [
  "DM_SANS", "MANROPE", "PLUS_JAKARTA_SANS", "SPACE_GROTESK", "SORA",
  "EPILOGUE", "HANKEN_GROTESK", "MONTSERRAT", "GEIST", "WORK_SANS",
];

const BODY_FONT_POOL = [
  "DM_SANS", "INTER", "NUNITO_SANS", "SOURCE_SANS_THREE", "MANROPE",
  "ARIMO", "IBM_PLEX_SANS", "LEXEND", "RUBIK", "PUBLIC_SANS",
];

const ROUNDNESS_POOL = ["ROUND_TWO", "ROUND_FOUR", "ROUND_EIGHT", "ROUND_TWELVE", "ROUND_FULL"];

// 3:1 bias toward light mode
const COLOR_MODE_POOL = ["LIGHT", "LIGHT", "LIGHT", "DARK"];

const STYLE_ARCHETYPES = [
  {
    id: "A",
    name: "Bold & Geometric",
    description:
      "Oversized display type, strong grid-based layout, high-contrast hero with full-bleed imagery. " +
      "Sections alternate dramatically between dark branded fills and clean white. " +
      "Prefer bold typographic moments over decorative illustration.",
  },
  {
    id: "B",
    name: "Warm Editorial",
    description:
      "Magazine-style layouts with large editorial photography as the dominant visual. " +
      "Mix a refined serif headline with a clean sans body. " +
      "Sections feel spacious, unhurried, and editorial — like a premium health & lifestyle publication.",
  },
  {
    id: "C",
    name: "Minimal Clean",
    description:
      "Generous whitespace is the hero. Color is used sparingly — one accent per section maximum. " +
      "Subtle hairline dividers separate content blocks. Let the content breathe. " +
      "Avoid heavy filled backgrounds; prefer white and very pale tints.",
  },
  {
    id: "D",
    name: "Vibrant & Energetic",
    description:
      "Bright accent fills on alternating sections, bold pill-shaped elements, playful icon treatments. " +
      "High-energy layout with curved or wave-shaped section separators. " +
      "Typography is approachable and rounded; imagery is dynamic and candid.",
  },
  {
    id: "E",
    name: "Dark & Luxe",
    description:
      "Dark hero and alternating dark sections with glowing accent color highlights. " +
      "Premium, spa-like atmosphere. Heavy use of full-bleed photography with subtle tint overlays. " +
      "Typography is elegant and precise; spacing is generous and deliberate.",
  },
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function randomizeTheme() {
  return {
    palette:       pick(PALETTE_POOL),
    archetype:     pick(STYLE_ARCHETYPES),
    headlineFont:  pick(HEADLINE_FONT_POOL),
    bodyFont:      pick(BODY_FONT_POOL),
    roundness:     pick(ROUNDNESS_POOL),
    colorMode:     pick(COLOR_MODE_POOL),
  };
}

// ---------------------------------------------------------------------------

const client = new StitchToolClient({ apiKey: process.env.STITCH_API_KEY });

async function loadState() {
  try { return JSON.parse(await readFile(STATE_FILE, "utf8")); } catch { return {}; }
}
async function saveState(s) { await writeFile(STATE_FILE, JSON.stringify(s, null, 2)); }

async function syncDesignSystem(projectId, state, theme) {
  // Always pass the DESIGN.md prose for context, but override every
  // structured token with the live randomized theme so each run differs.
  let md = "";
  try { md = await readFile("DESIGN.md", "utf8"); } catch { /* no-op */ }

  const displayName = `${theme.palette.name} – ${theme.archetype.name}`;

  const designSystem = {
    displayName,
    theme: {
      headlineFont:  theme.headlineFont,
      bodyFont:      theme.bodyFont,
      labelFont:     theme.bodyFont,   // use body font for labels
      colorMode:     theme.colorMode,
      colorVariant:  "FIDELITY",
      customColor:   theme.palette.primary,
      roundness:     theme.roundness,
      designMd:      md,
    },
  };

  const list = await client.callTool("list_design_systems", { projectId });
  const existing = list.designSystems?.[0];

  if (existing) {
    await client.callTool("update_design_system", { projectId, name: existing.name, designSystem });
    console.log(`Design system updated: "${displayName}"`);
  } else {
    await client.callTool("create_design_system", { projectId, designSystem });
    console.log(`Design system created: "${displayName}"`);
  }
}

async function downloadTo(url, path) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(path, buf);
  return buf.length;
}

function findScreens(raw) {
  return (raw.outputComponents || [])
    .flatMap((c) => c?.design?.screens || [])
    .filter((s) => s?.htmlCode?.downloadUrl);
}

async function generate(projectId, prompt) {
  return client.callTool("generate_screen_from_text", {
    projectId,
    prompt,
    deviceType: "DESKTOP",
  });
}

const state = await loadState();

if (!state.projectId) {
  console.log("Creating new Stitch project...");
  const created = await stitch.createProject("Hudak Parkway Pediatric Dentistry");
  state.projectId = created.id;
  await saveState(state);
  console.log(`Created project ${created.id}`);
} else {
  console.log(`Reusing project ${state.projectId}`);
}

// Pick a fresh random theme and build the variation-seeded prompt
const theme = randomizeTheme();
console.log(`\n┌─ Design Variation ─────────────────────────────────`);
console.log(`│  Palette   : ${theme.palette.name} (${theme.palette.primary})`);
console.log(`│  Archetype : [${theme.archetype.id}] ${theme.archetype.name}`);
console.log(`│  Headline  : ${theme.headlineFont}`);
console.log(`│  Body      : ${theme.bodyFont}`);
console.log(`│  Roundness : ${theme.roundness}`);
console.log(`│  Mode      : ${theme.colorMode}`);
console.log(`└────────────────────────────────────────────────────\n`);

const FINAL_PROMPT = [
  PROMPT,
  "",
  `--- DESIGN VARIATION SEED [${theme.archetype.id}] ---`,
  `Style archetype: "${theme.archetype.name}"`,
  theme.archetype.description,
  `Color palette: ${theme.palette.name}. Primary ${theme.palette.primary}, Secondary ${theme.palette.secondary}, Tertiary ${theme.palette.tertiary}.`,
  theme.colorMode === "DARK"
    ? "Color mode: DARK — use dark backgrounds with light/white text throughout the entire page."
    : "Color mode: LIGHT — use white and very light backgrounds with rich dark text.",
  "This variation seed must directly influence: section background choices, layout density, image treatment style, card arrangement, and overall visual rhythm. Every section should feel cohesive with the chosen archetype.",
  `--- END SEED ---`,
].join("\n").trim();

await syncDesignSystem(state.projectId, state, theme);

console.log("Generating screen (30-90s)...");
let raw = await generate(state.projectId, FINAL_PROMPT);
let screens = findScreens(raw);

if (screens.length === 0) {
  console.log("First call produced only a design system; generating again...");
  raw = await generate(state.projectId, FINAL_PROMPT);
  screens = findScreens(raw);
}

if (screens.length === 0) {
  console.error("No screens with downloadable HTML returned.");
  console.error("outputComponents shape:");
  raw.outputComponents?.forEach((c, i) => console.error(`  [${i}]`, Object.keys(c)));
  process.exit(1);
}

const screen = screens[0];
console.log(`Got screen: "${screen.title}" (${screen.id})`);

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
const ts = (() => {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
})();
const runDir = `${OUT_DIR}/${ts}-${slug(screen.title)}`;
await mkdir(runDir, { recursive: true });

const [htmlBytes, imgBytes] = await Promise.all([
  downloadTo(screen.htmlCode.downloadUrl, `${runDir}/index.html`),
  downloadTo(screen.screenshot.downloadUrl, `${runDir}/preview.png`),
]);

await writeFile(`${runDir}/manifest.json`, JSON.stringify({
  timestamp: new Date().toISOString(),
  projectId: state.projectId,
  screenId: screen.id,
  screenTitle: screen.title,
  designSystemId: state.designSystemId ?? null,
  theme: {
    palette:      theme.palette.name,
    primaryColor: theme.palette.primary,
    archetype:    `[${theme.archetype.id}] ${theme.archetype.name}`,
    headlineFont: theme.headlineFont,
    bodyFont:     theme.bodyFont,
    roundness:    theme.roundness,
    colorMode:    theme.colorMode,
  },
  prompt: FINAL_PROMPT,
}, null, 2));

await writeFile(`${OUT_DIR}/latest.txt`, runDir);

state.lastScreenId = screen.id;
state.lastScreenTitle = screen.title;
state.lastRunDir = runDir;
await saveState(state);

console.log(`\nDownloaded to ${runDir}/`);
console.log(`  index.html    (${htmlBytes} bytes)`);
console.log(`  preview.png   (${imgBytes} bytes)`);
console.log(`  manifest.json`);

console.log(`\nApplying image overrides from images.json ...`);
const r = spawnSync("node", ["apply-images.mjs", runDir], { stdio: "inherit" });
if (r.status !== 0) console.warn("apply-images.mjs exited with non-zero status");

console.log(`\nDone.`);
console.log(`Latest run path saved to output/latest.txt`);
