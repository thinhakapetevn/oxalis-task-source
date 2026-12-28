// The five work statuses look the same in tables, boards, calendars and charts:
// one Lucide shape (ISC) each, so they read without colour (OSDL 40), and the
// option's own colour. Applies to the property with the id "status".
const TODO = ["M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0"]; // circle
export const STATUS_ICONS = [
  [["đang làm", "doing", "in progress"], "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"], // play
  [["chờ duyệt", "review"], "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0"], // eye
  [["tạm dừng", "pending", "paused"], "M15 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z", "M6 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"], // pause
  [["xong", "done"], "M20 6 9 17l-5-5"], // check
];
export const STATUS_DEFAULT = TODO;

const mask = (paths) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths.map((d) => `<path d="${d}"/>`).join("")}</svg>`)}")`;
export const statusCSS = () =>
  `.tag[class*=" ox-s-"]::before { content: ""; display: inline-block; width: 14px; height: 14px; margin-inline-end: 4px; vertical-align: -2.5px; background: currentColor; -webkit-mask: var(--ox-icon) center / contain no-repeat; mask: var(--ox-icon) center / contain no-repeat; forced-color-adjust: none; }\n` +
  [[null, ...TODO], ...STATUS_ICONS].map(([, ...paths], i) => `.ox-s-${i} { --ox-icon: ${mask(paths)}; }`).join("\n");

// Chart marks need 3:1 on white, so yellow is darker than on the calendar.
const TONES = { gray: "#858b98", blue: "#2f73d8", yellow: "#b38600", orange: "#dd6b20", green: "#2f9560", red: "#d04848", purple: "#8257d6", pink: "#d1508f", teal: "#1f938f" };
const id = "[\\w$]+";

/** Every option chip gets its class from one function (lib/option-colors.ts). */
export const patchStatusChip = (s) => s.replace(
  new RegExp(`(function\\((${id}),(${id}),${id}\\)\\{let (${id})=[^;{}]{0,120};return )(\\4\\?\`tag tag-choice tag-colored opt-\\$\\{\\4\\}\`:\`tag tag-choice tag-\\$\\{${id}\\(\\3\\)\\}\`)\\}`, "g"),
  (_, head, field, value, __, chip) =>
    `${head}(${chip})+("status"===${field}?.id&&${value}?" ox-s-"+(1+${JSON.stringify(STATUS_ICONS.map((i) => i[0]))}.findIndex(oxN=>oxN.includes(String(${value}).toLowerCase()))):"")}`);

/** Chart series follow the order of the options, empty ones last: sorted by
    label, a colour would change with the language of "No value". The status
    also keeps the colours of its options. */
export const patchStatusSeries = (s) => s.replace(
  new RegExp(`(let (${id})=${id}\\.find\\(${id}=>${id}\\.id===${id}\\.seriesField\\);.{0,700}?\\.sort\\(\\((${id}),(${id})\\)=>Number\\(\\3\\.key===${id}\\)-Number\\(\\4\\.key===${id}\\)\\|\\|)(.{0,700}?)series:(${id})\\.map\\(\\(\\{key:${id},label:${id}\\}\\)=>\\(\\{key:${id},label:${id}\\}\\)\\)`, "g"),
  (_, head, field, a, b, body, list) =>
    `${head}((oxAt)=>oxAt(${a})-oxAt(${b}))(oxS=>{let oxI=${field}.options?.indexOf(oxS.label)??0;return oxI<0?1e6:oxI})||${body}` +
    `series:${list}.map(oxS=>({key:oxS.key,label:oxS.label,oxColor:"status"===${field}.id?${JSON.stringify(TONES)}[${field}.optionColors?.[oxS.label]]:void 0}))`);

/** The chart component: those colours on marks and legend, and no "Records"
    column where the value already is the number of records. */
export function patchChart(s) {
  if (!s.includes('"chart-values"') || !s.includes('"chart-pagination"')) return s;
  const once = (pattern, replacement, name) => {
    const found = [...s.matchAll(new RegExp(pattern, "g"))].length;
    if (found !== 1) throw new Error(`Chart, ${name}: ${found} matches`);
    s = s.replace(new RegExp(pattern), replacement);
  };
  once(`(\\{points:${id},series:(${id}),values:.{0,2600}?,${id}=(${id})=>)(${id}\\[\\3%${id}\\.length\\])`,
    (_, head, series, i, colour) => `${head}${series}[${i}]?.oxColor||${colour}`, "marks");
  once(`(\\.map\\(\\((${id}),(${id})\\)=>\\(0,${id}\\.jsxs\\)\\("li",\\{children:\\[\\(0,${id}\\.jsx\\)\\("span",\\{className:"chart-swatch",style:\\{background:)(${id}\\[\\3%)`,
    (_, head, item, __, colour) => `${head}${item}.oxColor||${colour}`, "legend");
  const config = s.match(new RegExp(`"count"!==(${id})\\.aggregate&&\\(0,${id}\\.jsx\\)\\("small"`))?.[1];
  if (!config) throw new Error("Chart: configuration not found");
  const cell = `\\(0,${id}\\.jsx\\)`;
  once(`(!(${id})&&${cell}\\("th",\\{children:.{0,90}?"Value"\\)\\}\\),)(${cell}\\("th",\\{children:${id}\\([^()]*,"Records"\\)\\}\\))`,
    (_, value, measured, records) => `${value}("count"!==${config}.aggregate||${measured})&&${records}`, "records heading");
  once(`(!(${id})&&${cell}\\("td",\\{children:${id}\\(${id}\\.value\\)\\}\\),)(${cell}\\("td",\\{children:${id}\\.rows\\.length\\}\\))`,
    (_, value, measured, records) => `${value}("count"!==${config}.aggregate||${measured})&&${records}`, "records cell");
  return s;
}
