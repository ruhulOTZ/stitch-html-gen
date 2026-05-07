import "dotenv/config";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { StitchToolClient } from "@google/stitch-sdk";

const STATE_FILE = ".stitch-state.json";
const OUT_DIR = "output";

const VALID_RANGES = new Set(["REFINE", "EXPLORE", "REIMAGINE"]);
const VALID_ASPECTS = new Set(["LAYOUT", "COLOR_SCHEME", "IMAGES", "TEXT_FONT", "TEXT_CONTENT"]);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key.startsWith("--") && i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      args[key.slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));

const variantCount = Math.min(5, Math.max(1, parseInt(args.count ?? "3", 10)));
const creativeRange = (args.range ?? "EXPLORE").toUpperCase();
if (!VALID_RANGES.has(creativeRange)) {
  console.error(`Invalid --range "${creativeRange}". Valid values: REFINE, EXPLORE, REIMAGINE`);
  process.exit(1);
}

const aspects = args.aspects
  ? args.aspects.split(",").map((a) => a.trim().toUpperCase()).filter((a) => {
      if (!VALID_ASPECTS.has(a)) { console.warn(`Unknown aspect "${a}" — skipped.`); return false; }
      return true;
    })
  : [];

const prompt = args.prompt ?? "Explore alternative design approaches while preserving the content structure and brand identity.";

const client = new StitchToolClient({ apiKey: process.env.STITCH_API_KEY });

async function loadState() {
  try { return JSON.parse(await readFile(STATE_FILE, "utf8")); } catch { return {}; }
}
async function saveState(s) { await writeFile(STATE_FILE, JSON.stringify(s, null, 2)); }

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

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

const makeTs = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

const state = await loadState();

if (!state.projectId || !state.lastScreenId) {
  console.error("No base screen found. Run `npm run generate` first.");
  process.exit(1);
}

console.log(`Base screen : "${state.lastScreenTitle}" (${state.lastScreenId})`);
console.log(`Variants    : ${variantCount}`);
console.log(`Range       : ${creativeRange}`);
if (aspects.length) console.log(`Aspects     : ${aspects.join(", ")}`);
console.log(`Prompt      : "${prompt}"`);
console.log("\nGenerating variants (60–120s)...\n");

const variantOptions = { variantCount, creativeRange };
if (aspects.length) variantOptions.aspects = aspects;

const raw = await client.callTool("generate_variants", {
  projectId: state.projectId,
  selectedScreenIds: [state.lastScreenId],
  prompt,
  variantOptions,
  deviceType: "DESKTOP",
});

const screens = findScreens(raw);

if (screens.length === 0) {
  console.error("No screens returned from generate_variants.");
  raw.outputComponents?.forEach((c, i) =>
    console.error(`  [${i}]`, JSON.stringify(Object.keys(c ?? {})))
  );
  process.exit(1);
}

console.log(`Got ${screens.length} variant(s).\n`);

const ts = makeTs();
const variantDirs = [];

for (let i = 0; i < screens.length; i++) {
  const screen = screens[i];
  const runDir = `${OUT_DIR}/${ts}-v${i + 1}-${slug(screen.title ?? "variant")}`;
  await mkdir(runDir, { recursive: true });

  const [htmlBytes, imgBytes] = await Promise.all([
    downloadTo(screen.htmlCode.downloadUrl, `${runDir}/index.html`),
    screen.screenshot?.downloadUrl
      ? downloadTo(screen.screenshot.downloadUrl, `${runDir}/preview.png`)
      : Promise.resolve(0),
  ]);

  await writeFile(
    `${runDir}/manifest.json`,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        type: "variant",
        projectId: state.projectId,
        baseScreenId: state.lastScreenId,
        baseScreenTitle: state.lastScreenTitle,
        variantIndex: i + 1,
        variantTotal: screens.length,
        screenId: screen.id,
        screenTitle: screen.title,
        prompt,
        variantOptions: { variantCount, creativeRange, aspects },
      },
      null,
      2
    )
  );

  console.log(`Variant ${i + 1}/${screens.length}: "${screen.title}"`);
  console.log(`  → ${runDir}/`);
  console.log(`  index.html  (${htmlBytes} bytes)`);
  if (imgBytes) console.log(`  preview.png (${imgBytes} bytes)`);

  const r = spawnSync("node", ["apply-images.mjs", runDir], { stdio: "inherit" });
  if (r.status !== 0) console.warn("  apply-images.mjs exited with non-zero status");

  variantDirs.push(runDir);
  console.log();
}

const lastDir = variantDirs.at(-1);
await writeFile(`${OUT_DIR}/latest.txt`, lastDir);

state.lastVariantDirs = variantDirs;
await saveState(state);

console.log("Done.");
console.log(`Latest variant → output/latest.txt`);
console.log(`\nAll variant folders:`);
variantDirs.forEach((d, i) => console.log(`  v${i + 1}  ${d}`));
