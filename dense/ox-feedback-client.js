// Oxalis Task: feedback block in the sidebar (see feedback-patch.mjs).
;(() => {
  if (typeof window === "undefined" || window.oxFeedbackMount) return;
  const MAX_MESSAGE = 5000, MAX_ACTIONS = 150, STORE = "ox-feedback-log";
  const vi = () => (document.documentElement.lang || "").toLowerCase().startsWith("vi");
  const t = (a, b) => (vi() ? a : b);
  const KINDS = { bug: ["Báo lỗi", "Bug"], idea: ["Góp ý", "Idea"], other: ["Khác", "Other"] };
  const STATUS = { new: ["Mới", "New"], triaged: ["Đang xem", "In review"], done: ["Đã xong", "Done"], wontfix: ["Không làm", "Won't do"] };
  const invite = () => t("Thấy gì chưa ổn, dù nhỏ đến đâu cũng báo ngay, đừng bỏ qua. Mọi góp ý đều đáng quý.", "If anything feels off, however small, tell us right away. Every piece of feedback counts.");
  const icon = (paths) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const WARN = icon('<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 15h.01"/><path d="M12 7v4"/>');
  const LIST = icon('<path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13"/>');
  const CLOSE = icon('<path d="M18 6 6 18M6 6l12 12"/>');

  // Everything a person typed goes in as text, never as markup.
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === "html") node.innerHTML = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.flat().filter((c) => c != null));
    return node;
  };
  const iconText = (svg, text) => { const label = el("span", { class: "lbl" }, text); const box = document.createElement("template"); box.innerHTML = svg; return [box.content.firstChild, label]; };

  /* ---------- Action log: names and addresses, never typed values ---------- */
  let log = { actions: [], errors: [] };
  const persist = () => { try { sessionStorage.setItem(STORE, JSON.stringify(log)); } catch {} };
  const push = (action) => { log.actions.push({ t: Date.now(), ...action }); log.actions = log.actions.slice(-MAX_ACTIONS); persist(); };
  const pushError = (text) => { log.errors.push(`${new Date().toISOString().slice(11, 19)} ${text}`.slice(0, 500)); log.errors = log.errors.slice(-30); persist(); };
  // The page and view of the address; a mail or share address is left out.
  const place = () => {
    const q = new URLSearchParams(location.hash.slice(1)), page = q.get("page"), view = q.get("view");
    return location.pathname + (page ? `#page=${page}${view ? `&view=${view}` : ""}` : "");
  };
  const describe = (node) => {
    const label = node.getAttribute("aria-label") || node.getAttribute("title") || node.innerText || "";
    return `${node.tagName.toLowerCase()} ${label.replace(/\s+/g, " ").trim().slice(0, 80)}`.trim();
  };
  function installLog() {
    try { const saved = JSON.parse(sessionStorage.getItem(STORE)); if (Array.isArray(saved?.actions) && Array.isArray(saved?.errors)) log = saved; } catch {}
    push({ type: "load", path: place() });
    const passive = { capture: true, passive: true };
    document.addEventListener("click", (e) => {
      const node = e.target?.closest?.("a,button,[role=tab],[role=button],[role=menuitem],summary,label,input[type=checkbox],input[type=radio]");
      if (node && !node.closest(".fb-dialog")) push({ type: "click", label: describe(node), path: place() });
    }, passive);
    document.addEventListener("change", (e) => {
      const node = e.target;
      if (node?.tagName && !node.closest(".fb-dialog")) push({ type: "change", label: `${node.tagName.toLowerCase()} ${node.name || node.getAttribute("aria-label") || ""}`.trim().slice(0, 80) });
    }, passive);
    window.addEventListener("hashchange", () => push({ type: "nav", path: place() }));
    window.addEventListener("error", (e) => pushError(`${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));
    window.addEventListener("unhandledrejection", (e) => pushError(`unhandled: ${String(e.reason?.message ?? e.reason)}`));
    // Requests are read from the browser's own timing list, so Flowplan's
    // fetch stays untouched.
    try {
      new PerformanceObserver((list) => {
        for (const r of list.getEntries()) {
          const url = new URL(r.name, location.href);
          if (url.origin !== location.origin || !url.pathname.startsWith("/api/") || url.pathname.startsWith("/api/ox/")) continue;
          if (r.responseStatus >= 400 || r.duration > 1000 || /\/(command|upload)$/.test(url.pathname))
            push({ type: "api", path: url.pathname, status: r.responseStatus || undefined, ms: Math.round(r.duration) });
        }
      }).observe({ type: "resource" });
    } catch {}
  }

  const context = () => {
    const nav = performance.getEntriesByType("navigation")[0];
    return {
      url: place(), viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio }, screen: { w: screen.width, h: screen.height },
      ua: navigator.userAgent, lang: navigator.language, tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      theme: document.documentElement.dataset.theme ?? "", online: navigator.onLine, memory: navigator.deviceMemory,
      timing: nav ? { load: Math.round(nav.loadEventEnd - nav.startTime), ttfb: Math.round(nav.responseStart - nav.startTime) } : {},
      errors: log.errors, actions: log.actions,
    };
  };

  /* ---------- Screenshot: at most 1280 px wide, typed values removed ---------- */
  async function capture() {
    const { domToWebp, domToJpeg } = await import("/ox/screenshot.js");
    const options = {
      width: innerWidth, height: innerHeight,
      scale: Math.min(1, 1280 / innerWidth), quality: 0.6, timeout: 8000, backgroundColor: getComputedStyle(document.body).backgroundColor,
      filter: (node) => !(node instanceof Element && (node.classList.contains("fb-dialog") || node.tagName === "IFRAME")),
      onCloneEachNode: (node) => {
        if (node instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit"].includes(node.type)) { node.value = ""; node.setAttribute("value", ""); }
        if (node instanceof HTMLTextAreaElement) { node.value = ""; node.textContent = ""; }
      },
    };
    const webp = document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/webp");
    const url = await (webp ? domToWebp : domToJpeg)(document.body, options);
    return url.length > 1_390_000 || url.length < 200 ? null : url;
  }

  const dialogShell = (name, title, ...content) => {
    const dialog = el("dialog", { class: `fb-dialog ${name}`, "aria-label": title });
    const back = document.activeElement;
    dialog.append(el("header", { class: "fb-head" }, el("h2", {}, title),
      el("button", { type: "button", class: "fb-x", "aria-label": t("Đóng", "Close"), html: CLOSE, onclick: () => dialog.close() })), ...content);
    // Flowplan's own shortcuts and outside-click handlers stay out of it.
    for (const type of ["keydown", "keyup", "paste", "pointerdown", "mousedown"]) dialog.addEventListener(type, (e) => e.stopPropagation());
    dialog.addEventListener("close", (e) => { if (e.target !== dialog) return; dialog.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); });
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  };
  const zoom = (src) => {
    const viewer = dialogShell("fb-viewer", t("Ảnh chụp màn hình", "Screenshot"), el("img", { src, alt: t("Ảnh chụp màn hình", "Screenshot") }));
    return viewer;
  };
  const request = async (path, init) => {
    const response = await fetch(path, { cache: "no-store", ...init });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || t("Không gửi được góp ý.", "Could not send the feedback.")), { shown: true });
    return data;
  };

  let draft = { kind: "bug", message: "" };
  function openForm(host) {
    if (document.querySelector(".fb-dialog")) return;
    let shot = { state: "busy" }, withShot = true, sending = false;
    const text = el("textarea", { class: "fb-text", id: "ox-fb-text", rows: 7, maxlength: MAX_MESSAGE, required: true, "aria-describedby": "ox-fb-hint",
      placeholder: t("Bạn đang làm gì, mong đợi gì, thực tế ra sao…", "What were you doing, what did you expect, what happened…") });
    text.value = draft.message;
    const counter = el("span"), preview = el("div", { class: "fb-preview" }), result = el("p", { class: "fb-result", hidden: true });
    const shotLabel = el("span", { "aria-live": "polite" }), shotNote = el("small");
    const tick = el("input", { type: "checkbox", checked: true, onchange: () => { withShot = tick.checked; paint(); } });
    const send = el("button", { type: "submit", class: "fb-send" }), cancel = el("button", { type: "button", class: "fb-cancel" }, t("Huỷ", "Cancel"));
    const paint = () => {
      counter.textContent = `${text.value.length}/${MAX_MESSAGE}`;
      send.disabled = sending || (withShot && shot.state === "busy") || text.value.trim().length < 3;
      send.textContent = sending ? t("Đang gửi…", "Sending…") : t("Gửi", "Send");
      shotLabel.textContent = !withShot ? t("Đính kèm ảnh chụp màn hình", "Attach a screenshot")
        : shot.state === "ok" ? t("Đã đính kèm ảnh chụp màn hình", "Screenshot attached")
        : shot.state === "fail" ? t("Không chụp được ảnh màn hình", "Could not take a screenshot")
        : t("Đang đính kèm ảnh chụp màn hình…", "Taking a screenshot…");
      shotNote.textContent = shot.state === "fail" ? t("Phần còn lại vẫn gửi được.", "You can still send the rest.")
        : t("Ảnh có nội dung trang đang mở, quản trị viên xem được. Ô nhập đã xoá trống.", "Shows the open page; administrators can see it. Input fields are emptied.");
      preview.replaceChildren(withShot && shot.state === "ok"
        ? el("button", { type: "button", class: "fb-zoom", "aria-label": t("Xem ảnh toàn màn hình", "View full screen"), onclick: () => zoom(shot.url) }, el("img", { src: shot.url, alt: "" }))
        : el("span", {}, withShot && shot.state === "busy" ? t("Đang chụp…", "Capturing…") : t("Không gửi kèm ảnh.", "No screenshot will be sent.")));
    };
    text.addEventListener("input", () => { draft.message = text.value; paint(); });
    const kinds = el("fieldset", { class: "fb-kind" }, el("legend", { class: "fb-sr" }, t("Loại", "Kind")),
      Object.entries(KINDS).map(([key, name]) => el("label", {}, el("input", { type: "radio", name: "ox-fb-kind", value: key, checked: draft.kind === key, onchange: () => { draft.kind = key; } }), t(...name))));
    const form = el("form", { class: "fb-form", onsubmit: async (e) => {
      e.preventDefault();
      if (send.disabled) return;
      sending = true; result.hidden = true; paint();
      try {
        const data = await request("/api/ox/feedback", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: draft.kind, message: text.value, workspace: host.dataset.workspace, context: context(), screenshot: withShot && shot.state === "ok" ? shot.url : null }) });
        result.className = "fb-result ok"; result.setAttribute("role", "status");
        result.textContent = `${t("Đã gửi. Mã", "Sent. Reference")} ${data.id}${data.githubIssue ? ` · GitHub #${data.githubIssue}` : ""}. ${t("Cảm ơn bạn!", "Thank you!")}`;
        text.value = draft.message = "";
        cancel.textContent = t("Đóng", "Close");
      } catch (error) {
        result.className = "fb-result err"; result.setAttribute("role", "alert");
        result.textContent = error.shown ? error.message : t("Không kết nối được máy chủ. Nội dung vẫn còn trong ô, thử gửi lại.", "Could not reach the server. Your text is still here, try again.");
      } finally { sending = false; result.hidden = false; paint(); }
    } },
      el("p", { class: "fb-invite" }, invite()),
      el("div", { class: "fb-cols" },
        el("div", { class: "fb-input" }, kinds, el("label", { for: "ox-fb-text", class: "fb-label" }, t("Vấn đề gặp phải hoặc gợi ý", "Problem or suggestion")), text,
          el("p", { class: "fb-hint", id: "ox-fb-hint" }, el("span", {}, t("Không nhập tên, SĐT, giấy tờ của khách.", "Do not enter customers' names, phone numbers or documents.")), counter),
          el("details", { class: "fb-details" }, el("summary", {}, t("Thông tin tự động gửi kèm", "Sent along automatically")),
            el("p", {}, t(`Trang đang mở, cỡ màn hình, trình duyệt, giao diện sáng/tối, ${log.errors.length} lỗi và ${log.actions.length} thao tác gần nhất (tên nút, trang; không có nội dung đã nhập). Bản đầy đủ chỉ lưu trong hệ thống; bản gửi sang GitHub đã che email, SĐT, mã giấy tờ và không có ảnh.`,
              `Open page, screen size, browser, light or dark theme, the last ${log.errors.length} errors and ${log.actions.length} actions (names of buttons and pages, nothing you typed). The full report stays in this system; the copy on GitHub has e-mail addresses, phone and ID numbers masked and no screenshot.`)))),
        el("div", { class: "fb-shot" }, el("label", {}, tick, shotLabel, shotNote), preview)),
      result, el("div", { class: "fb-actions" }, cancel, send));
    const dialog = dialogShell("fb-new", t("Góp ý / báo lỗi", "Feedback / report a bug"), form);
    cancel.addEventListener("click", () => dialog.close());
    paint();
    text.focus();
    // Two frames first, so the dialog is on screen before the capture works.
    requestAnimationFrame(() => requestAnimationFrame(() => capture()
      .then((url) => { shot = url ? { state: "ok", url } : { state: "fail" }; }, () => { shot = { state: "fail" }; }).then(paint)));
  }

  const when = (iso) => new Date(iso).toLocaleString(vi() ? "vi-VN" : undefined, { dateStyle: "short", timeStyle: "medium" });
  async function openList(focus) {
    if (document.querySelector(".fb-dialog")) return;
    const body = el("div", { class: "fb-list" }, t("Đang tải…", "Loading…"));
    dialogShell("fb-all", t("Danh sách góp ý", "Feedback list"), body);
    try {
      const { feedback, all } = await request("/api/ox/feedback");
      const cards = feedback.map((r) => {
        const details = el("details", { class: "fb-item", open: r.id === focus },
          el("summary", {}, el("span", { class: "fb-meta" }, `${when(r.createdAt)} · ${t(...(KINDS[r.kind] ?? KINDS.other))}${all && r.sender ? ` · ${r.sender}` : ""} · ${t(...(STATUS[r.status] ?? STATUS.new))}${r.issue ? ` · GitHub #${r.issue}` : ""}`), el("span", { class: "fb-summary" }, r.message)),
          el("p", { class: "fb-full" }, r.message),
          el("p", { class: "fb-meta" }, `${r.id} · `, el("a", { href: r.path }, t("Mở trang", "Open page")), r.issueUrl ? " · " : null, r.issueUrl ? el("a", { href: r.issueUrl, target: "_blank", rel: "noopener noreferrer" }, `GitHub #${r.issue}`) : null));
        // The picture loads when the entry is opened.
        const photo = () => { if (details.open && r.photo && !details.querySelector("img")) { const src = `/api/ox/feedback/${r.id}`; details.append(el("button", { type: "button", class: "fb-zoom", "aria-label": t("Xem ảnh toàn màn hình", "View full screen"), onclick: () => zoom(src) }, el("img", { src, alt: "" }))); } };
        details.addEventListener("toggle", photo); photo();
        return details;
      });
      body.replaceChildren(el("p", { class: "fb-meta" }, all ? t("Góp ý của mọi người, mới nhất ở trên.", "Everyone's feedback, newest first.") : t("Góp ý bạn đã gửi, mới nhất ở trên.", "Feedback you sent, newest first.")),
        ...(cards.length ? cards : [el("p", {}, t("Chưa có góp ý nào.", "No feedback yet."))]));
      if (focus) body.querySelector("[open]")?.scrollIntoView({ block: "start" });
    } catch (error) { body.textContent = error.shown ? error.message : t("Không tải được góp ý.", "Could not load the feedback."); }
  }

  let linked = false;
  window.oxFeedbackMount = (host) => {
    if (!host || host.childElementCount) return;
    host.append(
      el("button", { type: "button", class: "fb-all-open", title: t("Danh sách góp ý", "Feedback list"), "aria-haspopup": "dialog", onclick: () => openList() }, ...iconText(LIST, t("Danh sách góp ý", "Feedback list"))),
      el("button", { type: "button", class: "fb-open", title: t("Góp ý / báo lỗi", "Feedback / report a bug"), "aria-haspopup": "dialog", onclick: () => openForm(host) }, ...iconText(WARN, t("Góp ý / báo lỗi", "Feedback / bug"))),
      el("p", { class: "fb-note" }, invite()));
    // The link in a GitHub issue: /?feedback=<id>.
    const id = new URLSearchParams(location.search).get("feedback");
    if (id && !linked) { linked = true; setTimeout(() => openList(id), 300); }
  };
  installLog();
})();
