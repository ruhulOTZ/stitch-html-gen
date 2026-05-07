import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";

async function resolveRunDir(arg) {
  if (arg) return arg;
  // No arg → pick the most recently modified subdirectory under output/
  try {
    const entries = await readdir("output", { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
    if (dirs.length === 0) return "output";
    const stats = await Promise.all(
      dirs.map(async (d) => ({ d, mtime: (await stat(path.join("output", d))).mtimeMs }))
    );
    stats.sort((a, b) => b.mtime - a.mtime);
    return path.join("output", stats[0].d);
  } catch {
    return "output";
  }
}

const RUN_DIR = await resolveRunDir(process.argv[2]);
const HTML_PATH = path.join(RUN_DIR, "index.html");
const IMAGES_PATH = "images.json";

// Stitch emits HTML comments before each section. Marker text varies between
// runs (e.g. "8. TREATMENTS TAILORED TO YOU" vs "TREATMENTS GRID"), so each
// rule below matches several phrasings. First rule that hits wins.
const COMMENT_TO_KEY = [
  [/\bHERO\b/i,                                          "hero"],
  [/\bUPGRADING\b|\bGET\s+STARTED\b|\bPROCESS\b|\bSTEPS?\b/i, "upgrading"],
  [/\bJOURNEY\b|\bPHILOSOPHY\b|\bAPPROACH\b/i,           "journey"],
  [/\bDOCTORS?\b|\bWE\s+LOVE\s+SERVING\b|\bOUR\s+TEAM\b/i, "doctors"],
  [/\bSMILES?\s+FOR\s+EVERYONE\b|\bWHO\s+WE\s+TREAT\b|\bPATIENTS?\s+SECTION\b/i, "smilesForEveryone"],
  [/\bTREATMENTS?\b|\bWHAT\s+WE\s+OFFER\b/i,             "treatments"],
  [/\bPRIORITY\b|\bIS\s+OUR\s+PRIORITY\b/i,              "priority"],
  [/\bGALLERY\b|\bSMILE\s+STRIP\b/i,                     "smileGallery"],
];

function commentKey(text) {
  for (const [re, key] of COMMENT_TO_KEY) if (re.test(text)) return key;
  return null;
}

function descriptionFor($, img) {
  const alt = $(img).attr("alt") || "";
  const dataAlt = $(img).attr("data-alt") || "";
  // Walk ancestors until one contains a heading; that heading is usually
  // the card title (e.g. "Modern Braces", "Clear Aligners").
  let cardHeading = "";
  $(img).parents().each((_, p) => {
    const h = $(p).find("h1,h2,h3,h4").first();
    if (h.length) { cardHeading = h.text(); return false; }
  });
  return `${alt} ${dataAlt} ${cardHeading}`.toLowerCase();
}

function applyToImgs($, imgs, value) {
  if (imgs.length === 0) return 0;

  if (typeof value === "string") {
    imgs.each((_, img) => $(img).attr("src", value));
    return imgs.length;
  }

  if (Array.isArray(value)) {
    imgs.each((i, img) => $(img).attr("src", value[i % value.length]));
    return imgs.length;
  }

  if (typeof value === "object" && value !== null) {
    let count = 0;
    imgs.each((_, img) => {
      const haystack = descriptionFor($, img);
      for (const [label, url] of Object.entries(value)) {
        if (haystack.includes(label.toLowerCase())) {
          $(img).attr("src", url);
          count++;
          return;
        }
      }
    });
    return count;
  }

  return 0;
}

const images = await readFile(IMAGES_PATH, "utf8").then(JSON.parse).catch(() => null);
if (!images) {
  console.log(`apply-images: ${IMAGES_PATH} not found, skipping.`);
  process.exit(0);
}

const html = await readFile(HTML_PATH, "utf8").catch(() => null);
if (!html) {
  console.log(`apply-images: ${HTML_PATH} not found, skipping.`);
  process.exit(0);
}

const $ = cheerio.load(html);

// Find every comment node anywhere in the document, attach its key,
// then collect imgs between this comment and the next keyed comment.
const allNodes = $("*").toArray();
const comments = [];
$.root().find("*").addBack().contents().each(function walk() {
  if (this.type === "comment") {
    const key = commentKey(this.data || "");
    if (key) comments.push({ node: this, key });
  }
});

// Cheerio's contents only walks top-level; do a recursive sweep instead.
function collectComments(node, out) {
  if (!node) return;
  const children = node.children || [];
  for (const c of children) {
    if (c.type === "comment") {
      const key = commentKey(c.data || "");
      if (key) out.push({ node: c, key });
    }
    if (c.children) collectComments(c, out);
  }
}
const allComments = [];
collectComments($.root()[0], allComments);

let totalSwapped = 0;

for (let i = 0; i < allComments.length; i++) {
  const { node: commentNode, key } = allComments[i];
  const value = images[key];
  if (value == null) continue;

  // The section element follows the comment. Walk forward through
  // siblings, gathering all imgs until the next keyed comment.
  const collected = [];
  let cursor = commentNode.next;
  const stopAt = allComments[i + 1]?.node ?? null;
  while (cursor && cursor !== stopAt) {
    if (cursor.type === "tag") {
      const $cursor = $(cursor);
      ($cursor.is("img") ? $cursor : $cursor.find("img")).each((_, img) => collected.push(img));
    }
    cursor = cursor.next;
  }
  const sectionImgs = $(collected);

  const swapped = applyToImgs($, sectionImgs, value);
  if (swapped > 0) {
    console.log(`${key.padEnd(20)} ←  ${swapped} image(s)`);
    totalSwapped += swapped;
  } else {
    console.log(`${key.padEnd(20)} (skipped — ${sectionImgs.length} img(s) found, ${typeof value === "object" && !Array.isArray(value) ? "no card matched by label" : "value mis-shaped"})`);
  }
}

await writeFile(HTML_PATH, $.html());
console.log(`\napply-images: replaced ${totalSwapped} image src attribute(s) in ${HTML_PATH}`);
