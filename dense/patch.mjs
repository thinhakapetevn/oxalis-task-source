// 1. Appends dense.css to Flowplan's main stylesheet under a new file name, so
// browsers and Cloudflare do not keep serving the cached original.
// 2. "Sidebar with tabs" is off for people who never chose it.
// 3. Tables: the minimal style is the default, and the view setting "Pages"
//    shows that many records first with "See more" (view-patch.mjs).
// 4. German strings Flowplan builds outside its translator, and archived
//    pages that leaked into sub-page, move and database lists (i18n-patch.mjs).
// 5. Status icons on chips and status colours in charts (status-patch.mjs).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { patchCalendar, patchSchema, patchView, patchWindow } from "./view-patch.mjs";
import { animalCSS, patchAvatars } from "./animals.mjs";
import { patchHub } from "./hub.mjs";
import { patchChart, patchStatusChip, patchStatusSeries, statusCSS } from "./status-patch.mjs";
import { patchArchivedSubpages, patchDatabaseLists, patchLinkedPlaceholder, patchMoveTargets, patchSingleSeriesPalette, patchStoredHtmlQueries, patchStoredLinkedHtml } from "./i18n-patch.mjs";

const root = process.argv[2] || "/app/.next";
const login = '"Mit SSO anmelden","Sign in with SSO"';
const newLogin = '"Mit Oxalis-E-Mail anmelden","Sign in with Oxalis email"';
const chunks = join(root, "static/chunks");
const main = readdirSync(chunks).filter((f) => f.endsWith(".css") && readFileSync(join(chunks, f), "utf8").includes(".database-group-header{"));
if (main.length !== 1) throw new Error(`Expected one main stylesheet, found ${main.length}`);
const extra = readFileSync(new URL("./dense.css", import.meta.url), "utf8") + "\n" + readFileSync(new URL("./feedback.css", import.meta.url), "utf8");
const css = readFileSync(join(chunks, main[0]), "utf8") + "\n" + extra + "\n" + animalCSS() + "\n" + statusCSS();
const name = `oxalis-${createHash("sha256").update(css).digest("hex").slice(0, 12)}.css`;
writeFileSync(join(chunks, main[0]), css);
renameSync(join(chunks, main[0]), join(chunks, name));
let files = 0;
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(js|mjs|json|html|rsc|body|meta)$/.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  const text = readFileSync(path, "utf8");
  if (!text.includes(main[0])) continue;
  writeFileSync(path, text.replaceAll(main[0], name));
  files++;
}
if (!files) throw new Error("No reference to the stylesheet was changed");
console.log(`${main[0]} -> ${name}, ${files} files`);

// Never chosen (NULL) reads as off; a person's own choice (0 or 1) still counts.
const before = "SELECT sidebar_tabs FROM users WHERE id=?";
const after = "SELECT COALESCE(sidebar_tabs,0) AS sidebar_tabs FROM users WHERE id=?";
let tabs = 0;
for (const entry of readdirSync(join(root, "server"), { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
  const path = join(entry.parentPath, entry.name);
  const text = readFileSync(path, "utf8");
  if (!text.includes(before)) continue;
  writeFileSync(path, text.replaceAll(before, after));
  tabs++;
}
if (!tabs) throw new Error("Sidebar tabs default not found");
console.log(`Sidebar tabs off by default, ${tabs} files`);

// The table component: its browser chunk gets a new name (cached for a year).
const isView = (text) => text.includes('className:"table-pager"') && text.includes("table.configurable-table");
const views = readdirSync(chunks).filter((f) => f.endsWith(".js") && isView(readFileSync(join(chunks, f), "utf8")));
if (views.length !== 1) throw new Error(`Expected one table chunk, found ${views.length}`);
const js = patchView(readFileSync(join(chunks, views[0]), "utf8"));
writeFileSync(join(chunks, views[0]), js);

// Immutable loader chunks also contain URLs. Rename the entire chain up to
// the entry point so a cached loader cannot request an old table/login.
const scripts = new Map(readdirSync(chunks).filter(f => f.endsWith(".js"))
  .map(f => [f, readFileSync(join(chunks, f), "utf8")]));
const logins = [...scripts].filter(([, text]) => text.includes(login));
if (logins.length !== 1) throw new Error(`Expected one login chunk, found ${logins.length}`);
const [loginFile, loginText] = logins[0];
scripts.set(loginFile,loginText.replaceAll(login,newLogin));
writeFileSync(join(chunks, loginFile), scripts.get(loginFile));
const changed = new Set([views[0], loginFile]);
for (const [file, text] of scripts) {
  const next = patchWindow(text);
  if (text === next) continue;
  writeFileSync(join(chunks, file), next);
  scripts.set(file, next);
  changed.add(file);
}
if (changed.size === 2) throw new Error("Missing row window chunks");
// The month and week calendar is a browser-only component of its own.
let calendars = 0;
for (const [file, text] of scripts) {
  const next = patchCalendar(text);
  if (text === next) continue;
  writeFileSync(join(chunks, file), next);
  scripts.set(file, next);
  changed.add(file);
  calendars++;
}
if (calendars !== 1) throw new Error(`Expected one calendar chunk, found ${calendars}`);
let avatars = 0, avatarSSR = 0;
for (const [file, text] of scripts) {
  const next = patchHub(patchAvatars(text));
  if (text === next) continue;
  writeFileSync(join(chunks, file), next);
  scripts.set(file, next);
  changed.add(file);
  if (next.includes("ox-face-")) avatars++;
}
for (const marker of ["ox-summary-row","oxInitial:id"]) {
  if (![...scripts.values()].some(s=>s.includes(marker))) throw new Error("Missing hub patch: "+marker);
}
// Status icons on option chips, status colours in charts (status-patch.mjs).
const statusSteps = [["chip", patchStatusChip], ["series", patchStatusSeries], ["chart", patchChart]];
const statusCount = { browser: {}, server: {} };
function patchStatus(text, where) {
  for (const [step, patch] of statusSteps) {
    const next = patch(text);
    if (next !== text) statusCount[where][step] = (statusCount[where][step] || 0) + 1;
    text = next;
  }
  return text;
}
for (const [file, text] of scripts) {
  const next = patchStatus(text, "browser");
  if (text === next) continue;
  writeFileSync(join(chunks, file), next);
  scripts.set(file, next);
  changed.add(file);
}
// UI strings the upstream build leaves in German: the stored
// linked-database placeholder, and archived pages in sub-page, move and
// database lists.
let paletteChunks = 0, subpageChunks = 0, placeholderChunks = 0, moveChunks = 0, databaseChunks = 0;
for (const [file, text] of scripts) {
  let changedText = patchSingleSeriesPalette(text);
  if (changedText !== text) paletteChunks++;
  let next = patchArchivedSubpages(changedText);
  if (next !== changedText) subpageChunks++;
  changedText = patchMoveTargets(next);
  if (changedText !== next) moveChunks++;
  next = patchDatabaseLists(changedText);
  if (next !== changedText) databaseChunks++;
  changedText = patchLinkedPlaceholder(next);
  if (changedText !== next) placeholderChunks++;
  next = changedText;
  if (next !== text) {
    writeFileSync(join(chunks, file), next);
    scripts.set(file, next);
    changed.add(file);
  }
}
if (!paletteChunks) throw new Error("Single-series chart palette not found");
if (!subpageChunks) throw new Error("Archived sub-page filter not found");
if (!moveChunks) throw new Error("Archived move targets not found");
if (!databaseChunks) throw new Error("Archived database picker not found");
if (!placeholderChunks) throw new Error("Linked-database placeholder not found");
// Set iteration includes newly discovered parents, including shared loaders.
for (const child of changed) {
  for (const [file, text] of scripts) {
    if (text.includes(child.slice(0, -3))) changed.add(file);
  }
}
const hash = createHash("sha256").update(name).update(newLogin);
for (const file of [...changed].sort()) hash.update(file).update(scripts.get(file));
const version = hash.digest("hex").slice(0, 12);
const names = new Map([...changed].map(f => [f.slice(0, -3), `oxalis-${version}-${f.slice(0, -3)}`]));
const pattern = new RegExp([...names.keys()].map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
let refs = 0, schemas = 0, rendered = 0, loginSSR = 0;
let serverPalette = 0, serverSubpages = 0, serverPlaceholders = 0, serverMoves = 0, serverDatabases = 0, serverStored = 0, serverQueries = 0;
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(js|mjs|json|html|rsc|body|meta)$/.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  const old = readFileSync(path, "utf8");
  let text = old;
  text = text.replace(pattern, stem => names.get(stem));
  if (text !== old) refs++;
  if (path.includes("/server/") && entry.name.endsWith(".js")) {
    text = patchStatus(text, "server");
    const withFaces = patchHub(patchAvatars(text));
    if (withFaces !== text) avatarSSR++;
    text = withFaces;
    if (text.includes(login)) {
      text = text.replaceAll(login, newLogin);
      loginSSR++;
    }
    if (isView(text)) (text = patchView(text)), rendered++;
    const next = patchSchema(text);
    if (next !== text) (text = next), schemas++;
    let changedText = patchSingleSeriesPalette(text);
    if (changedText !== text) serverPalette++;
    let i18n = patchArchivedSubpages(changedText);
    if (i18n !== changedText) serverSubpages++;
    changedText = patchMoveTargets(i18n);
    if (changedText !== i18n) serverMoves++;
    i18n = patchDatabaseLists(changedText);
    if (i18n !== changedText) serverDatabases++;
    changedText = patchLinkedPlaceholder(i18n);
    if (changedText !== i18n) serverPlaceholders++;
    i18n = changedText;
    const stored = patchStoredLinkedHtml(i18n);
    if (stored !== i18n) serverStored++;
    i18n = stored;
    const queries = patchStoredHtmlQueries(i18n);
    if (queries !== i18n) serverQueries++;
    i18n = queries;
    if (i18n !== text) text = i18n;
  }
  if (text !== old) writeFileSync(path, text);
}
for (const where of ["browser", "server"]) for (const [step] of statusSteps)
  // The chart component is only drawn in the browser.
  if (!statusCount[where][step] && where + step !== "serverchart") throw new Error(`Status patch missing: ${where} ${step}`);
console.log("status", JSON.stringify(statusCount));
if (!avatars || !avatarSSR) throw new Error("Missing avatar component");
if (!refs || !schemas || !rendered || !loginSSR) throw new Error(`Patch incomplete: ${refs} references, ${schemas} schemas, ${rendered} rendered, ${loginSSR} login`);
if (!serverPalette || !serverSubpages || !serverPlaceholders || !serverMoves || !serverDatabases || !serverStored || !serverQueries) throw new Error(`Server i18n incomplete: ${serverPalette} palettes, ${serverSubpages} subpages, ${serverMoves} moves, ${serverDatabases} databases, ${serverPlaceholders} placeholders, ${serverStored} stored, ${serverQueries} queries`);
for (const [stem, next] of names) renameSync(join(chunks, stem+".js"), join(chunks, next+".js"));
console.log(`${names.size} versioned scripts, ${refs} references, ${schemas} schemas, ${rendered} rendered, ${loginSSR} login`);
