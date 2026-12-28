// Feedback / bug reports, server side. Loaded by the patched API handler
// (feedback-patch.mjs) after Flowplan has checked the origin and the sign-in.
//
// The full report (text, action log, screenshot) stays in /app/data/ox-feedback.
// GitHub only gets a masked copy: no screenshot, no sender, no action labels.
import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";

const DATA = process.env.OX_FEEDBACK_DIR || "/app/data/ox-feedback";
const DB = process.env.OX_FEEDBACK_DB || "/app/data/flowplan.sqlite";
export const KINDS = { bug: "Báo lỗi", idea: "Góp ý", other: "Khác" };
const MAX_SHOT = 1024 * 1024;
const MAX_MESSAGE = 5000;
const MAX_ACTIONS = 150;
const MAX_BODY = 1_800_000;
const MAX_PER_WINDOW = 10;
const ID = /^fb-[a-z0-9]{16}$/;

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?<![\w])\+?\d(?:[\s.-]?\d){8,14}(?![\w])/g;
const ID_LIKE = /\b[A-Z]{1,2}\d{6,9}\b/g;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const scrub = (text) => text.replace(EMAIL, "[email]").replace(PHONE, "[số]").replace(ID_LIKE, "[mã]");
// Share links and forms carry their secret in the path: page ids stay, other
// long segments do not. Every query is dropped.
export const maskPath = (path) => path.split("?")[0].split("/")
  .map((s) => (s.length >= 16 && !UUID.test(s) && !s.startsWith("#page=") ? ":token" : s)).join("/");
const maskError = (text) => scrub(text.replace(/https?:\/\/\S+/g, "[url]").replace(/[A-Za-z0-9_-]{32,}/g, (s) => (UUID.test(s) ? s : "[mã]")));
// Someone's "@name" must not notify a stranger on GitHub.
const quiet = (text) => text.replaceAll("@", "@\u200b");

const clip = (v, max) => (typeof v === "string" ? v.slice(0, max) : undefined);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined);
const obj = (v) => (v && typeof v === "object" ? v : {});

export function sanitize(raw) {
  const c = obj(raw), view = obj(c.viewport), screen = obj(c.screen), timing = obj(c.timing);
  return {
    url: clip(c.url, 500),
    viewport: { w: num(view.w) ?? 0, h: num(view.h) ?? 0, dpr: num(view.dpr) ?? 1 },
    screen: { w: num(screen.w) ?? 0, h: num(screen.h) ?? 0 },
    ua: clip(c.ua, 400), lang: clip(c.lang, 40), tz: clip(c.tz, 60), theme: clip(c.theme, 40),
    online: typeof c.online === "boolean" ? c.online : undefined,
    memory: num(c.memory),
    timing: { load: num(timing.load), ttfb: num(timing.ttfb) },
    errors: Array.isArray(c.errors) ? c.errors.slice(-30).map((e) => clip(e, 500) ?? "") : [],
    actions: Array.isArray(c.actions) ? c.actions.slice(-MAX_ACTIONS).map((item) => {
      const a = obj(item);
      return { t: num(a.t) ?? 0, type: clip(a.type, 24) ?? "?", label: clip(a.label, 120), path: clip(a.path, 300), status: num(a.status), ms: num(a.ms) };
    }) : [],
  };
}

export function decodeShot(value) {
  const match = typeof value === "string" && value.length <= Math.ceil(MAX_SHOT / 3) * 4 + 64
    && /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > MAX_SHOT) return null;
  const head = bytes.subarray(0, 12).toString("latin1");
  const type = head.startsWith("RIFF") && head.endsWith("WEBP") ? "webp"
    : head.startsWith("\xff\xd8\xff") ? "jpeg" : head.startsWith("\x89PNG\r\n\x1a\n") ? "png" : null;
  return type && { bytes, type };
}

export function issueTitle(kind, message) {
  return quiet(`[${KINDS[kind]}] ${scrub(message.trim().split("\n")[0] ?? "").slice(0, 80) || "(không tiêu đề)"}`);
}

const clock = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? "--:--:--" : d.toISOString().slice(11, 19); };
const code = (v) => `\`${String(v).replace(/[`\r\n]/g, "")}\``;

export function issueBody(r) {
  const c = r.context;
  const recent = c.actions.slice(-20).map((a) => `- ${clock(a.t)} ${code(a.type)}${a.path ? ` · ${code(maskPath(a.path))}` : ""}${a.status ? ` · ${a.status}` : ""}${a.ms ? ` · ${a.ms}ms` : ""}`);
  const errors = c.errors.slice(-5).map((e) => `- ${code(maskError(e).slice(0, 300))}`);
  return [
    "**Nội dung (đã che PII):**", "", quiet(scrub(r.message)), "",
    "---",
    `- Mã: ${code(r.id)} · Môi trường: ${code(r.env)} · Workspace: ${code(r.workspace)} · Vai trò: ${code(r.role || "-")}`,
    `- Trang: ${code(maskPath(r.path))} · Build: ${code(r.build)}`,
    `- Màn hình: ${c.viewport.w}×${c.viewport.h} @${c.viewport.dpr}x · Theme: ${code(c.theme || "-")} · Online: ${c.online ?? "-"}`,
    `- Trình duyệt: ${code(c.ua ?? "-")}`,
    `- Ảnh chụp: ${r.screenshot ? "có (chỉ xem trong app)" : "không"} · Xem đầy đủ: ${r.link}`,
    "", `**Lỗi gần nhất (${c.errors.length}):**`, ...(errors.length ? errors : ["- không có"]),
    "", "**20 thao tác gần nhất:**", ...(recent.length ? recent : ["- không có"]),
    "", "_Tạo tự động từ nút Góp ý. Bản đầy đủ (ảnh, toàn bộ nhật ký) chỉ lưu trong hệ thống._",
  ].join("\n");
}

async function pushIssue(report) {
  const token = process.env.GITHUB_FEEDBACK_TOKEN?.trim(), repo = process.env.GITHUB_FEEDBACK_REPO?.trim();
  if (!token || !repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return { error: "github_not_configured" };
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "oxalis-task-feedback", "Content-Type": "application/json" },
      body: JSON.stringify({ title: issueTitle(report.kind, report.message), body: issueBody(report), labels: ["feedback", `env:${report.env}`, `kind:${report.kind}`] }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return { error: `github_${response.status}` };
    return { number: (await response.json()).number };
  } catch (error) {
    return { error: error?.name || "github_error" };
  }
}

async function save(report) {
  const file = `${DATA}/${report.id}.json`;
  await writeFile(`${file}.tmp`, JSON.stringify(report), { mode: 0o600 });
  await rename(`${file}.tmp`, file);
}
async function load() {
  const names = await readdir(DATA).catch(() => []);
  const list = await Promise.all(names.filter((n) => n.endsWith(".json") && ID.test(n.slice(0, -5)))
    .map(async (n) => { try { return JSON.parse(await readFile(`${DATA}/${n}`, "utf8")); } catch { return null; } }));
  return list.filter(Boolean).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function query(sql, ...args) {
  let db;
  try { db = new DatabaseSync(DB, { readOnly: true }); return db.prepare(sql).all(...args); }
  catch { return []; }
  finally { db?.close(); }
}

const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (error, status) => json({ error }, status);
const blocked = (user) => user.apiScope || user.connectedApp || user.demo;

async function create(user, req) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return fail("Góp ý quá lớn (ảnh tối đa 1 MB).", 413);
  const text = await req.text();
  if (text.length > MAX_BODY) return fail("Góp ý quá lớn (ảnh tối đa 1 MB).", 413);
  let body;
  try { body = obj(JSON.parse(text)); } catch { return fail("Dữ liệu góp ý không hợp lệ.", 400); }
  const kind = Object.hasOwn(KINDS, body.kind) ? body.kind : "bug";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 3) return fail("Nhập nội dung (ít nhất 3 ký tự).", 400);
  if (message.length > MAX_MESSAGE) return fail(`Nội dung tối đa ${MAX_MESSAGE} ký tự.`, 400);
  const shot = body.screenshot ? decodeShot(body.screenshot) : null;
  if (body.screenshot && !shot) return fail("Ảnh chụp không hợp lệ hoặc quá 1 MB.", 413);

  await mkdir(DATA, { recursive: true, mode: 0o700 });
  const since = new Date(Date.now() - 600_000).toISOString();
  if ((await load()).filter((r) => r.userId === user.id && r.createdAt > since).length >= MAX_PER_WINDOW)
    return fail("Bạn vừa gửi nhiều góp ý. Thử lại sau ít phút.", 429);

  const context = sanitize(body.context);
  // Only a workspace the sender belongs to is written down.
  const [member] = query("SELECT workspace_id, role FROM members WHERE user_id=? AND workspace_id=?", user.id, String(body.workspace ?? ""));
  const id = `fb-${randomBytes(8).toString("hex")}`;
  const report = {
    id, createdAt: new Date().toISOString(), userId: user.id, kind, message, status: "new",
    env: process.env.OX_ENV || "production", build: process.env.OX_BUILD || "-",
    workspace: member?.workspace_id ?? "-", role: member?.role ?? "",
    path: context.url?.startsWith("/") ? context.url : "/", context,
    screenshot: shot ? `${id}.${shot.type}` : null,
    link: `${(process.env.APP_URL || "").replace(/\/$/, "")}/?feedback=${id}`,
  };
  if (shot) await writeFile(`${DATA}/${report.screenshot}`, shot.bytes, { mode: 0o600 });
  await save(report);
  // The report is safe on disk first; a GitHub failure never loses it.
  const issue = await pushIssue(report);
  await save({ ...report, githubIssue: issue.number ?? null, githubError: issue.error ?? null }).catch(() => {});
  return json({ id, githubIssue: issue.number ?? null }, 201);
}

async function read(user, path) {
  const mine = (r) => user.isAdmin || r.userId === user.id;
  if (path.length === 3) {
    if (!ID.test(path[2])) return fail("Không tìm thấy.", 404);
    const report = await readFile(`${DATA}/${path[2]}.json`, "utf8").then(JSON.parse).catch(() => null);
    if (!report?.screenshot || !mine(report)) return fail("Không tìm thấy.", 404);
    const bytes = await readFile(`${DATA}/${report.screenshot}`).catch(() => null);
    if (!bytes) return fail("Không tìm thấy.", 404);
    return new Response(bytes, { headers: { "Content-Type": `image/${report.screenshot.split(".").pop()}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  const names = new Map(user.isAdmin ? query("SELECT id, name FROM users").map((u) => [u.id, u.name]) : [[user.id, user.name]]);
  const repo = process.env.GITHUB_FEEDBACK_REPO?.trim();
  return json({
    all: !!user.isAdmin,
    feedback: (await load()).filter(mine).slice(0, 200).map((r) => ({
      id: r.id, createdAt: r.createdAt, kind: r.kind, message: r.message, status: r.status, path: maskPath(r.path),
      sender: names.get(r.userId) ?? null, photo: !!r.screenshot, issue: r.githubIssue ?? null,
      issueUrl: user.isAdmin && r.githubIssue && repo ? `https://github.com/${repo}/issues/${r.githubIssue}` : null,
    })),
  });
}

export async function handle(method, user, req, path) {
  try {
    if (blocked(user)) return fail("Không được phép.", 403);
    if (method === "POST" && path.length === 2) return await create(user, req);
    if (method === "GET" && path.length <= 3) return await read(user, path);
    return fail("Không tìm thấy.", 404);
  } catch (error) {
    console.error("ox-feedback", error?.message);
    return fail("Không gửi được góp ý.", 500);
  }
}
