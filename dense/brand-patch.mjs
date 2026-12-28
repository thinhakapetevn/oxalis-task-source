// Minimal, user-facing branding for Oxalis Task.
// Only page titles and the login attribution link are changed. Flowplan
// references in help text, settings, docs and legal notices stay as they are.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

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
const authLink = '(0,b.jsx)("a",{className:"auth-panel-made",href:"https://github.com/yannicschuller/flowplan",target:"_blank",rel:"noopener noreferrer",children:"powered by Flowplan"})';

let files = 0;
let replacements = 0;
let authLinked = 0;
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
  if (text.includes(authSpan)) {
    text = text.replace(authSpan, authLink);
    authLinked++;
  }
  if (text !== before) {
    writeFileSync(path, text);
    files++;
  }
}
if (!files) throw new Error("Brand patch found no strings");
if (!authLinked) throw new Error("Login attribution link not found");
console.log(`brand: ${replacements} title replacements, ${authLinked} login link, ${files} files`);
