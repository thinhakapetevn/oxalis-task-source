// Keep dashboard actions within the current user's readable pages. If a
// Center is renamed, the underlying database view remains a valid fallback.
export function hubLink(tile, pages) {
  const host = {
    ox_task: "TASK CENTER", ox_content: "CONTENT CENTER",
    ox_social: "SOCIAL CENTER", ox_me: "TEAM WORK · Chi tiết", ox_work: "TEAM WORK · Chi tiết",
  }[tile.id.split("__")[0]];
  const target = pages.find(p => p.title === host && !p.archived_at && !p.deleted_at)
    || (host === "TEAM WORK · Chi tiết" && pages.find(p => p.title === "TEAM WORK" && p.kind === "document" && !p.archived_at && !p.deleted_at));
  const view = target && host === "TEAM WORK · Chi tiết"
    ? ({all_open:"team",my_all:"p_me"}[tile.view] || tile.view) : tile.view;
  return `/#page=${target?.id || tile.source}&view=${encodeURIComponent(view)}`;
}

// The native chart query already enforces row and property permissions.
// Each row counts once per person, even when they fill several roles.
export function summary(jsx, tile, data, members, pages) {
  const person = tile.id === "ox_people";
  const page = title => pages.find(p => p.title === title && !p.archived_at && !p.deleted_at);
  const href = (title, view) => {
    const target = page(title);
    return target && `/#page=${target.id}${view ? "&view="+encodeURIComponent(view) : ""}`;
  };
  const groups = person
    ? members.filter(m => !m.disabled && m.role !== "owner" && !m.guest)
      .map(m => [m.name, page("TEAM WORK · Chi tiết") ? "TEAM WORK · Chi tiết" : "TEAM WORK", "p_"+m.id, m.id])
    : [
      ["Content web", "CONTENT CENTER", "cc_open"], ["Social", "SOCIAL CENTER", "so_open"],
      ["Media", "TASK CENTER", "tk_media"], ["Thiết kế/In ấn", "TASK CENTER", "tk_design"],
      ["PR/Sự kiện", "TASK CENTER", "tk_pr"], ["Email/Ads", "TASK CENTER", "tk_ads"],
      ["Khác", "TASK CENTER", "tk_other"],
    ];
  const items = groups.map(([name, host, view, id]) => {
    const rows = data.rows.map(r => r.cells).filter(c => person
      ? c.assignee === id || c.writer === id || c.media_assignee === id ||
        (c.status === "Chờ duyệt" && c.reviewer === id)
      : c.work_type === name);
    const count = status => rows.filter(c => c.status === status).length;
    const late = rows.filter(c => c.due_date && c.deadline === "Quá hạn").length;
    return {name, view, url:href(host,view), values:[rows.length,count("Đang làm"),count("Chờ duyệt"),late]};
  });
  if (person) items.sort((a,b) => b.values[0]-a.values[0]);
  const max = Math.max(1,...items.map(i => i.values[0]));
  const row = (name, values, key, url) => jsx(url ? "a" : "div", {
    href:url, className:"ox-summary-row", children:[
      jsx("span",{children:name,title:name},"title"),
      ...values.map((value,i) => jsx("span",{
        className:i===3 && value>0 ? "ox-late" : "",
        style:i===0 && typeof value==="number" ? {"--bar":(value/max*100)+"%"} : undefined,
        children:value,
      },i)),
    ],
  },key);
  const shortcuts = person ? ["MY WORK","TEAM WORK"] : ["CONTENT CENTER","SOCIAL CENTER","TASK CENTER"];
  return jsx("div",{className:"ox-summary",children:[
    row(person?"Thành viên":"Mảng","Đang mở|Đang làm|Chờ duyệt|Quá hạn".split("|"),"head"),
    ...items.map(i => row(i.name,i.values,i.view,i.url)),
    jsx("nav",{children:shortcuts.filter(page).map(name=>jsx("a",{href:href(name),children:name+" ↗"},name))},"nav"),
  ]});
}

// DatabaseView reads its default exactly once on mount. Only change that
// initial selection for a deep link into this document, never the saved view.
export function linkedData(data,host) {
  if (typeof location==="undefined") return data;
  const q=new URLSearchParams(location.hash.slice(1));
  const id=q.get("view");
  if (q.get("page")!==host || !id || !data.database.views.some(v=>v.id===id)) return data;
  return {...data,oxInitial:id};
}

export function patchHub(text) {
  if (/className:"dashboard-value",ref:[\w$]+,href:/.test(text)) {
    const link = /(className:"dashboard-value",ref:[\w$]+,href:)(`\/\$\{\(0,[\w$]+\.[\w$]+\)\(\{pageId:d\.source,viewId:e\.view\?d\.view:void 0\}\)\}`)/;
    const chart = 'case"chart":return e.view&&e.fields&&e.rows?';
    if (!link.test(text) || !text.includes(chart) || !text.includes("tile:d,data:e,userId:f,members:g,pages:h,onError:k") ||
        !text.includes('(0,b.jsx)("div",{className:"dashboard-chart"')) throw new Error("Dashboard bindings changed");
    text=text.replace(link,(_,head,url)=>`${head}d.id.startsWith("ox_")?(${hubLink})(d,h):${url}`)
      .replace(chart,()=>`case"chart":if(e.rows&&["ox_teams","ox_people"].includes(d.id))return (${summary})(b.jsx,d,e,g,h);return e.view&&e.fields&&e.rows?`);
  }
  if (text.includes('className:"linked-database-body"')) {
    const patched=text.replace(/(className:"linked-database-body".{0,80}?\{data:)([\w$]+)(,page:\2\.page,.{0,220}?personalTarget:\{pageId:)([\w$]+)/,
      (_,head,data,body,host)=>`${head}(${linkedData})(${data},${host})${body}${host}`);
    if (patched===text) throw new Error("Linked database bindings changed");
    text=patched;
  }
  return text;
}
