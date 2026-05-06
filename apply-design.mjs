import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import yaml from "js-yaml";
import { stitch, StitchToolClient } from "@google/stitch-sdk";

const STATE_FILE = ".stitch-state.json";
const DESIGN_FILE = "DESIGN.md";

const FONT_ENUMS = new Set([
  "BE_VIETNAM_PRO", "EPILOGUE", "INTER", "LEXEND", "MANROPE", "NEWSREADER",
  "NOTO_SERIF", "PLUS_JAKARTA_SANS", "PUBLIC_SANS", "SPACE_GROTESK",
  "SPLINE_SANS", "WORK_SANS", "DOMINE", "LIBRE_CASLON_TEXT", "EB_GARAMOND",
  "LITERATA", "SOURCE_SERIF_FOUR", "MONTSERRAT", "METROPOLIS",
  "SOURCE_SANS_THREE", "NUNITO_SANS", "ARIMO", "HANKEN_GROTESK", "RUBIK",
  "GEIST", "DM_SANS", "IBM_PLEX_SANS", "SORA",
]);

function fontFamilyToEnum(family) {
  if (!family) return "DM_SANS";
  const key = family.trim().toUpperCase().replace(/[\s-]+/g, "_");
  return FONT_ENUMS.has(key) ? key : "DM_SANS";
}

function pxToRoundness(value) {
  const px = parseInt(String(value), 10);
  if (px >= 9999) return "ROUND_FULL";
  if (px >= 12) return "ROUND_TWELVE";
  if (px >= 8) return "ROUND_EIGHT";
  if (px >= 4) return "ROUND_FOUR";
  return "ROUND_TWO";
}

function parseFrontMatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) throw new Error("DESIGN.md is missing YAML front matter");
  return yaml.load(m[1]);
}

const md = await readFile(DESIGN_FILE, "utf8");
const front = parseFrontMatter(md);

const headlineFont = fontFamilyToEnum(front.typography?.h1?.fontFamily);
const bodyFont = fontFamilyToEnum(front.typography?.["body-md"]?.fontFamily);
const labelFont = fontFamilyToEnum(front.typography?.["label-caps"]?.fontFamily);
const roundness = pxToRoundness(front.rounded?.md ?? 8);
const customColor = front.colors?.primary ?? "#1B3A5C";

const designSystem = {
  displayName: front.name ?? "Untitled Design System",
  theme: {
    bodyFont,
    headlineFont,
    labelFont,
    colorMode: "LIGHT",
    colorVariant: "FIDELITY",
    customColor,
    roundness,
    designMd: md,
  },
};

const state = JSON.parse(await readFile(STATE_FILE, "utf8").catch(() => "{}"));
if (!state.projectId) {
  console.error("No projectId in .stitch-state.json. Run `npm run generate` first to create a project.");
  process.exit(1);
}

const client = new StitchToolClient({ apiKey: process.env.STITCH_API_KEY });

console.log(`Listing existing design systems on project ${state.projectId}...`);
const list = await client.callTool("list_design_systems", { projectId: state.projectId });
const existing = list.designSystems?.[0];

let result;
if (existing) {
  console.log(`Updating existing design system "${existing.designSystem?.displayName}" (${existing.name})...`);
  result = await client.callTool("update_design_system", {
    projectId: state.projectId,
    name: existing.name,
    designSystem,
  });
  result = { ...result, name: result?.name ?? existing.name };
} else {
  console.log(`Creating new design system "${designSystem.displayName}"...`);
  result = await client.callTool("create_design_system", {
    projectId: state.projectId,
    designSystem,
  });
}

const dsId = result?.name?.split("/").pop() ?? result?.id;
state.designSystemId = dsId;
state.designSystemName = designSystem.displayName;
await writeFile(STATE_FILE, JSON.stringify(state, null, 2));

console.log(`\nDone.`);
console.log(`  Design system: ${designSystem.displayName}`);
console.log(`  ID: ${dsId}`);
console.log(`  Primary color: ${customColor}`);
console.log(`  Headline font: ${headlineFont}`);
console.log(`  Body font: ${bodyFont}`);
console.log(`  Roundness: ${roundness}`);
console.log(`\nNext: run \`npm run generate\` — new screens will use this design system.`);
