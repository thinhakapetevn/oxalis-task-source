import { STATUS_DEFAULT, STATUS_ICONS } from "./status-patch.mjs";

// Changes to Flowplan's compiled table component. Each must match exactly once,
// else the build stops (an update changed the code: adapt and test again).
function once(text, pattern, replacement, name) {
  const found = [...text.matchAll(new RegExp(pattern, "g"))].length;
  if (found !== 1) throw new Error(`${name}: ${found} matches`);
  return text.replace(new RegExp(pattern), replacement);
}
const id = "[\\w$]+";

export function patchView(s) {
  s = once(s, `\\((${id})\\.database\\.views\\.find\\(${id}=>${id}\\.default\\)\\|\\|\\1\\.database\\.views\\[0\\]\\)\\.id`, '$1.oxInitial||$&', "linked tab");
  s = once(s, `=\\[20,50,100,200\\]`, "=[10,20,50,100,200]", "sizes");
  // The rows from the start up to the last step, not one page.
  s = once(s, `\\.slice\\((${id})\\*(${id}),\\(\\1\\+1\\)\\*\\2\\)`, ".slice(0,($1+1)*$2)", "rows shown");
  s = once(s, `\\{offset:(${id})\\*(${id}),size:\\2\\}`, "{offset:0,size:($1+1)*$2}", "rows loaded");
  // Stay where the reader is.
  s = once(s, `(\\}\\));?let (${id})=${id}\\.current\\?\\.querySelector\\("table\\.configurable-table"\\);\\2&&\\2\\.getBoundingClientRect\\(\\)\\.top<0&&\\2\\.scrollIntoView\\(\\{block:"start"\\}\\)`, "$1", "scroll");
  // "Load more" and "Show less" instead of the page buttons.
  s = once(
    s,
    `(function ${id}\\(\\{page:(${id}),size:(${id}),total:(${id}),busy:(${id}),onPage:(${id})\\}\\)\\{let (${id})=\\(0,${id}\\.useT\\)\\(\\),)(.{0,900}?)return(\\(0,${id}\\.jsxs\\))\\("nav",\\{className:"table-pager".{0,1400}?\\]\\}\\)\\}`,
    (_, head, page, size, total, busy, onPage, t, body, jsxs) =>
      `${head}${body}let oxShown=Math.min(${total},(${page}+1)*${size}),oxNext=Math.min(${size},${total}-oxShown);` +
      `return${jsxs}("nav",{className:"table-pager","aria-label":${t}("Zeilen","Rows"),"aria-busy":${busy}||void 0,children:[` +
      `oxNext>0&&${jsxs}("button",{type:"button",className:"text-button load-more",onClick:()=>${onPage}(${page}+1),children:[${t}("Mehr anzeigen","See more")]},"m"),` +
      `${page}>0&&${jsxs}("button",{type:"button",className:"text-button load-more",onClick:()=>{${onPage}(0);setTimeout(()=>window.dispatchEvent(new Event("resize")),300)},children:[${t}("Weniger","Show less")]},"l"),` +
      `${jsxs}("span",{className:"table-pager-range",role:"status",children:[oxShown," / ",${total}]},"r")]})}`,
    "load more",
  );
  s = once(s, `label:(${id})\\("Seiten","Pages"\\),children`, 'label:$1("Zeilen zuerst","Rows shown first"),children', "setting label");
  // Reuse the table's pager and page state for ungrouped ten-row views on
  // phones. Keep Flowplan's card layout and scrolling for other view sizes.
  const pager = s.match(/!!([\w$]+)&&[\w$]+>0&&\(0,[\w$]+\.jsx\)\([\w$]+,\{page:([\w$]+),size:\1,total:[\w$]+,busy:([\w$]+)\.busy,onPage:function\(\w+\)\{[^{}]*\{[^{}]*\}\);?\}\}\)/);
  if (!pager) throw new Error("Phone pager: table controls not found");
  const [controls,size,page,window] = pager;
  s = once(s, `(${id})\\|\\|(\\(0,${id}\\.${id}\\)\\(${id},(${id})\\)\\?null:"table"===\\3\\.type)`,
    (_,cards,rest,view)=>`${cards}&&${view}.pageSize!==10||${rest}`, "phone size");
  s = once(s, `(className:"phone-cards".{0,1400}?Fragment,\\{children:\\[)(${id})\\.slice\\(0,(${id})\\)(\\.map\\(.{0,50}?\\),)(.{0,250}?\\.loadMore\\(\\)\\}\\))`,
    (_,head,list,limit,map,more)=>`${head}${list}.slice(0,${size}?(${page}+1)*${size}:${limit})${map}${more.replace(window+'.window',`!${size}&&${window}.window`)},${controls}`, "phone cards");
  s = once(s, `"aria-label":(${id})\\("Seiten","Pages"\\)`, '"aria-label":$1("Zeilen zuerst","Rows shown first")', "setting accessible name");
  s = once(s, "\\$\\{(\\w+)\\} records per page", "${$1} rows, then See more", "setting options");
  s = patchGroups(s, pager);
  // Calendar entries: colour stands for the status alone (the property that
  // says when a record is done), every other visible property is one line of
  // plain text behind its type's icon. Status first, three lines at most.
  const props = [...s.matchAll(new RegExp(`(${id}\\()(${id})(,)${id}\\.cells,\\[(${id})\\[0\\]\\.id(?:,${id}\\?\\.id)?\\]\\).{0,420}?className:"card-properties".{0,420}?[:(](${id})\\(${id},${id},"button"\\)`, "g"))];
  if (props.length !== 1) throw new Error(`Card properties: ${props.length} matches`);
  const [, cardFields, visible, , fields, display] = props[0];
  const icon = s.match(new RegExp(`icon:\\(0,${id}\\.jsx\\)\\((${id}\\.${id}),\\{field:`))?.[1];
  const data = s.match(new RegExp(`sprints:(${id})\\.database\\.settings\\?\\.sprints`))?.[1];
  if (!icon || !data) throw new Error("Calendar entries: icon or settings not found");
  s = once(s, `("calendar"===(${id})\\.type&&(\\(0,${id}\\.jsx)\\)\\(${id},\\{pageId:.{0,320}?)(titleText:)`, (_, before, view, jsx, title) =>
    `${before}oxEntry:oxRow=>{let oxDone=${data}.database.settings?.done,oxStatus=${visible}.find(oxF=>oxF.id===oxDone?.field&&oxF.type==="select"),oxValue=oxStatus&&oxRow.cells[oxStatus.id],` +
    `oxList=${cardFields}${visible},oxRow.cells,[${fields}[0].id,${view}.dateField,${view}.endDateField]);` +
    `if(oxValue)oxList=[oxStatus,...oxList.filter(oxF=>oxF.id!==oxStatus.id)];` +
    `return{className:oxValue?" ox-status ox-status-"+(oxStatus.optionColors?.[oxValue]||"gray")+(oxDone.values?.includes(oxValue)?" ox-done":""):"",` +
    `lines:oxList.slice(0,3).map(oxF=>{let oxAll=oxRow.cells[oxF.id],oxMore=Array.isArray(oxAll)?oxAll.length-2:0,oxShown=oxMore>0?oxAll.slice(0,2):oxAll,oxMain=!!oxValue&&oxF.id===oxStatus.id;` +
    `return ${jsx}s)("span",{className:"ox-calendar-line"+(oxMain?" ox-calendar-status":""),title:oxF.name,children:[` +
    `${jsx})("span",{className:"sr-only",children:oxF.name+": "},"name"),` +
    `oxMain?${jsx})("svg",{className:"ox-status-icon",viewBox:"0 0 24 24","aria-hidden":!0,children:(${JSON.stringify(STATUS_ICONS)}.find(oxI=>oxI[0].includes(String(oxValue).toLowerCase()))||[0,...${JSON.stringify(STATUS_DEFAULT)}]).slice(1).map(oxD=>${jsx})("path",{d:oxD},oxD))},"icon"):oxF.type!=="person"&&${jsx})(${icon},{field:oxF},"icon"),` +
    `${jsx})("span",{className:"ox-calendar-value",children:oxF.type==="select"||oxF.type==="multiselect"?[oxShown].flat().join(", "):${display}(oxMore>0?{...oxRow,cells:{...oxRow.cells,[oxF.id]:oxShown}}:oxRow,oxF,"button")},"value"),` +
    `oxMore>0&&${jsx})("span",{className:"ox-calendar-more",children:"+"+oxMore},"more")]},oxF.id)})}},${title}`, "calendar entries");
  // Minimal unless a view chose Classic.
  s = once(s, `"minimal"===(${id}\\.tableStyle)\\?" table-minimal":""`, '"classic"!==$1?" table-minimal":""', "style shown");
  s = once(s, `"minimal"===(${id}\\.tableStyle)\\?"minimal":"classic"`, '"classic"===$1?"classic":"minimal"', "style picked");
  return once(s, `\\{tableStyle:"minimal"===(${id})\\?"minimal":void 0\\}`, '{tableStyle:"classic"===$1?"classic":void 0}', "style saved");
}

// Grouped tables: "Rows shown first" counts per group (or per lowest
// sub-group), each with its own "See more" / "Show less". Views without the
// setting keep Flowplan's own steps.
function patchGroups(s, [controls]) {
  const one = (pattern, name) => {
    const found = [...s.matchAll(new RegExp(pattern, "g"))];
    if (found.length !== 1) throw new Error(`Groups, ${name}: ${found.length} matches`);
    return found[0];
  };
  const [, jsx, pager] = controls.match(/&&(\(0,[\w$]+\.jsx\))\(([\w$]+),/);
  const [, view] = one(`value:String\\((${id})\\.pageSize\\|\\|""\\)`, "view");
  // function nestedRows(group, render, table), its limits and column span.
  const [nested, name, group, render, table, list, virtual, rows, limits, step, colSpan, setLimits] = one(
    `function (${id})\\((${id}),(${id}),(${id})\\)\\{let (${id})=${id}\\.get\\(\\2\\.key\\);if\\(!\\5&&(${id})\\)return (${id})\\(\\2\\.rows,.{0,60}?\\);` +
    `if\\(!\\5\\)\\{let \\5=(${id})\\[\\2\\.key\\]\\?\\?(${id});.{0,200}?colSpan:(Math\\.max\\(1,.{0,40}?\\)),remaining:.{0,60}?onMore:\\(\\)=>(${id})\\(`, "rows");
  const helpers =
    `function oxPager(oxKey,oxTotal){let oxSize=${view}.pageSize;return${jsx}(${pager},{page:Math.ceil((${limits}[oxKey]??oxSize)/oxSize)-1,size:oxSize,total:oxTotal,busy:!1,` +
    `onPage:oxPage=>${setLimits}(oxAll=>({...oxAll,[oxKey]:(oxPage+1)*oxSize}))})}` +
    `function oxGroup(oxRows,oxKey,oxRender){let oxShown=oxRows.slice(0,${limits}[oxKey]??${view}.pageSize);` +
    `return[${virtual}?${rows}(oxShown,oxRender,oxKey):oxShown.map(oxRow=>oxRender(oxRow)),` +
    `oxRows.length>${view}.pageSize&&${jsx}("tr",{className:"ox-group-more",children:${jsx}("td",{colSpan:${colSpan},children:oxPager(oxKey,oxRows.length)})},"more "+oxKey)]}`;
  const head = `function ${name}(${group},${render},${table}){let ${list}=`;
  const start = nested.slice(head.length, nested.indexOf(";", head.length) + 1);
  s = s.replace(nested, () => helpers + head + start +
    `if(!${list}&&${table}&&${view}.pageSize)return oxGroup(${group}.rows,${group}.key,(oxRow,oxAt)=>${render}(oxRow,${group}.key,oxAt));` +
    nested.slice(head.length + start.length));
  // The rows below the lowest sub-group.
  s = once(s, `(&&function (${id})\\((${id}),(${id}),(${id}),(${id}),(${id})\\)\\{let (${id})=${id}\\[\\4\\.length-2\\];return \\8\\?.{0,900}?)(:${virtual.replace("$", "\\$")}\\?${rows.replace("$", "\\$")}\\(\\3,)`,
    (_, before, __, list2, path, render2, table2, key, ___, after) =>
      `${before}:${table2}&&${view}.pageSize?oxGroup(${list2},${path}.length>2?JSON.stringify(${path}.map(oxP=>oxP.key)):${key},(oxRow,oxAt)=>${render2}(oxRow,${key},oxAt))${after}`, "sub-groups");
  // Phone cards of a grouped table.
  return once(s, `(${id}=${limits.replace("$", "\\$")}\\[(${id})\\.key\\]\\?\\?)(${step.replace("$", "\\$")})(,.{0,900}?className:"phone-group-cards",children:\\[.{0,90}?)(\\2\\.rows\\.length>${id}&&)`,
    (_, limit, group2, all, middle, more) =>
      `${limit}(${view}.pageSize||${all})${middle}${view}.pageSize?${group2}.rows.length>${view}.pageSize&&oxPager(${group2}.key,${group2}.rows.length):${more}`, "phone groups");
}

/** The calendar itself: a wrapping title, the property lines below it, and the
    status colour on the entry – in a phone's small month the colour alone. */
export function patchCalendar(s) {
  if (!s.includes('"calendar-agenda-item":"calendar-chip"')) return s;
  s = once(s, `(onSchedule:${id},onView:${id},titleText:${id},readOnlyFields:${id})([\\w$:,]{0,80}\\}\\))`, "$1,oxEntry$2", "calendar input");
  s = once(s, `(function ${id}\\((${id}),${id},${id}="grid"\\)\\{.{0,300}?"calendar-agenda-item":"calendar-chip"\\} \\$\\{.{0,60}?"occurrence":""\\})`,
    (_, head, row) => `${head}\${oxEntry?oxEntry(${row}).className:""}`, "calendar colour");
  // A month's day number creates a record; say so on the button itself.
  s = once(s, `(\\("button",\\{className:)((${id})\\.date===${id}\\?"today calendar-today":"")(,"aria-current":.{0,140}?onClick:\\(\\)=>(${id})\\?${id}\\(\\3\\.date\\):(${id})&&)(.{0,900}?"aria-label":(${id})\\(\`.{0,24}? am \\$\\{(${id})\\()`,
    (_, open, today, day, middle, compact, canEdit, after, t, label) => {
      const text = `${t}(\`Neuer Eintrag am \${${label}(${day}.date)}\`,\`New record on \${${label}(${day}.date)}\`)`;
      return `${open}(${today})+(${canEdit}&&!${compact}?" ox-day-add":""),title:${canEdit}&&!${compact}?${text}:void 0,"aria-label":${canEdit}&&!${compact}?${text}:void 0${middle}${after}`;
    }, "calendar day add");
  return once(s, `(function ${id}\\((${id}),${id},(${id})="grid"\\)\\{.{0,2200}?)(${id}\\(\\2\\))\\]\\}\\)(,${id}&&"agenda"===\\3&&(\\(0,${id}\\.jsx)\\))`,
    (_, before, row, variant, title, after, jsx) =>
      `${before}"mini"===${variant}?${title}:${jsx})("span",{className:"ox-calendar-title",children:${title}}),` +
      `"mini"!==${variant}&&oxEntry&&${jsx})("span",{className:"ox-calendar-lines",children:oxEntry(${row}).lines})]})${after}`, "calendar entry");
}

// The API caps one response at 1,000 records. For larger cumulative pages,
// use Flowplan's existing window loop, which fetches in batches of 1,000.
export function patchWindow(s) {
  if (!/offset:[\w$]+\.offset,limit:[\w$]+\.size/.test(s)) return s;
  return once(s,
    `if\\(void 0!==(${id})\\.offset\\)(\\{let .{0,240}?offset:\\1\\.offset,limit:\\1\\.size.{0,180}?\\}let ${id}=)(${id}\\?Math.min\\(5e3,Math.max\\(200,${id}\\.current\\)\\):200)`,
    'if(void 0!==$1.offset&&$1.size<=1e3)$2$1.size??($3)', "window batches");
}

/** The view schema also takes 10 rows. */
export const patchSchema = (s) => s.replace(new RegExp(`pageSize:(${id}\\.z\\.union\\(\\[)(${id}\\.z\\.literal\\()20\\)`, "g"), "pageSize:$1$210),$220)");
