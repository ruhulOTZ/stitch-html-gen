import "dotenv/config";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { stitch, StitchToolClient } from "@google/stitch-sdk";
import yaml from "js-yaml";

const STATE_FILE = ".stitch-state.json";
const OUT_DIR = "output";

// CONTENT BRIEF — defines what data appears in each of the 13 sections.
// Per-section layout instructions are injected at runtime via pickSectionLayouts().
const PROMPT = `
Design a single-page marketing website for a generic orthodontics practice.
Use only neutral placeholder copy — no real practice names, doctor names,
phone numbers, or addresses (use "Our Practice", "Dr. First Last",
"(555) 000-0000"). The goal is a reusable template any orthodontics clinic
can adopt. All visual styling comes from the project design system.
The LAYOUT DIRECTIVE at the end of this prompt defines how each section
must be structured — follow it precisely.

The page has 13 sections in this exact order:

1. TOP UTILITY BAR
   Data: Social icons (Facebook, Instagram, TikTok). Quick-links: phone icon
   + "(555) 000-0000", calculator icon + "Payment Calculator", heart-plus icon
   + "Refer a Patient". Subtle hover underline on each link.

2. MAIN NAVBAR
   Data: Logo mark (abstract tooth or smile glyph) + practice wordmark. Nav
   links: "Our Practice | Services | Smile Gallery | New Patients | Contact".
   Primary CTA pill button "Request Appointment" with a right-arrow icon.

3. HERO
   Data: Location pill label "[CITY], [STATE]". Two-line headline — Line 1:
   "Where Healthy Smiles", Line 2: "Come to Shine" (script/accent style).
   Short subtitle (~18 words). CTAs: "Request an Appointment" (primary filled)
   + "(555) 000-0000" (secondary outlined with phone icon). One premium photo
   of a warm, inviting dental practice interior.

4. HOW IT WORKS (UPGRADING YOUR SMILE IS EASY)
   Data: Eyebrow "GET STARTED". Headline "Upgrading Your Smile Is Easy".
   Supporting copy (2 lines). CTA "Schedule Free Consult". One patient photo.
   Three numbered steps: 01 "Book Free Consult", 02 "Custom Treatment Plan",
   03 "Start Your Journey" — each with a one-line label.

5. PRACTICE PHILOSOPHY (YOUR SMILE'S JOURNEY STARTS HERE)
   Data: Eyebrow text. Headline "Your Smile's Journey Starts Here". Three
   lines of practice-philosophy copy. CTA "Discover the Experience". One
   large photo of a smiling patient with braces.

6. MEET THE DOCTORS (WE LOVE SERVING SMILES)
   Data: Eyebrow "OUR DOCTORS". Headline "We Love Serving Smiles". Intro
   paragraph about the team. Two doctor profiles — each: photo, name
   "Dr. First Last, DMD", 2-3 sentence bio, text link "Meet [Name] →".

7. WHO WE TREAT (SMILES FOR EVERYONE)
   Data: Eyebrow "WHO WE TREAT". Headline "Smiles for Everyone". Small
   decorative icon beside the headline. Three patient categories:
   - Children: one-line description + "Orthopedics →" + "Space Maintainers →"
   - Teens: one-line description + "Braces →" + "Clear Aligners →"
   - Adults: one-line description + "Invisalign →" + "Retainers →"
   Three patient photos — one per age group.

8. TREATMENTS (TREATMENTS TAILORED TO YOU)
   Data: Eyebrow "WHAT WE OFFER". Headline "Treatments Tailored To You".
   One-line subtitle. Three services:
   - Braces: photo (patient with braces), title, paragraph, "Learn More →"
   - Clear Aligners: photo (hand holding aligner tray), title, paragraph, "Learn More →"
   - Orthodontic Exams: photo (dentist + patient), title, paragraph, "Learn More →"

9. MID-PAGE CTA BANNER (YOUR SMILE IS OUR PRIORITY)
   Data: Headline "Your Smile Is Our Priority". Primary CTA "Book Free
   Consultation". One large banner photo of a smiling patient.

10. TESTIMONIALS
    Data: Eyebrow "OUR PATIENTS ARE". Headline "Hearing From Our Smiling
    Patients". Supporting paragraph (2 sentences). Three reviews — each:
    Google "G" logo, 5 filled stars, quote paragraph, patient first name.
    Carousel dot indicators. CTA "Book Free Consultation".

11. LOCATIONS (FIND US NEAR YOU)
    Data: Eyebrow "FIND US NEAR YOU". Headline "Convenient Locations". Three
    info columns: (1) "Our Practice" — address + phone, (2) "New Patients" —
    portal link + note, (3) "Office Hours" — Mon–Fri rows with placeholder times.

12. SMILE GALLERY
    Data: Multiple patient photos displayed as a gallery or strip. No headline
    or copy — purely visual.

13. FOOTER
    Data: Column 1 — logo + wordmark + tagline + "Schedule Free Consult" CTA.
    Column 2 — "Quick Links": Our Practice, Services, Smile Gallery, New
    Patients, Contact. Column 3 — "Contact Us": phone, email, address.
    Column 4 — "Follow Us": circular Facebook, Instagram, TikTok icons.
    Bottom bar: copyright left, "Privacy Policy | Terms" right.
`.trim();

// ---------------------------------------------------------------------------
// Per-section layout pools — each section independently picks one option.
// ---------------------------------------------------------------------------
const SECTION_LAYOUT_POOL = {
  utilityBar: [
    { id: "UB-A", desc: "Full-width dark branded bar (~32px). Social icons left, quick-links right, separated by thin dividers." },
    { id: "UB-B", desc: "Full-width branded bar (~40px). Social icons left cluster, quick-links right cluster, a thin vertical separator in center. Slightly more prominent." },
    { id: "UB-C", desc: "Full-width branded bar that collapses to a 4px accent line when not hovered. On hover it smoothly expands to reveal social icons and quick-links." },
  ],
  navbar: [
    { id: "NAV-A", desc: "Sticky full-width opaque navbar from page load. Logo left, nav links center, CTA button right. Soft drop shadow beneath." },
    { id: "NAV-B", desc: "Transparent navbar over the hero — logo left, links right. Transitions to solid branded background with drop shadow on scroll." },
    { id: "NAV-C", desc: "Large editorial header: logo prominently left, nav links spread across the right half, CTA far right. Slightly taller (~96px)." },
    { id: "NAV-D", desc: "Floating pill navbar — not full-width. Centered as a card with rounded corners and a drop shadow, hovering above the page content." },
  ],
  hero: [
    { id: "H-A", desc: "Full-bleed background photo with a dark/branded tint overlay. All content (location pill, 2-line headline, subtitle, 2 CTAs) centered horizontally and vertically over the photo." },
    { id: "H-B", desc: "50/50 horizontal split. Left half: light background, left-aligned location pill at top, large headline, subtitle, two CTAs stacked. Right half: full-height portrait photo bleeding to the edge." },
    { id: "H-C", desc: "Left-anchored (~55%). Location pill, large headline, subtitle, two side-by-side CTAs all left-aligned. Right side: artistic collage of 2-3 overlapping rounded photos." },
    { id: "H-D", desc: "Full-viewport-height (100vh) photo background. Content block pinned to bottom-left corner with a frosted-glass or gradient backing. Headline in very large display size." },
  ],
  process: [
    { id: "P-A", desc: "Top row: eyebrow + headline left, circular patient photo right. Below: three large filled numbered badge circles (01 02 03) evenly spaced full-width, each with step label below." },
    { id: "P-B", desc: "Horizontal timeline. Three numbered circles connected by a dashed line across the full width. Step title below each circle, one-line copy below title. Eyebrow + headline + CTA above." },
    { id: "P-C", desc: "Three bento-style cards side by side. Each card: different accent background color, large step number top-left, icon center, step label bottom. CTA below the row." },
    { id: "P-D", desc: "Alternating step rows with a vertical center line. Step 1: number badge left, content right. Step 2: content left, number badge right. Step 3: number badge left, content right." },
  ],
  philosophy: [
    { id: "PH-A", desc: "Full-bleed section with vivid branded background. Left 55%: eyebrow, headline, 3 lines copy, CTA. Right 45%: large rounded photo bleeding to section edge." },
    { id: "PH-B", desc: "Two equal columns on white/neutral background. Left: eyebrow + large headline + copy + CTA. Right: photo with a colored accent block offset behind it (decorative shadow effect)." },
    { id: "PH-C", desc: "Full-width card: left third = tall photo, center = eyebrow + headline + copy, right = CTA button + a pull-quote or stat. Subtle branded card background." },
    { id: "PH-D", desc: "Full-bleed photo taking top 55% of the section. A frosted-glass or white card overlaps the photo at the bottom, containing eyebrow, headline, copy, and CTA." },
  ],
  doctors: [
    { id: "DR-A", desc: "Zigzag alternating rows. Doctor 1: large photo left, text (name, bio, link) right. Doctor 2: text left, large photo right. White background, generous spacing." },
    { id: "DR-B", desc: "Two cards side by side. Each card: squared photo taking the upper 55%, name + credentials + bio + link stacked in the lower card area. Subtle hairline border." },
    { id: "DR-C", desc: "Two wide horizontal cards stacked. Each: circular portrait photo left (~140px), name + credentials + bio + link on the right. Light tinted card background." },
    { id: "DR-D", desc: "Magazine spread. Doctor 1 gets left 50% with a large editorial photo and name overlay at bottom. Doctor 2 is a smaller card on the right, slightly overlapping Doctor 1's area." },
  ],
  whoWeTreat: [
    { id: "WT-A", desc: "Two columns. Left: stacked collage of 3 rounded patient photos. Right: tall card split into 3 rows by thin lines — Children / Teens / Adults — each row has description + 2 text links." },
    { id: "WT-B", desc: "Three equal vertical cards side by side. Each card: full-height patient photo background, gradient overlay, category name near top, description + 2 links pinned to bottom." },
    { id: "WT-C", desc: "Three horizontal rows full-width, separated by thin dividers. Each row: patient photo left (120px square), category name + description center, 2 text links right." },
    { id: "WT-D", desc: "Tabbed interface. Three tabs at top: Children | Teens | Adults. Active tab shows: large photo left, description + 2 links right. Content animates on tab switch." },
  ],
  treatments: [
    { id: "TR-A", desc: "Three equal-width cards in a horizontal row. Each card: rounded photo on top, bold title, one-paragraph description, 'Learn More →' text link at bottom." },
    { id: "TR-B", desc: "Asymmetric 2+1 grid. Two smaller cards stacked in left column. One large featured card in right column with a bigger photo and more prominent title." },
    { id: "TR-C", desc: "Three tall feature cards with full-bleed background photos. Each: gradient overlay from bottom, service title + short description + 'Learn More →' overlaid on the photo." },
    { id: "TR-D", desc: "Split layout. Large photo left (~45%). Right: three expandable accordion rows — each row: icon + title + collapsed description, expands on click to reveal full text." },
  ],
  ctaBanner: [
    { id: "CB-A", desc: "Full-bleed photo behind the section. Dark semi-transparent overlay. Headline and CTA button centered both horizontally and vertically over the overlay." },
    { id: "CB-B", desc: "Full-bleed vivid branded background color — no photo. Very large centered headline, one-line subtitle below, one large CTA button. High contrast, clean." },
    { id: "CB-C", desc: "Two-column split. Left: large bold headline + one supporting line. Right: tall banner photo with the CTA button overlaid at the bottom-right corner of the photo." },
    { id: "CB-D", desc: "Thin horizontal banner strip. Headline left-aligned. CTA button right-aligned. Branded background. Small decorative patient photo as an accent, not a full background." },
  ],
  testimonials: [
    { id: "TM-A", desc: "Full-bleed dark branded background. Two-column header: eyebrow + headline left, supporting paragraph right. Three tinted testimonial cards in a row. Dot indicators left, CTA right-aligned below." },
    { id: "TM-B", desc: "Light background. One large featured testimonial centered with oversized quote marks. Below: two smaller secondary testimonials side by side. CTA below." },
    { id: "TM-C", desc: "Horizontal carousel — one full-width testimonial visible at a time. Large quote text, stars, patient name. Prev/next arrows on sides, dot indicators below. CTA below dots." },
    { id: "TM-D", desc: "Masonry offset grid. Three columns of testimonial cards with varying heights, slight overlaps, and drop shadows. Stars + quote visible; name at card bottom." },
  ],
  locations: [
    { id: "LC-A", desc: "Three columns separated by thin vertical dividers. Col 1: Our Practice (address, phone). Col 2: New Patients (portal link, note). Col 3: Office Hours (Mon–Fri rows). Centered eyebrow + headline above." },
    { id: "LC-B", desc: "Single centered column. Three info blocks stacked, each: icon + heading + content. Separated by thin horizontal rules. Centered eyebrow + headline above." },
    { id: "LC-C", desc: "Two columns. Left: Our Practice + Office Hours stacked. Right: large placeholder map illustration with New Patients info below it." },
  ],
  gallery: [
    { id: "GL-A", desc: "Full-width horizontal photo strip, ~280px tall. Multiple patient photos in a seamless continuous row. No text, no gaps." },
    { id: "GL-B", desc: "Grid of 6 equal square photos in a 3×2 arrangement with small uniform gaps between them." },
    { id: "GL-C", desc: "Bento photo grid: one large photo left (~50% width), five smaller photos in a 2-col grid on the right. No text overlay." },
  ],
  footer: [
    { id: "FT-A", desc: "Full-bleed dark branded background. Four equal columns: (1) logo+tagline+CTA, (2) Quick Links, (3) Contact Us, (4) Follow Us. Thin divider then bottom bar: copyright left, policy links right." },
    { id: "FT-B", desc: "Two-row footer on dark background. Top row: logo+tagline left, social icons right. Thin divider. Below: three columns for Quick Links, Contact Us, Office Hours. Copyright bar at very bottom." },
    { id: "FT-C", desc: "Dark background. Wide first column (~40%): logo + tagline + short blurb + CTA. Three narrower columns: Quick Links, Contact, Follow Us. Copyright bar below." },
  ],
};

function pickSectionLayouts() {
  return {
    utilityBar:   pick(SECTION_LAYOUT_POOL.utilityBar),
    navbar:       pick(SECTION_LAYOUT_POOL.navbar),
    hero:         pick(SECTION_LAYOUT_POOL.hero),
    process:      pick(SECTION_LAYOUT_POOL.process),
    philosophy:   pick(SECTION_LAYOUT_POOL.philosophy),
    doctors:      pick(SECTION_LAYOUT_POOL.doctors),
    whoWeTreat:   pick(SECTION_LAYOUT_POOL.whoWeTreat),
    treatments:   pick(SECTION_LAYOUT_POOL.treatments),
    ctaBanner:    pick(SECTION_LAYOUT_POOL.ctaBanner),
    testimonials: pick(SECTION_LAYOUT_POOL.testimonials),
    locations:    pick(SECTION_LAYOUT_POOL.locations),
    gallery:      pick(SECTION_LAYOUT_POOL.gallery),
    footer:       pick(SECTION_LAYOUT_POOL.footer),
  };
}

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
    palette:      pick(PALETTE_POOL),
    archetype:    pick(STYLE_ARCHETYPES),
    headlineFont: pick(HEADLINE_FONT_POOL),
    bodyFont:     pick(BODY_FONT_POOL),
    roundness:    pick(ROUNDNESS_POOL),
    colorMode:    pick(COLOR_MODE_POOL),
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

// Pick a fresh random theme + independent layout per section
const theme = randomizeTheme();
const sectionLayouts = pickSectionLayouts();

console.log(`\n┌─ Design Variation ──────────────────────────────────────────────────`);
console.log(`│  Palette   : ${theme.palette.name} (${theme.palette.primary})`);
console.log(`│  Archetype : [${theme.archetype.id}] ${theme.archetype.name}`);
console.log(`│  Headline  : ${theme.headlineFont}`);
console.log(`│  Body      : ${theme.bodyFont}`);
console.log(`│  Roundness : ${theme.roundness}`);
console.log(`│  Mode      : ${theme.colorMode}`);
console.log(`│  Layouts   :`);
Object.entries(sectionLayouts).forEach(([k, v]) => {
  console.log(`│    ${k.padEnd(14)}: [${v.id}]`);
});
console.log(`└─────────────────────────────────────────────────────────────────────\n`);

const layoutDirective = [
  `=== LAYOUT DIRECTIVE — implement each section EXACTLY as specified below ===`,
  ``,
  `[${sectionLayouts.utilityBar.id}]   SECTION 1  TOP UTILITY BAR  : ${sectionLayouts.utilityBar.desc}`,
  `[${sectionLayouts.navbar.id}]       SECTION 2  MAIN NAVBAR       : ${sectionLayouts.navbar.desc}`,
  `[${sectionLayouts.hero.id}]         SECTION 3  HERO              : ${sectionLayouts.hero.desc}`,
  `[${sectionLayouts.process.id}]      SECTION 4  HOW IT WORKS      : ${sectionLayouts.process.desc}`,
  `[${sectionLayouts.philosophy.id}]   SECTION 5  PHILOSOPHY        : ${sectionLayouts.philosophy.desc}`,
  `[${sectionLayouts.doctors.id}]      SECTION 6  DOCTORS           : ${sectionLayouts.doctors.desc}`,
  `[${sectionLayouts.whoWeTreat.id}]   SECTION 7  WHO WE TREAT      : ${sectionLayouts.whoWeTreat.desc}`,
  `[${sectionLayouts.treatments.id}]   SECTION 8  TREATMENTS        : ${sectionLayouts.treatments.desc}`,
  `[${sectionLayouts.ctaBanner.id}]    SECTION 9  CTA BANNER        : ${sectionLayouts.ctaBanner.desc}`,
  `[${sectionLayouts.testimonials.id}] SECTION 10 TESTIMONIALS       : ${sectionLayouts.testimonials.desc}`,
  `[${sectionLayouts.locations.id}]    SECTION 11 LOCATIONS          : ${sectionLayouts.locations.desc}`,
  `[${sectionLayouts.gallery.id}]      SECTION 12 SMILE GALLERY      : ${sectionLayouts.gallery.desc}`,
  `[${sectionLayouts.footer.id}]       SECTION 13 FOOTER             : ${sectionLayouts.footer.desc}`,
  ``,
  `Each section above is INDEPENDENT — do not apply one section's layout style to another.`,
  `=== END LAYOUT DIRECTIVE ===`,
].join("\n");

const FINAL_PROMPT = [
  PROMPT,
  "",
  layoutDirective,
  "",
  `=== VISUAL STYLE SEED [${theme.archetype.id}] ===`,
  `Archetype: "${theme.archetype.name}" — ${theme.archetype.description}`,
  `Palette: ${theme.palette.name}. Primary ${theme.palette.primary}, Secondary ${theme.palette.secondary}, Tertiary ${theme.palette.tertiary}.`,
  theme.colorMode === "DARK"
    ? "Color mode: DARK — dark backgrounds, light text throughout."
    : "Color mode: LIGHT — white/cream backgrounds, rich dark text.",
  `=== END STYLE SEED ===`,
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
  variation: {
    archetype:    `[${theme.archetype.id}] ${theme.archetype.name}`,
    palette:      theme.palette.name,
    primaryColor: theme.palette.primary,
    headlineFont: theme.headlineFont,
    bodyFont:     theme.bodyFont,
    roundness:    theme.roundness,
    colorMode:    theme.colorMode,
    sectionLayouts: Object.fromEntries(
      Object.entries(sectionLayouts).map(([k, v]) => [k, v.id])
    ),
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
