// App-facing branding for Oxalis Task. Flowplan stays in the legal/about
// attribution ("Made with Flowplan", AGPL, copyright, source), but page
// titles and product references use the instance's name.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] || "/app/.next";
const pairs = [
  ["· Flowplan", "· Oxalis Task"],
  ['title:"Flowplan"', 'title:"Oxalis Task"'],
  ['??"Flowplan"', '??"Oxalis Task"'],
  ["About Flowplan", "About Oxalis Task"],
  ["Über Flowplan", "Über Oxalis Task"],
  ["Sign in to Flowplan", "Sign in to Oxalis Task"],
  ["Melde dich bei Flowplan an", "Melde dich bei Oxalis Task an"],
  ["New in Flowplan", "New in Oxalis Task"],
  ["Neu in Flowplan", "Neu in Oxalis Task"],
  ["Flowplan was updated", "Oxalis Task was updated"],
  ["Flowplan wurde aktualisiert", "Oxalis Task wurde aktualisiert"],
  ["Continue to Flowplan", "Continue to Oxalis Task"],
  ["Weiter zu Flowplan", "Weiter zu Oxalis Task"],
  ["Save to Flowplan", "Save to Oxalis Task"],
  ["In Flowplan speichern", "In Oxalis Task speichern"],
  ["Back to Flowplan", "Back to Oxalis Task"],
  ["Zurück zu Flowplan", "Zurück zu Oxalis Task"],
  ["Go to Flowplan", "Go to Oxalis Task"],
  ["Zu Flowplan", "Zu Oxalis Task"],
  ["Study in Flowplan", "Study in Oxalis Task"],
  ["In Flowplan lernen", "In Oxalis Task lernen"],
  ["Flowplan app", "Oxalis Task app"],
  ["Flowplan-App", "Oxalis Task-App"],
  ["Flowplan account", "Oxalis Task account"],
  ["Flowplan-Konto", "Oxalis Task-Konto"],
  ["Flowplan Mail", "Oxalis Task Mail"],
  ["Sign in to the Flowplan app", "Sign in to the Oxalis Task app"],
  ["Bei der Flowplan-App anmelden", "Bei der Oxalis Task-App anmelden"],
];

let files = 0;
let replacements = 0;
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(js|mjs|json|html|rsc|body|meta)$/.test(entry.name)) continue;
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
  // The collect/book pages use a bare "Flowplan" as their fallback title.
  if (/\/server\/app\/(collect|book)\//.test(path)) {
    const parts = text.split('"Flowplan"');
    if (parts.length > 1) {
      replacements += parts.length - 1;
      text = parts.join('"Oxalis Task"');
    }
  }
  if (text !== before) {
    writeFileSync(path, text);
    files++;
  }
}

// The English catalogue is a separate JSON file; patch values only so the
// lookup keys stay unchanged.
const enPath = "/app/locales/en.json";
try {
  const catalogue = JSON.parse(readFileSync(enPath, "utf8"));
  let catalogueChanges = 0;
  for (const [key, value] of Object.entries(catalogue)) {
    if (typeof value !== "string") continue;
    let next = value;
    for (const [from, to] of pairs) next = next.split(from).join(to);
    if (next !== value) {
      catalogue[key] = next;
      catalogueChanges++;
    }
  }
  if (catalogueChanges) {
    writeFileSync(enPath, JSON.stringify(catalogue));
    replacements += catalogueChanges;
    files++;
  }
} catch (error) {
  console.warn(`brand: en.json skipped (${error.message})`);
}

if (!files) throw new Error("Brand patch found no strings");
console.log(`brand: ${replacements} replacements in ${files} files`);
