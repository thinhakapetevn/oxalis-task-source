// Add Vietnamese to the built app: the language entry, the server catalogue
// loader, the locale tags that live outside lib/i18n, and a cache-busting
// rename of the browser chunks that carry the language list.
//
// The catalogue itself is copied to /app/locales/vi.json by the Dockerfile and
// read on first use; it is not part of the JavaScript bundle.
import { existsSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] || "/app/.next";
const catalogue = process.env.VI_CATALOGUE || "/app/locales/vi.json";
if (!existsSync(catalogue)) throw new Error(`Missing catalogue ${catalogue}`);
const entries = Object.keys(JSON.parse(readFileSync(catalogue, "utf8"))).length;
if (entries < 20000) throw new Error(`Catalogue too small: ${entries} entries`);

const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(js|mjs|json|html|rsc|body|meta|txt|map)$/.test(entry.name)) files.push(path);
  }
})(root);

const texts = new Map();
for (const file of files) texts.set(file, readFileSync(file, "utf8"));

// 1. The language list. German and English are in the code, every further
//    language needs its entry here – menus, isLocale, tags, week start.
const language = '"zh-Hant":{name:"繁體中文",tag:"zh-Hant-TW",flag:"🇹🇼"}';
const vietnamese = `${language},vi:{name:"Tiếng Việt",tag:"vi-VN",flag:"🇻🇳"}`;

// 2. The server loads a catalogue on first use. Read the file on the server
//    instead of adding a Turbopack module for it.
const loader = /,"en-US":\(\)=>([\w$]+)\.A\((\d+)\)\}/g;
const loaderWithVi = (_, request, id) =>
  `,"en-US":()=>${request}.A(${id}),vi:()=>Promise.resolve({default:JSON.parse(process.getBuiltinModule("fs").readFileSync(${JSON.stringify(catalogue)},"utf8"))})}`;

// 3. AI answers stay English for a language the prompts do not know.
const ai = /return"zh-Hant"===([\w$]+)\?"en":\1\}/g;

// 4. Date placeholders in workflows.
const tag = /([\w$]+)\.startsWith\("ru"\)\?"ru-RU":("en-GB")/g;

// 5. Read-aloud language of meetings.
const speech = /"zh-Hant"===([\w$]+)\?"zh-TW":"ru"===\1\?"ru-RU":"en-US"/g;

// 6. Office templates read a way per language; without an entry the spread
//    of undefined throws. Vietnamese dates are day first.
const office = /,"zh-Hant":\{date:"yyyy\/mm\/dd",money:([\w$]+),asian:"Microsoft JhengHei"\}/g;

const counts = { language: 0, loader: 0, ai: 0, tag: 0, speech: 0, office: 0 };
const bust = new Set();
const add = (key, file) => {
  counts[key]++;
  if (key === "language" || key === "tag") bust.add(file);
};

for (const [file, original] of texts) {
  let text = original;
  if (text.includes(language)) {
    text = text.replaceAll(language, vietnamese);
    counts.language++;
    if (file.includes("/static/chunks/")) bust.add(file);
  }
  text = text.replace(loader, (...args) => (add("loader", file), loaderWithVi(...args)));
  text = text.replace(ai, (match, variable) => (add("ai", file), `return"zh-Hant"===${variable}||"vi"===${variable}?"en":${variable}}`));
  text = text.replace(
    tag,
    (match, variable, fallback) => (add("tag", file), `${variable}.startsWith("ru")?"ru-RU":${variable}.startsWith("vi")?"vi-VN":${fallback}`),
  );
  text = text.replace(
    speech,
    (match, variable) =>
      (add("speech", file), `"zh-Hant"===${variable}?"zh-TW":"ru"===${variable}?"ru-RU":"vi"===${variable}?"vi-VN":"en-US"`),
  );
  text = text.replace(
    office,
    (match, money) =>
      (add("office", file), `,vi:{date:"dd/mm/yyyy",money:${money}},"zh-Hant":{date:"yyyy/mm/dd",money:${money},asian:"Microsoft JhengHei"}`),
  );
  if (text !== original) texts.set(file, text);
}

console.log(
  `languages ${counts.language}, loader ${counts.loader}, ai ${counts.ai}, tag ${counts.tag}, speech ${counts.speech}, office ${counts.office}, catalogue ${entries}`,
);
if (counts.language < 2) throw new Error("Language list not patched");
if (counts.loader < 2) throw new Error("Catalogue loader not patched");
if (!counts.tag) throw new Error("Date tags not patched");
if (!counts.speech) throw new Error("Speech tag not patched");
if (!counts.office) throw new Error("Office date formats not patched");
if (bust.size < 2) throw new Error("Browser chunks to rename not found");

// 7. Browser chunks are cached for a year. Rename the ones that carry the
//    language list or the date tags and update every reference.
const mapping = new Map();
for (const file of bust) {
  const from = file.slice(file.lastIndexOf("/") + 1);
  mapping.set(from, from.replace(/\.js$/, "-vi.js"));
}
let references = 0;
for (const [file, text] of texts) {
  let next = text;
  for (const [from, to] of mapping) next = next.replaceAll(from, to);
  if (next !== text) {
    texts.set(file, next);
    references++;
  }
}

for (const [file, text] of texts) {
  const to = bust.has(file) ? join(file.slice(0, file.lastIndexOf("/")), mapping.get(file.slice(file.lastIndexOf("/") + 1))) : file;
  writeFileSync(to, text);
  if (to !== file) unlinkSync(file);
}

// 8. Nothing may still point at the old chunk names.
for (const [file, text] of texts) {
  const to = bust.has(file) ? join(file.slice(0, file.lastIndexOf("/")), mapping.get(file.slice(file.lastIndexOf("/") + 1))) : file;
  const written = readFileSync(to, "utf8");
  for (const from of mapping.keys()) {
    if (written.includes(from)) throw new Error(`Stale reference to ${from} in ${to}`);
  }
}
console.log(`renamed ${mapping.size} browser chunks, updated ${references} files`);
