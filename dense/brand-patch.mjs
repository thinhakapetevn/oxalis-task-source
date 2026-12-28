// Minimal, user-facing branding for Oxalis Task.
// Only page titles, the login brand row and the login tagline are changed. Flowplan
// references in help text, settings, docs and legal notices stay as they are.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const root = process.argv[2] || "/app/.next";
const pairs = [
  ["· Flowplan", "· Oxalis Task"],
  ['title:"Flowplan"', 'title:"Oxalis Task"'],
  ['??"Flowplan"', '??"Oxalis Task"'],
  // The workspace tab title falls back to the product name for a person
  // with a single workspace (lib/tab-title.ts).
  [':"")||"Flowplan"', ':"")||"Oxalis Task"'],
];

const authSpan = '(0,b.jsx)("span",{className:"auth-panel-made",children:l("Mit Flowplan","Made with Flowplan")})';
const authName = '(0,b.jsx)("span",{className:"auth-panel-name",children:"Oxalis Task"})';
const authLink = `(0,b.jsxs)(b.Fragment,{children:[${authName},` + '(0,b.jsx)("a",{className:"auth-panel-made",href:"https://github.com/yannicschuller/flowplan",target:"_blank",rel:"noopener noreferrer",children:"powered by Flowplan"})]})';

// Login tagline, written per language (vi is in vi.json). The code's English
// text is the catalogue key, so key and translations change together.
const taglineOld = ["Room for your", "next big idea."];
const taglines = {
  en: ["Where people and AI", "work together."],
  de: ["Wo Menschen und KI", "gemeinsam arbeiten."],
  es: ["Donde personas e IA", "trabajan juntas."],
  fr: ["Là où l’humain et l’IA", "travaillent ensemble."],
  hi: ["जहाँ लोग और AI", "साथ मिलकर काम करते हैं।"],
  pl: ["Miejsce, gdzie ludzie i AI", "pracują razem."],
  pt: ["Onde pessoas e IA", "trabalham juntas."],
  ru: ["Где люди и ИИ", "работают вместе."],
  zh: ["人与 AI", "协同工作的空间。"],
  "zh-Hant": ["人與 AI", "協同工作的空間。"],
};
pairs.push(
  ['"Raum für deine","Room for your"', `"${taglines.de[0]}","${taglines.en[0]}"`],
  ['"nächste große Idee.","next big idea."', `"${taglines.de[1]}","${taglines.en[1]}"`],
);
const localeRoot = process.argv[3] || "/app/locales";
const localeOf = (path) => /(?:locales_(?:reference_)?|locales\/(?:reference\/)?)([a-z]{2}(?:-Hant)?)(?:_json|\.json)/.exec(path)?.[1];
const seenLocales = new Set();
function translateTagline(path, text) {
  const lang = localeOf(path);
  if (!taglines[lang]) return text;
  taglineOld.forEach((old, i) => {
    text = text.replace(new RegExp(`"${old.replace(".", "\\.")}":(\\s*)"[^"]*"`, "g"), (_, space) => {
      seenLocales.add(lang);
      return `"${taglines.en[i]}":${space}"${taglines[lang][i]}"`;
    });
  });
  return text;
}

let files = 0;
let replacements = 0;
let authLinked = 0;
const changed = [];
const textFile = /\.(js|mjs|json|html|rsc|body|meta)$/;
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !textFile.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  let text = readFileSync(path, "utf8");
  const before = text;
  for (const [from, to] of pairs) {
    const parts = text.split(from);
    if (parts.length > 1) {
      replacements += parts.length - 1;
      text = parts.join(to);
    }
  }
  text = translateTagline(path, text);
  if (text.includes(authSpan)) {
    text = text.replace(authSpan, authLink);
    authLinked++;
  }
  if (text !== before) {
    writeFileSync(path, text);
    files++;
    changed.push(path);
  }
}
if (!files) throw new Error("Brand patch found no strings");
if (!authLinked) throw new Error("Login attribution link not found");
for (const entry of readdirSync(localeRoot, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
  const path = join(entry.parentPath, entry.name);
  const text = readFileSync(path, "utf8");
  const next = translateTagline(path, text);
  if (next !== text) writeFileSync(path, next);
}
for (const lang of Object.keys(taglines)) if (!seenLocales.has(lang)) throw new Error(`Tagline not translated: ${lang}`);
for (const dir of [root, localeRoot]) {
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !textFile.test(entry.name)) continue;
    const text = readFileSync(join(entry.parentPath, entry.name), "utf8");
    if (taglineOld.some((old) => text.includes(`"${old}"`))) throw new Error(`Old tagline left in ${entry.name}`);
  }
}

// Browser chunks are cached by name. Rename every changed static chunk so a
// client that still has the old file cannot keep the old tab title.
const renames = new Map();
for (const path of changed) {
  if (!path.includes("/static/chunks/") || !path.endsWith(".js")) continue;
  const name = basename(path);
  const hash = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 8);
  const renamed = name.replace(/\.js$/, `-ox${hash}.js`);
  renameSync(path, join(dirname(path), renamed));
  renames.set(name, renamed);
}
if (renames.size) {
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !textFile.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name);
    let text = readFileSync(path, "utf8");
    const before = text;
    for (const [from, to] of renames) text = text.split(from).join(to);
    if (text !== before) writeFileSync(path, text);
  }
}
console.log(`brand: ${replacements} title replacements, ${authLinked} login link, ${files} files, ${renames.size} renamed chunks`);
