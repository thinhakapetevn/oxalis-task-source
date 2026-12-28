// Feedback block at the foot of the sidebar, as in Tour Central.
// Browser: React renders an empty host, ox-feedback-client.js fills it.
// Server: the general API handler passes /api/ox/feedback to ox-feedback.mjs
// after its own origin and sign-in checks.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] || "/app/.next";
const client = readFileSync(new URL("./ox-feedback-client.js", import.meta.url), "utf8");
const id = "[\\w$]+";
const counts = { browser: 0, ssr: 0, api: 0 };

function once(text, pattern, replacement, name) {
  const found = [...text.matchAll(new RegExp(pattern, "g"))].length;
  if (found !== 1) throw new Error(`${name}: ${found} matches`);
  return text.replace(new RegExp(pattern), replacement);
}

// …},"docked")]}) – the sidebar's last child is its resize edge.
const foot = `(,(${id})&&${id}\\?null:\\2\\?\\(0,(${id})\\.jsx\\)\\(${id}\\.${id},\\{width:${id},onWidth:${id},min:)`;
const workspace = `count:(${id})\\.installHint,guest:!!\\1\\.workspace\\.guest`;
for (const [dir, key] of [["static/chunks", "browser"], ["server/chunks/ssr", "ssr"]]) {
  for (const file of readdirSync(join(root, dir))) {
    if (!file.endsWith(".js")) continue;
    const path = join(root, dir, file);
    let text = readFileSync(path, "utf8");
    if (!text.includes('className:"sidebar-bottom"')) continue;
    const boot = new RegExp(workspace).exec(text)?.[1];
    if (!boot) throw new Error("Workspace binding not found");
    const ref = key === "browser" ? ",ref:globalThis.oxFeedbackMount" : "";
    text = once(text, foot, (all, _whole, _cond, jsx) =>
      `,(0,${jsx}.jsx)("div",{className:"side-feedback","data-workspace":${boot}.workspace.id${ref}},"ox-feedback")${all}`, `Sidebar foot (${key})`);
    writeFileSync(path, key === "browser" ? `${client}\n;${text}` : text);
    counts[key]++;
  }
}

const call = (method, user, req, path) =>
  `if("ox"===${path}[0]&&"feedback"===${path}[1])return(await import("file:///app/ox-feedback.mjs")).handle("${method}",${user},${req},${path});`;
const dir = join(root, "server/chunks");
for (const file of readdirSync(dir)) {
  if (!file.endsWith(".js")) continue;
  const path = join(dir, file);
  let text = readFileSync(path, "utf8");
  if (!/1===[\w$]+\.length&&"avatars"===/.test(text)) continue;
  text = once(text, `if\\("pages"===(${id})\\[0\\]&&\\1\\.length>=3&&await \\(0,${id}\\.requireOpenProtected\\)\\((${id}),\\1\\[1\\]\\),1===\\1\\.length&&"avatars"===\\1\\[0\\]\\)return ${id}\\.NextResponse\\.json\\(await \\(0,${id}\\.${id}\\)\\(\\2,(${id})\\)`,
    (all, p, user, req) => call("POST", user, req, p) + all, "API POST");
  text = once(text, `if\\(2===(${id})\\.length&&"avatars"===\\1\\[0\\]\\)\\{let ${id}=await \\(0,${id}\\.${id}\\)\\((${id}),`,
    (all, p, user) => call("GET", user, "null", p) + all, "API GET");
  writeFileSync(path, text);
  counts.api++;
}
for (const [key, n] of Object.entries(counts)) if (n !== 1) throw new Error(`Feedback patch: ${key} changed ${n} files`);
console.log("feedback: sidebar block, server render and API route");
