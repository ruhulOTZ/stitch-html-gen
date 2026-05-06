import "dotenv/config";
import { writeFile, readFile, mkdir } from "node:fs/promises";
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

The page must have these 13 sections, top to bottom, in this exact order:

1. TOP UTILITY BAR (slim, ~32px tall, primary-color background, white text):
   - Left: three small white circular social icons — Facebook, Instagram,
     TikTok.
   - Right: three inline links separated by thin white dividers — a phone
     icon + "(555) 000-0000", a calculator icon + "Payment Calculator", and
     a heart-plus icon + "Refer a Patient". Subtle hover underline on each.

2. MAIN NAVBAR (white background, ~80px tall, soft drop shadow underneath,
   sticky):
   - Left: logo mark (abstract smile or tooth glyph in the primary color)
     beside a bold practice wordmark in dark text.
   - Right: nav links in dark gray — "Our Practice | Services | Smile Gallery
     | New Patients | Contact" — then a pill CTA button in the accent color
     "Request Appointment" with a right-arrow icon.

3. HERO SECTION (split 50/50, ~520px tall):
   - Left half: full-bleed photo of a modern orthodontics treatment room
     (warm lighting, dental chair, professional feel).
   - Right half: neutral/cream background, vertically centered — small
     uppercase eyebrow "WELCOME TO OUR PRACTICE", a bold two-line display
     headline ("Your Smile / Is Our Passion"), one warm subtitle sentence,
     and a pill CTA button in the accent color "Schedule Free Consult".

4. "UPGRADING YOUR SMILE IS EASY" SECTION (white background):
   - Top row: left = eyebrow "GET STARTED", headline "Upgrading Your Smile
     Is Easy", two lines of supporting copy, accent-color pill CTA "Schedule
     Free Consult". Right = circular patient photo (~220px, soft shadow).
   - Below the row: three large accent-color numbered step circles (01, 02,
     03) evenly spaced, each with a one-line label underneath:
     "Book Free Consult", "Custom Treatment Plan", "Start Your Journey".

5. "YOUR SMILE'S JOURNEY STARTS HERE" SECTION (full-width tertiary/orange
   background, ~600px tall):
   - Left: eyebrow in white, large white headline "Your Smile's Journey /
     Starts Here", three lines of practice-philosophy copy, white outline
     pill CTA "Discover the Experience".
   - Right: large rounded photo of a smiling patient with braces.

6. "WE LOVE SERVING SMILES" SECTION (white background):
   - Left: eyebrow "OUR DOCTORS", headline "We Love Serving Smiles",
     paragraph about the team's expertise.
   - Right: two stacked horizontal doctor cards — each has a square photo,
     a generic name placeholder ("Dr. First Last, DMD"), ~3 lines of bio,
     and an accent-color text link "Meet [Name] →". Alternate photo
     left/right between the two cards.

7. "SMILES FOR EVERYONE" SECTION (full-width tertiary/orange background):
   - Centered top: eyebrow "WHO WE TREAT", large white headline "Smiles for
     Everyone", small decorative flower/sun icon beside the headline.
   - Below, two columns:
     - Left: stacked collage of three rounded patient photos (child, teen,
       adult).
     - Right: tall white card with three rows divided by thin lines —
       "Children", "Teens", "Adults" — each with one sentence of copy and
       two small inline text links (e.g., "Orthopedics →", "Clear Aligners →").

8. "TREATMENTS TAILORED TO YOU" SECTION (white background):
   - Eyebrow "WHAT WE OFFER", headline "Treatments Tailored To You",
     one-line subtitle.
   - 3-column card grid, each card: rounded photo on top, bold title,
     one-paragraph description, accent text link "Learn More →":
     - Braces (close-up of patient with braces)
     - Clear Aligners (hand holding aligner tray)
     - Orthodontic Exams (dentist examining patient)

9. "YOUR SMILE IS OUR PRIORITY" CTA SECTION (white background):
   - Centered headline "Your Smile Is Our Priority".
   - Accent-color pill CTA "Book Free Consultation" centered below.
   - Large full-width rounded banner photo of a smiling patient, with a
     hand-drawn script text overlay in the bottom-left corner.

10. TESTIMONIALS SECTION (full-width primary/navy background, white text):
    - Two-column header: left = eyebrow "OUR PATIENTS ARE", large white
      headline "Hearing From Our Smiling Patients"; right = two-sentence
      supporting paragraph.
    - Three testimonial cards in a row (light-blue tint background), each:
      Google "G" logo + 5 accent-color stars, quote paragraph, bold patient
      first name.
    - Below cards: carousel dot indicators left, accent pill CTA "Book Free
      Consultation" right-aligned.

11. "FIND US NEAR YOU" SECTION (white background):
    - Centered eyebrow "FIND US NEAR YOU", headline "Convenient Locations".
    - Three columns separated by thin dividers:
      - Column 1 — "Our Practice": placeholder address lines, phone.
      - Column 2 — "New Patients": link "Existing Patient Portal", one-line
        note about the portal.
      - Column 3 — "Office Hours": Mon–Fri rows with placeholder times.

12. SMILE GALLERY BANNER (full-width photo strip, ~280px tall, no overlay):
    A single panoramic photo of multiple smiling patients in a cheerful
    group scene.

13. FOOTER (full-width primary/navy background, white text, generous padding):
    - Four columns:
      - Practice logo + wordmark + one-line tagline + accent pill CTA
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

const client = new StitchToolClient({ apiKey: process.env.STITCH_API_KEY });

async function loadState() {
  try { return JSON.parse(await readFile(STATE_FILE, "utf8")); } catch { return {}; }
}
async function saveState(s) { await writeFile(STATE_FILE, JSON.stringify(s, null, 2)); }

async function syncDesignSystem(projectId, state) {
  let md;
  try { md = await readFile("DESIGN.md", "utf8"); } catch { return; }

  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return;
  const front = yaml.load(match[1]);

  const designSystem = {
    displayName: front.name ?? "Design System",
    theme: {
      bodyFont: toFontEnum(front.typography?.["body-md"]?.fontFamily),
      headlineFont: toFontEnum(front.typography?.h1?.fontFamily),
      labelFont: toFontEnum(front.typography?.["label-caps"]?.fontFamily),
      colorMode: "LIGHT",
      colorVariant: "FIDELITY",
      customColor: front.colors?.primary ?? "#000000",
      roundness: toPxRoundness(front.rounded?.md ?? 8),
      designMd: md,
    },
  };

  const list = await client.callTool("list_design_systems", { projectId });
  const existing = list.designSystems?.[0];

  if (existing) {
    await client.callTool("update_design_system", { projectId, name: existing.name, designSystem });
    console.log(`Design system updated: "${designSystem.displayName}"`);
  } else {
    await client.callTool("create_design_system", { projectId, designSystem });
    console.log(`Design system created: "${designSystem.displayName}"`);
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

await syncDesignSystem(state.projectId, state);

console.log("Generating screen (30-90s)...");
let raw = await generate(state.projectId, PROMPT);
let screens = findScreens(raw);

if (screens.length === 0) {
  console.log("First call produced only a design system; generating again...");
  raw = await generate(state.projectId, PROMPT);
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

await mkdir(OUT_DIR, { recursive: true });
const [htmlBytes, imgBytes] = await Promise.all([
  downloadTo(screen.htmlCode.downloadUrl, `${OUT_DIR}/index.html`),
  downloadTo(screen.screenshot.downloadUrl, `${OUT_DIR}/preview.png`),
]);

state.lastScreenId = screen.id;
state.lastScreenTitle = screen.title;
await saveState(state);

console.log(`\nDone.`);
console.log(`  output/index.html  (${htmlBytes} bytes)`);
console.log(`  output/preview.png (${imgBytes} bytes)`);
